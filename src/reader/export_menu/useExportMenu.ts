import { useEffect, useRef, useState } from "react";
import { t } from "../../I18n";
import { downloadFile, slugify } from "../../lib/download";
import { toHtml, toJiraWiki, toPlainText } from "../../lib/exporters";

/** What the Export button shows below it: nothing, the format menu, or the Save as path box. */
type Open = "none" | "menu" | "saveAs";

export function useExportMenu(markdown: string, title: string) {
  const [open, setOpen] = useState<Open>("none");
  const [status, setStatus] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const name = slugify(title);

  // A click anywhere outside closes the menu or the Save as box.
  useEffect(() => {
    if (open === "none") return;
    const onDown = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen("none");
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const finish = (message = "") => {
    setOpen("none");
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
    wrapperRef,
    menuOpen: open === "menu",
    saveAsOpen: open === "saveAs",
    status,
    toggle: () => setOpen((v) => (v === "none" ? "menu" : "none")),
    close: () => setOpen("none"),
    saveAs: () => setOpen("saveAs"),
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
