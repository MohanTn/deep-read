import { useEffect, useState } from "react";
import { t } from "../../I18n";
import { api, type AskBody, type DocSummary, type TemplateSummary } from "../../lib/api";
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

  useEffect(() => {
    api.listDocs().then(setDocs, (e: Error) => setError(e.message));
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

  return {
    docs: docs.map((d) => ({ ...d, templateName: nameOf(d.template), updated: formatUpdated(d.updatedAt) })),
    templates,
    template,
    setTemplate,
    topic,
    setTopic,
    draft,
    error,
    startTopic,
    open: (id: string) => navigate({ name: "doc", id }),
  };
}
