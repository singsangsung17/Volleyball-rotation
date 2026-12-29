let api = null;
let read = null;

export const setVideoClock = (fn) => { read = fn; };
export const clipNow = () => (read ? read() : null);

export const loadYouTube = () => {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (api) return api;
  api = new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = null;
      script.remove();
      reject(new Error("youtube"));
    };
    document.head.append(script);
  });
  return api;
};

export const VIDEO_ERROR = {
  2: "連結不對",
  100: "影片不見了，或是私人影片",
  101: "影片主人不准放在別的網頁",
  150: "影片主人不准放在別的網頁",
};

const titleOf = async (url) => {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    return res.ok ? (await res.json()).title || "" : "";
  } catch {
    return "";
  }
};

const clipsOf = async (list) => {
  const YT = await loadYouTube();
  const box = document.createElement("div");
  const holder = document.createElement("div");
  box.style.cssText = "position:fixed;left:-9999px;top:0;width:320px;height:200px";
  box.append(holder);
  document.body.append(box);
  let timer = null;
  let player = null;
  try {
    return await new Promise((resolve, reject) => {
      const end = Date.now() + 15000;
      const look = () => {
        const clips = player && player.getPlaylist && player.getPlaylist();
        if (clips && clips.length) resolve([...clips]);
        else if (Date.now() > end) reject(new Error("empty"));
        else timer = setTimeout(look, 200);
      };
      player = new YT.Player(holder, { width: 320, height: 200, playerVars: { listType: "playlist", list, origin: window.location.origin } });
      look();
    });
  } finally {
    clearTimeout(timer);
    if (player && player.destroy) player.destroy();
    box.remove();
  }
};

export const readPlaylist = async (list, onStep = () => {}) => {
  const clips = [...new Set(await clipsOf(list))];
  const titles = clips.map(() => "");
  let next = 0, done = 0;
  onStep(0, clips.length);
  const work = async () => {
    while (next < clips.length) {
      const i = next;
      next += 1;
      titles[i] = await titleOf(`https://www.youtube.com/watch?v=${clips[i]}`);
      done += 1;
      onStep(done, clips.length);
    }
  };
  const [name] = await Promise.all([titleOf(`https://www.youtube.com/playlist?list=${list}`), ...Array.from({ length: 6 }, work)]);
  return { name, videos: clips.map((clip, i) => ({ clip, title: titles[i] })) };
};
