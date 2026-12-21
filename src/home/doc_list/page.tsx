import AppShell from "../../components/app_shell/page";
import MarkdownView from "../../components/markdown_view/page";
import { t } from "../../I18n";
import {
  AppTitle, DocLink, Draft, ErrorText, Form, Meta, SectionHeading, SubmitButton, Tagline, TopicInput, Wrapper,
} from "./styledComponents";
import { useDocList } from "./useDocList";

export default function DocList() {
  const list = useDocList();
  const generating = list.draft !== null;

  return (
    <AppShell>
      <Wrapper>
        <AppTitle>{t.appName}</AppTitle>
        <Tagline>{t.home.tagline}</Tagline>
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            list.startTopic();
          }}
        >
          <TopicInput
            aria-label={t.home.newTopicLabel}
            placeholder={t.home.newTopicPlaceholder}
            value={list.topic}
            onChange={(e) => list.setTopic(e.target.value)}
            disabled={generating}
          />
          <SubmitButton type="submit" disabled={generating || !list.topic.trim()}>
            {t.home.newTopicSubmit}
          </SubmitButton>
        </Form>
        {list.error && <ErrorText role="alert">{list.error}</ErrorText>}
        {generating && (
          <Draft aria-busy="true">
            <Meta>{t.home.generating}</Meta>
            <MarkdownView markdown={list.draft ?? ""} />
          </Draft>
        )}
        <SectionHeading>{t.home.docsHeading}</SectionHeading>
        {list.docs.length === 0 && <Meta>{t.home.empty}</Meta>}
        {list.docs.map((d) => (
          <DocLink key={d.id} href={`#/doc/${d.id}`}>
            <span>{d.title}</span>
            <Meta>{new Date(d.updatedAt).toLocaleString()}</Meta>
          </DocLink>
        ))}
      </Wrapper>
    </AppShell>
  );
}
