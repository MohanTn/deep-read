import { useRef, useState } from "react";
import { Button } from "../../components/app_shell/styledComponents";
import { t } from "../../I18n";
import type { ChatSession } from "../../lib/api";
import { relativeTime } from "../../lib/relativeTime";
import { newestFirst } from "../chat_panel/useChatSessions";
import { ActiveDot, Entry, List, Meta, Row, Title } from "./styledComponents";

type Props = {
  sessions: ChatSession[];
  activeId: string;
  /** The question each session is answering right now, by session id. */
  pending: Record<string, string | null>;
  /** Sessions whose last save failed, by session id. */
  unsaved: Record<string, boolean>;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
};

/** The document's chats, newest first. It takes the place of the thread while it is open. */
export default function SessionList({ sessions, activeId, pending, unsaved, onOpen, onDelete }: Props) {
  const listRef = useRef<HTMLUListElement>(null);
  /** The chat whose Delete button was clicked once. */
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const clickDelete = (id: string) => {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    setConfirmId(null);
    // The button goes away with its row, so the focus moves to the list and Esc still closes it.
    listRef.current?.focus();
    onDelete(id);
  };

  return (
    <List ref={listRef} tabIndex={-1} aria-label={t.sessions.list}>
      {newestFirst(sessions).map(({ id, scope, turns, updatedAt }) => {
        const active = id === activeId;
        const confirming = id === confirmId;
        const question = pending[id];
        const title = turns[0]?.question ?? question ?? t.sessions.untitled;
        const covers = scope.kind === "selection" ? scope.label : t.sessions.wholeDocument;
        const state = question ? [t.sessions.answering] : [t.sessions.questions(turns.length), relativeTime(updatedAt)];
        const saved = unsaved[id] ? [t.sessions.notSaved] : [];
        return (
          <Entry key={id}>
            <Row $active={active} aria-current={active ? "true" : undefined} autoFocus={active} title={title} onClick={() => onOpen(id)}>
              <ActiveDot $active={active} aria-hidden="true" />
              <Title>{title}</Title>
              <Meta>{[covers, ...state, ...saved].join(" · ")}</Meta>
            </Row>
            <Button
              $size="small"
              $primary={confirming}
              aria-label={confirming ? t.sessions.confirmDeleteLabel(title) : t.sessions.deleteLabel(title)}
              onClick={() => clickDelete(id)}
              onBlur={() => setConfirmId(null)}
            >
              {confirming ? t.sessions.confirmDelete : t.sessions.delete}
            </Button>
          </Entry>
        );
      })}
    </List>
  );
}
