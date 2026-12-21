import { randomUUID } from "node:crypto";
import type { RunAgent } from "./agent.ts";
import type { DocStore } from "./docStore.ts";
import { buildEditPrompt } from "./prompts.ts";
import {
  applyEdits,
  hasOpenFence,
  hashOf,
  outsideRangesUnchanged,
  resolveEdits,
  sectionRange,
  splitSource,
  SpliceError,
  structureProblems,
  type Operation,
  type SourceBlock,
} from "./splice.ts";

export type EditStatus = "proposed" | "applied" | "discarded" | "reverted";
export type TargetKind = "block" | "section" | "scattered";
export type Target = { kind: "block" | "section"; blockId: string } | { kind: "scattered" };

/** One operation as the reader previews it: the text that goes away and the text that replaces it. */
export type PreviewOperation = Operation & { oldText: string };

export type Proposal = {
  editId: string;
  status: EditStatus;
  baseHash: string;
  targetKind: TargetKind;
  operations: PreviewOperation[];
  /** Related sections the model says may now be out of date. It never edits them. */
  notes: string[];
};

export type EditErrorCode = "VALIDATION_FAILED" | "NOT_FOUND" | "CONFLICT" | "RATE_LIMITED" | "INTERNAL" | "MODEL_OUTPUT_INVALID";

const STATUS: Record<EditErrorCode, number> = {
  VALIDATION_FAILED: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  MODEL_OUTPUT_INVALID: 502,
};

export class EditError extends Error {
  readonly code: EditErrorCode;
  readonly details: string[];
  constructor(code: EditErrorCode, message: string, details: string[] = []) {
    super(message);
    this.code = code;
    this.details = details;
  }
  get status() {
    return STATUS[this.code];
  }
}

/** Local audit and telemetry event. Carries ids, status and sizes, never instructions or document text. */
export type EditEvent = { event: string; docId: string; editId?: string; [key: string]: unknown };

type Revision = { editId: string; previousContent: string; appliedHash: string };

type Stored = Proposal & { docId: string; operationsRaw: Operation[]; appliedHash?: string };

type Deps = {
  store: DocStore;
  runAgent: RunAgent;
  maxRevisions?: number;
  /** Model attempts per proposal. The second one sees the problems with the first. */
  attempts?: number;
  onEvent?: (event: EditEvent) => void;
};

const MAX_INSTRUCTION = 4000;
const ATTEMPTS = 2;
const NEIGHBOURS = 1;

/** Unwraps a whole-answer markdown fence, which models add even when told not to. */
function unfence(text: string): string {
  const match = text.trim().match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/);
  return (match ? match[1] : text).trim();
}

/** Splits `NOTE:` lines the model adds about related sections from the replacement text. */
function splitNotes(text: string): { body: string; notes: string[] } {
  const notes: string[] = [];
  const body = text
    .split("\n")
    .filter((line) => {
      const note = line.match(/^NOTE:\s*(.+)$/);
      if (note) notes.push(note[1].trim());
      return !note;
    })
    .join("\n")
    .trim();
  return { body, notes };
}

const OP_KINDS = new Set(["replace", "insertAfter", "delete"]);

/** Parses the model's JSON list of scattered operations. Returns problems instead of throwing. */
function parseOperations(text: string): { operations: Operation[]; problems: string[] } {
  const from = text.indexOf("[");
  const to = text.lastIndexOf("]");
  if (from < 0 || to < from) return { operations: [], problems: ["The answer is not a JSON array."] };
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(from, to + 1));
  } catch {
    return { operations: [], problems: ["The answer is not valid JSON."] };
  }
  if (!Array.isArray(raw)) return { operations: [], problems: ["The answer is not a JSON array."] };
  const operations: Operation[] = [];
  const problems: string[] = [];
  raw.forEach((item: unknown, i) => {
    const r = typeof item === "object" && item !== null ? (item as Record<string, unknown>) : {};
    if (typeof r.blockId !== "string" || typeof r.kind !== "string" || !OP_KINDS.has(r.kind)) {
      problems.push(`Operation ${i + 1} needs a blockId and a kind of replace, insertAfter or delete.`);
      return;
    }
    operations.push({
      blockId: r.blockId,
      kind: r.kind as Operation["kind"],
      find: typeof r.find === "string" && r.find ? r.find : undefined,
      newText: typeof r.newText === "string" ? r.newText : undefined,
    });
  });
  return { operations, problems };
}

export function createEditService({ store, runAgent, maxRevisions = 20, attempts = ATTEMPTS, onEvent = () => {} }: Deps) {
  const edits = new Map<string, Stored>();
  const revisions = new Map<string, Revision[]>();
  const running = new Set<string>();

  const emit = (event: EditEvent) => onEvent(event);

  async function load(docId: string) {
    const doc = await store.get(docId);
    if (!doc) throw new EditError("NOT_FOUND", "Document does not exist");
    return doc;
  }

  function lookup(docId: string, editId: string): Stored {
    const stored = edits.get(editId);
    if (!stored || stored.docId !== docId) throw new EditError("NOT_FOUND", "Proposal does not exist");
    return stored;
  }

  /** Builds the prompt input for a target: only the target range, the outline and neighbouring blocks. */
  function promptFor(source: string, blocks: SourceBlock[], target: Target, instruction: string, problems?: string[]) {
    const text = (b: SourceBlock) => source.slice(b.start, b.end);
    const outline = blocks
      .filter((b) => b.type === "heading")
      .map((b) => `[${b.id}] ${text(b)}`)
      .join("\n");
    if (target.kind === "scattered") {
      const all = blocks.map((b) => `[${b.id}] ${text(b)}`).join("\n\n");
      return buildEditPrompt({ kind: "scattered", instruction, outline, target: "", before: "", after: "", blocks: all, problems });
    }
    const first = blocks.find((b) => b.id === target.blockId);
    if (!first) throw new EditError("NOT_FOUND", `Block does not exist: ${target.blockId}`);
    const range = target.kind === "section" ? sectionRange(blocks, target.blockId) : { start: first.start, end: first.end, blocks: [first] };
    const at = blocks.indexOf(range.blocks[0]);
    const last = blocks.indexOf(range.blocks[range.blocks.length - 1]);
    const around = (list: SourceBlock[]) => list.map(text).join("\n\n");
    return buildEditPrompt({
      kind: target.kind,
      instruction,
      outline,
      target: source.slice(range.start, range.end),
      before: around(blocks.slice(Math.max(0, at - NEIGHBOURS), at)),
      after: around(blocks.slice(last + 1, last + 1 + NEIGHBOURS)),
      problems,
    });
  }

  /** Turns the model's answer into operations and checks them against the base source. Throws SpliceError. */
  function operationsFrom(source: string, target: Target, answer: string): { operations: Operation[]; notes: string[]; problems: string[] } {
    if (target.kind === "scattered") {
      const { operations, problems } = parseOperations(answer);
      return { operations, notes: [], problems };
    }
    const { body, notes } = splitNotes(unfence(answer));
    if (!body) return { operations: [], notes, problems: ["The replacement is empty."] };
    const blocks = splitSource(source);
    const problems: string[] = [];
    if (target.kind === "section") {
      const range = sectionRange(blocks, target.blockId);
      problems.push(...structureProblems(source.slice(range.start, range.end), body));
    } else if (hasOpenFence(body)) {
      problems.push("A code fence is left open.");
    }
    const span = target.kind === "section" ? "section" : "block";
    return { operations: [{ blockId: target.blockId, kind: "replace", newText: body, span }], notes, problems };
  }

  /** Runs the model with one retry. Returns operations that already resolve cleanly against `source`. */
  async function ask(source: string, target: Target, instruction: string) {
    const blocks = splitSource(source);
    let problems: string[] | undefined;
    for (let attempt = 0; attempt < attempts; attempt++) {
      let answer = "";
      await runAgent(promptFor(source, blocks, target, instruction, problems), (chunk) => (answer += chunk), new AbortController().signal);
      const parsed = operationsFrom(source, target, answer);
      problems = parsed.problems;
      if (problems.length === 0) {
        try {
          resolveEdits(source, parsed.operations);
          return { ...parsed, retries: attempt };
        } catch (err) {
          if (!(err instanceof SpliceError)) throw err;
          problems = [err.message];
        }
      }
    }
    throw new EditError("MODEL_OUTPUT_INVALID", "The model did not return a usable edit.", problems);
  }

  function checkTarget(target: unknown): Target {
    const t = typeof target === "object" && target !== null ? (target as Record<string, unknown>) : {};
    if (t.kind === "scattered") return { kind: "scattered" };
    if ((t.kind === "block" || t.kind === "section") && typeof t.blockId === "string") return { kind: t.kind, blockId: t.blockId };
    throw new EditError("VALIDATION_FAILED", "Target is invalid", ["target: kind must be block, section or scattered, with a blockId for the first two"]);
  }

  return {
    /** Block map the reader uses to turn a selection into a target. */
    async blocks(docId: string) {
      const doc = await load(docId);
      try {
        const blocks = splitSource(doc.markdown);
        return { contentHash: hashOf(doc.markdown), blocks: blocks.map(({ id, type, start, end }) => ({ id, type, startOffset: start, endOffset: end })) };
      } catch (err) {
        if (err instanceof SpliceError) throw new EditError("INTERNAL", err.message);
        throw err;
      }
    },

    async propose(docId: string, input: { baseHash?: unknown; instruction?: unknown; target?: unknown }): Promise<Proposal> {
      const instruction = typeof input.instruction === "string" ? input.instruction.trim() : "";
      if (!instruction || instruction.length > MAX_INSTRUCTION) {
        throw new EditError("VALIDATION_FAILED", "Instruction is invalid", [`instruction: 1 to ${MAX_INSTRUCTION} characters`]);
      }
      if (typeof input.baseHash !== "string" || !input.baseHash) {
        throw new EditError("VALIDATION_FAILED", "baseHash is required", ["baseHash: required"]);
      }
      const target = checkTarget(input.target);
      const doc = await load(docId);
      if (hashOf(doc.markdown) !== input.baseHash) throw new EditError("CONFLICT", "The document changed, propose again.");
      if (target.kind !== "scattered") {
        let blocks: SourceBlock[];
        try {
          blocks = splitSource(doc.markdown);
        } catch (err) {
          if (err instanceof SpliceError) throw new EditError("INTERNAL", err.message);
          throw err;
        }
        const block = blocks.find((b) => b.id === target.blockId);
        if (!block) throw new EditError("NOT_FOUND", `Block does not exist: ${target.blockId}`);
        if (target.kind === "section" && block.type !== "heading") {
          throw new EditError("VALIDATION_FAILED", "Target is invalid", ["target.blockId: a section target must be a heading"]);
        }
      }
      if (running.has(docId)) throw new EditError("RATE_LIMITED", "A proposal is already in progress for this document.");
      running.add(docId);
      const started = Date.now();
      try {
        let result;
        try {
          result = await ask(doc.markdown, target, instruction);
        } catch (err) {
          if (err instanceof SpliceError) throw new EditError("INTERNAL", err.message);
          if (err instanceof EditError && err.code !== "MODEL_OUTPUT_INVALID") throw err;
          emit({ event: "edit_failed", docId, targetKind: target.kind, errorCode: err instanceof EditError ? err.code : "INTERNAL" });
          throw err;
        }
        // The model can take a while. The file may have changed under it.
        const current = await load(docId);
        if (hashOf(current.markdown) !== input.baseHash) throw new EditError("CONFLICT", "The document changed, propose again.");
        const resolved = resolveEdits(doc.markdown, result.operations);
        const editId = `edit_${randomUUID().slice(0, 8)}`;
        for (const old of edits.values()) if (old.docId === docId && old.status === "proposed") old.status = "discarded";
        const operations = result.operations.map((op, i) => ({ ...op, oldText: doc.markdown.slice(resolved[i].start, resolved[i].end) }));
        const stored: Stored = {
          editId,
          docId,
          status: "proposed",
          baseHash: input.baseHash,
          targetKind: target.kind,
          operations,
          operationsRaw: result.operations,
          notes: result.notes,
        };
        edits.set(editId, stored);
        emit({
          event: "edit_proposed",
          docId,
          editId,
          targetKind: target.kind,
          durationMs: Date.now() - started,
          outputChars: result.operations.reduce((n, op) => n + (op.newText?.length ?? 0), 0),
          changedChars: resolved.reduce((n, e) => n + (e.end - e.start), 0),
          retryCount: result.retries,
        });
        return publicProposal(stored);
      } finally {
        running.delete(docId);
      }
    },

    async apply(docId: string, editId: string): Promise<{ editId: string; status: EditStatus; contentHash: string }> {
      const stored = lookup(docId, editId);
      if (stored.status === "applied" && stored.appliedHash) return { editId, status: "applied", contentHash: stored.appliedHash };
      if (stored.status !== "proposed") throw new EditError("CONFLICT", `Proposal was ${stored.status}`);
      const doc = await load(docId);
      if (hashOf(doc.markdown) !== stored.baseHash) throw new EditError("CONFLICT", "The document changed, propose again.");
      let next: string;
      try {
        const resolved = resolveEdits(doc.markdown, stored.operationsRaw);
        next = applyEdits(doc.markdown, resolved);
        if (!outsideRangesUnchanged(doc.markdown, next, resolved)) throw new EditError("INTERNAL", "Splice would change text outside the target.");
      } catch (err) {
        if (err instanceof SpliceError) throw new EditError("INTERNAL", err.message);
        throw err;
      }
      await store.update(docId, next);
      const appliedHash = hashOf(next);
      stored.status = "applied";
      stored.appliedHash = appliedHash;
      const list = [...(revisions.get(docId) ?? []), { editId, previousContent: doc.markdown, appliedHash }];
      revisions.set(docId, list.slice(-maxRevisions));
      emit({ event: "edit_applied", docId, editId, operationCount: stored.operationsRaw.length, outsideRangeChanged: false });
      return { editId, status: "applied", contentHash: appliedHash };
    },

    discard(docId: string, editId: string): { editId: string; status: EditStatus } {
      const stored = lookup(docId, editId);
      if (stored.status === "applied") throw new EditError("CONFLICT", "Proposal was already applied");
      stored.status = "discarded";
      emit({ event: "edit_discarded", docId, editId, targetKind: stored.targetKind });
      return { editId, status: "discarded" };
    },

    async revert(docId: string, editId: unknown): Promise<{ editId: string; status: EditStatus; contentHash: string }> {
      if (typeof editId !== "string" || !editId) throw new EditError("VALIDATION_FAILED", "editId is required", ["editId: required"]);
      const revision = revisions.get(docId)?.find((r) => r.editId === editId);
      if (!revision) throw new EditError("NOT_FOUND", "No revision exists for the edit");
      const doc = await load(docId);
      if (hashOf(doc.markdown) !== revision.appliedHash) throw new EditError("CONFLICT", "A later change would be overwritten.");
      await store.update(docId, revision.previousContent);
      revisions.set(docId, (revisions.get(docId) ?? []).filter((r) => r !== revision));
      const stored = edits.get(editId);
      if (stored) stored.status = "reverted";
      emit({ event: "edit_reverted", docId, editId });
      return { editId, status: "reverted", contentHash: hashOf(revision.previousContent) };
    },
  };
}

function publicProposal({ editId, status, baseHash, targetKind, operations, notes }: Stored): Proposal {
  return { editId, status, baseHash, targetKind, operations, notes };
}

export type EditService = ReturnType<typeof createEditService>;
