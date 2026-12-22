import AppShell from "../../components/app_shell/page";
import { Button, HeaderTitle } from "../../components/app_shell/styledComponents";
import MarkdownView from "../../components/markdown_view/page";
import StatusBadge from "../../components/status_badge/page";
import { t } from "../../I18n";
import { STATUSES } from "../../lib/api";
import {
  DocTable, Draft, Empty, ErrorText, FieldLabel, FilterButton, FilterCount, FilterRow, Heading, Hint, Lede, Meta, MutedCell, TemplateCard,
  TemplateName, TemplateText, Templates, TopicInput, TopicRow, Viewport, Wrapper,
} from "./styledComponents";
import { useDocList } from "./useDocList";

/** Home: pick a template, type a topic and generate, or open a recent document. */
export default function DocList() {
  const list = useDocList();
  const generating = list.draft !== null;

  return (
    <AppShell title={<HeaderTitle>{t.header.noDoc}</HeaderTitle>} newActive>
      <Viewport>
        <Wrapper>
          <Heading>{t.home.heading}</Heading>
          <Lede>{t.home.lede}</Lede>

          {list.templates.length > 0 && (
            <>
              <FieldLabel id="template-label">{t.home.templateLabel}</FieldLabel>
              <Templates role="radiogroup" aria-labelledby="template-label">
                {list.templates.map((tpl) => {
                  const selected = tpl.id === list.template?.id;
                  return (
                    <TemplateCard key={tpl.id} $selected={selected}>
                      <input
                        type="radio"
                        name="template"
                        value={tpl.id}
                        checked={selected}
                        disabled={generating}
                        onChange={() => list.setTemplate(tpl.id)}
                      />
                      <div>
                        <TemplateName>{tpl.name}</TemplateName>
                        <TemplateText $selected={selected}>{tpl.description}</TemplateText>
                      </div>
                    </TemplateCard>
                  );
                })}
              </Templates>
            </>
          )}

          <FieldLabel>{t.home.topicLabel}</FieldLabel>
          <TopicRow
            onSubmit={(e) => {
              e.preventDefault();
              list.startTopic();
            }}
          >
            <TopicInput
              aria-label={t.home.topicLabel}
              placeholder={t.home.newTopicPlaceholder}
              value={list.topic}
              onChange={(e) => list.setTopic(e.target.value)}
              disabled={generating}
            />
            <Button type="submit" $primary disabled={generating || !list.topic.trim()}>
              {t.home.generate}
            </Button>
          </TopicRow>
          <Hint>
            {t.home.hintPrefix} <code>{t.home.hintCommand}</code>
          </Hint>
          {list.error && <ErrorText role="alert">{list.error}</ErrorText>}
          {generating && (
            <Draft aria-busy="true">
              <Meta>{t.home.generating}</Meta>
              <MarkdownView markdown={list.draft ?? ""} />
            </Draft>
          )}

          <FieldLabel>{t.home.recentLabel}</FieldLabel>
          {list.showStatus && list.total > 0 && (
            <FilterRow role="group" aria-label={t.status.filter}>
              {STATUSES.map((s) => (
                <FilterButton
                  key={s}
                  type="button"
                  aria-pressed={list.filter.includes(s)}
                  $pressed={list.filter.includes(s)}
                  onClick={() => list.toggleFilter(s)}
                >
                  <StatusBadge status={s} /> {list.counts[s]}
                </FilterButton>
              ))}
              {list.filter.length > 0 && <FilterCount role="status">{t.status.shown(list.docs.length)}</FilterCount>}
            </FilterRow>
          )}
          {list.docs.length === 0 ? (
            <Empty>{list.total === 0 ? t.home.empty : t.status.noMatch}</Empty>
          ) : (
            <DocTable>
              <thead>
                <tr>
                  <th>{t.home.colTitle}</th>
                  <th>{t.home.colTemplate}</th>
                  {list.showStatus && <th>{t.status.column}</th>}
                  <th>{t.home.colUpdated}</th>
                </tr>
              </thead>
              <tbody>
                {list.docs.map((d) => (
                  <tr
                    key={d.id}
                    tabIndex={0}
                    onClick={() => list.open(d.id)}
                    onKeyDown={(e) => e.key === "Enter" && list.open(d.id)}
                  >
                    <td>{d.title}</td>
                    <MutedCell>{d.templateName}</MutedCell>
                    {list.showStatus && (
                      <td>
                        <StatusBadge status={d.status} />
                      </td>
                    )}
                    <MutedCell>{d.updated}</MutedCell>
                  </tr>
                ))}
              </tbody>
            </DocTable>
          )}
        </Wrapper>
      </Viewport>
    </AppShell>
  );
}
