/** Local diagnostics for development. Never sent anywhere and never carries document text. */
export function track(name: string, detail: Record<string, unknown>) {
  window.dispatchEvent(new CustomEvent(`deep-read:${name}`, { detail }));
}
