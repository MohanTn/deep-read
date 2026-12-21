import {
  EmptyText, LinkButton, SectionBody, SectionHeader, SectionTitle, SideSection,
} from "../../components/app_shell/styledComponents";
import { t } from "../../I18n";
import type { Heading } from "../../lib/sections";
import { Item, Jump, List, Toggle, ToggleSpacer } from "./styledComponents";
import { useOutline } from "./useOutline";

/** Deeper headings are left out so the mini map stays scannable. */
const MAX_DEPTH = 4;

type Props = {
  headings: Heading[];
  collapsed: ReadonlySet<string>;
  /** Headings inside a collapsed section, hidden from the map as they are from the page. */
  hidden: ReadonlySet<number>;
  onToggle: (key: string) => void;
  onJump: (heading: Heading) => void;
  onCollapseAll: () => void;
  onExpandAll: () => void;
};

/** Sidebar Outline section: fold arrows, click to jump, the current section in the accent color. */
export default function Outline({ headings, collapsed, hidden, onToggle, onJump, onCollapseAll, onExpandAll }: Props) {
  const { active } = useOutline(headings);
  const shown = headings.filter((h) => h.depth <= MAX_DEPTH && !hidden.has(h.index));
  const top = Math.min(...shown.map((h) => h.depth));
  const anyCollapsed = collapsed.size > 0;

  return (
    <SideSection $grow>
      <SectionHeader>
        <SectionTitle>{t.outline.heading}</SectionTitle>
        <LinkButton onClick={anyCollapsed ? onExpandAll : onCollapseAll} disabled={headings.length === 0}>
          {anyCollapsed ? t.outline.expandAll : t.outline.collapseAll}
        </LinkButton>
      </SectionHeader>
      <SectionBody>
        {shown.length === 0 ? (
          <EmptyText>{t.outline.empty}</EmptyText>
        ) : (
          <nav aria-label={t.outline.navLabel}>
            <List>
              {shown.map((h) => {
                const isCollapsed = collapsed.has(h.key);
                return (
                  <Item key={`${h.index}:${h.key}`} $depth={h.depth - top + 1}>
                    {h.end > h.index ? (
                      <Toggle
                        aria-label={`${isCollapsed ? t.outline.expand : t.outline.collapse}: ${h.text}`}
                        aria-expanded={!isCollapsed}
                        onClick={() => onToggle(h.key)}
                      >
                        {isCollapsed ? "▸" : "▾"}
                      </Toggle>
                    ) : (
                      <ToggleSpacer />
                    )}
                    <Jump
                      title={h.text}
                      $active={h.index === active}
                      aria-current={h.index === active ? "location" : undefined}
                      onClick={() => onJump(h)}
                    >
                      {h.text}
                    </Jump>
                  </Item>
                );
              })}
            </List>
          </nav>
        )}
      </SectionBody>
    </SideSection>
  );
}
