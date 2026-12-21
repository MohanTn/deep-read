import { useEffect, useId, useState } from "react";
import mermaid from "mermaid";
import type { ThemeMode } from "../../theme";

let initializedFor: ThemeMode | null = null;

function ensureInit(mode: ThemeMode) {
  if (initializedFor === mode) return;
  mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: mode === "dark" ? "dark" : "default" });
  initializedFor = mode;
}

type State = { svg: string; error: string };

export function useMermaidDiagram(code: string, mode: ThemeMode): State {
  const id = `mmd-${useId().replace(/\W/g, "")}`;
  const [state, setState] = useState<State>({ svg: "", error: "" });

  useEffect(() => {
    let cancelled = false;
    // Short debounce so a diagram that is still streaming in is not re-rendered on every chunk.
    const timer = setTimeout(async () => {
      ensureInit(mode);
      try {
        const { svg } = await mermaid.render(id, code);
        if (!cancelled) setState({ svg, error: "" });
      } catch (err) {
        if (!cancelled) setState({ svg: "", error: err instanceof Error ? err.message : String(err) });
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, id, mode]);

  return state;
}
