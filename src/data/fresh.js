import { SYNC_ENABLED } from "./remote.js";

export const startFresh = (win) => {
  const mode = new URLSearchParams(win.location.search).get("try");
  if (!mode) return false;
  const temp = win.sessionStorage;
  if (mode === "new") {
    temp.clear();
    win.history.replaceState(null, "", `${win.location.pathname}?try=1`);
  }
  Object.defineProperty(win, "localStorage", { value: temp, configurable: true });
  return win.localStorage === temp;
};

export const FRESH = !SYNC_ENABLED && typeof window !== "undefined" && startFresh(window);
