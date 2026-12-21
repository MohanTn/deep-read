import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type Doc } from "../../lib/api";
import { insertAfterBlock, replaceBlocks, splitBlocks } from "../../lib/blocks";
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
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getDoc(docId).then(setDoc, () => setMissing(true));
  }, [docId]);

  const markdown = doc?.markdown ?? "";
  const blocks = useMemo(() => splitBlocks(markdown), [markdown]);
  const passage = popup
    ? blocks.slice(popup.selection.start, popup.selection.end + 1).map((b) => b.raw).join("\n\n")
    : "";

  const save = useCallback(
    async (next: string) => {
      setSaving(true);
      try {
        setDoc(await api.saveDoc(docId, next));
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
