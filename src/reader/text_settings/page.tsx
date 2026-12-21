import { t } from "../../I18n";
import { FontSelect, Level, Wrapper, ZoomButton } from "./styledComponents";
import { READER_FONTS, type ReaderFont, type useTextSettings } from "./useTextSettings";

type Props = { settings: ReturnType<typeof useTextSettings> };

/** A− 100% A+ and the font menu, for the reading column only. Clicking the percentage resets it. */
export default function TextSettings({ settings }: Props) {
  return (
    <Wrapper role="group" aria-label={t.textSettings.label}>
      <ZoomButton aria-label={t.textSettings.zoomOut} title={t.textSettings.zoomOut} onClick={settings.zoomOut} disabled={!settings.canZoomOut}>
        {t.textSettings.zoomOutGlyph}
      </ZoomButton>
      <Level type="button" aria-label={t.textSettings.reset} title={t.textSettings.reset} onClick={settings.reset}>
        {Math.round(settings.scale * 100)}%
      </Level>
      <ZoomButton aria-label={t.textSettings.zoomIn} title={t.textSettings.zoomIn} onClick={settings.zoomIn} disabled={!settings.canZoomIn}>
        {t.textSettings.zoomInGlyph}
      </ZoomButton>
      <FontSelect
        aria-label={t.textSettings.font}
        title={t.textSettings.font}
        value={settings.font}
        onChange={(e) => settings.setFont(e.target.value as ReaderFont)}
      >
        {READER_FONTS.map((f) => (
          <option key={f} value={f}>
            {t.textSettings.fonts[f]}
          </option>
        ))}
      </FontSelect>
    </Wrapper>
  );
}
