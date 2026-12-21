import { useState } from "react";
import { t } from "../../I18n";
import { downloadFile, slugify } from "../../lib/download";
import { toHtml, toJiraWiki, toPlainText } from "../../lib/exporters";

export function useExportMenu(markdown: string, title: string) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const name = slugify(title);

  const finish = (message = "") => {
    setOpen(false);
    setStatus(message);
    if (message) setTimeout(() => setStatus(""), 2500);
  };

  const copy = async (data: Record<string, string>) => {
    try {
      const items = Object.fromEntries(Object.entries(data).map(([type, text]) => [type, new Blob([text], { type })]));
      await navigator.clipboard.write([new ClipboardItem(items)]);
      finish(t.export.copied);
    } catch {
      finish(t.export.copyFailed);
    }
  };

  return {
    open,
    status,
    toggle: () => setOpen((v) => !v),
    markdown: () => {
      downloadFile(`${name}.md`, markdown, "text/markdown");
      finish();
    },
    text: () => {
      downloadFile(`${name}.txt`, toPlainText(markdown), "text/plain");
      finish();
    },
    pdf: () => {
      finish();
      // The print stylesheet hides the app chrome, "Save as PDF" in the dialog produces the file.
      setTimeout(() => window.print(), 50);
    },
    richCopy: () => copy({ "text/html": toHtml(markdown), "text/plain": markdown }),
    wikiCopy: () => copy({ "text/plain": toJiraWiki(markdown) }),
  };
}
