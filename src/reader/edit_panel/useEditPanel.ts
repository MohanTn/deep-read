import { useRef, useState } from "react";
import { api, type AppliedEdit, type Doc, type EditProposal, type EditTarget } from "../../lib/api";
import type { EditAnchor, EditScope } from "./types";

type Phase = "idle" | "proposing" | "ready" | "applying" | "applied";

/** Server block ids are `b` plus the block's index in the page. */
const idOf = (index: number) => `b${index}`;

function targetFor(scope: EditScope, anchor: EditAnchor): EditTarget {
  if (scope === "document") return { kind: "scattered" };
  if (scope === "section" && anchor.headingIndex !== null) return { kind: "section", blockId: idOf(anchor.headingIndex) };
  return { kind: "block", blockId: idOf(anchor.blockIndex) };
}

/** One surgical edit: ask for a change, preview it, then apply, discard or undo it. Nothing is saved before apply. */
export function useEditPanel(docId: string, anchor: EditAnchor, onDocChanged: (doc: Doc) => void, onClose: () => void) {
  const [instruction, setInstruction] = useState("");
  const [scope, setScope] = useState<EditScope>("block");
  const [phase, setPhase] = useState<Phase>("idle");
  const [proposal, setProposal] = useState<EditProposal | null>(null);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<AppliedEdit | null>(null);
  const latest = useRef(0);

  const fail = (err: unknown) => setError(err instanceof Error ? err.message : String(err));

  const propose = async () => {
    const text = instruction.trim();
    if (!text || phase === "proposing") return;
    const run = ++latest.current;
    setError("");
    setPhase("proposing");
    try {
      const { contentHash } = await api.blockMap(docId);
      const result = await api.proposeEdit(docId, contentHash, text, targetFor(scope, anchor));
      if (run !== latest.current) return;
      setProposal(result);
      setPhase("ready");
    } catch (err) {
      if (run !== latest.current) return;
      fail(err);
      setPhase("idle");
    }
  };

  const apply = async () => {
    if (!proposal || phase !== "ready") return;
    setPhase("applying");
    try {
      setOutcome(await api.applyEdit(docId, proposal.editId));
      onDocChanged(await api.getDoc(docId));
      setPhase("applied");
    } catch (err) {
      fail(err);
      setPhase("ready");
    }
  };

  /** Throws the preview away, or undoes the edit once it was applied. */
  const discard = async () => {
    latest.current++;
    if (proposal && phase === "ready") await api.discardEdit(docId, proposal.editId).catch(() => undefined);
    onClose();
  };

  const undo = async () => {
    if (!proposal) return;
    try {
      await api.revertEdit(docId, proposal.editId);
      onDocChanged(await api.getDoc(docId));
      setProposal(null);
      setPhase("idle");
    } catch (err) {
      fail(err);
    }
  };

  return {
    instruction,
    setInstruction,
    scope,
    setScope,
    canUseSection: anchor.headingIndex !== null,
    phase,
    proposal,
    error,
    outcome,
    propose,
    apply,
    discard,
    undo,
  };
}
