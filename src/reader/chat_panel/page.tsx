import { Button } from "../../components/app_shell/styledComponents";
import { t } from "../../I18n";
import type { ChatSession } from "../../lib/api";
import ChatThread from "../chat_thread/page";
import SessionList from "../session_list/page";
import { ChatBar, Level, Problem, Scaled, ZoomButton, ZoomGroup } from "./styledComponents";
import type { ChatZoom } from "./types";
import type { ChatSessions } from "./useChatSessions";

type Props = {
  document: string;
  docTitle: string;
  chats: ChatSessions;
  /** Writes an accepted rewrite to the document. Rejects with the reason when it cannot. */
  onApply: (session: ChatSession, markdown: string) => Promise<void>;
  onInsertNote: (session: ChatSession, markdown: string) => Promise<void>;
  /** The chat's own text size. Without it the chat stays at its normal size. */
  zoom?: ChatZoom;
};

/** Docked chat: the chat bar, then the session list or the thread of the active session. */
export default function ChatPanel({ document, docTitle, chats, onApply, onInsertNote, zoom }: Props) {
  return (
    <Scaled $scale={zoom?.scale ?? 1} onKeyDown={chats.closeOnEscape}>
      <ChatBar>
        <Button ref={chats.listButtonRef} $size="small" $active={chats.listOpen} aria-expanded={chats.listOpen} onClick={chats.toggleList}>
          {t.sessions.button(chats.sessions.length)}
        </Button>
        <Button $size="small" onClick={chats.newChat}>
          {t.sessions.newChat}
        </Button>
        {zoom && (
          <ZoomGroup role="group" aria-label={t.chat.zoomLabel}>
            <ZoomButton aria-label={t.chat.zoomOut} title={t.chat.zoomOut} onClick={zoom.zoomOut} disabled={!zoom.canZoomOut}>
              {t.chat.zoomOutGlyph}
            </ZoomButton>
            <Level aria-label={t.chat.zoomReset} title={t.chat.zoomReset} onClick={zoom.reset}>
              {Math.round(zoom.scale * 100)}%
            </Level>
            <ZoomButton aria-label={t.chat.zoomIn} title={t.chat.zoomIn} onClick={zoom.zoomIn} disabled={!zoom.canZoomIn}>
              {t.chat.zoomInGlyph}
            </ZoomButton>
          </ZoomGroup>
        )}
      </ChatBar>
      {chats.error && <Problem role="alert">{chats.error}</Problem>}
      {chats.listOpen && (
        <SessionList
          sessions={chats.sessions}
          activeId={chats.active.id}
          pending={chats.pending}
          unsaved={chats.unsaved}
          onOpen={chats.openSession}
          onDelete={chats.deleteSession}
        />
      )}
      {chats.sessions.filter((s) => chats.visited.has(s.id)).map((session) => {
        const { id, scope, turns } = session;
        const active = id === chats.active.id;
        return (
          <ChatThread
            key={id}
            scope={scope}
            document={document}
            scopeLabel={scope.kind === "selection" ? scope.label : `${t.chat.docScope} · ${docTitle}`}
            turns={turns}
            simplify={id === chats.simplifyId}
            onTurn={(turn) => chats.addTurn(id, turn)}
            onPending={(question) => chats.setPending(id, question)}
            inputRef={active ? chats.inputRef : undefined}
            hidden={chats.listOpen || !active}
            onApply={(markdown) => onApply(session, markdown)}
            onInsertNote={(markdown) => onInsertNote(session, markdown)}
          />
        );
      })}
    </Scaled>
  );
}
