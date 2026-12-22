import { useEffect, useRef, useState } from "react";
import { t } from "../../I18n";
import { api, STATUSES, type AskBody, type DocSummary, type Status, type TemplateSummary } from "../../lib/api";
import { track } from "../../lib/track";
import { navigate } from "../../useHashRoute";

const DAY = 24 * 60 * 60 * 1000;

/** "Today 14:02", "Yesterday" or "Dec 18", as in the recent documents table. */
export function formatUpdated(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (date.getTime() >= startOfToday) {
    return `${t.home.today} ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false })}`;
  }
  if (date.getTime() >= startOfToday - DAY) return t.home.yesterday;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function useDocList() {
  const [docs, setDocs] = useState<DocSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [chosen, setTemplate] = useState("");
  const [topic, setTopic] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");

  /** Status by document id. Null when status tracking is off, which hides badges and the filter. */
  const [statuses, setStatuses] = useState<ReadonlyMap<string, Status> | null>(null);
  const [filter, setFilter] = useState<readonly Status[]>([]);
  const mountedAt = useRef(performance.now());
  const filteredAt = useRef<number | null>(null);

  useEffect(() => {
    api.listDocs().then(setDocs, (e: Error) => setError(e.message));
    api.listStatuses().then((list) => setStatuses(new Map(list.map((s) => [s.path, s.status]))), () => setStatuses(null));
    // Without templates the topic is written free-form.
    api.listTemplates().then(setTemplates, () => setTemplates([]));
  }, []);

  const template = templates.find((tpl) => tpl.id === chosen) ?? templates[0];
  const nameOf = (id?: string) => templates.find((tpl) => tpl.id === id)?.name ?? t.home.noTemplate;

  const startTopic = async () => {
    const question = topic.trim();
    if (!question || draft !== null) return;
    setError("");
    setDraft("");
    try {
      const body: AskBody = template ? { mode: "start", question, template: template.id } : { mode: "start", question };
      const markdown = await api.ask(body, setDraft);
      const doc = await api.createDoc(markdown, undefined, template?.id);
      navigate({ name: "doc", id: doc.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setDraft(null);
    }
  };

  const statusOf = (id: string): Status => statuses?.get(id) ?? "draft";
  const matching = (wanted: readonly Status[]) => docs.filter((d) => !wanted.length || wanted.includes(statusOf(d.id)));
  const countsNow = () => Object.fromEntries(STATUSES.map((s) => [s, matching([s]).length])) as Record<Status, number>;
  const counts = countsNow();

  useEffect(() => {
    if (!statuses || !docs.length) return;
    track("document_list_rendered", {
      documentCount: docs.length,
      counts: countsNow(),
      filterApplied: filter.length > 0,
      renderMs: Math.round(performance.now() - mountedAt.current),
    });
    // Once per loaded list. Filter changes have their own event.
  }, [statuses, docs]);

  const toggleFilter = (status: Status) => {
    const next = filter.includes(status) ? filter.filter((s) => s !== status) : [...filter, status];
    setFilter(next);
    filteredAt.current = next.length ? performance.now() : null;
    track("document_status_filter_applied", { statuses: next, resultCount: matching(next).length });
  };

  const open = (id: string) => {
    if (filteredAt.current !== null) {
      track("document_status_filter_applied", {
        statuses: filter,
        resultCount: matching(filter).length,
        timeToFirstOpenMs: Math.round(performance.now() - filteredAt.current),
      });
    }
    navigate({ name: "doc", id });
  };

  return {
    docs: matching(filter).map((d) => ({ ...d, templateName: nameOf(d.template), updated: formatUpdated(d.updatedAt), status: statusOf(d.id) })),
    total: docs.length,
    showStatus: statuses !== null,
    filter,
    counts,
    toggleFilter,
    templates,
    template,
    setTemplate,
    topic,
    setTopic,
    draft,
    error,
    startTopic,
    open,
  };
}
