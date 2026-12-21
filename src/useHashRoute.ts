import { useSyncExternalStore } from "react";

export type Route = { name: "home" } | { name: "doc"; id: string };

export function parseHash(hash: string): Route {
  const match = hash.match(/^#\/doc\/([\w-]+)/);
  return match ? { name: "doc", id: match[1] } : { name: "home" };
}

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function navigate(route: Route) {
  window.location.hash = route.name === "doc" ? `#/doc/${route.id}` : "#/";
}

export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseHash(hash);
}
