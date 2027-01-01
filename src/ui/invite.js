export const ROLE_NAME = { captain: "管理員", coach: "教練", member: "隊員", helper: "球經" };

export const roleText = (p) => `${ROLE_NAME[p.role]}${p.role === "captain" && p.playerId ? "・也是球員" : ""}`;

export const readInvite = () => {
  const hit = /^#join=([\w-]{20,})$/.exec((typeof window !== "undefined" && window.location && window.location.hash) || "");
  return hit ? hit[1] : null;
};

export const linkOf = (token) => `${window.location.origin}/?openExternalBrowser=1#join=${token}`;

export const isTrial = (host = window.location.hostname) => /-git-.+\.vercel\.app$/.test(host);
