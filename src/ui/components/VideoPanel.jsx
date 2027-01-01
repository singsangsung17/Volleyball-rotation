import { useEffect, useRef, useState } from "react";
import { C } from "../../foundation/constants.js";
import { videoIdOf, videoProblem } from "../../domain/match/video.js";
import { loadYouTube, setVideoClock, VIDEO_ERROR } from "../youtube.js";
import { btn, primary, field, hint } from "../theme.js";

const PLAYING = 1, ENDED = 0, BUFFERING = 3;

function Player({ clip, from, hold }) {
  const box = useRef(null);
  const player = useRef(null);
  const resume = useRef(false);
  const [start] = useState(from);
  const [bad, setBad] = useState(null);

  useEffect(() => {
    let alive = true;
    let made = null;
    const host = box.current;
    const late = setTimeout(() => { if (alive && !player.current) setBad("等了 15 秒，YouTube 沒有回應"); }, 15000);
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
            setVideoClock(() => ({ clip, sec: Math.round(made.getCurrentTime() * 10) / 10 }));
            setBad(null);
          },
          onError: (ev) => {
            if (!alive) return;
            setVideoClock(null);
            setBad(VIDEO_ERROR[ev.data] || `YouTube 說放不了（代碼 ${ev.data}）`);
          },
        },
      });
    }).catch(() => { if (alive) setBad("連不到 YouTube，請檢查網路"); });
    return () => {
      alive = false;
      clearTimeout(late);
      setVideoClock(null);
      player.current = null;
      if (made && made.destroy) made.destroy();
      host.replaceChildren();
    };
  }, [clip, start]);

  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const state = p.getPlayerState();
    if (hold) {
      if (state === PLAYING || state === BUFFERING || (resume.current && state !== ENDED)) {
        resume.current = true;
        p.pauseVideo();
      }
    } else if (resume.current) {
      resume.current = false;
      p.playVideo();
    }
  }, [hold]);

  return (
    <>
      <div ref={box} data-testid="video" style={{ width: "min(100%, 64vh)", aspectRatio: "16 / 9", margin: "0 auto", background: "#000", borderRadius: 10, overflow: "hidden", display: bad ? "none" : "block" }} />
      {bad && <div role="alert" style={{ color: C.red, fontSize: 14, fontWeight: 700 }}>影片放不出來：{bad}。可以換連結，也可以不看影片繼續記。</div>}
    </>
  );
}

export function VideoPanel({ url, from, hold, onChange }) {
  const [typed, setTyped] = useState(null);
  const [err, setErr] = useState(null);
  const clip = videoIdOf(url);
  const submit = (ev) => {
    ev.preventDefault();
    const problem = typed.trim() ? videoProblem(typed) : "請貼影片連結";
    if (problem) { setErr(problem); return; }
    onChange(typed.trim());
    setTyped(null);
  };
  return (
    <div style={{ marginBottom: 12 }}>
      {clip && <Player key={clip} clip={clip} from={from} hold={hold} />}
      {typed === null ? (
        <button onClick={() => { setTyped(""); setErr(null); }} style={{ ...btn, marginTop: clip ? 6 : 0, padding: "4px 9px" }}>
          {clip ? "換影片" : "放影片"}
        </button>
      ) : (
        <form onSubmit={submit} noValidate style={{ marginTop: 6 }}>
          <div className="flex gap-2">
            <input value={typed} onChange={(ev) => { setTyped(ev.target.value); setErr(null); }} aria-label="影片連結" placeholder="貼上 YouTube 連結" style={{ ...field, flex: 1 }} />
            <button type="submit" style={primary}>放上來</button>
            <button type="button" onClick={() => setTyped(null)} style={btn}>取消</button>
          </div>
          {err ? <div role="alert" style={{ color: C.red, fontSize: 14, fontWeight: 700, marginTop: 6 }}>{err}</div>
            : <div style={{ ...hint, marginTop: 6 }}>已經記的球不會變。</div>}
        </form>
      )}
    </div>
  );
}
