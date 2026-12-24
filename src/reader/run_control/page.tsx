import { Button } from "../../components/app_shell/styledComponents";
import { t } from "../../I18n";
import type { Doc } from "../../lib/api";
import RunDetails from "./run_details/page";
import StartForm from "./start_form/page";
import { Wrapper } from "./styledComponents";
import { useRunControl } from "./useRunControl";

type Props = { doc: Doc };

/** Implements an approved PRD with Claude Code, and shows what its runs do and did. */
export default function RunControl({ doc }: Props) {
  const control = useRunControl(doc);
  const { setup, run } = control;
  if (!setup) return null;

  return (
    <Wrapper ref={control.wrapperRef}>
      <Button
        $size="small"
        disabled={!setup.canStart}
        title={setup.reason ?? t.runs.implementTitle}
        aria-expanded={control.open === "form"}
        onClick={() => control.toggle("form")}
      >
        {t.runs.implement}
      </Button>
      {run && (
        <Button $size="small" aria-expanded={control.open === "runs"} onClick={() => control.toggle("runs")}>
          {t.runs.button(t.runs.states[run.state])}
        </Button>
      )}
      {control.open === "form" && setup.canStart && (
        <StartForm setup={setup} runs={control.runs} wholeAllowed={doc.template !== "prd-multi-repo"} onStart={control.start} onClose={control.close} />
      )}
      {control.open === "runs" && run && (
        <RunDetails
          key={run.id}
          run={run}
          runs={control.runs}
          lines={control.lines}
          canReply={!control.runs.some((r) => r.state === "running")}
          onSelect={control.select}
          onStop={control.stop}
          onReply={control.reply}
          onClose={control.close}
        />
      )}
    </Wrapper>
  );
}
