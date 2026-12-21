import { useEffect, useState } from "react";
import { api, type DocSummary } from "../../lib/api";
import { navigate } from "../../useHashRoute";

export function useDocList() {
  const [docs, setDocs] = useState<DocSummary[]>([]);
  const [agent, setAgent] = useState("");
  const [topic, setTopic] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.listDocs().then(setDocs, (e: Error) => setError(e.message));
    api.health().then((h) => setAgent(h.agent), () => {});
  }, []);

  const startTopic = async () => {
    const question = topic.trim();
    if (!question || draft !== null) return;
    setError("");
    setDraft("");
    try {
      const markdown = await api.ask({ mode: "start", question }, setDraft);
      const doc = await api.createDoc(markdown);
      navigate({ name: "doc", id: doc.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setDraft(null);
    }
  };

  return { docs, agent, topic, setTopic, draft, error, startTopic };
}
