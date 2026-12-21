import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type Claim, type Doc } from "../../lib/api";
import { insertAfterBlock, replaceBlocks, splitBlocks } from "../../lib/blocks";
import { applyResearch, mergeClaims, type ResearchResult, type ResearchScope } from "../../lib/research";
import { ancestorKeys, collapsibleKeys, headingsOf, hiddenBlocks, type Heading } from "../../lib/sections";
import type { PopupRequest, SelectionInfo } from "./types";

function blockIndexOf(node: Node | null): number | null {
  const el = node instanceof Element ? node : node?.parentElement;
  const host = el?.closest("[data-block-index]");
  return host ? Number(host.getAttribute("data-block-index")) : null;
}

/** Map the current DOM selection inside `container` to the document blocks it covers. */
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
  const rect = typeof range.getBoundingClientRect === "function" ? range.getBoundingClientRect() : null;
  return {
    text,
    start: Math.min(a, b),
    end: Math.max(a, b),
    top: (rect?.bottom ?? 0) + window.scrollY,
    left: (rect ? rect.left + rect.width / 2 : 0) + window.scrollX,
  };
}

export function useDocumentView(docId: string) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selection, setSelection] = useState<SelectionInfo | null>(null);
  const [popup, setPopup] = useState<PopupRequest | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  /** Running research, with the passage it checks or null for the whole document. */
  const [research, setResearch] = useState<{ scope: ResearchScope | null; passage: string } | null>(null);
  const [showVerdicts, setShowVerdicts] = useState(true);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getDoc(docId).then(setDoc, () => setMissing(true));
  }, [docId]);

  const markdown = doc?.markdown ?? "";
  const blocks = useMemo(() => splitBlocks(markdown), [markdown]);
  const headings = useMemo(() => headingsOf(blocks), [blocks]);
  const hidden = useMemo(() => hiddenBlocks(headings, collapsed), [headings, collapsed]);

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
  const passage = popup
    ? blocks.slice(popup.selection.start, popup.selection.end + 1).map((b) => b.raw).join("\n\n")
    : "";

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

  const handleMouseUp = () => {
    // Defer so a click that collapses the selection is seen as collapsed.
    setTimeout(() => setSelection(readSelection(contentRef.current)), 0);
  };

  const openPopup = (mode: PopupRequest["mode"]) => {
    if (!selection) return;
    setPopup({ mode, selection });
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const closePopup = () => setPopup(null);

  const replacePassage = async (replacement: string) => {
    if (!popup) return;
    await save(replaceBlocks(markdown, popup.selection.start, popup.selection.end, replacement));
    setPopup(null);
  };

  const insertNote = async (note: string) => {
    if (!popup) return;
    await save(insertAfterBlock(markdown, popup.selection.end, note));
    setPopup(null);
  };

  const undo = async () => setDoc(await api.undoDoc(docId));

  /** Fact-check only the selected blocks. Replaces any open ask panel, both use the side panel. */
  const factCheck = () => {
    if (!selection) return;
    const scope = { start: selection.start, end: selection.end };
    const text = blocks.slice(scope.start, scope.end + 1).map((b) => b.raw).join("\n\n");
    setPopup(null);
    setResearch({ scope, passage: text });
    setSelection(null);
    window.getSelection()?.removeAllRanges();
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
    blocks,
    headings,
    hidden,
    collapsed,
    toggleSection,
    jumpTo,
    collapseAll: () => setCollapsed(new Set(collapsibleKeys(headings))),
    expandAll: () => setCollapsed(new Set()),
    research,
    researching: research !== null,
    startResearch: () => setResearch({ scope: null, passage: "" }),
    factCheck,
    closeResearch: () => setResearch(null),
    showVerdicts,
    setShowVerdicts,
    acceptResearch,
    replaceDoc: setDoc,
    selection,
    popup,
    passage,
    draft,
    contentRef,
    canUndo: (doc?.versions.length ?? 0) > 0,
    handleMouseUp,
    openPopup,
    closePopup,
    replacePassage,
    insertNote,
    undo,
    startEdit,
    cancelEdit,
    commitEdit,
    setDraft,
  };
}
