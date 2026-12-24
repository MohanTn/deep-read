import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { t } from "../../I18n";
import { api, type ChatSession, type Claim, type Doc, type SelectionScope, type TemplateSummary } from "../../lib/api";
import { insertAfterBlock, replaceBlocks, splitBlocks } from "../../lib/blocks";
import { locatePassage, type Place } from "../../lib/passage";
import { applyResearch, mergeClaims, type ResearchResult, type ResearchScope } from "../../lib/research";
import { ancestorKeys, collapsibleKeys, headingsOf, hiddenBlocks, titleOf, type Heading } from "../../lib/sections";
import { findTextRanges } from "../../lib/textRanges";
import { useChatSessions } from "../chat_panel/useChatSessions";
import type { EditAnchor } from "../edit_panel/types";
import type { SelectionInfo } from "./types";

/** Highlight name for the open selection chat, styled in GlobalStyle with ::highlight(). */
export const SELECTION_HIGHLIGHT = "dr-selection";

function blockIndexOf(node: Node | null): number | null {
  const el = node instanceof Element ? node : node?.parentElement;
  const host = el?.closest("[data-block-index]");
  return host ? Number(host.getAttribute("data-block-index")) : null;
}

/**
 * Map the current DOM selection inside `container` to the document blocks it covers.
 * The position is the start of the selection's first line, in the coordinates of the scrolling page column.
 */
export function readSelection(container: HTMLElement | null): SelectionInfo | null {
  const sel = window.getSelection();
  if (!container || !sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString().trim();
  if (!text) return null;
  const range = sel.getRangeAt(0);
  if (!container.contains(range.commonAncestorContainer)) return null;
  const a = blockIndexOf(range.startContainer);
  const b = blockIndexOf(range.endContainer);
  if (a === null || b === null) return null;
  const first = typeof range.getClientRects === "function" ? range.getClientRects()[0] : undefined;
  const rect = first ?? (typeof range.getBoundingClientRect === "function" ? range.getBoundingClientRect() : null);
  const viewport = container.closest<HTMLElement>("[data-reader-viewport]");
  const box = viewport?.getBoundingClientRect() ?? { top: 0, left: 0 };
  return {
    text,
    start: Math.min(a, b),
    end: Math.max(a, b),
    top: (rect?.top ?? 0) - box.top + (viewport?.scrollTop ?? 0),
    left: (rect?.left ?? 0) - box.left + (viewport?.scrollLeft ?? 0),
  };
}

/** "1. Problem statement" reads as "§1 Problem statement". */
function sectionName({ text }: Heading): string {
  const numbered = text.match(/^(\d+(?:\.\d+)*)\.?\s+(.+)$/);
  return numbered ? `§${numbered[1]} ${numbered[2]}` : text;
}

/** Every copy of the text that starts in these blocks, in page order. */
const copiesIn = (container: HTMLElement, text: string, { start, end }: Place) =>
  findTextRanges(container, text).filter((range) => {
    const index = blockIndexOf(range.startContainer);
    return index !== null && index >= start && index <= end;
  });

/** Which copy of the text in these blocks was selected, from 0. */
function copyNumber(container: HTMLElement, text: string, place: Place, selected: Range): number | undefined {
  // The selection may start with spaces, so take the first copy that ends after its start.
  const nth = copiesIn(container, text, place).findIndex((copy) => copy.compareBoundaryPoints(Range.START_TO_END, selected) > 0);
  return nth < 0 ? undefined : nth;
}

/** A chat's selected text on the page: the same copy inside its passage, or nearest to where it was when the passage is gone. */
function findSelection(container: HTMLElement, scope: SelectionScope, at: Place | null): Range | undefined {
  if (at) {
    const copies = copiesIn(container, scope.selection, at);
    return copies[scope.nth ?? 0] ?? copies[0];
  }
  const distance = (range: Range) => Math.abs((blockIndexOf(range.startContainer) ?? 0) - scope.start);
  return findTextRanges(container, scope.selection).sort((a, b) => distance(a) - distance(b)).at(0);
}

export function useDocumentView(docId: string) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [selection, setSelection] = useState<SelectionInfo | null>(null);
  const chats = useChatSessions(docId);
  /** The exact text each selection chat was started on, by session id. It goes stale when its block is drawn again. */
  const exactRanges = useRef(new Map<string, { range: Range; text: string }>());
  /** Counts Ask and Simplify clicks, so each one shows the chat again if it was hidden. */
  const [askCount, setAskCount] = useState(0);
  const [draft, setDraft] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  /** Running research, with the passage it checks or null for the whole document. */
  const [research, setResearch] = useState<{ scope: ResearchScope | null; passage: string } | null>(null);
  const [showVerdicts, setShowVerdicts] = useState(true);
  /**
   * The block the edit panel is open on. It is remembered relative to its heading, because an edit can add the
   * version history above it, which shifts every later block index.
   */
  const [editRequest, setEditRequest] = useState<{ id: number; blockIndex: number; key: string; nth: number; offset: number } | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getDoc(docId).then(setDoc, () => setMissing(true));
  }, [docId]);

  useEffect(() => {
    api.listTemplates().then(setTemplates, () => setTemplates([]));
  }, []);

  const markdown = doc?.markdown ?? "";
  const blocks = useMemo(() => splitBlocks(markdown), [markdown]);
  const headings = useMemo(() => headingsOf(blocks), [blocks]);
  const hidden = useMemo(() => hiddenBlocks(headings, collapsed), [headings, collapsed]);
  /** Section headings, without the document title, for the fold arrows and the outline. */
  const sections = useMemo(() => {
    const title = titleOf(headings);
    return headings.filter((h) => h !== title);
  }, [headings]);
  const template = templates.find((tpl) => tpl.id === doc?.template);
  const editAnchor = useMemo<(EditAnchor & { id: number }) | null>(() => {
    if (!editRequest) return null;
    const { id, key, nth, offset } = editRequest;
    const heading = sections.filter((h) => h.key === key)[nth];
    if (!heading) return { id, blockIndex: editRequest.blockIndex, headingIndex: null };
    return {
      id,
      blockIndex: Math.min(heading.index + offset, heading.end),
      headingIndex: heading.index,
      sectionEnd: heading.end,
      section: sectionName(heading),
    };
  }, [editRequest, sections]);

  const { id: chatId, scope: chatScope } = chats.active;
  const editing = draft !== null;
  const researching = research !== null;
  // Keep the text the open selection chat is about highlighted, with the CSS Custom Highlight API.
  // Folding, editing and the research banner draw the blocks again, so then the text is looked up again.
  useEffect(() => {
    const registry = typeof CSS !== "undefined" ? CSS.highlights : undefined;
    const container = contentRef.current;
    if (chatScope.kind !== "selection" || editing || !container || !registry || typeof Highlight === "undefined") return;
    const exact = exactRanges.current.get(chatId);
    const intact = exact && container.contains(exact.range.commonAncestorContainer) && exact.range.toString() === exact.text;
    const range = intact ? exact.range : findSelection(container, chatScope, locatePassage(blocks, chatScope.passage, chatScope.start));
    if (!range) return;
    registry.set(SELECTION_HIGHLIGHT, new Highlight(range));
    return () => {
      registry.delete(SELECTION_HIGHLIGHT);
    };
  }, [chatId, chatScope, blocks, hidden, editing, researching]);

  const toggleSection = useCallback((key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);

  const jumpTo = (heading: Heading) => {
    const reveal = ancestorKeys(headings, heading.index);
    setCollapsed((prev) => new Set([...prev].filter((k) => !reveal.includes(k))));
    // Wait a frame so a section that was just expanded is in the DOM before scrolling.
    requestAnimationFrame(() =>
      contentRef.current?.querySelector(`[data-block-index="${heading.index}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const save = useCallback(
    async (next: string, claims?: Claim[]) => {
      setSaving(true);
      try {
        setDoc(await (claims ? api.saveDoc(docId, next, claims) : api.saveDoc(docId, next)));
      } finally {
        setSaving(false);
      }
    },
    [docId],
  );

  const clearSelection = () => {
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleMouseUp = () => {
    // Defer so a click that collapses the selection is seen as collapsed.
    setTimeout(() => setSelection(readSelection(contentRef.current)), 0);
  };

  /** Ask or Simplify starts a chat of its own about the selected text. */
  const askAboutSelection = (simplify: boolean) => {
    if (!selection) return;
    const { text, start, end } = selection;
    const heading = headings.filter((h) => h.index <= start).pop();
    const sel = window.getSelection();
    const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
    const container = contentRef.current;
    const id = chats.askAboutSelection(
      {
        kind: "selection",
        label: heading ? `${t.chat.selectionScope} ${sectionName(heading)}` : t.chat.selectionScopeTop,
        passage: blocks.slice(start, end + 1).map((b) => b.raw).join("\n\n"),
        selection: text,
        start,
        nth: range && container ? copyNumber(container, text, { start, end }, range) : undefined,
      },
      simplify,
    );
    if (range) exactRanges.current.set(id, { range, text: range.toString() });
    setAskCount((n) => n + 1);
    clearSelection();
  };

  /** Where a chat's passage is by now. Throws rather than letting a write hit other text. */
  const placeOf = ({ passage, start }: SelectionScope): Place => {
    const at = locatePassage(blocks, passage, start);
    if (!at) throw new Error(t.chat.passageChanged);
    return at;
  };

  const applyRewrite = async ({ id, scope }: ChatSession, rewrite: string) => {
    if (scope.kind === "document") return save(rewrite);
    const at = placeOf(scope);
    await save(replaceBlocks(markdown, at.start, at.end, rewrite));
    chats.movePassage(id, rewrite, at.start);
  };

  const insertNote = async ({ scope }: ChatSession, note: string) => {
    const after = scope.kind === "document" ? blocks.length - 1 : placeOf(scope).end;
    await save(insertAfterBlock(markdown, after, note));
  };

  const undo = async () => setDoc(await api.undoDoc(docId));

  /** Edit opens the surgical edit panel on the selected block, with the section it sits in when there is one. */
  const openEdit = () => {
    if (!selection) return;
    const heading = sections.filter((h) => h.index <= selection.start).pop();
    const key = heading?.key ?? "";
    setEditRequest((previous) => ({
      id: (previous?.id ?? 0) + 1,
      blockIndex: selection.start,
      key,
      nth: sections.filter((h) => h.key === key && h.index < (heading?.index ?? 0)).length,
      offset: selection.start - (heading?.index ?? 0),
    }));
    clearSelection();
  };

  /** Fact-check only the selected blocks. It reports in the research banner, the chat stays as it is. */
  const factCheck = () => {
    if (!selection) return;
    const scope = { start: selection.start, end: selection.end };
    const text = blocks.slice(scope.start, scope.end + 1).map((b) => b.raw).join("\n\n");
    setResearch({ scope, passage: text });
    clearSelection();
  };

  const acceptResearch = async (result: ResearchResult) => {
    if (!research) return;
    await save(applyResearch(markdown, result, research.scope), mergeClaims(doc?.claims, result.claims, research.scope, research.passage));
    setResearch(null);
  };

  const startEdit = () => setDraft(markdown);
  const cancelEdit = () => setDraft(null);
  const commitEdit = async () => {
    if (draft !== null) await save(draft);
    setDraft(null);
  };

  return {
    doc,
    missing,
    saving,
    template,
    blocks,
    headings,
    sections,
    hidden,
    collapsed,
    toggleSection,
    jumpTo,
    collapseAll: () => setCollapsed(new Set(collapsibleKeys(headings))),
    expandAll: () => setCollapsed(new Set()),
    research,
    researching,
    startResearch: () => setResearch({ scope: null, passage: "" }),
    factCheck,
    closeResearch: () => setResearch(null),
    showVerdicts,
    setShowVerdicts,
    acceptResearch,
    replaceDoc: setDoc,
    editAnchor,
    openEdit,
    closeEdit: () => setEditRequest(null),
    selection,
    chats,
    chatKey: String(askCount),
    draft,
    contentRef,
    canUndo: (doc?.versions.length ?? 0) > 0,
    handleMouseUp,
    askAboutSelection,
    applyRewrite,
    insertNote,
    undo,
    startEdit,
    cancelEdit,
    commitEdit,
    setDraft,
  };
}
