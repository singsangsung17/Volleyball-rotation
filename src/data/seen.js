const KEY = "volleyball-seen-moves";
const MOST = 500;
export const readSeen = () => {
  try {
    const list = JSON.parse(window.localStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch { return []; }
};
export const keepSeen = (list) => {
  const next = [...new Set(list)].slice(-MOST);
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { return next; }
  return next;
};
