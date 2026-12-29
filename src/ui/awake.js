import { useEffect } from "react";

export const useAwake = (on) => {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return undefined;
    let lock = null;
    let alive = true;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const got = await navigator.wakeLock.request("screen");
        if (alive) lock = got; else got.release();
      } catch { lock = null; }
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", ask);
      if (lock) lock.release();
    };
  }, [on]);
};
