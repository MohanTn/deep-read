import { useEffect, useState } from "react";
import { api, type DocSummary, type Health, type TemplateSummary } from "../../lib/api";

const RECENT_LIMIT = 10;

/** Sidebar data: recent documents with their template tags, and the agent the server runs. */
export function useAppShell(currentDocId?: string) {
  const [docs, setDocs] = useState<DocSummary[]>([]);
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    api.health().then(setHealth, () => setHealth(null));
    api.listTemplates().then(setTemplates, () => setTemplates([]));
  }, []);

  useEffect(() => {
    api.listDocs().then(setDocs, () => setDocs([]));
  }, [currentDocId]);

  const shortOf = (id?: string) => templates.find((t) => t.id === id)?.short ?? "";

  return {
    recent: docs.slice(0, RECENT_LIMIT).map((d) => ({ ...d, tag: shortOf(d.template) })),
    total: docs.length,
    health,
  };
}
