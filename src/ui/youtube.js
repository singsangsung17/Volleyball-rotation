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
