import { t } from "../../I18n";
import { BarButton } from "../document_view/styledComponents";
import { Menu, MenuItem, Status, Wrapper } from "./styledComponents";
import { useExportMenu } from "./useExportMenu";

type Props = { markdown: string; title: string };

export default function ExportMenu({ markdown, title }: Props) {
  const menu = useExportMenu(markdown, title);
  return (
    <Wrapper>
      {menu.status && <Status role="status">{menu.status}</Status>}
      <BarButton aria-haspopup="menu" aria-expanded={menu.open} onClick={menu.toggle}>
        {t.export.button}
      </BarButton>
      {menu.open && (
        <Menu role="menu">
          <MenuItem role="menuitem" onClick={menu.markdown}>{t.export.markdown}</MenuItem>
          <MenuItem role="menuitem" onClick={menu.text}>{t.export.text}</MenuItem>
          <MenuItem role="menuitem" onClick={menu.pdf}>{t.export.pdf}</MenuItem>
          <MenuItem role="menuitem" onClick={menu.richCopy}>{t.export.richCopy}</MenuItem>
          <MenuItem role="menuitem" onClick={menu.wikiCopy}>{t.export.wikiCopy}</MenuItem>
        </Menu>
      )}
    </Wrapper>
  );
}
