import type { ReactNode } from "react";
import { t } from "../../I18n";
import { navigate } from "../../useHashRoute";
import { useThemeMode } from "../../useThemeMode";
import ResizeHandle from "../resize_handle/page";
import {
  Brand, Button, ChatColumn, ChatHead, Count, EmptyText, Handle, Header, HeaderLeft, InfoList, Item, ItemList, ItemMeta, ItemName,
  LinkButton, Logo, Main, SectionBody, SectionHeader, SectionTitle, Shell, SideSection, Sidebar, Spacer,
} from "./styledComponents";
import { useAppShell } from "./useAppShell";
import { LEFT, RIGHT, usePanelLayout } from "./usePanelLayout";

type Props = {
  /** Highlights the open document in the Documents list. */
  currentDocId?: string;
  /** Header content after the New button, such as the document title and its template chip. */
  title: ReactNode;
  /** Header buttons right of the spacer, before the Chat and theme toggles. */
  actions?: ReactNode;
  /** Marks New… as the current page, on the home page. */
  newActive?: boolean;
  /** Page-specific sidebar sections, between Documents and Agent. */
  tools?: ReactNode;
  /** Docked chat content (tabs and threads). No chat column and no Chat toggle when absent. */
  chat?: ReactNode;
  /** A new key shows a hidden chat again, so a new Ask always shows its answer. */
  chatKey?: string;
  children: ReactNode;
};

/** Header margin plus the gap, taken off the sidebar width so the title starts where the page starts. */
const HEADER_INSET = 8;

export default function AppShell({ currentDocId, title, actions, newActive, tools, chat, chatKey, children }: Props) {
  const shell = useAppShell(currentDocId);
  const theme = useThemeMode();
  const { left, right } = usePanelLayout(chat ? chatKey ?? "chat" : undefined);
  const health = shell.health;
  const showChat = !!chat && !right.collapsed;
  const columns = [
    `${left.collapsed ? 0 : left.width}px`,
    left.collapsed ? "0px" : "4px",
    "minmax(0, 1fr)",
    showChat ? "4px" : "0px",
    `${showChat ? right.width : 0}px`,
  ].join(" ");

  return (
    <Shell $columns={columns}>
      <Header>
        <HeaderLeft $width={left.collapsed ? 0 : left.width - HEADER_INSET}>
          <Button
            $size="glyph"
            onClick={left.toggle}
            title={left.collapsed ? t.header.showSidebar : t.header.hideSidebar}
            aria-label={left.collapsed ? t.header.showSidebar : t.header.hideSidebar}
            aria-expanded={!left.collapsed}
          >
            {left.collapsed ? "▶" : "◀"}
          </Button>
          <Brand href="#/">
            <Logo aria-hidden="true">{t.logo}</Logo>
            {t.appName}
          </Brand>
        </HeaderLeft>
        <Button $active={newActive} onClick={() => navigate({ name: "home" })} title={t.header.newDocTitle}>
          {t.header.newDoc}
        </Button>
        {title}
        <Spacer />
        {actions}
        {chat && (
          <Button $size="small" $active={!right.collapsed} onClick={right.toggle} title={right.collapsed ? t.header.showChat : t.header.hideChat}>
            {t.header.chat}
          </Button>
        )}
        <Button
          $size="glyph"
          onClick={theme.toggle}
          title={theme.mode === "dark" ? t.header.toLight : t.header.toDark}
          aria-label={theme.mode === "dark" ? t.header.toLight : t.header.toDark}
        >
          {theme.mode === "dark" ? "☾" : "☀"}
        </Button>
      </Header>

      {!left.collapsed && (
        <>
          <Sidebar aria-label={t.panel.label}>
            <SideSection>
              <SectionHeader>
                <SectionTitle>{t.panel.documents}</SectionTitle>
                <Count>{shell.total}</Count>
              </SectionHeader>
              <SectionBody>
                {shell.recent.length === 0 ? (
                  <EmptyText>{t.panel.noDocs}</EmptyText>
                ) : (
                  <ItemList>
                    {shell.recent.map((d) => {
                      const selected = d.id === currentDocId;
                      return (
                        <li key={d.id}>
                          <Item href={`#/doc/${d.id}`} title={d.title} $selected={selected} aria-current={selected ? "page" : undefined}>
                            <ItemName>{d.title}</ItemName>
                            {d.tag && <ItemMeta $selected={selected}>{d.tag}</ItemMeta>}
                          </Item>
                        </li>
                      );
                    })}
                  </ItemList>
                )}
              </SectionBody>
            </SideSection>
            {tools}
            <SideSection>
              <SectionHeader>
                <SectionTitle>{t.panel.agentHeading}</SectionTitle>
              </SectionHeader>
              <SectionBody>
                {health ? (
                  <InfoList>
                    <dt>{t.panel.agent}</dt>
                    <dd>{health.agent}</dd>
                    <dt>{t.panel.model}</dt>
                    <dd>{health.model || t.panel.defaultModel}</dd>
                    {health.version && (
                      <>
                        <dt>{t.panel.version}</dt>
                        <dd>{health.version}</dd>
                      </>
                    )}
                  </InfoList>
                ) : (
                  <EmptyText>{t.panel.offline}</EmptyText>
                )}
              </SectionBody>
            </SideSection>
          </Sidebar>
          <Handle $column={2}>
            <ResizeHandle side="left" width={left.width} min={LEFT.min} max={left.max} label={t.layout.resizeLeft} onResize={left.resize} onToggle={left.toggle} />
          </Handle>
        </>
      )}

      <Main>{children}</Main>

      {chat && (
        <>
          {showChat && (
            <Handle $column={4}>
              <ResizeHandle side="right" width={right.width} min={RIGHT.min} max={right.max} label={t.layout.resizeRight} onResize={right.resize} onToggle={right.toggle} />
            </Handle>
          )}
          {/* Hidden, not unmounted, so an answer that is still streaming keeps going. */}
          <ChatColumn aria-label={t.chat.label} hidden={!showChat}>
            <ChatHead>
              {t.chat.label}
              <LinkButton onClick={right.toggle} title={t.header.hideChat}>
                {t.chat.hide}
              </LinkButton>
            </ChatHead>
            {chat}
          </ChatColumn>
        </>
      )}
    </Shell>
  );
}
