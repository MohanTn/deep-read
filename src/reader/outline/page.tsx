import { PanelHeading, PanelSection, PanelText } from "../../components/app_shell/styledComponents";
import Icon from "../../components/icon/page";
import { t } from "../../I18n";
import type { Heading } from "../../lib/sections";
import { HeaderRow, IconButton, Item, Jump, List, Toggle, ToggleSpacer } from "./styledComponents";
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

export default function Outline({ headings, collapsed, hidden, onToggle, onJump, onCollapseAll, onExpandAll }: Props) {
  const { active } = useOutline(headings);
  const shown = headings.filter((h) => h.depth <= MAX_DEPTH && !hidden.has(h.index));
  const top = Math.min(...shown.map((h) => h.depth));

  return (
    <PanelSection>
      <HeaderRow>
        <PanelHeading>
          <Icon name="list" />
          {t.outline.heading}
        </PanelHeading>
        <IconButton
          type="button"
          aria-label={t.outline.collapseAll}
          title={t.outline.collapseAll}
          onClick={onCollapseAll}
          disabled={headings.length === 0}
        >
          <Icon name="minus" size={14} />
        </IconButton>
        <IconButton
          type="button"
          aria-label={t.outline.expandAll}
          title={t.outline.expandAll}
          onClick={onExpandAll}
          disabled={collapsed.size === 0}
        >
          <Icon name="plus" size={14} />
        </IconButton>
      </HeaderRow>
      {shown.length === 0 ? (
        <PanelText>{t.outline.empty}</PanelText>
      ) : (
        <nav aria-label={t.outline.navLabel}>
          <List>
            {shown.map((h) => {
              const isCollapsed = collapsed.has(h.key);
              return (
                <Item key={`${h.index}:${h.key}`} $depth={h.depth - top + 1}>
                  {h.end > h.index ? (
                    <Toggle
                      type="button"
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
                    type="button"
                    title={h.text}
                    $active={h.index === active}
                    $depth={h.depth}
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
    </PanelSection>
  );
}
