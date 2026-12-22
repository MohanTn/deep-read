import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { t } from "../../I18n";
import { api, type Claim, type Doc, type TemplateSummary } from "../../lib/api";
import { insertAfterBlock, replaceBlocks, splitBlocks } from "../../lib/blocks";
import { applyResearch, mergeClaims, type ResearchResult, type ResearchScope } from "../../lib/research";
import { ancestorKeys, collapsibleKeys, headingsOf, hiddenBlocks, titleOf, type Heading } from "../../lib/sections";
import type { ChatTab, SelectionChat } from "../chat_panel/types";
import type { EditAnchor } from "../edit_panel/types";
import type { PopupRequest, SelectionInfo } from "./types";

/** Highlight name for the open selection chat, styled in GlobalStyle with ::highlight(). */
export const SELECTION_HIGHLIGHT = "dr-selection";

/** Words of the selection shown in its chat tab. */
const TAB_WORDS = 4;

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

/** "1. Problem statement" reads as "§1" in a tab and "§1 Problem statement" in the scope line. */
function sectionNames(heading: Heading | undefined) {
  if (!heading) return null;
  const numbered = heading.text.match(/^(\d+(?:\.\d+)*)\.?\s+(.+)$/);
  return numbered ? { short: `§${numbered[1]}`, long: `§${numbered[1]} ${numbered[2]}` } : { short: heading.text, long: heading.text };
}

function snippet(text: string) {
  const words = text.split(/\s+/).filter(Boolean);
  return words.length > TAB_WORDS ? `${words.slice(0, TAB_WORDS).join(" ")}…` : words.join(" ");
}

export function useDocumentView(docId: string) {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [selection, setSelection] = useState<SelectionInfo | null>(null);
  const [popup, setPopup] = useState<PopupRequest | null>(null);
  const [chatTab, setChatTab] = useState<ChatTab>("document");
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

  // Keep the text the open selection chat is about highlighted, exactly as selected, with the CSS Custom Highlight API.
  const chatRange = popup?.range;
  useEffect(() => {
    const registry = typeof CSS !== "undefined" ? CSS.highlights : undefined;
    if (!chatRange || !registry || typeof Highlight === "undefined") return;
    registry.set(SELECTION_HIGHLIGHT, new Highlight(chatRange));
    return () => {
      registry.delete(SELECTION_HIGHLIGHT);
    };
  }, [chatRange]);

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
      section: sectionNames(heading)?.long,
    };
  }, [editRequest, sections]);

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

  const selectionChat: SelectionChat | null = popup
    ? (() => {
        const names = sectionNames(headings.filter((h) => h.index <= popup.selection.start).pop());
        const words = snippet(popup.selection.text);
        return {
          key: `${askCount}:${popup.selection.start}:${popup.selection.text}`,
          tabLabel: names ? `${names.short} · ${words}` : words,
          scopeLabel: names ? `${t.chat.selectionScope} ${names.long}` : t.chat.selectionScopeTop,
          passage,
          text: popup.selection.text,
          simplify: popup.mode === "simplify",
        };
      })()
    : null;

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

  /** Ask or Simplify opens (or replaces) the selection chat and shows its tab. */
  const openPopup = (mode: PopupRequest["mode"]) => {
    if (!selection) return;
    const sel = window.getSelection();
    const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : undefined;
    setPopup({ mode, selection, range });
    setChatTab("selection");
    setAskCount((n) => n + 1);
    clearSelection();
  };

  const closePopup = () => {
    setPopup(null);
    setChatTab("document");
  };

  const replacePassage = async (replacement: string) => {
    if (!popup) return;
    await save(replaceBlocks(markdown, popup.selection.start, popup.selection.end, replacement));
    closePopup();
  };

  const insertNote = async (note: string) => {
    if (!popup) return;
    await save(insertAfterBlock(markdown, popup.selection.end, note));
    closePopup();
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
    researching: research !== null,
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
    popup,
    selectionChat,
    chatTab,
    setChatTab,
    chatKey: String(askCount),
    draft,
    contentRef,
    canUndo: (doc?.versions.length ?? 0) > 0,
    handleMouseUp,
    openPopup,
    closePopup,
    replacePassage,
    insertNote,
    applyDocument: (next: string) => save(next),
    insertDocumentNote: (note: string) => save(insertAfterBlock(markdown, blocks.length - 1, note)),
    undo,
    startEdit,
    cancelEdit,
    commitEdit,
    setDraft,
  };
}
