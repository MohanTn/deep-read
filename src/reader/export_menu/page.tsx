import { Button } from "../../components/app_shell/styledComponents";
import { t } from "../../I18n";
import type { Doc } from "../../lib/api";
import SaveAs from "../save_as/page";
import { Divider, Menu, MenuItem, Status, Wrapper } from "./styledComponents";
import { useExportMenu } from "./useExportMenu";

type Props = { doc: Doc; onSaved: (doc: Doc) => void };

export default function ExportMenu({ doc, onSaved }: Props) {
  const menu = useExportMenu(doc.markdown, doc.title);
  return (
    <Wrapper ref={menu.wrapperRef}>
      {menu.status && <Status role="status">{menu.status}</Status>}
      <Button $size="small" aria-haspopup="menu" aria-expanded={menu.menuOpen} onClick={menu.toggle}>
        {t.export.button}
      </Button>
      {menu.menuOpen && (
        <Menu role="menu">
          <MenuItem role="menuitem" onClick={menu.markdown}>{t.export.markdown}</MenuItem>
          <MenuItem role="menuitem" onClick={menu.text}>{t.export.text}</MenuItem>
          <MenuItem role="menuitem" onClick={menu.pdf}>{t.export.pdf}</MenuItem>
          <Divider />
          <MenuItem role="menuitem" onClick={menu.richCopy}>{t.export.richCopy}</MenuItem>
          <MenuItem role="menuitem" onClick={menu.wikiCopy}>{t.export.wikiCopy}</MenuItem>
          <Divider />
          <MenuItem role="menuitem" onClick={menu.saveAs}>{t.export.saveAs}</MenuItem>
        </Menu>
      )}
      {menu.saveAsOpen && <SaveAs doc={doc} onSaved={onSaved} onClose={menu.close} />}
    </Wrapper>
  );
}
