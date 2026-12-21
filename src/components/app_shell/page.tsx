import type { ReactNode } from "react";
import { t } from "../../I18n";
import { useThemeMode } from "../../useThemeMode";
import Icon from "../icon/page";
import {
  AgentBadge, Brand, BrandRow, InfoList, Logo, Main, Panel, PanelHeading, PanelSection, PanelText, Pill, RecentLink, RecentList,
  RecentTitle, Shell, SidePanel, Spacer, Switch,
} from "./styledComponents";
import ResizeHandle from "../resize_handle/page";
import { useAppShell } from "./useAppShell";
import { LEFT, RIGHT, usePanelLayout } from "./usePanelLayout";

type Props = {
  /** Highlights the open document in the recent list. */
  currentDocId?: string;
  /** Page-specific panel sections, shown below the recent list (the outline can be long). */
  tools?: ReactNode;
  /** Docked right panel content (Ask, Simplify, Deep research). No right column when absent. */
  side?: ReactNode;
  /** Identifies what the right panel shows, so a new run re-opens a collapsed panel. */
  sideKey?: string;
  children: ReactNode;
};

export default function AppShell({ currentDocId, tools, side, sideKey, children }: Props) {
  const shell = useAppShell(currentDocId);
  const theme = useThemeMode();
  const layout = usePanelLayout(side ? sideKey ?? "side" : undefined);
  const health = shell.health;
  const { left, right } = layout;
  const columns = [
    `${left.collapsed ? 0 : left.width}px`,
    "10px",
    "minmax(0, 1fr)",
    ...(side ? ["10px", `${right.collapsed ? 0 : right.width}px`] : []),
  ].join(" ");

  return (
    <Shell $columns={columns}>
      <Panel aria-label={t.panel.label} inert={left.collapsed}>
        <BrandRow>
          <Brand href="#/">
            <Logo>
              <Icon name="bookOpen" size={18} />
            </Logo>
            {t.appName}
          </Brand>
          {health?.version && (
            <Pill>
              {t.panel.version}
              {health.version}
            </Pill>
          )}
          <Spacer />
          <Switch
            type="button"
            role="switch"
            aria-checked={theme.mode === "dark"}
            aria-label={t.panel.darkMode}
            title={t.panel.darkMode}
            onClick={theme.toggle}
          />
        </BrandRow>
        <PanelSection>
          <PanelHeading>
            <Icon name="bot" />
            {t.panel.agentHeading}
            <Spacer />
            <Pill $tone={health ? "success" : "muted"}>{health ? t.panel.active : t.panel.offline}</Pill>
          </PanelHeading>
          {health ? (
            <InfoList>
              <dt>{t.panel.agent}</dt>
              <dd>
                <AgentBadge aria-hidden="true">{t.panel.agentBadge}</AgentBadge>
                {health.agent}
              </dd>
              <dt>{t.panel.model}</dt>
              <dd>{health.model || t.panel.defaultModel}</dd>
            </InfoList>
          ) : (
            <PanelText>{t.panel.unknown}</PanelText>
          )}
        </PanelSection>
        {tools}
        <PanelSection>
          <PanelHeading>
            <Icon name="folder" />
            {t.panel.recent}
          </PanelHeading>
          {shell.recent.length === 0 ? (
            <PanelText>{t.panel.noRecent}</PanelText>
          ) : (
            <RecentList>
              {shell.recent.map((d) => (
                <li key={d.id}>
                  <RecentLink
                    href={`#/doc/${d.id}`}
                    title={d.title}
                    aria-current={d.id === currentDocId ? "page" : undefined}
                  >
                    <Icon name="file" size={15} />
                    <RecentTitle>{d.title}</RecentTitle>
                  </RecentLink>
                </li>
              ))}
            </RecentList>
          )}
        </PanelSection>
      </Panel>
      <ResizeHandle
        side="left"
        width={left.width}
        min={LEFT.min}
        max={LEFT.max}
        collapsed={left.collapsed}
        resizeLabel={t.layout.resizeLeft}
        toggleLabel={left.collapsed ? t.layout.expandLeft : t.layout.collapseLeft}
        onResize={left.resize}
        onToggle={left.toggle}
      />
      <Main>{children}</Main>
      {side && (
        <>
          <ResizeHandle
            side="right"
            width={right.width}
            min={RIGHT.min}
            max={RIGHT.max}
            collapsed={right.collapsed}
            resizeLabel={t.layout.resizeRight}
            toggleLabel={right.collapsed ? t.layout.expandRight : t.layout.collapseRight}
            onResize={right.resize}
            onToggle={right.toggle}
          />
          <SidePanel aria-label={t.layout.sideLabel} inert={right.collapsed}>
            {side}
          </SidePanel>
        </>
      )}
    </Shell>
  );
}
