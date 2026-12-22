import { t } from "../../I18n";
import { STATUSES, type Doc, type Status, type StatusChange } from "../../lib/api";
import { relativeTime } from "../../lib/relativeTime";
import { Changed, ErrorText, HistoryButton, HistoryList, HistoryMeta, Select, Toast, Wrapper } from "./styledComponents";
import { useStatusControl } from "./useStatusControl";

type Props = { docId: string; onDocChanged: (doc: Doc) => void };

const entryText = ({ fromStatus, toStatus }: StatusChange) =>
  fromStatus ? t.status.transition(t.status.labels[fromStatus], t.status.labels[toStatus]) : t.status.fromDocument(t.status.labels[toStatus]);

/** Status of the open document: change it, see when it last changed and what it changed from. */
export default function StatusControl({ docId, onDocChanged }: Props) {
  const control = useStatusControl(docId, onDocChanged);
  if (!control.current) return null;

  return (
    <Wrapper onKeyDown={(e) => e.key === "Escape" && control.closeHistory()}>
      <Select
        aria-label={t.status.control}
        value={control.current.status}
        disabled={control.saving}
        onChange={(e) => void control.change(e.target.value as Status)}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {t.status.labels[s]}
          </option>
        ))}
      </Select>
      <Changed>
        {t.status.changed} {relativeTime(control.current.statusChangedAt)}
      </Changed>
      <HistoryButton type="button" aria-expanded={control.history !== null} onClick={control.toggleHistory}>
        {t.status.history}
      </HistoryButton>
      {control.history && (
        <HistoryList aria-label={t.status.historyLabel}>
          {control.history.length === 0 && <li>{t.status.noHistory}</li>}
          {control.history.map((entry) => (
            <li key={entry.id}>
              {entryText(entry)}
              <HistoryMeta>
                {entry.actor} · {relativeTime(entry.createdAt)}
              </HistoryMeta>
            </li>
          ))}
        </HistoryList>
      )}
      {control.error && <ErrorText role="alert">{control.error}</ErrorText>}
      {control.toast && <Toast role="status">{control.toast}</Toast>}
    </Wrapper>
  );
}
