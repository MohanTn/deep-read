import { useEffect, useState } from "react";
import { api, type DocSummary, type Health } from "../../lib/api";

const RECENT_LIMIT = 10;

export function useAppShell(currentDocId?: string) {
  const [recent, setRecent] = useState<DocSummary[]>([]);
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    api.health().then(setHealth, () => setHealth(null));
  }, []);

  // Refetch on navigation so a document created or renamed elsewhere shows up.
  useEffect(() => {
    api.listDocs().then((docs) => setRecent(docs.slice(0, RECENT_LIMIT)), () => setRecent([]));
  }, [currentDocId]);

  return { recent, health };
}
