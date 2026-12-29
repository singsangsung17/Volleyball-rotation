import { useEffect, useRef, useState } from "react";
import { C } from "../../foundation/constants.js";
import { loadYouTube, VIDEO_ERROR } from "../youtube.js";
import { btn, primary, hint } from "../theme.js";

export function ClipPlayer({ clip, from, onClose, markLabel, onMark, children }) {
  const box = useRef(null);
  const player = useRef(null);
  const [start] = useState(from);
  const [bad, setBad] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    let made = null;
    const host = box.current;
    if (host.scrollIntoView) host.scrollIntoView({ block: "nearest" });
    loadYouTube().then((YT) => {
      if (!alive) return;
      const holder = document.createElement("div");
      host.append(holder);
      made = new YT.Player(holder, {
        width: "100%", height: "100%", videoId: clip,
        playerVars: { playsinline: 1, rel: 0, start: Math.floor(start), origin: window.location.origin },
        events: {
          onReady: () => {
            if (!alive) return;
            player.current = made;
            setReady(true);
            made.playVideo();
          },
          onError: (ev) => { if (alive) setBad(VIDEO_ERROR[ev.data] || `YouTube 說放不了（代碼 ${ev.data}）`); },
        },
      });
    }).catch(() => { if (alive) setBad("連不到 YouTube，請檢查網路"); });
    return () => {
      alive = false;
      player.current = null;
      if (made && made.destroy) made.destroy();
      host.replaceChildren();
    };
  }, [clip, start]);

  const mark = () => {
    const p = player.current;
    if (p) onMark(Math.round(p.getCurrentTime() * 10) / 10, p.getDuration ? p.getDuration() : 0);
  };
  const move = (by) => { const p = player.current; if (p) p.seekTo(Math.max(0, p.getCurrentTime() + by), true); };
  return (
    <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: C.paper }}>
      {children}
      <div ref={box} data-testid="clip" style={{ width: "min(100%, 64vh)", aspectRatio: "16 / 9", margin: "8px auto", background: "#000", borderRadius: 10, overflow: "hidden", display: bad ? "none" : "block" }} />
      {bad && <div role="alert" style={{ color: C.red, fontSize: 13, fontWeight: 700, margin: "8px 0" }}>影片放不出來：{bad}。</div>}
      <div className="flex gap-2 flex-wrap">
        {onMark && <button onClick={mark} disabled={!ready || !!bad} style={{ ...primary, opacity: ready && !bad ? 1 : 0.4 }}>{markLabel}</button>}
        {[[-10, "倒退 10 秒"], [10, "快轉 10 秒"]].map(([by, l]) => <button key={l} onClick={() => move(by)} disabled={!ready || !!bad} style={btn}>{l}</button>)}
        <button onClick={onClose} style={btn}>關掉影片</button>
      </div>
      {!ready && !bad && <div style={{ ...hint, marginTop: 6 }}>影片載入中</div>}
    </div>
  );
}
