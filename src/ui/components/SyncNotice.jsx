import { useEffect, useState, useSyncExternalStore } from "react";
import { C } from "../../foundation/constants.js";
import { STORAGE_KEY } from "../../data/storage.js";
import { btn, card } from "../theme.js";

const SAY = {
  offline: "連不到資料庫，資料先存在這台裝置，連上後會自動補存。",
  newer: "另一台裝置存了新的資料。先載入最新的，再繼續改。",
  conflict: "另一台裝置也改過資料，所以這一頁的修改還沒有存進資料庫。請選要留哪一份，另一份會被蓋掉。",
};

export function SyncNotice({ sync, onBackup }) {
  const status = useSyncExternalStore(sync.subscribe, sync.status);
  const [armed, setArmed] = useState(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    const look = () => { if (document.visibilityState === "visible") sync.check(); };
    document.addEventListener("visibilitychange", look);
    window.addEventListener("focus", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
    };
  }, [sync]);
  if (!SAY[status]) return null;
  const load = async () => {
    if (await sync.takeTheirs(STORAGE_KEY)) window.location.reload();
    else setBad(true);
  };
  const keep = async () => { setBad(!(await sync.keepMine())); };
  const twice = (key, run) => () => { if (armed === key) { setArmed(null); run(); } else setArmed(key); };
  const look = (key) => (armed === key ? { ...btn, background: C.red, color: C.paper } : btn);
  return (
    <div role="alert" className="no-print" style={{ ...card, borderColor: "#D9A621", background: "#F6E3A1", marginBottom: 8, padding: 10, fontSize: 14, fontWeight: 700 }}>
      {SAY[status]}
      {status === "newer" && <button onClick={load} style={{ ...btn, marginLeft: 8 }}>載入最新的</button>}
      {status === "conflict" && (
        <div className="flex gap-1 flex-wrap" style={{ marginTop: 8 }}>
          <button onClick={onBackup} style={btn}>先匯出這一頁的備份</button>
          <button onClick={twice("theirs", load)} style={look("theirs")}>{armed === "theirs" ? "這一頁的修改會不見，確定" : "用資料庫那一份"}</button>
          <button onClick={twice("mine", keep)} style={look("mine")}>{armed === "mine" ? "另一台的修改會不見，確定" : "用這一頁這一份"}</button>
        </div>
      )}
      {bad && status !== "offline" && <div style={{ color: C.red, marginTop: 6 }}>連不到資料庫，請再試一次。</div>}
    </div>
  );
}
