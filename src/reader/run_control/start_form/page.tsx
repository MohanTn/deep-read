import { Button } from "../../../components/app_shell/styledComponents";
import { t } from "../../../I18n";
import type { Run, RunRequest, RunSetup } from "../../../lib/api";
import { Actions, Box, CommandsInput, ErrorText, Field, Hint, PathInput, Select, Title } from "./styledComponents";
import { useStartForm, WHOLE } from "./useStartForm";

type Props = {
  setup: RunSetup;
  runs: Run[];
  /** False for multi-repo PRDs, where a run always covers one ticket. */
  wholeAllowed: boolean;
  onStart: (input: Omit<RunRequest, "updatedAt">) => Promise<void>;
  onClose: () => void;
};

/** Confirms what a run implements, in which repo, and which commands it may use. */
export default function StartForm({ setup, runs, wholeAllowed, onStart, onClose }: Props) {
  const form = useStartForm(setup, runs, onStart);
  return (
    <Box
      aria-label={t.runs.form.title}
      onSubmit={(e) => {
        e.preventDefault();
        void form.start();
      }}
    >
      <Title>{t.runs.form.title}</Title>
      <Field>
        {t.runs.form.ticket}
        <Select value={form.ticketId} onChange={(e) => form.pickTicket(e.target.value)}>
          {setup.tickets.map(({ id, name }) => (
            <option key={id} value={id}>
              {t.runs.ticketOption(id, name)}
            </option>
          ))}
          {wholeAllowed && <option value={WHOLE}>{t.runs.whole}</option>}
        </Select>
      </Field>
      <Field>
        {t.runs.form.repo}
        <PathInput value={form.repoPath} placeholder={t.runs.form.repoPlaceholder} spellCheck={false} onChange={(e) => form.setRepoPath(e.target.value)} />
      </Field>
      <Field>
        {t.runs.form.commands}
        <CommandsInput
          rows={3}
          value={form.commands}
          placeholder={t.runs.form.commandsPlaceholder}
          spellCheck={false}
          onChange={(e) => form.setCommands(e.target.value)}
        />
      </Field>
      <Hint>{t.runs.form.commandsHint}</Hint>
      <Hint>{t.runs.form.worktreeHint}</Hint>
      {form.error && <ErrorText role="alert">{form.error}</ErrorText>}
      <Actions>
        <Button $size="small" $primary type="submit" disabled={form.starting || !form.repoPath.trim()}>
          {form.starting ? t.runs.form.starting : t.runs.form.start}
        </Button>
        <Button $size="small" onClick={onClose}>
          {t.runs.form.cancel}
        </Button>
      </Actions>
    </Box>
  );
}
