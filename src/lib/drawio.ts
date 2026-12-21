/** URL of the hosted diagrams.net viewer for a raw draw.io XML document. */
export function drawioViewerUrl(xml: string): string {
  return `https://viewer.diagrams.net/?lightbox=0&nav=1&toolbar=zoom#R${encodeURIComponent(xml.trim())}`;
}
