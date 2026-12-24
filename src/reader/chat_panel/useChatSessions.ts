import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { t } from "../../I18n";
import { api, type ChatScope, type ChatSession, type SelectionScope } from "../../lib/api";
import type { Turn } from "../../lib/blocks";

/** Not crypto.randomUUID, browsers hide it on plain http. */
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const newSession = (scope: ChatScope): ChatSession => ({ id: newId(), scope, turns: [], updatedAt: new Date().toISOString() });

export const newestFirst = (sessions: ChatSession[]) => [...sessions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

export type ChatSessions = ReturnType<typeof useChatSessions>;

/** The document's chat sessions, the active one and the session list. Sessions with turns are saved on the server. */
export function useChatSessions(docId: string) {
  const [sessions, setSessions] = useState<ChatSession[]>(() => [newSession({ kind: "document" })]);
  const [activeId, setActiveId] = useState(sessions[0].id);
  /** Sessions the reader has opened. Their threads stay mounted, so answers and typed text survive a switch. */
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set());
  /** The question each session is answering right now, by session id. */
  const [pending, setPending] = useState<Record<string, string | null>>({});
  /** Sessions whose last save failed, by session id. */
  const [unsaved, setUnsaved] = useState<Record<string, boolean>>({});
  /** The latest Simplify session. Its thread asks for a simpler explanation when it first mounts. */
  const [simplifyId, setSimplifyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const [focusCount, setFocusCount] = useState(0);
  /** The question box of the active session. */
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listButtonRef = useRef<HTMLButtonElement>(null);
  /** The sessions as of now. Answers and saves finish between renders, and must not work on an older list. */
  const latest = useRef(sessions);
  /** The reader picked, started or used a chat, so loading the saved ones must not switch away from it. */
  const used = useRef(false);
  /** Ids the server has a file for. */
  const stored = useRef(new Set<string>());
  /** The last request per session. The next one waits for it, so an older save never lands on top of a newer one. */
  const queues = useRef(new Map<string, Promise<void>>());

  const active = sessions.find((s) => s.id === activeId) ?? sessions[0];
  if (!visited.has(active.id)) setVisited(new Set([...visited, active.id]));

  const update = (next: ChatSession[]) => {
    latest.current = next;
    setSessions(next);
  };

  useEffect(() => {
    let cancelled = false;
    api.listChats(docId).then(
      (saved) => {
        if (cancelled || saved.length === 0) return;
        saved.forEach((s) => stored.current.add(s.id));
        if (used.current || inputRef.current?.value) {
          const known = new Set(latest.current.map((s) => s.id));
          update([...latest.current, ...saved.filter((s) => !known.has(s.id))]);
        } else {
          update(saved);
          setActiveId(newestFirst(saved)[0].id);
        }
      },
      (err) => !cancelled && setError(`${t.sessions.loadFailed} ${messageOf(err)}`),
    );
    return () => {
      cancelled = true;
    };
  }, [docId]);

  // After the render that shows the session, a hidden question box cannot take the focus.
  useEffect(() => {
    if (focusCount > 0) inputRef.current?.focus();
  }, [focusCount]);

  const openSession = (id: string) => {
    used.current = true;
    setActiveId(id);
    setListOpen(false);
    setError("");
    setFocusCount((n) => n + 1);
  };

  const add = (scope: ChatScope) => {
    const session = newSession(scope);
    update([session, ...latest.current]);
    openSession(session.id);
    return session.id;
  };

  const newChat = () => {
    if (active.scope.kind === "document" && active.turns.length === 0 && !pending[active.id]) openSession(active.id);
    else add({ kind: "document" });
  };

  /** Every Ask or Simplify on selected text is a chat of its own. Returns its id. */
  const askAboutSelection = (scope: SelectionScope, simplify: boolean) => {
    const id = add(scope);
    if (simplify) setSimplifyId(id);
    return id;
  };

  const change = (id: string, patch: (session: ChatSession) => ChatSession) =>
    update(latest.current.map((s) => (s.id === id ? patch(s) : s)));

  const enqueue = (id: string, action: () => Promise<void>) => {
    const next = (queues.current.get(id) ?? Promise.resolve()).then(action, action);
    queues.current.set(id, next);
    return next;
  };

  /** Saves the whole session as it is when its turn comes, so a retry also covers what failed before. */
  const save = (id: string) =>
    enqueue(id, async () => {
      const session = latest.current.find((s) => s.id === id);
      // Deleted in the meantime, saving would bring it back.
      if (!session) return;
      try {
        const { updatedAt } = await api.saveChat(docId, session);
        stored.current.add(id);
        change(id, (s) => ({ ...s, updatedAt }));
        setUnsaved((prev) => ({ ...prev, [id]: false }));
      } catch {
        setUnsaved((prev) => ({ ...prev, [id]: true }));
      }
    });

  const addTurn = (id: string, turn: Turn) => {
    change(id, (s) => ({ ...s, turns: [...s.turns, turn], updatedAt: new Date().toISOString() }));
    save(id);
  };

  /** After an accepted rewrite the chat is about the new text, where the old copy number means nothing. */
  const movePassage = (id: string, passage: string, start: number) => {
    change(id, (s) => (s.scope.kind === "selection" ? { ...s, scope: { ...s.scope, passage, start, nth: undefined } } : s));
    save(id);
  };

  /** Taking the session out unmounts its thread, which stops a running answer. */
  const remove = (id: string) => {
    const rest = latest.current.filter((s) => s.id !== id);
    if (rest.length === latest.current.length) return;
    update(rest);
    if (rest.length === 0) add({ kind: "document" });
    else setActiveId((current) => (current === id ? newestFirst(rest)[0].id : current));
  };

  const deleteSession = async (id: string) => {
    used.current = true;
    setError("");
    try {
      await enqueue(id, async () => {
        if (stored.current.has(id)) await api.deleteChat(docId, id);
        stored.current.delete(id);
        remove(id);
      });
    } catch (err) {
      setError(`${t.sessions.deleteFailed} ${messageOf(err)}`);
    }
  };

  const closeOnEscape = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !listOpen) return;
    // Closing shows the thread again, whose own Esc handler on window would stop a running answer.
    e.stopPropagation();
    setListOpen(false);
    listButtonRef.current?.focus();
  };

  return {
    sessions,
    active,
    visited,
    pending,
    unsaved,
    simplifyId,
    error,
    listOpen,
    inputRef,
    listButtonRef,
    toggleList: () => setListOpen((open) => !open),
    closeOnEscape,
    newChat,
    askAboutSelection,
    openSession,
    deleteSession,
    addTurn,
    movePassage,
    setPending: (id: string, question: string | null) => {
      if (question !== null) used.current = true;
      setPending((prev) => ({ ...prev, [id]: question }));
    },
  };
}
