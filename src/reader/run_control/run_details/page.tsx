import { Button } from "../../../components/app_shell/styledComponents";
import MarkdownView from "../../../components/markdown_view/page";
import { t } from "../../../I18n";
import type { Run, RunLine } from "../../../lib/api";
import { relativeTime } from "../../../lib/relativeTime";
import {
  Box, Code, CopyRow, ErrorText, FileList, Heading, Log, LogLine, Muted, Place, Reply, ReplyInput, Result, Select, State, Top,
} from "./styledComponents";
import { useRunDetails } from "./useRunDetails";

type Props = {
  run: Run;
  runs: Run[];
  lines: RunLine[];
  /** False while any run of the document is in progress. */
  canReply: boolean;
  onSelect: (id: string) => void;
  onStop: (id: string) => Promise<void>;
  onReply: (id: string, message: string) => Promise<void>;
  onClose: () => void;
};

const optionText = ({ ticket, state, startedAt }: Run) =>
  t.runs.details.option(ticket ?? t.runs.whole, t.runs.states[state], relativeTime(startedAt));

/** One run: its steps, its outcome, where its changes are, and ways to continue it. */
export default function RunDetails({ run, runs, lines, canReply, onSelect, onStop, onReply, onClose }: Props) {
  const details = useRunDetails(run, lines, { onStop, onReply });
  const text = t.runs.details;
  const running = run.state === "running";

  return (
    <Box role="dialog" aria-label={text.title}>
      <Top>
        <Select aria-label={text.pick} value={run.id} onChange={(e) => onSelect(e.target.value)}>
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              {optionText(r)}
            </option>
          ))}
        </Select>
        <State role="status" $state={run.state}>
          {t.runs.states[run.state]}
        </State>
        {running && (
          <Button $size="small" disabled={details.pending === "stop"} onClick={() => void details.stop()}>
            {details.pending === "stop" ? text.stopping : text.stop}
          </Button>
        )}
        <Button $size="small" onClick={onClose}>
          {text.close}
        </Button>
      </Top>
      <Heading>{text.log}</Heading>
      <Log ref={details.logRef} aria-label={text.log}>
        {lines.length === 0 && <Muted as="li">{text.noLines}</Muted>}
        {lines.map((line) => (
          <LogLine key={line.n} $kind={line.kind}>
            {line.text}
          </LogLine>
        ))}
      </Log>
      {!running && (
        <>
          {run.message && (
            <>
              <Heading>{text.message}</Heading>
              <Result>
                <MarkdownView markdown={run.message} />
              </Result>
            </>
          )}
          <Heading>{text.files(run.changedFiles.length)}</Heading>
          {run.changedFiles.length > 0 && (
            <FileList aria-label={text.files(run.changedFiles.length)}>
              {run.changedFiles.map((file) => (
                <li key={file}>{file}</li>
              ))}
            </FileList>
          )}
        </>
      )}
      <Place>
        <dt>{text.worktree}</dt>
        <dd>
          <Code>{run.worktree}</Code>
        </dd>
        <dt>{text.branch}</dt>
        <dd>
          <Code>{run.branch}</Code>
        </dd>
      </Place>
      {!running && (
        <CopyRow>
          <Button $size="small" onClick={() => void details.copy()}>
            {text.copy}
          </Button>
          {details.copied && <Muted role="status">{details.copied}</Muted>}
        </CopyRow>
      )}
      <Reply
        onSubmit={(e) => {
          e.preventDefault();
          void details.send();
        }}
      >
        <ReplyInput
          aria-label={text.reply}
          placeholder={text.replyPlaceholder}
          rows={2}
          maxLength={10000}
          value={details.reply}
          disabled={!canReply}
          onChange={(e) => details.setReply(e.target.value)}
        />
        <Button $size="small" type="submit" disabled={!canReply || details.pending !== null || !details.reply.trim()}>
          {text.send}
        </Button>
      </Reply>
      {details.error && <ErrorText role="alert">{details.error}</ErrorText>}
    </Box>
  );
}
