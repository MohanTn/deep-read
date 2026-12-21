import { useState } from "react";
import { t } from "../../I18n";
import { api, FileExistsError, type Doc } from "../../lib/api";
import { slugify } from "../../lib/download";

type Status = { kind: "idle" } | { kind: "saving" } | { kind: "saved"; path: string } | { kind: "exists"; path: string } | { kind: "error"; message: string };

/** Writes the document to a path the user types, asking before it overwrites an existing file. */
export function useSaveAs(doc: Doc, onSaved: (doc: Doc) => void) {
  const [path, setPath] = useState(doc.filePath ?? `${t.saveAs.defaultFolder}/${slugify(doc.title)}.md`);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const save = async (overwrite = false) => {
    setStatus({ kind: "saving" });
    try {
      const saved = await api.saveAs(doc.id, path, overwrite);
      onSaved(saved);
      if (saved.filePath) setPath(saved.filePath);
      setStatus({ kind: "saved", path: saved.filePath ?? path });
    } catch (err) {
      if (err instanceof FileExistsError) setStatus({ kind: "exists", path: err.path });
      else setStatus({ kind: "error", message: err instanceof Error ? err.message : String(err) });
    }
  };

  return {
    path,
    setPath: (value: string) => {
      setPath(value);
      setStatus({ kind: "idle" });
    },
    status,
    save,
    cancelOverwrite: () => setStatus({ kind: "idle" }),
  };
}
