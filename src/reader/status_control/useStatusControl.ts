import { useEffect, useState } from "react";
import { t } from "../../I18n";
import { api, type Doc, type DocStatus, type Status, type StatusChange } from "../../lib/api";

const TOAST_MS = 3000;

export function useStatusControl(docId: string, onDocChanged: (doc: Doc) => void) {
  const [current, setCurrent] = useState<DocStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState<StatusChange[] | null>(null);

  useEffect(() => {
    // Fails when status tracking is switched off, and the control stays hidden.
    api.getStatus(docId).then(setCurrent, () => setCurrent(null));
  }, [docId]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadHistory = () => api.statusHistory(docId).then((r) => setHistory(r.history), (e: Error) => setError(e.message));

  const change = async (status: Status) => {
    if (!current || status === current.status) return;
    const previous = current;
    setSaving(true);
    setError("");
    setToast("");
    setCurrent({ ...previous, status });
    try {
      setCurrent(await api.setStatus(docId, status, previous.status));
      setToast(t.status.saved(t.status.labels[status]));
    } catch (e) {
      setError(`${t.status.failed} ${e instanceof Error ? e.message : String(e)}`);
      // Another tab may have changed it, so ask what it is now.
      setCurrent(await api.getStatus(docId).catch(() => previous));
      return;
    } finally {
      setSaving(false);
    }
    if (history) void loadHistory();
    // The header row in the text changed with it. If this fails the next load shows it.
    api.getDoc(docId).then(onDocChanged, () => {});
  };

  return {
    current,
    saving,
    toast,
    error,
    history,
    change,
    toggleHistory: () => (history ? setHistory(null) : void loadHistory()),
    closeHistory: () => setHistory(null),
  };
}
