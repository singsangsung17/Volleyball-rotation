import { useState, useMemo, useRef, useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { ROLE_LIST, MODE_ORDER, MODE_LABEL, MODE_DESC, ROLE_ABBR, RECV_N, FRONT, BACK, ZONE_NAME, C, FONT, MONO, VB_H, BALL_X } from "./foundation/constants.js";
import { DEF_MAP, anchorsOf } from "./domain/team/anchors.js";
import { PIN_NAME, NET_TOUCH, NET_TOUCH_INK, FRONT_SLOTS, backRuleText, KEEP_ZONE_TEXT, backConflicts, fillSlots, occupancy, roleTagsAt, formation, liberoClash, checkLegal, setterPos, SCENES } from "./domain/rotation/rotation.js";
import { END_LABEL, WIN_ENDS, LOSE_ENDS, NO_BLAME, SRC_LABEL, statsOf, blameOf, clock, attackByPlayer, attackOf, labelOf, applyAction, inRally } from "./domain/match/match.js";
import { recognize } from "./domain/match/gesture.js";
import { practiceOf, dayText } from "./domain/practice/practice.js";
import { dayOf, patchSquad, squadsOn, squadName, fullSquad } from "./domain/practice/squads.js";
import { FlowPanel } from "./ui/pages/FlowPanel.jsx";
import { SquadBar, SquadNote } from "./ui/pages/SquadPanel.jsx";
import { StepStrip, Guide } from "./ui/components/StepStrip.jsx";
import { setupStep, matchStep, GUIDE, MEMBER_GUIDE } from "./ui/steps.js";
import { TabBar, SubTabs } from "./ui/components/TabBar.jsx";
import { PracticePage } from "./ui/pages/PracticePage.jsx";
import { AnalysisPage } from "./ui/pages/AnalysisPage.jsx";
import { BackHead } from "./ui/components/BackHead.jsx";
import { SettingsList } from "./ui/components/SettingsList.jsx";
import { putTally, setBalls } from "./domain/practice/tally.js";
import { EMPTY_COURT, newPlayer, newTeam, DEFAULT_TEAMS, syncCourtRoles, switchMode, clearCourt, rotateTeam, roundsAhead, splitNames, ROSTER_LIMIT, PRESETS, slotRoleAt } from "./domain/team/team.js";
import { STORAGE_KEY, store, upgradeSave, buildBackup, parseBackup, backupFileName, createSaveGate, keepOld, oldBackup, dropOld } from "./data/storage.js";
import { share, freshLive } from "./data/share.js";
import { SYNC_ENABLED } from "./data/remote.js";
import { FRESH } from "./data/fresh.js";
import { setId, isHeld, putTeams, putSets, putGames, wearLineup, squadLineup } from "./data/shareItems.js";
import { newGame, videoFor, countedSets } from "./domain/match/game.js";
import { QUICK, TEAM, firstChoices, changeRally, starRally, keepStars, dropRally, addRally, flipServe, stepBack, reopenSet, recordQuick, nameLast, markFirst, waitingFor, needsName, rankPlayers, turnText } from "./domain/match/quick.js";
import { joinParts, isPart, endBall, noteBall, noteLabel, stepBackPart, savePart, partDone, patchBalls, openPart, PARTS } from "./domain/match/parts.js";
import { PartRecord } from "./ui/pages/PartRecord.jsx";
import { addSub, dropSub, entriesAt, idsOf, serverOn } from "./domain/match/court.js";
import { stampClip, resumeAt, alignSets } from "./domain/match/video.js";
import { AnchorPage } from "./ui/pages/AnchorPage.jsx";
import { clipNow } from "./ui/youtube.js";
import { VideoPanel } from "./ui/components/VideoPanel.jsx";
import { REACH_RADIUS, LIBERO_STEPS } from "./domain/match/skill.js";
import { btn as baseBtn, card as baseCard } from "./ui/theme.js";
import { PlayersPage } from "./ui/pages/PlayersPage.jsx";
import { GamesPage } from "./ui/pages/GamesPage.jsx";
import { QuickRecord } from "./ui/pages/QuickRecord.jsx";
import { RallyList } from "./ui/pages/RallyList.jsx";
import { FixForm, FixedNote } from "./ui/pages/FixForm.jsx";
import { EndCheck, NameLater } from "./ui/pages/EndCheck.jsx";
import { applyFix, fixText } from "./domain/match/fix.js";
import { SubForm } from "./ui/pages/SubForm.jsx";
import { useAwake } from "./ui/awake.js";
import { SharePanel } from "./ui/pages/SharePanel.jsx";
import { ShareNotice, JoinCard } from "./ui/components/ShareNotice.jsx";
import { readInvite } from "./ui/invite.js";
import { SyncNotice } from "./ui/components/SyncNotice.jsx";
import { Court } from "./ui/components/Court.jsx";
import { CourtEditor } from "./ui/components/CourtEditor.jsx";





/* ============================================================
   PART 3 — UI
   ============================================================ */

const wearSquad = (team, squad, whole = false) => {
  if (!team || !squad) return team;
  const p = practiceOf(team);
  const t = whole ? fullSquad(p, team.roster, squad.date, squad.i) : squad.lineup ? { lineup: squad.lineup } : (squad.pub ? p.pubs[squad.date] || { teams: [] } : squadsOn(p, team.roster, squad.date)).teams[squad.i];
  if (!t) return team;
  return { ...wearLineup(team, { ...t.lineup, name: team.name, anchors: team.anchors }), pickLimit: team.pickLimit, squadNo: squad.i + 1, squadIds: t.ids };
};

const practiceGame = (teamId, date) => `gm-practice-${teamId}-${date}`;

export default function RotationBoard() {
  const [teams, setTeams] = useState(DEFAULT_TEAMS);
  const [activeId, setActiveId] = useState(null);
  const [newName, setNewName] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [renameSet, setRenameSet] = useState(null);

  const shared = useSyncExternalStore(share.subscribe, share.get, share.get);
  const [rawTab, setRawTab] = useState(null);
  const [tool, setTool] = useState(null);
  const [asMember, setAsMember] = useState(false);
  const [trying, setTrying] = useState(false);
  const sharedHere = shared.on && !!shared.team && shared.team.id === activeId;
  const viewRole = asMember ? "member" : sharedHere ? shared.me.role : "captain";
  const onlyLook = viewRole === "member" && (asMember || !trying);
  const wanted = rawTab || (viewRole === "member" || setupStep(teams.find((t) => t.id === activeId) || { roster: [], court: [] }).at > 0 ? "practice" : "players");
  const tab = tool ? "tool" : onlyLook && ["setup", "anchor"].includes(wanted) ? "sheet" : viewRole === "member" && wanted === "analysis" ? "players" : wanted;
  const setTab = (k) => { setRawTab(k); setTool(null); };
  const [selZone, setSelZone] = useState(null);
  const [saveState, setSaveState] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [otherTab, setOtherTab] = useState(false);
  const [newerSave, setNewerSave] = useState(false);
  const [backupMsg, setBackupMsg] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);
  const [saveGate] = useState(() => createSaveGate());
  const importRef = useRef(null);
  const [zoom, setZoom] = useState(null);
  const [pngUrl, setPngUrl] = useState(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [show, setShow] = useState("name");
  const showRole = show === "role";
  const [pickSet, setPickSet] = useState(false);
  const [match, setMatch] = useState(null);
  const [sets, setSets] = useState([]);
  const [games, setGames] = useState([]);
  const heldId = match ? setId(match) : null;
  const shownSets = useMemo(() => joinParts(heldId ? sets.map((x) => (setId(x) === heldId ? { ...x, gameId: null, teamId: null } : x)) : sets), [sets, heldId]);
  const revising = !!match && sets.some((x) => isHeld(match, setId(x)));
  const [openGame, setOpenGame] = useState(null);
  const [mView, setMView] = useState("games");
  const [endArmed, setEndArmed] = useState(null);
  const [armedTeam, setArmedTeam] = useState(null);
  // 戰報範圍：空陣列＝全部已存場次；-1 代表記錄中的這一局；其餘是 sets 的索引
  const [picked, setPicked] = useState([]);
  const togglePick = (v) => setPicked((P) => (P.includes(v) ? P.filter((x) => x !== v) : [...P, v]));
  const [dropSrc, setDropSrc] = useState("def");
  const [openCause, setOpenCause] = useState(null);
  const [openRally, setOpenRally] = useState(null);
  const [openBlame, setOpenBlame] = useState(null);
  const [openAtk, setOpenAtk] = useState(false);
  const [openAtkWho, setOpenAtkWho] = useState(null);
  const [swapSel, setSwapSel] = useState(null);
  const [blockBy, setBlockBy] = useState(null);
  const [bFlash, setBFlash] = useState(null);
  const [hist, setHist] = useState([]);
  const [said, setSaid] = useState(null);
  const [skipAt, setSkipAt] = useState(null);
  const [subbing, setSubbing] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [fixed, setFixed] = useState(null);
  const [asking, setAsking] = useState(null);
  const [ink, setInk] = useState(null);         // { dir, pts } 目前這一筆
  const [pending, setPending] = useState(null); // 已辨識、正在顯示確認的記號
  const [note, setNote] = useState("");

  const [zDrag, setZDrag] = useState(null);
  const zRef = useRef(null);

  // 目前團隊的名單／場上陣容；setRoster / setCourt 只改到這一隊
  const [squadSel, setSquadSel] = useState(null);
  const baseTeam = teams.find((t) => t.id === activeId) || null;
  const liveSquad = match && tab === "match" && mView === "live" && (!match.teamId || match.teamId === activeId) ? match : null;
  const squad = useMemo(() => {
    if (liveSquad) return liveSquad.squad ? { i: liveSquad.squad - 1, date: liveSquad.practice, lineup: liveSquad.worn, fixed: true } : null;
    if (!baseTeam || !squadSel || squadSel.team !== activeId || ["players", "practice", "analysis", "tool"].includes(tab)) return null;
    if (tab === "match" && openGame !== practiceGame(activeId, squadSel.date)) return null;
    const box = practiceOf(baseTeam)[squadSel.pub ? "pubs" : "days"][squadSel.date];
    return box && box.teams && box.teams[squadSel.i] ? squadSel : null;
  }, [liveSquad, squadSel, tab, baseTeam, activeId, openGame]);
  const team = useMemo(() => wearSquad(baseTeam, squad), [baseTeam, squad]);
  const roster = useMemo(() => (team ? team.roster : []), [team]);
  const court = team ? team.court : EMPTY_COURT;
  const patchBase = (fn) => setTeams((T) => T.map((t) => (t.id === activeId ? fn(t) : t)));
  const patchTeam = (fn) => patchBase((t) => {
    if (!squad) return fn(t);
    if (squad.fixed || squad.pub) return t;
    const next = fn(wearSquad(t, squad, true));
    return { ...t, anchors: next.anchors, practice: patchSquad(practiceOf(t), squad.date, squad.i, { lineup: squadLineup(next) }) };
  });
  const [practiceAt, setPracticeAt] = useState({ n: 0, date: null, view: null });
  const toPractice = (date = null, view = null) => { setPracticeAt((x) => ({ n: x.n + 1, date, view })); setTab("practice"); window.scrollTo(0, 0); };
  const goTab = (k) => { if (squadSel && squadSel.pub && ["setup", "anchor"].includes(k)) setSquadSel(null); setTab(k); };
  const inLineup = ["setup", "sheet", "anchor", "flow"].includes(tab);
  const mainTab = inLineup ? (squad ? "practice" : "match") : tab;
  const goMain = (k) => { setTrying(false); setSelZone(null); if (k === "setup") setSquadSel(null); if (k === "match" && tab === "match" && mView !== "live") { setMView("games"); setOpenGame(null); } if (k === "practice") toPractice(); else goTab(k); };
  const leaveTeam = () => { setActiveId(null); setSelZone(null); setTool(null); setAsMember(false); setTrying(false); };
  const arrange = () => { if (viewRole === "member" && !(squad && squad.pub)) setTrying(true); setTab("setup"); };
  const pri = (team && team.pri) || {};
  // 隊伍模式：引擎要靠它判斷砲中背(雙)的舉球這一輪算副攻還是舉球
  const teamMode = (team && team.mode) || null;
  // 位置對號位的偏移量：只有沒指定球員的格子會用到（見 fillSlots）
  const slotRot = (team && team.slotRot) || 0;
  const backMode = (team && team.backMode) || "def";
  const setBackMode = (m) => patchTeam((t) => ({ ...t, backMode: m }));
  // 定點與接發人數每隊一份；結構不完整（例如還沒升級的存檔）就用預設補齊，畫面不會壞
  const anchors = anchorsOf(team);
  // 個別微調：{ "輪次:情境:號位": [x,y] }，只蓋掉那一格
  const tweaks = (team && team.tweaks) || {};
  // 自由球員本人（全隊一位）；沒指定時圖上仍顯示 L，記號記成「自由球員」
  const liberoId = (team && roster.some((e) => e.id === team.liberoId) && team.liberoId) || null;
  const liberoEntry = liberoId ? roster.find((e) => e.id === liberoId) : null;
  const faceOf = (e) => (show === "number" && tab === "sheet" && Number.isInteger(e.number) ? String(e.number) : e.name);
  const liberoName = liberoEntry ? faceOf(liberoEntry) || "？" : null;
  const pickLimit = (team && team.pickLimit) || 10;
  const setLiberoId = (id) => patchTeam((t) => ({ ...t, liberoId: id || null }));
  const tweakKey = (r, scene, pos) => `${r}:${scene}:${pos}`;
  const form = (lu, r, scene, weServe, ovBack) => {
    const f = formation(lu, r, scene, anchors, recvMode, pri, backMode, weServe, ovBack, teamMode);
    if (!f.ok) return f;
    const tags = roleTagsAt(lu, r, teamMode);
    return {
      ...f,
      spots: f.spots.map((s) => {
        const t = tweaks[tweakKey(r, scene, s.pos)];
        const s2 = t ? { ...s, xy: t } : s;
        const s3 = s2.e ? { ...s2, tag: tags[s2.e.id] || "？" } : s2;
        return s3.lib ? { ...s3, libName: liberoName, libId: liberoId } : s3;
      }),
    };
  };
  const setTweak = (r, scene, pos, xy) =>
    patchTeam((t) => ({ ...t, tweaks: { ...(t.tweaks || {}), [tweakKey(r, scene, pos)]: xy } }));
  const clearTweaks = (r, scene) =>
    patchTeam((t) => {
      const next = { ...(t.tweaks || {}) };
      [1, 2, 3, 4, 5, 6].forEach((q) => delete next[tweakKey(r, scene, q)]);
      return { ...t, tweaks: next };
    });
  const hasTweak = (r, scene) => [1, 2, 3, 4, 5, 6].some((q) => tweaks[tweakKey(r, scene, q)]);
  const recvMode = (team && team.recvMode) || "R5";
  const setAnchors = (u) =>
    patchTeam((t) => {
      const cur = anchorsOf(t);
      return { ...t, anchors: typeof u === "function" ? u(cur) : u };
    });
  const setRecvMode = (m) => patchTeam((t) => ({ ...t, recvMode: m }));
  // 把另一隊的定點整包複製過來
  const copyAnchorsFrom = (srcId) => {
    const src = teams.find((t) => t.id === srcId);
    if (!src) return;
    const a = anchorsOf(src);
    patchTeam((t) => ({ ...t, anchors: JSON.parse(JSON.stringify(a)), recvMode: src.recvMode || "R5" }));
  };
  const setPri = (r, slot, id) =>
    patchTeam((t) => {
      const next = { ...(t.pri || {}) };
      const key = `${r}:${slot}`;
      if (next[key] === id) delete next[key]; else next[key] = id;
      return { ...t, pri: next };
    });
  const setRoster = (u) => patchTeam((t) => ({ ...t, roster: typeof u === "function" ? u(t.roster) : u }));
  const setCourt = (u) => patchTeam((t) => ({ ...t, court: typeof u === "function" ? u(t.court) : u }));

  const addTeam = () => {
    const n = newName.trim();
    if (!n) return;
    const t = newTeam(n);
    setTeams((T) => [...T, t]);
    setActiveId(t.id);
    setNewName("");
    setTab(null);
  };
  const renameTeam = (id, name) => setTeams((T) => T.map((t) => (t.id === id ? { ...t, name } : t)));
  const removeTeam = (id) => {
    if (armedTeam !== id) { setArmedTeam(id); return; }
    setArmedTeam(null);
    if (shared.on && shared.team.id === id) share.leave();
    setTeams((T) => T.filter((t) => t.id !== id));
    setGames((G) => G.filter((g) => g.teamId !== id));
    setSets((S) => S.filter((x) => x.teamId !== id));
    if (match && match.teamId === id) { setMatch(null); setHist([]); }
    if (activeId === id) setActiveId(null);
  };
  const [loaded, setLoaded] = useState(false);
  const [invite, setInvite] = useState(readInvite);
  const [refused, setRefused] = useState(null);
  const latestRef = useRef(null);
  useLayoutEffect(() => { latestRef.current = { teams, activeId, match, sets, games }; });
  const inShared = shared.on && !!team && !!shared.team && team.id === shared.team.id;
  const isCaptain = viewRole === "captain";
  const nameBy = (id) => (shared.people.find((p) => p.id === id) || {}).name || "隊友";
  const may = (kind, id) => (asMember ? inShared && (shared.meta[`${kind}:${id}`] || {}).by === shared.me.id : !inShared || share.mayEdit(kind, id));
  const refuse = (kind, id) => setRefused(`這${kind === "set" ? "一局" : "場比賽"}是${nameBy((shared.meta[`${kind}:${id}`] || {}).by)}記的，只有記的人和管理員能改。`);
  const guard = (kind, id, run) => { if (may(kind, id)) { setRefused(null); run(); } else refuse(kind, id); };
  const guardSet = (idx, run) => guard("set", setId(sets[idx]), run);
  const readyRef = useRef(false); // 初始載入完成前不啟動自動儲存，避免用預設值蓋掉存檔

  /* ---- 儲存／載入（跨工作階段保存） ---- */
  useEffect(() => {
    (async () => {
      try {
        const res = await store.get(STORAGE_KEY);
        if (res && res.value) {
          keepOld(res.value);
          const d = upgradeSave(res.value);
          if (!d) { readyRef.current = false; saveGate.lock(); setNewerSave(true); return; } // 存檔比程式新，保持原狀不覆寫
          if (Array.isArray(d.teams)) setTeams(d.teams);
          if (d.activeId) setActiveId(d.activeId);
          if (d.match) {
            setMatch(d.match);
            if (d.activeId && (!d.match.teamId || d.match.teamId === d.activeId)) { setRawTab("match"); setMView("live"); }
          }
          if (Array.isArray(d.sets)) setSets(d.sets);
          if (Array.isArray(d.games)) setGames(d.games);
        }
      } catch { /* 尚未儲存過，用預設值 */ }
      readyRef.current = true;
      setLoaded(true);
    })();
  }, [saveGate]);
  useEffect(() => {
    if (!loaded || SYNC_ENABLED) return;
    const open = () => !saveGate.isPaused() && !saveGate.isLocked();
    return share.connect({
      read: () => (open() ? latestRef.current : null),
      save: async () => {
        const now = latestRef.current;
        return (await saveGate.save(now)) ? now : null;
      },
      put: (items, where) => flushSync(() => {
        setTeams((T) => putTeams(T, items, where));
        setGames((G) => putGames(G, items, where));
        setSets((S) => putSets(S, items, where));
      }),
    });
  }, [loaded, saveGate]);
  // 自動儲存：任何變動後約 1 秒寫入（拖完點不必再按儲存）
  useEffect(() => {
    if (!readyRef.current) return;
    const t = setTimeout(() => {
      const now = { teams, activeId, match, sets, games };
      saveGate.save(now).then((ok) => {
        if (ok !== null) setSaveFailed(!ok);
        if (ok) share.note(now);
      });
    }, 900);
    return () => clearTimeout(t);
  }, [teams, activeId, match, sets, games, saveGate]);
  useEffect(() => {
    const onStorage = (ev) => {
      if (ev.key !== STORAGE_KEY) return;
      saveGate.pause();
      setOtherTab(true);
      setPendingImport(null);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [saveGate]);
  useEffect(() => {
    if (!pendingImport) return;
    const t = setTimeout(() => setPendingImport(null), 3000);
    return () => clearTimeout(t);
  }, [pendingImport]);
  const download = (text, name) => {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const exportBackup = () => {
    download(buildBackup({ teams, activeId, match, sets, games }), backupFileName());
    setBackupMsg({ ok: true, text: "已匯出備份" });
  };
  const importBackup = async (file) => {
    if (!file) return;
    let text;
    try { text = await file.text(); } catch { setBackupMsg({ ok: false, text: "讀取檔案失敗" }); return; }
    const res = parseBackup(text);
    if (!res.ok) { setBackupMsg({ ok: false, text: res.reason }); setPendingImport(null); return; }
    setBackupMsg(null);
    setPendingImport(res.data);
  };
  const confirmImport = async () => {
    const d = pendingImport;
    if (!d || saveGate.isPaused()) return;
    setPendingImport(null);
    const next = {
      teams: d.teams,
      activeId: d.activeId || null,
      match: d.match || null,
      sets: Array.isArray(d.sets) ? d.sets : [],
      games: Array.isArray(d.games) ? d.games : [],
    };
    setTeams(next.teams);
    setActiveId(next.activeId);
    setMatch(next.match);
    setSets(next.sets);
    setGames(next.games);
    setHist([]);
    readyRef.current = true;
    saveGate.unlock();
    setNewerSave(false);
    share.reset();
    const ok = await saveGate.save(next);
    if (ok === null) { setBackupMsg({ ok: false, text: "已匯入，但這一頁已暫停存檔，請重新整理後再匯入一次" }); return; }
    setSaveFailed(!ok);
    setBackupMsg(ok ? { ok: true, text: "已匯入備份" } : { ok: false, text: "已匯入，但存檔失敗，請再匯出一次備份" });
  };
  const save = async () => {
    if (saveGate.isPaused() || saveGate.isLocked()) return;
    setSaveState("saving");
    const r = await saveGate.save({ teams, activeId, match, sets, games });
    if (r === null) { setSaveState(""); return; }
    setSaveState(r ? "saved" : "error");
    setSaveFailed(!r);
    setTimeout(() => setSaveState(""), 1800);
  };
  const clearSaved = async () => {
    if (saveGate.isPaused() || saveGate.isLocked()) return;
    if (armedTeam !== "__all") { setArmedTeam("__all"); return; }
    setArmedTeam(null);
    share.leave();
    try { await store.remove(STORAGE_KEY); } catch { /* 沒有存檔 */ }
    dropOld();
    setTeams(DEFAULT_TEAMS); setActiveId(null);
    setMatch(null); setSets([]); setGames([]); setHist([]);
  };

  const byId = useMemo(() => Object.fromEntries(roster.map((e) => [e.id, e])), [roster]);
  // 場上六格：沒指定球員的格子由模式補上佔位球員（見 fillSlots）
  const lineup = useMemo(() => fillSlots(court.map((id) => byId[id]), teamMode, slotRot), [court, byId, teamMode, slotRot]);
  const myId = inShared ? shared.me.playerId : null;
  const inSquad = (id) => !team || !team.squadIds || team.squadIds.includes(id);
  const chart = lineup.map((e) => (e ? { ...e, name: faceOf(e) } : e));
  const bench = rankPlayers(roster.filter((e) => !court.includes(e.id) && e.id !== liberoId && inSquad(e.id)), countedSets(shownSets.filter((x) => x.teamId === activeId)));
  const matchHere = !!match && (!match.teamId || match.teamId === activeId);
  const drawnCount = useMemo(
    () => shownSets.filter((x) => x.teamId === activeId && x.input !== "quick").length
      + (match && matchHere && match.input !== "quick" && !isPart(match) && match.rallies.length ? 1 : 0),
    [shownSets, activeId, match, matchHere]);
  // 全圖左欄／輸出 PNG 的位置簡寫：那一輪算一次
  const tagOf = (lu, r, e) => (e ? roleTagsAt(lu, r, teamMode)[e.id] || "？" : "？");
  // 六個號位都取得到位置（有球員或模式排得出來）就算可以輪轉
  const lineupReady = lineup.length === 6 && lineup.every(Boolean);
  const zoneEntry = (p) => byId[court[p - 1]];
  const zoneOf = (id) => court.indexOf(id) + 1; // 0 = 板凳

  const issues = (() => {
    const out = [];
    for (let r = 0; r < 6; r++) {
      const fm = form(lineup, r, "recv");
      if (!fm.ok) continue;
      const bad = checkLegal(fm.spots);
      if (bad.length) out.push(`第 ${r + 1} 輪接發：${bad[0]}`);
    }
    return out;
  })();

  const lookOnly = onlyLook || !!(squad && squad.pub);
  const clashes = backConflicts(lineup, backMode, teamMode); // 六輪 × 三人，直接算就好

  /* ---- 比賽追蹤 ---- */
  const mLineup = match ? entriesAt(match, isPart(match) ? match.rallies.length : Infinity, byId) : [];
  const mReady = mLineup.length === 6 && mLineup.every(Boolean);
  const mAhead = match ? roundsAhead(court, match.court) : 0;
  const mLiberoId = match && match.libs ? match.liberoId || null : liberoId;
  const asPlayed = (f) => (!f.ok || mLiberoId === liberoId ? f : {
    ...f, spots: f.spots.map((s) => (s.lib ? { ...s, libId: mLiberoId, libName: (byId[mLiberoId] || {}).name || null } : s)),
  });
  const mForm = (scene) => (mReady ? asPlayed(form(mLineup.map((_, i) => mLineup[(i - mAhead + 6) % 6]), (match.rot + mAhead) % 6, scene, match.serving, match.ovBack)) : { ok: false, reason: "名單有異動" });
  const server = mReady ? occupancy(mLineup, match.rot)[1] : null;

  const reachOf = (s) => {
    const e = s.lib ? byId[liberoId] : s.e;
    return REACH_RADIUS[(e && e.steps) || (s.lib ? LIBERO_STEPS : 0)] || 0;
  };
  const settersNow = () => [0, 1, 2, 3, 4, 5].map((r) => {
    const occ = occupancy(lineup, r);
    const e = occ[setterPos(occ, teamMode)];
    return (e && !e.placeholder && e.id) || null;
  });

  const [handing, setHanding] = useState(false);
  const canHand = inShared && !!match && !isPart(match) && shared.status === "ok" && !!match && (!match.teamId || match.teamId === activeId) && !shared.hand && !shared.meta[`set:${setId(match)}`];
  const handOver = async () => {
    setHanding(true);
    setRefused(null);
    const ok = await share.hand(match);
    setHanding(false);
    if (!ok) { setRefused("沒有交出去，這一局還在你這裡，照常記就好。兩支手機都要有網路。"); return; }
    setOpenGame(match.gameId);
    setMatch(null);
    setHist([]);
    setEndArmed(null);
    setMView("games");
  };
  const takeOver = (m) => {
    setHist([]);
    setSaid(null);
    setSkipAt(null);
    setSubbing(false);
    setFixing(false);
    setFixed(null);
    setEndArmed(null);
    setMatch(m);
    setMView("live");
  };
  const grab = async (id) => {
    setHanding(true);
    setRefused(null);
    const m = await share.grab(id);
    setHanding(false);
    if (m && m.court.every((x) => byId[x])) takeOver({ ...m, teamId: activeId }); else setRefused(m ? "名單還沒更新好，等幾秒再按一次。" : "接不到這一局，可能別人已經接走了，或是現在沒有網路。");
  };
  const takeBack = async () => {
    setHanding(true);
    await share.go();
    setHanding(false);
    if (share.get().hand) takeOver(share.takeBack()); else setRefused("已經有人接著記了。");
  };

  const recordSquad = () => {
    const id = practiceGame(activeId, squad.date);
    setGames((G) => (G.some((g) => g.id === id) ? G : [...G, { ...newGame(activeId, { name: `${dayText(squad.date)}練習`, date: squad.date, kind: "練習賽", bestOf: 5 }), id }]));
    setOpenGame(id);
    setMView("games");
    setTab("match");
  };
  const startMatch = ({ game, setNo, input, part, split, weServe, target, main }) => {
    setHist([]);
    setSaid(null);
    setSkipAt(null);
    setSubbing(false);
    setFixing(false);
    setFixed(null);
    setEndArmed(null);
    setMatch({
      name: game.name, gameId: game.id, setNo, input, target, teamId: activeId, ...(videoFor(game, setNo) ? { video: videoFor(game, setNo) } : {}),
      startedAt: Date.now(), ...(squad ? { squad: squad.i + 1, practice: squad.date, worn: squadLineup(team) } : {}),
      court: [...court], libs: court.flatMap((id, i) => (byId[id] && byId[id].libero ? [i] : [])), liberoId, setters: settersNow(), us: 0, them: 0, rot: 0, serving: weServe, serveCount: 0,
      ...(part ? { part, notes: [] } : {}), ...(split ? { split: true } : {}),
      ...(main ? {
        follow: main.rallies.map((ra) => ra.won), libs: main.libs, court: main.court, setters: main.setters, liberoId: main.liberoId || null, serving: main.rallies[0].serving, target: main.target || target,
        ...(main.subs ? { subs: main.subs } : {}), ...(main.squad ? { squad: main.squad, practice: main.practice, worn: main.worn } : {}),
      } : {}),
      serverId: null, page: input !== "draw" ? "quick" : weServe ? "serve" : "recv", marks: [], rallies: [], winner: null,
    });
    setMView("live");
  };
  const remember = (label) => setHist((H) => [...H.slice(-40), { m: match, label }]);
  const tell = (m, text) => {
    const last = m.rallies[m.rallies.length - 1];
    setSaid((S) => ({ n: (S ? S.n : 0) + 1, text, tone: last && !last.won ? C.red : C.green }));
    if (navigator.vibrate) navigator.vibrate(30);
  };
  const amend = (label, next) => {
    remember(label);
    setMatch(next);
    setEndArmed(null);
    tell(next, `✓ 改好了，現在 ${next.us}：${next.them}`);
  };
  const serverName = (m) => (byId[serverOn(m.rot, m.rallies.length, m)] || {}).name || "？";
  const personName = (id) => (id === TEAM ? "全隊" : id === "__libero" ? "自由球員" : (byId[id] || {}).name || "不確定");
  const quickResult = (kind) => {
    remember(QUICK[kind].label);
    const next = stampClip(recordQuick(match, kind, server ? server.id : null), match.rallies.length, clipNow());
    setMatch(next);
    setSkipAt(null);
    tell(next, turnText(next, serverName(next)));
    setEndArmed(null);
  };
  const quickWho = (who) => {
    remember("點名字");
    setMatch(nameLast(match, who));
    tell(match, `✓ 記到了：${personName(who)}`);
  };
  const quickFirst = (first, by) => {
    remember("第一球");
    setMatch(markFirst(match, first, by));
    const word = (firstChoices(match.rallies[match.rallies.length - 1]).find(([k]) => k === first) || [])[1];
    tell(match, `${word ? `✓ ${by ? `${personName(by)} ` : ""}${word}。` : ""}${turnText(match, serverName(match))}`);
  };
  const quickSkip = () => {
    remember("先跳過");
    setSkipAt(match.rallies.length);
    tell(match, turnText(match, serverName(match)));
  };
  const skipped = !!match && (!!match.split || skipAt === match.rallies.length);
  const partNote = (n) => {
    remember(`${personName(n.who)} ${noteLabel(match.part, n)}`);
    const next = noteBall(match, n, server ? server.id : null);
    setMatch(next);
    setEndArmed(null);
    if (next.rallies.length > match.rallies.length) tell(next, turnText(next, serverName(next))); else setSaid(null);
  };
  const partEnd = (won) => {
    remember(won ? "我們得分" : "對方得分");
    const next = endBall(match, won, server ? server.id : null);
    setMatch(next);
    setEndArmed(null);
    tell(next, turnText(next, serverName(next)));
  };
  const swapIn = (slot, id) => {
    const out = mLineup[slot];
    remember("換人");
    const next = addSub(match, slot, id);
    setMatch(next);
    setSubbing(false);
    setEndArmed(null);
    tell({ rallies: [] }, `✓ ${personName(id)} 換 ${out.name || "？"}${next.serving ? `，${serverName(next)}發球` : ""}`);
  };
  const fixTo = (ops) => {
    remember("照場上改");
    const next = applyFix(match, ops);
    setMatch(next);
    setSaid(null);
    setSkipAt(next.rallies.length);
    setSubbing(false);
    setEndArmed(null);
    setFixed(fixText(match, ops));
  };
  const unswap = (k) => {
    const next = dropSub(match, k);
    if (!next) return false;
    amend("拿掉換人", next);
    return true;
  };
  const act = (a) => {
    setHist((H) => [...H.slice(-40), { m: match, label: labelOf(a) }]);
    const stamped = { ...a, at: Date.now() };
    const now = clipNow();
    setMatch((m) => stampClip(applyAction(m, stamped), m.rallies.length, now));
    setInk(null);
    setSaid((S) => ({ n: (S ? S.n : 0) + 1, text: `✓ 記到了：${labelOf(a)}`, tone: C.ink }));
    if (navigator.vibrate) navigator.vibrate(30);
  };
  const actRef = useRef(act);
  useEffect(() => { actRef.current = act; });
  useAwake(tab === "match" && mView === "live" && matchHere && !match.winner);
  const showFix = !!fixed || (fixing && !!match && !inRally(match));
  const showSub = subbing && !!match && !inRally(match) && match.page !== "done";
  const undoAll = () => { setInk(null); setPending(null); setNote(""); setBFlash(null); };
  // 結束時把這一局收進清單，統計才看得到歷史
  const finishMatch = () => {
    undoAll();
    if (match && match.rallies.length) {
      setSets((S) => [...S.filter((x) => !isHeld(match, setId(x))), {
        at: Date.now(), teamId: match.teamId || activeId, teamName: team ? team.name : "",
        gameId: match.gameId, setNo: match.setNo, input: match.input, target: match.target,
        ...(match.video ? { video: match.video } : {}), ...(match.squad ? { squad: match.squad, practice: match.practice, worn: match.worn } : {}),
        court: match.court, setters: match.setters, mode: teamMode, liberoId: mLiberoId,
        ...(match.subs && match.subs.length ? { subs: match.subs } : {}), ...(match.libs ? { libs: match.libs } : {}),
        name: match.name || "", us: match.us, them: match.them, ...(match.split ? { split: true } : {}), ...(isPart(match) ? savePart(match) : { rallies: match.rallies }),
        startedAt: match.startedAt || null, endedAt: Date.now(),
        names: Object.fromEntries(roster.map((e) => [e.id, e.name || "？"])),
      }]);
    }
    if (match) setOpenGame(match.gameId);
    const later = !!match && !match.split && match.rallies.some(needsName);
    if (later) setAsking({ id: setId(match), saved: true });
    setMatch(null);
    setHist([]);
    setSubbing(false);
    setFixing(false);
    setFixed(null);
    setEndArmed(null);
    setMView(later ? "names" : "games");
  };
  const nameIdx = asking ? sets.findIndex((x) => x.teamId === activeId && setId(x) === asking.id) : -1;
  const nameSet = nameIdx >= 0 ? shownSets[nameIdx] : null;
  const nameIn = (idx, ri, who) => guardSet(idx, () => setSets((S) => S.map((x, i) => (i === idx
    ? { ...x, rallies: x.rallies.map((ra, j) => (j === ri ? { ...ra, who } : ra)) } : x))));
  const askEnd = (key, run) => () => {
    if ((match.winner && key !== "drop") || !match.rallies.length || endArmed === key) run();
    else setEndArmed(key);
  };
  const derived = hist.length || !mReady ? null : isPart(match) ? stepBackPart(match, serverOn) : stepBack(match, serverOn);
  const undoLabel = hist.length ? hist[hist.length - 1].label : derived ? derived.label : null;
  const undo = () => {
    if (!undoLabel) return;
    const back = hist.length ? keepStars(hist[hist.length - 1].m, match) : derived.run();
    setMatch(back);
    setSubbing(false);
    setFixing(false);
    setFixed(null);
    setSkipAt(fixed ? back.rallies.length : null);
    setHist((H) => H.slice(0, -1));
    setSaid((S) => ({ n: (S ? S.n : 0) + 1, text: `← 退回了「${undoLabel}」，現在 ${back.us}：${back.them}`, tone: C.ink }));
  };
  const star = (i) => setMatch((m) => ({ ...m, rallies: starRally(m.rallies, i) }));
  const reopen = (idx) => {
    const x = sets[idx];
    setHist([]);
    setSaid(null);
    setSkipAt(null);
    setSubbing(false);
    setFixing(false);
    setFixed(null);
    setEndArmed(null);
    setMatch(isPart(x) ? openPart({ ...x, startedAt: x.startedAt || x.at }, serverOn) : reopenSet({ ...x, startedAt: x.startedAt || x.at }, serverOn));
    setPicked([]);
    setMView("live");
  };
  const clearInk = () => setInk(null);
  const ralliesDone = match ? match.rallies.length : 0;
  const [blockRally, setBlockRally] = useState(ralliesDone);
  if (blockRally !== ralliesDone) { setBlockRally(ralliesDone); setBlockBy(null); } // 換下一球就重選攔網球員
  // 攔網按鈕：先把「按到什麼」顯示出來，過一下才真的送出
  useEffect(() => {
    if (!bFlash) return;
    const t = setTimeout(() => { actRef.current(bFlash.a); setBFlash(null); }, 420);
    return () => clearTimeout(t);
  }, [bFlash]);
  // 送出前先讓記號停留一下，使用者才看得到自己畫的被認成什麼
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => {
      // 攔網手勢會自己帶動作（touch／得分），其餘就是把記號送出去
      actRef.current(pending.act || { page: pending.page, mark: pending.mark });
      setPending(null);
    }, 420);
    return () => clearTimeout(t);
  }, [pending]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 1400);
    return () => clearTimeout(t);
  }, [note]);
  // 落點換算成「座標＋最近的球員」
  const markAt = (spots, x, y, kind, dir) => {
    let best = null, bd = Infinity;
    spots.forEach((s) => {
      const d = Math.hypot(s.xy[0] - x, s.xy[1] - y);
      if (d < bd) { bd = d; best = s; }
    });
    // 該格是自由球員替上場的話，記在自由身上，不能算給被替下的人
    const pid = best ? (best.lib ? (best.libId || "__libero") : best.e.id) : null;
    return { kind, x, y, dir: dir || null, src: match ? match.page : null, playerId: pid, dist: +bd.toFixed(3) };
  };

  const setMember = (id, patch) =>
    setRoster((R) => R.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const addMember = (fields) => setRoster((R) => (R.length >= ROSTER_LIMIT ? R : [...R, newPlayer(fields)]));
  const addNames = (text) => {
    setRoster((R) => [...R, ...splitNames(text, R).add.map((name) => newPlayer({ name }))]);
  };
  const keepWhy = (id) => {
    if (match && matchHere && (idsOf(match).includes(id) || id === mLiberoId)) return "這個人正在比賽，這一局存檔後才能刪除。";
    return zoneOf(id) ? "這個人在場上，要先到「比賽」的「正式陣容」換下來才能刪除。" : null;
  };
  const removeMember = (id) => {
    if (keepWhy(id)) return;
    patchTeam((t) => ({ ...t, roster: t.roster.filter((e) => e.id !== id), liberoId: t.liberoId === id ? null : t.liberoId }));
  };
  // 拖曳交換兩個號位（含空位）
  const swapZones = (a, b) =>
    setCourtSynced((cur) => {
      const n = [...cur];
      [n[a - 1], n[b - 1]] = [n[b - 1], n[a - 1]];
      return n;
    });
  const assign = (p, id) =>
    setCourtSynced((cur) => {
      const n = [...cur];
      if (id === null) { n[p - 1] = null; return n; } // 清空此位
      const from = n.indexOf(id);
      if (from >= 0) n[from] = n[p - 1]; // 已在場上＝兩人互換
      n[p - 1] = id;
      return n;
    });
  // 按模式：場上的人保留，依對角三組搬到新模式對應的號位，位置跟著人走（見 switchMode）
  const applyPreset = (key) => patchTeam((t) => switchMode(t, key));
  const modeButtons = () => MODE_ORDER.map((k) => (
    <button key={k} onClick={() => applyPreset(k)}
      style={{
        ...btn,
        background: teamMode === k ? C.ink : C.panel,
        color: teamMode === k ? C.paper : C.ink,
      }}>
      {MODE_LABEL[k] || k}
    </button>
  ));
  const [armedSet, setArmedSet] = useState(null);
  const [moreSet, setMoreSet] = useState(false);
  const [clearArmed, setClearArmed] = useState(false);
  useEffect(() => {
    if (!clearArmed) return;
    const t = setTimeout(() => setClearArmed(false), 3000);
    return () => clearTimeout(t);
  }, [clearArmed]);
  const pressClearCourt = () => {
    if (!clearArmed) { setClearArmed(true); return; }
    setClearArmed(false);
    patchTeam(clearCourt);
  };
  const zoneRole = (p) => (
    (teamMode && PRESETS[teamMode]) ? slotRoleAt(PRESETS[teamMode], p - 1, slotRot) : null);
  // 改動場上陣容時，若有模式就把位置同步成該號位應有的角色
  // 位置要跟「這一格現在顯示的位置」一致，所以同樣要算上偏移量（見 syncCourtRoles）
  const setCourtSynced = (fn) => patchTeam((t) => syncCourtRoles({ ...t, court: fn(t.court) }));
  /* 輪轉：場上的人往前挪一格（1→6→5→4→3→2→1），
     沒有指定球員的格子沒有東西可挪，靠 slotRot 帶著位置一起轉。
     court 本身仍然只存球員 id 或 null，不會被塞進虛擬球員。 */
  const rotateOne = () => patchTeam((t) => rotateTeam(t, 1));
  const rotateBack = () => patchTeam((t) => rotateTeam(t, -1));
  // 規則寫在人身上；再點一次同一格＝取消
  const clearAllPins = () =>
    setRoster((R) => R.map((e) => (e.libero || e.back ? { ...e, libero: false, back: null } : e)));
  // 把這位球員目前的後排設定，一次套用到所有同位置的人
  const applyBackToRole = (role, k) =>
    setRoster((R) => R.map((e) => (e.role === role ? { ...e, back: k } : e)));
  /* ---- 輸出 PNG --------------------------------------------------------
     直接用 Canvas 2D 逐格重畫整張輪轉表，不經過 SVG→圖片那條路——
     那條路在轉檔時載不到網頁字型，中文會變成方框。Canvas 的 fillText
     走瀏覽器自己的字型堆疊，中文正常。
     產生後顯示在彈窗裡：桌機按下載，手機長按圖片即可存到相簿。
     -------------------------------------------------------------------- */
  const exportPng = () => {
    setPngBusy(true);
    setTimeout(() => {
      try {
        const S = 2.6; // 解析度倍率
        const PAD = 18, LABEL_W = 92, CW = 100, CH = 148, GAP = 26, ROWGAP = 10, HEAD = 52;
        const W = PAD * 2 + LABEL_W + CW * SCENES.length + GAP;
        const H = PAD * 2 + HEAD + (CH + ROWGAP) * 6;
        const cv = document.createElement("canvas");
        cv.width = Math.round(W * S);
        cv.height = Math.round(H * S);
        const ctx = cv.getContext("2d");
        ctx.scale(S, S);
        ctx.fillStyle = C.paper;
        ctx.fillRect(0, 0, W, H);
        ctx.textBaseline = "alphabetic";

        const rr = (x, y, w, h, r) => {
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
          else ctx.rect(x, y, w, h);
        };
        const txt = (str, x, y, o = {}) => {
          const { size = 10, weight = 600, color = C.ink, align = "center" } = o;
          ctx.font = `${weight} ${size}px ${FONT}`;
          ctx.fillStyle = color;
          ctx.textAlign = align;
          ctx.fillText(str, x, y);
        };
        const hline = (x1, y, x2, color, w, alpha = 1) => {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.restore();
        };

        const drawCourt = (ox, oy, spots, ball, flag, rowColor, reach) => {
          ctx.fillStyle = C.court;
          rr(ox, oy, CW, 130, 4);
          ctx.fill();
          ctx.save();
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = C.courtDeep;
          ctx.fillRect(ox, oy, CW, 30);
          ctx.restore();
          hline(ox, oy + 30, ox + CW, C.line, 1.6);
          hline(ox, oy + 63, ox + CW, C.line, 0.9, 0.8);
          ctx.save();
          ctx.globalAlpha = flag ? 1 : 0.7;
          ctx.strokeStyle = flag ? C.warn : C.line;
          ctx.lineWidth = flag ? 2.2 : 0.9;
          rr(ox + 1, oy + 1, CW - 2, 128, 3);
          ctx.stroke();
          ctx.restore();
          if (reach) {
            ctx.save();
            rr(ox, oy, CW, VB_H, 4);
            ctx.clip();
            ctx.globalAlpha = 0.45;
            ctx.fillStyle = C.back;
            spots.filter((sp) => sp.xy[1] > NET_TOUCH && reach(sp)).forEach((sp) => {
              ctx.beginPath();
              ctx.arc(ox + sp.xy[0] * 100, oy + 30 + sp.xy[1] * 100, reach(sp), 0, Math.PI * 2);
              ctx.fill();
            });
            ctx.restore();
          }
          if (ball) {
            ctx.fillStyle = C.blue;
            ctx.beginPath();
            ctx.arc(ox + BALL_X[ball] * 100, oy + 14, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
          const setterAt = setterPos(Object.fromEntries(spots.map((sp) => [sp.pos, sp.e])), teamMode);
          spots.forEach((sp) => {
            const cx = ox + sp.xy[0] * 100;
            const cy = oy + 30 + sp.xy[1] * 100;
            ctx.beginPath();
            ctx.arc(cx, cy, 9, 0, Math.PI * 2);
            ctx.fillStyle = sp.lib ? C.ink : rowColor && BACK.includes(sp.pos) ? C.back : C.court;
            ctx.fill();
            if (sp.pos === setterAt) {
              ctx.strokeStyle = C.red;
              ctx.lineWidth = 1.4;
              ctx.stroke();
            }
            const ghost = !showRole && !!(sp.e && sp.e.placeholder);
            const lab = showRole
              ? (sp.lib ? "L" : sp.tag || ROLE_ABBR[sp.e.role] || "？")
              : sp.lib ? (sp.libName || "L") : sp.e.name || sp.tag || ROLE_ABBR[sp.e.role] || "？";
            txt(lab, cx, cy + 3.4, {
              size: String(lab).length > 1 ? 8 : 10,
              weight: sp.lib ? 800 : 600, color: sp.lib ? C.paper : ghost ? C.muted : C.ink,
            });
          });
        };

        const colX = (i) => PAD + LABEL_W + CW * i + (i >= 2 ? GAP : 0);

        txt("排球輪轉表", PAD, PAD + 15, { size: 15, weight: 800, align: "left" });
        const gy = PAD + HEAD - 20;
        txt("發球權", colX(0) + CW, gy, { size: 9.5, color: C.muted });
        txt("對方進攻（我方發球時）", colX(2) + CW * 1.5, gy, { size: 9.5, color: C.muted });
        hline(colX(0), gy + 4, colX(0) + CW * 2, C.edge, 1);
        hline(colX(2), gy + 4, colX(2) + CW * 3, C.edge, 1);
        SCENES.forEach((sc, i) => {
          const lb = sc.id === "recv" ? `接發（${RECV_N[recvMode] || "5"}人）` : sc.label;
          txt(lb, colX(i) + CW / 2, PAD + HEAD - 4, { size: 10.5, weight: 700, color: C.muted });
        });

        for (let r = 0; r < 6; r++) {
          const oy = PAD + HEAD + (CH + ROWGAP) * r;
          txt(`R${r + 1}`, PAD, oy + 12, { size: 11, weight: 700, color: C.muted, align: "left" });
          const occ = occupancy(chart, r);
          [...FRONT, ...BACK].forEach((pz, n) => {
            const e = occ[pz];
            const lb = e ? (showRole || !e.name ? tagOf(chart, r, e) : e.name) : "？";
            txt(lb, PAD + 14 + (n % 3) * 26, oy + 32 + Math.floor(n / 3) * 20,
              { size: String(lb).length > 1 ? 12 : 14, weight: 800, color: e && e.placeholder && !showRole ? C.muted : C.ink });
          });
          SCENES.forEach((sc, i) => {
            const fm = form(chart, r, sc.id);
            const ox = colX(i);
            if (!fm.ok) {
              ctx.save();
              ctx.strokeStyle = C.warn;
              ctx.setLineDash([3, 3]);
              ctx.lineWidth = 1.5;
              rr(ox + 2, oy, CW - 4, 130, 6);
              ctx.stroke();
              ctx.restore();
              txt("無法解析", ox + CW / 2, oy + 62, { size: 10, color: C.warn });
              txt(fm.reason, ox + CW / 2, oy + 76, { size: 10, color: C.warn });
              return;
            }
            drawCourt(ox, oy, fm.spots, sc.ball && DEF_MAP[sc.id], false, sc.id !== "serve", sc.ball ? reachOf : null);
          });
        }

        setPngUrl(cv.toDataURL("image/png"));
      } catch {
        setPngUrl("error");
      }
      setPngBusy(false);
    }, 30);
  };
  // 場上同位置（恰好兩人）的配對，供一鍵互換
  // 場上同位置（恰好兩格）的配對，供一鍵互換。沒指定球員的格子也算，
  // 但兩格都沒人時互換看不出差別，所以至少要有一個真人才列出來
  const sameRolePairs = useMemo(() => {
    const byRole = {};
    lineup.forEach((e, i) => {
      if (!e || !e.role) return;
      (byRole[e.role] = byRole[e.role] || []).push(i);
    });
    return ROLE_LIST
      .filter((r) => (byRole[r] || []).length === 2 && byRole[r].some((i) => lineup[i] && !lineup[i].placeholder))
      .map((r) => ({ role: r, idx: byRole[r] }));
  }, [lineup]);
  const swapSame = (idx) =>
    setCourt((cur) => {
      const n = [...cur];
      [n[idx[0]], n[idx[1]]] = [n[idx[1]], n[idx[0]]];
      return n;
    });

  const btn = baseBtn;
  const card = baseCard;
  const SHEET_GAP = 26;
  const groupHead = {
    fontSize: 10, color: C.muted, textAlign: "center", letterSpacing: "0.12em",
    borderBottom: `1px solid ${C.edge}`, paddingBottom: 3,
  };

  const selEntry = selZone ? zoneEntry(selZone) : null;
  const selOpen = !!selZone;
  const libPair = liberoClash(court.map((id) => byId[id]));
  const libBlock = selEntry && !selEntry.libero && !libPair
    ? liberoClash(court.map((id) => (id === selEntry.id ? { ...selEntry, libero: true } : byId[id]))) : null;

  const arranging = !!squad && !squad.fixed && !squad.pub && tab === "setup" && isCaptain;
  const patchPractice = (fn) => patchBase((t) => ({ ...t, practice: fn(practiceOf(t)) }));
  const strip = (() => {
    if (!team || tool || tab === "flow") return null;
    const boss = viewRole === "captain";
    const first = setupStep(baseTeam);
    const jump = (s) => (s.button && s.go !== tab ? [[s.button, () => goMain(s.go)]] : []);
    if (boss && first.at === 0) return <StepStrip step={first} actions={jump(first)} />;
    if (arranging) return null;
    if (tab === "setup" && first.at === 3) return null;
    if (boss && ["players", "setup"].includes(tab)) return <StepStrip step={first} actions={first.at < 3 ? jump(first) : [["去排練習", () => goMain("practice")], ["去記比賽", () => goMain("match")]]} />;
    if (tab === "match" && !["live", "names", "report"].includes(mView)) {
      const game = games.find((g) => g.id === openGame && g.teamId === activeId);
      if (!game || match) return null;
      const s = matchStep({ game, sets: game ? shownSets.filter((x) => x.gameId === game.id) : [], ready: court.every(Boolean), member: !boss });
      return <StepStrip step={s} />;
    }
    return null;
  })();
  const lockedTeam = (id) => shared.on && shared.me.role === "member" && shared.team.id === id;
  const backupBox = (
    <div style={{ marginTop: 16, paddingTop: 10, borderTop: `1px solid ${C.edge}` }}>
      <div style={{ fontSize: 12, fontWeight: 800 }}>資料備份</div>
      <div style={{ fontSize: 11, color: C.muted, marginTop: 3, marginBottom: 6 }}>
        {store.sync ? "資料會存在這台裝置的瀏覽器，也會存進資料庫，別台裝置打開看得到。" : shared.on ? "「" + shared.team.name + "」會跟全隊一起更新，其他隊伍只存在這台裝置。" : "資料只存在這台裝置的瀏覽器裡。"}匯出的檔案可以在別台裝置匯入，或在資料不見時還原。
      </div>
      <div className="flex gap-1 flex-wrap">
        <button onClick={exportBackup} style={{ ...btn, fontWeight: 700 }}>匯出備份</button>
        <button disabled={otherTab}
          onClick={() => (pendingImport ? confirmImport() : importRef.current && importRef.current.click())}
          style={{ ...btn, fontWeight: 700, opacity: otherTab ? 0.4 : 1, background: pendingImport ? C.red : C.panel, color: pendingImport ? C.paper : C.ink }}>
          {pendingImport ? "再按一次確認匯入" : "匯入備份"}
        </button>
        <input ref={importRef} type="file" accept=".json,application/json" style={{ display: "none" }}
          onChange={(ev) => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ""; importBackup(f); }} />
      </div>
      {loaded && oldBackup() && (
        <div style={{ marginTop: 8 }}>
          <button onClick={() => { download(oldBackup(), backupFileName().replace("備份", "更新前的備份")); setBackupMsg({ ok: true, text: "已下載更新前的紀錄" }); }} style={btn}>下載更新前的紀錄</button>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>換成新版時，原本的紀錄另外留了一份。要還原就下載後按「匯入備份」。</div>
        </div>
      )}
      <button onClick={clearSaved} disabled={otherTab || newerSave} style={{ ...btn, border: "none", background: "none", paddingLeft: 0, color: C.muted, fontSize: 11, opacity: otherTab || newerSave ? 0.4 : 1 }}>
        {armedTeam === "__all" ? "確定全部清除，救不回來" : "清除儲存並還原預設"}
      </button>
      {pendingImport && (
        <div style={{ fontSize: 11, marginTop: 6, color: C.red, fontWeight: 700 }}>{newerSave ? "匯入會覆蓋這台裝置上比較新的資料，確定嗎？3 秒內再按一次確認。" : "匯入會覆蓋目前所有資料，確定嗎？3 秒內再按一次確認。"}</div>
      )}
      {backupMsg && (
        <div style={{ fontSize: 11, marginTop: 6, color: backupMsg.ok ? C.green : C.red, fontWeight: 700 }}>{backupMsg.text}</div>
      )}
    </div>
  );

  return (
    <div onClick={() => setSelZone(null)}
      style={{
        fontFamily: FONT, color: C.ink, minHeight: "100vh", padding: 14, paddingBottom: team ? 96 : 14, background: C.paper,
      }}>
      <div style={{ maxWidth: 1080, margin: "0 auto" }}>
      <style>{`
        .print-title { display: none; }
        @media print {
          .no-print { display: none !important; }
          .print-title { display: block !important; }
          .sheet-row { break-inside: avoid; }
        }
      `}</style>
      {saveFailed && (
        <div className="no-print" style={{ ...card, borderColor: C.red, background: C.red, color: C.paper, marginBottom: 8, padding: 9, fontSize: 12, fontWeight: 700 }}>
          自動存檔失敗，資料可能沒有保存，請先匯出備份
        </div>
      )}
      {store.sync && <SyncNotice sync={store.sync} onBackup={exportBackup} />}
      {!SYNC_ENABLED && invite && (
        <JoinCard token={invite} shared={shared} disabled={!loaded || otherTab || newerSave}
          onDone={(id) => { setInvite(null); if (id) { setActiveId(id); setTab(null); setMView("games"); } }} />
      )}
      {shared.on && !invite && <ShareNotice shared={shared} refused={refused} onSeen={() => setRefused(null)} onManage={() => { setTool("share"); }} />}
      {otherTab && (
        <div className="no-print flex items-center gap-2 flex-wrap" style={{ ...card, borderColor: "#D9A621", background: "#F6E3A1", color: C.ink, marginBottom: 8, padding: 9, fontSize: 12, fontWeight: 700 }}>
          <span style={{ flex: 1, minWidth: 0 }}>這份資料在另一個分頁被修改了，請重新整理這一頁，避免互相覆蓋（這一頁已暫停存檔）</span>
          <button onClick={() => window.location.reload()} style={{ ...btn, fontWeight: 700 }}>重新整理</button>
        </div>
      )}
      {FRESH && (
        <div role="note" aria-label="從頭試用" className="no-print" style={{ ...card, padding: 10, marginBottom: 8, fontSize: 13 }}>
          <div><b>從頭試用</b>：這裡的資料關掉分頁就不見，不會動到你原本的隊伍。</div>
          <div className="flex gap-2" style={{ marginTop: 8 }}>
            <button onClick={() => window.location.assign("/?try=new")} style={btn}>再從頭來一次</button>
            <button onClick={() => window.location.assign("/")} style={btn}>回到原本的資料</button>
          </div>
        </div>
      )}
      {newerSave && (
        <div className="no-print flex items-center gap-2 flex-wrap" style={{ ...card, borderColor: "#D9A621", background: "#F6E3A1", color: C.ink, marginBottom: 8, padding: 9, fontSize: 12, fontWeight: 700 }}>
          <span style={{ flex: 1, minWidth: 0 }}>這台裝置的資料是比較新的版本存的，這一頁讀不出來，所以先顯示預設隊伍。原本的資料還在；這一頁已暫停存檔，現在匯出的備份也不會有原本的資料。請重新整理，更新網頁</span>
          <button onClick={() => window.location.reload()} style={{ ...btn, fontWeight: 700 }}>重新整理</button>
        </div>
      )}
      <div className="flex items-baseline justify-between flex-wrap gap-2 mb-2 no-print">
        <div>
          {team ? (
            <button onClick={leaveTeam} aria-label={`${team.name || "未命名"}，切換隊伍`} title="切換隊伍" style={{ border: "none", background: "none", padding: "6px 0", fontFamily: FONT, fontSize: 19, fontWeight: 800, color: C.ink, cursor: "pointer" }}>
              {team.name || "未命名"} <span aria-hidden style={{ fontSize: 13, color: C.muted }}>▾</span>
            </button>
          ) : <div style={{ fontSize: 19, fontWeight: 800 }}>Volley Lab</div>}
          {!team && <div style={{ fontSize: 11, color: C.muted }}>尚未選擇隊伍</div>}
        </div>
        {team && tool !== "settings" && <button aria-label="隊伍設定" onClick={() => { setTool("settings"); window.scrollTo(0, 0); }} style={{ ...baseBtn, border: "none", background: "none", color: C.muted, fontSize: 15, minHeight: 44, padding: "0 2px" }}>設定</button>}
      </div>
      {team && asMember && (
        <div role="note" className="no-print flex items-center gap-2" style={{ ...card, padding: 10, marginBottom: 8, borderColor: C.ink, fontSize: 13, fontWeight: 700 }}>
          <span style={{ flex: 1 }}>這是隊員看到的樣子。{myId ? "「我的」是你自己的。" : "你的連結沒有對到名單上的人，所以「我的」是空的。"}</span>
          <button onClick={() => { setAsMember(false); setSquadSel(null); toPractice(); }} style={btn}>回到管理</button>
        </div>
      )}
      {team && tool && (
        <div style={card}>
          <BackHead text={{ settings: "設定", help: "怎麼用", share: "大家的連結", backup: "資料備份" }[tool]} onBack={() => setTool(tool === "settings" ? null : "settings")} />
          {tool === "settings" ? <SettingsList rows={[
            ...(SYNC_ENABLED ? [] : [["大家的連結", "傳連結給隊友，一起更新", () => setTool("share")]]),
            ["資料備份", "存一份檔案，或從檔案還原", () => setTool("backup")],
            ...(!asMember && viewRole !== "member" ? [["看隊員看到的樣子", "確認學妹看得到什麼", () => { setAsMember(true); setSquadSel(null); setMView("games"); toPractice(); }]] : []),
            ["怎麼用", "每件事的步驟", () => setTool("help")],
          ]} /> : tool === "help" ? <Guide list={viewRole === "member" ? MEMBER_GUIDE : GUIDE} onGo={goMain} /> : tool === "share" ? FRESH ? <div style={{ marginTop: 14, fontSize: 14 }}>從頭試用不會連到大家的資料，所以這裡不能共用。</div> : loaded && <SharePanel shared={shared} teams={teams} /> : backupBox}
        </div>
      )}

      {team && inLineup && !squad && <BackHead text="正式陣容" onBack={() => { setTrying(false); setSelZone(null); setTab("match"); }} />}
      {strip}

      {/* 團隊選擇：沒有選定團隊時就只有這一頁 */}
      {!team && (
        <div style={card}>
          <div style={{ fontSize: 14, fontWeight: 800, borderBottom: `2px solid ${C.ink}`, display: "inline-block", paddingBottom: 2 }}>
            選擇隊伍
          </div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 6, marginBottom: 10 }}>
            {shared.on && shared.me.role === "member" ? "點「進入」就看得到你的隊伍。" : "第一次用：打上隊名，按「＋ 建立隊伍」。已經有隊伍的，按「進入」。點兩下隊伍名稱可改名。"}
          </div>

          {teams.length === 0 && (
            <div style={{
              fontSize: 12, color: C.muted, padding: "14px 10px", marginBottom: 10,
              border: `1px dashed ${C.edge}`, borderRadius: 8, textAlign: "center",
            }}>
              還沒有任何隊伍，先在下面建立一個
            </div>
          )}

          {teams.map((t) => (
            <div key={t.id} className="flex items-center gap-2 mb-1"
              style={{ padding: "8px 10px", border: `1px solid ${C.edge}`, borderRadius: 8, background: "#fff" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {renaming === t.id ? (
                  <input value={t.name} autoFocus
                    onChange={(ev) => renameTeam(t.id, ev.target.value)}
                    onBlur={() => setRenaming(null)}
                    onKeyDown={(ev) => (ev.key === "Enter" || ev.key === "Escape") && setRenaming(null)}
                    placeholder="隊伍名稱"
                    style={{
                      width: "100%", fontFamily: FONT, fontSize: 14, fontWeight: 800, color: C.ink,
                      padding: "1px 3px", marginLeft: -4, borderRadius: 5,
                      border: `1px solid ${C.ink}`, background: "#fff",
                    }} />
                ) : (
                  <div onDoubleClick={() => { if (!lockedTeam(t.id)) setRenaming(t.id); }}
                    style={{ fontSize: 14, fontWeight: 800, cursor: "text" }}>
                    {t.name || "未命名"}
                  </div>
                )}
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                  {t.roster.length} 名球員・場上 {t.court.filter(Boolean).length}/6
                </div>
              </div>
              <button onClick={() => { setActiveId(t.id); setSquadSel(null); toPractice(); setTab(null); setOpenGame(null); setMView("games"); setSelZone(null); }}
                style={{ ...btn, background: C.ink, color: C.paper, fontWeight: 700 }}>
                進入
              </button>
              {!lockedTeam(t.id) && <button onClick={() => removeTeam(t.id)} style={{ ...btn, color: armedTeam === t.id ? C.paper : C.red, background: armedTeam === t.id ? C.red : C.panel }}>
                {armedTeam === t.id ? (shared.on && shared.team.id === t.id ? "只從這台裝置拿掉" : "連同比賽紀錄一起刪除") : "刪除"}
              </button>}
            </div>
          ))}

          {!(shared.on && shared.me.role === "member") && <div className="flex gap-1 mt-3">
            <input value={newName} onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTeam()}
              placeholder="隊伍名稱"
              style={{
                flex: 1, fontFamily: FONT, fontSize: 13, padding: "8px 10px",
                borderRadius: 8, border: `1px solid ${C.edge}`, background: "#fff", color: C.ink,
              }} />
            <button onClick={addTeam} disabled={!newName.trim()}
              style={{ ...btn, fontWeight: 700, opacity: newName.trim() ? 1 : 0.4 }}>
              ＋ 建立隊伍
            </button>
          </div>}

          {!SYNC_ENABLED && !FRESH && loaded && <SharePanel shared={shared} teams={teams} />}

          {backupBox}
        </div>
      )}

      {team && tab === "practice" && (
        <PracticePage key={`${team.id}-${practiceAt.n}`} team={team} games={games} me={asMember ? { id: "me", name: "", playerId: null, ...(inShared ? shared.me : {}), role: "member" } : inShared ? shared.me : null}
          start={practiceAt.date} at={practiceAt.view} lineup={squadLineup(team)}
          onOpen={(date, i, k) => { setSquadSel({ team: activeId, date, i, pub: true }); setSelZone(null); setTab(k); }}
          onLineup={(date, i) => { setSquadSel({ team: activeId, date, i }); setSelZone(null); setTab("setup"); }}
          onPractice={patchPractice}
          whoDid={(ids) => {
            const [x] = inShared ? ids.map((id) => shared.meta[`day:${id}`]).filter(Boolean).sort((a, b) => b.at - a.at) : [];
            return x ? { name: nameBy(x.editor), at: x.at } : null;
          }}
          onTally={(id, date, key, value) => patchBase((t) => ({ ...t, roster: putTally(t.roster, id, date, key, value) }))}
          onBalls={(date, key, n) => patchBase((t) => ({ ...t, roster: setBalls(t.roster, date, key, n) }))}
          onAnalysis={() => goMain("analysis")}
          onGames={() => { setTab("match"); setMView("games"); }} />
      )}

      {team && tab === "analysis" && (
        <AnalysisPage key={team.id} roster={baseTeam.roster} sets={countedSets(shownSets.filter((x) => x.teamId === activeId))}
          games={games.filter((g) => g.teamId === activeId)} all={shownSets.filter((x) => x.teamId === activeId)} onRecord={isCaptain && viewRole === "captain" ? () => toPractice(null, "tally") : null} />
      )}

      {arranging && <BackHead text={`${dayText(squad.date)}${squadName(squad.i)}的站位`} onBack={() => toPractice(squad.date, "squads")} />}
      {squad && !squad.fixed && !arranging && (
        <SquadBar i={squad.i} date={dayText(squad.date)} seeOnly={!!squad.pub} onBack={() => toPractice(squad.date, squad.pub ? null : "squads")}
          recording={tab === "match"} onRecord={recordSquad} onFormal={() => setSquadSel(null)}
          note={((squad.pub ? practiceOf(baseTeam).pubs[squad.date] : dayOf(practiceOf(baseTeam), squad.date)).teams[squad.i] || {}).note || ""} />
      )}
      {team && inLineup && (
        <>
          {!arranging && <SubTabs label="怎麼看陣容" now={tab} onGo={(k) => { setSelZone(null); setTab(k); }}
            tabs={onlyLook || (squad && squad.pub) ? [["flow", "一球一球走"], ["sheet", "六輪全圖"]] : [["setup", "排人"], ["sheet", "六輪全圖"], ["anchor", "微調站位"]]} />}
          {(inShared || asMember) && !squad && (
            <div role="note" className="flex items-center gap-2 flex-wrap no-print" style={{ marginBottom: 8, padding: 10, borderRadius: 10, background: C.panel, border: `1px solid ${C.edge}`, fontSize: 13 }}>
              <span style={{ flex: 1, minWidth: 180 }}>
                {isCaptain ? "你排的陣容會更新給全隊看。" : shared.own ? "這是你自己試排的，只有你看得到。" : onlyLook ? "這是管理員排的陣容。" : "這是管理員排的陣容。你可以改來試試看，改了只有你看得到。"}
              </span>
              {!isCaptain && shared.own && <button onClick={() => share.useOfficial()} style={btn}>換回管理員排的</button>}
              {onlyLook && !asMember && <button onClick={arrange} style={btn}>我要試排</button>}
              {viewRole === "member" && !onlyLook && <button onClick={() => { setTrying(false); setTab("sheet"); }} style={btn}>試排好了</button>}
            </div>
          )}
        </>
      )}
      {team && tab === "flow" && (
        <FlowPanel court={lineup.map((e) => (e ? e.id : null))} mySlot={myId ? court.indexOf(myId) : -1}
          nameOf={(id) => ((lineup.find((e) => e && e.id === id) || {}).name) || "1 號位的人"}
          draw={(scene, r, serving) => {
            const fm = form(lineup, r, scene, serving);
            if (!fm.ok) return <div style={{ fontSize: 14, color: C.warn }}>這一隊的陣容還沒排滿，排好就看得到站位。</div>;
            return <Court teamMode={teamMode} fluid ball={{ d1: "R", d2: "C", d3: "L" }[scene]} spots={fm.spots.map((s) => (myId && (s.lib ? s.libId : (s.e || {}).id) === myId ? { ...s, strong: true } : s))} />;
          }} />
      )}
      {team && inLineup && issues.length > 0 && (
        <div className="no-print" style={{ ...card, borderColor: C.warn, marginBottom: 8, padding: 9 }}>
          <div style={{ fontSize: 12, color: C.warn, fontWeight: 700 }}>
            位置錯誤 {issues.length} 處
          </div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 3, lineHeight: 1.8 }}>
            {issues.slice(0, 3).map((t) => <div key={t}>{t}</div>)}
            <div style={{ marginTop: 3 }}>
              判定只看<b>發球員擊球那一瞬間</b>；球一離手就可以自由跑位。
            </div>
          </div>
        </div>
      )}

      {/* ① 名單 */}
      {team && tab === "setup" && (
        <div style={card}>
          {arranging && team.mode && (
            <label className="flex items-center gap-2" style={{ marginBottom: 10, fontSize: 16 }}>陣形
              <select aria-label="陣形" value={team.mode} onChange={(ev) => applyPreset(ev.target.value)} style={{ flex: 1, fontFamily: FONT, fontSize: 16, minHeight: 44, padding: "0 8px", borderRadius: 10, border: `1px solid ${C.edge}`, background: C.panel, color: C.ink }}>
                {MODE_ORDER.map((k) => <option key={k} value={k}>{MODE_LABEL[k] || k}</option>)}
              </select>
            </label>
          )}
          {!arranging && <div style={{ fontSize: 14, fontWeight: 800, borderBottom: `2px solid ${C.ink}`, display: "inline-block", paddingBottom: 2 }}>
            輪轉順序
          </div>}
          <span style={{ fontSize: 13, color: C.muted, marginLeft: arranging ? 0 : 8 }}>點圓圈選人；按住拖到另一格，兩個人就互換</span>

          {!team.mode && (
            <div role="note" style={{ marginTop: 10, padding: 12, borderRadius: 10, background: "#FBF0CF" }}>
              <div style={{ fontSize: 15, fontWeight: 800 }}>先選陣形，再排人</div>
              <div style={{ fontSize: 12, margin: "4px 0 8px" }}>位置由陣形決定。先排人再選陣形，每個人的位置會變，要重新檢查。</div>
              <div className="flex gap-1 flex-wrap">{modeButtons()}</div>
            </div>
          )}
          <CourtEditor teamMode={teamMode} zoneEntry={zoneEntry} selZone={selZone} onTap={setSelZone} onSwap={swapZones} zoneRole={zoneRole} />

          {selOpen && (
            <div onClick={(ev) => ev.stopPropagation()}
              style={{
                marginTop: 10, padding: 10, borderRadius: 10,
                border: `1.5px solid ${C.ink}`, background: "#fff",
              }}>
              <div className="flex items-center justify-between mb-2">
                <div style={{ fontWeight: 800, fontSize: 13 }}>
                  {selZone}號位
                  <span style={{ fontSize: 11, color: C.muted, fontWeight: 400, marginLeft: 6 }}>
                    {ZONE_NAME[selZone]}・{selEntry ? selEntry.name || "？" : "空位"}
                  </span>
                </div>
                <button onClick={() => setSelZone(null)} style={{ ...btn, padding: "3px 8px" }}>收合</button>
              </div>

              <div className="flex items-center gap-1 flex-wrap" style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>
                <span style={{ flex: 1 }}>
                  點名字就排進這一格。比賽表現好的在前面，還沒有比賽數據的在後面
                  {bench.length > pickLimit && `，還有 ${bench.length - pickLimit} 人沒顯示`}
                </span>
                <button onClick={() => setPickSet(!pickSet)} aria-expanded={pickSet} style={{ ...btn, padding: "3px 8px", fontSize: 11 }}>設定</button>
              </div>
              {pickSet && (
                <div className="flex items-center gap-1 flex-wrap mb-2" style={{ fontSize: 11 }}>
                  <span style={{ color: C.muted }}>最多顯示：</span>
                  {[5, 10, 15, 20, 40].map((n) => (
                    <button key={n} onClick={() => patchTeam((t) => ({ ...t, pickLimit: n }))} aria-pressed={pickLimit === n}
                      style={{ ...btn, padding: "3px 9px", background: pickLimit === n ? C.ink : C.panel, color: pickLimit === n ? C.paper : C.ink }}>
                      {n} 人
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-1 flex-wrap mb-2">
                {roster.length === 0 && (
                  <span style={{ fontSize: 11, color: C.muted }}>還沒有球員，先到「球員」新增</span>
                )}
                {bench.slice(0, pickLimit).map((e) => (
                  <button key={e.id} onClick={() => assign(selZone, e.id)}
                    style={{ ...btn, padding: "5px 9px", opacity: e.name ? 1 : 0.5 }}>
                    {e.name || "？"}
                    {Number.isInteger(e.number) && <span style={{ fontSize: 10, color: C.muted, marginLeft: 4 }}>#{e.number}</span>}
                  </button>
                ))}
                {roster.length > 0 && bench.length === 0 && (
                  <span style={{ fontSize: 11, color: C.muted }}>沒有其他球員可以排了</span>
                )}
                {selEntry && (
                  <button onClick={() => assign(selZone, null)}
                    style={{ ...btn, padding: "5px 9px", color: C.warn }}>清空此位</button>
                )}
              </div>

              {selEntry && (<>
              {backMode === "custom" && (
                <>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>
                    後排防守位置<span style={{ marginLeft: 4 }}>（他輪到後排時要守哪裡）</span>
                  </div>
                  <div className="flex gap-1 flex-wrap mb-1">
                    {[[null, "不指定"], ["L", "守左"], ["C", "守中"], ["R", "守右"]].map(([k, l]) => {
                      const on = (selEntry.back || null) === k;
                      return (
                        <button key={l} onClick={() => setMember(selEntry.id, { back: k })}
                          style={{
                            ...btn, padding: "6px 11px", fontWeight: on ? 700 : 400,
                            background: on ? C.blue : C.panel, color: on ? "#fff" : C.ink,
                          }}>
                          {l}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-1 flex-wrap items-center mb-2">
                    {selEntry.role && (
                      <button onClick={() => applyBackToRole(selEntry.role, selEntry.back || null)}
                        style={{ ...btn, padding: "5px 9px", fontSize: 11 }}>
                        套用到所有{selEntry.role}
                      </button>
                    )}
                    {roster.some((e) => e.libero || e.back) && (
                      <button onClick={clearAllPins}
                        style={{ ...btn, padding: "5px 9px", fontSize: 11, marginLeft: "auto", color: C.warn }}>
                        全部清除
                      </button>
                    )}
                  </div>
                </>
              )}
              <div className="flex gap-1 flex-wrap items-center">
                <button onClick={() => setMember(selEntry.id, { libero: !selEntry.libero })} disabled={!!libBlock}
                  style={{
                    ...btn, padding: "5px 9px", fontSize: 11,
                    background: selEntry.libero ? C.ink : C.panel,
                    color: selEntry.libero ? C.paper : C.ink, opacity: libBlock ? 0.4 : 1,
                  }}>
                  替自由 L
                </button>
                <span style={{ fontSize: 13, color: C.muted }}>
                  {libBlock
                    ? `自由球員一次只能換一個人。${libBlock.map((e) => e.name || "？").join("和")}會同時在後排，要先取消另一位，或改選對角的人`
                    : selEntry.libero ? "已經設定好，再按一次取消" : "按下去，後排就由自由球員替他守"}
                </span>
              </div>
              {!libBlock && (
                <ul style={{ fontSize: 13, color: C.muted, lineHeight: 1.7, margin: "6px 0 0", paddingLeft: 18, listStyle: "disc" }}>
                  <li><b>輪到{selEntry.name || "他"}發球：</b>自己發，自由球員不能幫忙發。發完留在場上，把這一球打完。</li>
                  <li><b>這一球死球後：</b>我們得分，{selEntry.name || "他"}繼續發；對方得分，就可以換自由球員上來。</li>
                  <li><b>轉到前排：</b>自由球員下去，{selEntry.name || "他"}回來打。</li>
                </ul>
              )}
              </>)}
            </div>
          )}

          {!arranging && <div className="flex items-center gap-1 flex-wrap mt-3">
            {team.mode && <span style={{ fontSize: 11, color: C.muted }}>陣形：</span>}
            {team.mode && modeButtons()}
          </div>}
          {MODE_DESC[team.mode] && (
            <div style={{ fontSize: 13, color: C.muted, marginTop: 4, lineHeight: 1.7 }}>{MODE_DESC[team.mode]}</div>
          )}
          <div className="flex items-center gap-1 flex-wrap mt-2">
            <span style={{ fontSize: 11, color: C.muted }}>自由球員：</span>
            <select value={liberoId || ""} onChange={(e) => setLiberoId(e.target.value)}
              style={{
                fontFamily: FONT, fontSize: 12, padding: "5px 6px", borderRadius: 8,
                border: `1px solid ${liberoId ? C.ink : C.edge}`, background: C.panel, color: C.ink,
              }}>
              <option value="">未指定（圖上顯示 L）</option>
              {roster.filter((e) => e.id === liberoId || (!court.includes(e.id) && inSquad(e.id))).map((e) => (
                <option key={e.id} value={e.id}>{e.name || "？"}{court.includes(e.id) ? "（也在場上，請換人）" : ""}</option>
              ))}
            </select>
          </div>

          <div style={{ fontSize: 13, color: C.muted, marginTop: 4, lineHeight: 1.7 }}>
            自由球員不算在場上六個人裡。先在上面選誰當自由球員，再點球場上要讓他替的人，按「替自由 L」。
          </div>
          {libPair && (
            <div role="alert" style={{ fontSize: 13, color: C.red, fontWeight: 700, marginTop: 4, lineHeight: 1.7 }}>
              {libPair.map((e) => e.name || "？").join("和")}都設了「替自由 L」，但是會同時在後排，自由球員只能換其中一位。請取消一位，或讓他們站對角。
            </div>
          )}
          {arranging && (
            <SquadNote i={squad.i} onRecord={recordSquad} value={(dayOf(practiceOf(baseTeam), squad.date).teams[squad.i] || {}).note || ""}
              onNote={(note) => patchPractice((p) => patchSquad(p, squad.date, squad.i, { note }))} />
          )}
          {arranging && (
            <div className="flex gap-2" style={{ marginTop: 10 }}>
              <button onClick={() => setTab("sheet")} style={{ ...btn, flex: 1, minHeight: 44, fontSize: 15 }}>六輪全圖</button>
              <button onClick={() => setTab("anchor")} style={{ ...btn, flex: 1, minHeight: 44, fontSize: 15 }}>微調站位</button>
            </div>
          )}
          {arranging && <button onClick={() => setMoreSet(!moreSet)} aria-expanded={moreSet || clashes.length > 0} style={{ ...btn, width: "100%", minHeight: 44, marginTop: 8, fontSize: 15 }}>後排防守、輪轉和清除</button>}
          {(!arranging || moreSet || clashes.length > 0) && <>
          <div className="flex items-center gap-1 flex-wrap mt-2">
            <span style={{ fontSize: 11, color: C.muted }}>後排防守：</span>
            {[["def", "預設換位"], ["none", "照輪轉"], ["custom", "特殊"]].map(([k, l]) => (
              <button key={k} onClick={() => setBackMode(k)}
                style={{
                  ...btn,
                  background: backMode === k ? C.ink : C.panel,
                  color: backMode === k ? C.paper : C.ink,
                }}>
                {l}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 13, color: C.muted, marginTop: 4, lineHeight: 1.7 }}>
            {backMode === "def" && backRuleText(teamMode)}
            {backMode === "none" && KEEP_ZONE_TEXT}
            {backMode === "custom" && "自己決定每個人守哪裡：點場上的人，選他輪到後排時守左、守中或守右。沒選的人會補上剩下的位置。"}
          </div>

          {clashes.length > 0 && (
            <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 12, paddingTop: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>有兩個人要守同一個位置</div>
              <div style={{ fontSize: 13, color: C.muted, marginBottom: 6 }}>
                點名字，選那一輪由誰守，另一個人會去守剩下的位置
              </div>
              {clashes.map((c) => {
                const key = `${c.r}:${c.slot}`;
                const win = pri[key];
                return (
                  <div key={key} className="flex items-center gap-1 flex-wrap mb-1">
                    <span style={{ fontFamily: MONO, fontSize: 11, color: C.muted, width: 26 }}>R{c.r + 1}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, width: 40 }}>{PIN_NAME[c.slot]}</span>
                    {c.players.map((e) => (
                      // 還沒指定球員的格子沒有個人設定可調，顯示位置簡寫但不能點
                      <button key={e.id} onClick={e.placeholder ? undefined : () => setPri(c.r, c.slot, e.id)}
                        disabled={!!e.placeholder}
                        style={{
                          ...btn, padding: "4px 10px", fontWeight: 700,
                          background: win === e.id ? C.blue : C.panel,
                          color: e.placeholder ? C.muted : win === e.id ? "#fff" : C.ink,
                        }}>
                        {e.name || ROLE_ABBR[e.role] || "？"}
                      </button>
                    ))}
                    {!win && <span style={{ fontSize: 13, color: C.muted }}>還沒選，先照 5、6、1 號位的順序</span>}
                  </div>
                );
              })}
            </div>
          )}

          {sameRolePairs.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap mt-3">
              <span style={{ fontSize: 11, color: C.muted }}>同位置互換：</span>
              {sameRolePairs.map((p) => (
                <button key={p.role} onClick={() => swapSame(p.idx)} style={btn}>
                  {p.role}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2 mt-2 flex-wrap">
            {/* 六個號位都排得出位置（有人或有模式）就能轉，不必每一格都指定球員 */}
            <button onClick={rotateBack} disabled={!lineupReady}
              style={{ ...btn, opacity: lineupReady ? 1 : 0.4 }}>逆轉一格</button>
            <button onClick={rotateOne} disabled={!lineupReady}
              style={{ ...btn, background: C.ink, color: C.paper, fontWeight: 700, marginLeft: "auto", opacity: lineupReady ? 1 : 0.4 }}>整隊輪轉一格 →</button>
          </div>

          <div className="flex items-center justify-between" style={{ borderTop: `1px solid ${C.edge}`, marginTop: 12, paddingTop: 10 }}>
            <button onClick={save} disabled={otherTab || newerSave} style={{ ...btn, opacity: otherTab || newerSave ? 0.4 : 1 }}>
              {saveState === "saving" ? "儲存中…" : saveState === "saved" ? "已儲存 ✓" : saveState === "error" ? "儲存失敗" : "儲存"}
            </button>
            {!arranging && <button onClick={() => { setTab("match"); setMView("games"); }} style={{ ...btn, fontWeight: 700 }}>下一步：比賽</button>}
          </div>
          <div style={{ textAlign: "right", marginTop: 10 }}>
            <button onClick={pressClearCourt} style={{ background: "none", border: "none", padding: "4px 2px", fontFamily: FONT, fontSize: 13, color: C.red, cursor: "pointer", fontWeight: clearArmed ? 800 : 400 }}>
              {clearArmed ? "再按一次確認清除" : "清除場上"}
            </button>
          </div>
          </>}
        </div>
      )}

      {team && tab === "players" && viewRole === "member" && myId && <div style={{ marginBottom: 12 }}><AnalysisPage key={myId} roster={baseTeam.roster} sets={countedSets(shownSets.filter((x) => x.teamId === activeId))} seeOnly={myId} /></div>}
      {team && tab === "players" && (
        <PlayersPage key={team.id} roster={roster} sets={countedSets(shownSets.filter((x) => x.teamId === activeId))} games={games} keepWhy={keepWhy}
          locked={!isCaptain} seeOnly={viewRole === "member" ? myId || "none" : null} onAdd={(f) => { setRawTab("players"); addMember(f); }} onAddNames={(text) => { setRawTab("players"); addNames(text); }} onImport={(fn) => { setRawTab("players"); setRoster(fn); }}
          onPatch={(id, f) => {
            setMember(id, f);
            if (f.name) setSets((S) => S.map((x) => (x.names && x.names[id] && x.names[id] !== f.name ? { ...x, names: { ...x.names, [id]: f.name } } : x)));
          }}
          onRemove={removeMember} onNext={() => setTab("setup")} />
      )}

      {/* ③ 比賽 */}
      {team && tab === "match" && (
        <div>
          {((match && matchHere) || drawnCount > 0) && <div className="flex gap-1 mb-2">
            {[["games", "比賽清單"], ...(match && matchHere ? [["live", "記分畫面"]] : []), ...(drawnCount ? [["report", `畫記分析 (${drawnCount})`]] : [])].map(([k, l]) => (
              <button key={k} onClick={() => setMView(k)}
                style={{ ...btn, background: mView === k ? C.ink : C.panel, color: mView === k ? C.paper : C.ink }}>
                {l}
              </button>
            ))}
          </div>}

          {mView === "names" && nameSet && (
            <NameLater key={asking.id} set={nameSet} roster={roster} saved={asking.saved} onClose={() => { setAsking(null); setMView("games"); }}
              onWho={(ri, who) => nameIn(nameIdx, ri, who)} />
          )}
          {(mView === "games" || (mView === "names" && !nameSet) || (mView === "live" && !(match && matchHere)) || (mView === "report" && !drawnCount)) && (
            <GamesPage key={team.id} role={viewRole} myId={myId}
              onPractice={(fn) => patchBase((t) => ({ ...t, practice: fn(practiceOf(t)) }))} team={team} games={games} sets={shownSets} match={match} openId={openGame} setOpenId={setOpenGame}
              onCreate={(f) => { const g = newGame(activeId, f); setGames((G) => [...G, g]); setOpenGame(g.id); }}
              sign={(kind, id) => {
                const m = inShared && shared.meta[`${kind}:${id}`];
                return m ? { by: nameBy(m.by), editor: m.editor === m.by ? null : nameBy(m.editor), at: m.at } : null;
              }}
              may={may} lives={inShared ? freshLive(shared) : []} hand={inShared ? shared.hand : null} busy={handing} onGrab={grab} onTakeBack={takeBack}
              onPatch={(id, f) => guard("game", id, () => {
                setGames((G) => G.map((g) => (g.id === id ? { ...g, ...f } : g)));
                setSets((S) => S.map((x) => (x.gameId === id && may("set", setId(x)) ? { ...x, name: f.name } : x)));
                setMatch((m) => (m && m.gameId === id ? { ...m, name: f.name, ...(f.video && f.video !== (games.find((g) => g.id === id) || {}).video ? { video: f.video } : {}) } : m));
              })}
              onRemove={(id) => {
                const other = sets.find((x) => x.gameId === id && !may("set", setId(x)));
                if (other) { refuse("set", setId(other)); return; }
                guard("game", id, () => { setGames((G) => G.filter((g) => g.id !== id)); setSets((S) => S.filter((x) => x.gameId !== id)); setPicked([]); });
              }}
              onImport={(next) => setGames((G) => next.map((g) => (may("game", g.id) ? g : G.find((x) => x.id === g.id) || g)))}
              onReopen={(idx) => guardSet(idx, () => reopen(idx))} canReopen={(x) => !!x.court && idsOf(x).every((id) => byId[id])}
              onStart={startMatch} onResume={() => setMView("live")} onLineup={arrange} formal={{ ...setupStep(baseTeam), mode: baseTeam.mode, own: inShared && shared.own }} onFormal={() => { setSquadSel(null); setSelZone(null); setTab(onlyLook ? "flow" : "setup"); }} parts={sets.map((x, i) => ({ ...x, _i: i })).filter((x) => isPart(x) && x.teamId === activeId && setId(x) !== heldId)}
              onRepair={(idx, balls) => guardSet(idx, () => setSets((S) => S.map((x, i) => (i === idx ? patchBalls(x, balls) : x))))}
              onRemoveSet={(idx) => guardSet(idx, () => { setSets((S) => S.filter((_, i) => i !== idx)); setPicked([]); })}
              onAlign={(idx, ri, clip, sec, length) => guardSet(idx, () => setSets((S) => alignSets(S, { idx, ri, clip, sec, length },
                (x) => videoFor(games.find((g) => g.id === x.gameId) || {}, x.setNo) || x.video || "", (x) => may("set", setId(x)))))}
              onStar={(idx, ri) => setSets((S) => S.map((x, i) => (i === idx ? { ...x, rallies: starRally(x.rallies, ri) } : x)))}
              onNames={(idx) => { setAsking({ id: setId(sets[idx]), saved: false }); setMView("names"); }}
              onWho={nameIn} />
          )}

          {mView === "live" && match && matchHere && (
            <div style={card} className="live">
              <style>{`
                .live button { transition: transform .08s, filter .08s; touch-action: manipulation; }
                .live button:active:not(:disabled) { transform: scale(.94); filter: brightness(.78); }
                .live .said { animation: said .45s ease-out; }
                @keyframes said { 0% { transform: scale(.9); filter: brightness(1.6); } 55% { transform: scale(1.04); } 100% { transform: scale(1); filter: none; } }
              `}</style>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                {match.input === "quick" || isPart(match) ? (
                  <b style={{ fontSize: 15 }}>{match.name}・第 {match.setNo} 局・{isPart(match) ? `只記${PARTS[match.part].label}` : match.split ? "只記比分" : `打到 ${match.target} 分`}</b>
                ) : (
                <div className="flex items-baseline gap-2">
                  <span style={{ fontSize: 26, fontWeight: 800, fontFamily: MONO }}>
                    {match.us}<span style={{ color: C.muted, margin: "0 4px" }}>:</span>{match.them}
                  </span>
                  <span style={{ fontSize: 11, color: C.muted }}>
                    {match.name ? match.name + "・" : ""}R{match.rot + 1}・{match.serving ? "我方發球" : "對方發球"}
                  </span>
                  {match.serving && (
                    <span style={{
                      fontSize: 11, fontWeight: 700, color: C.paper, background: C.ink,
                      borderRadius: 6, padding: "2px 7px",
                    }}>
                      連續發球 {match.serveCount}
                    </span>
                  )}
                </div>
                )}
                <div className="flex gap-1 flex-wrap">
                  {match.input !== "quick" && !isPart(match) && mReady && !inRally(match) && match.page !== "done" && !showSub && !showFix && (<>
                    <button onClick={() => { undoAll(); setSubbing(true); }} style={{ ...btn, padding: "4px 9px" }}>換人</button>
                    <button onClick={() => { undoAll(); setFixing(true); }} style={{ ...btn, padding: "4px 9px" }}>比分不對</button></>
                  )}
                  {match.input !== "quick" && !isPart(match) && <button onClick={() => { setInk(null); setPending(null); setBFlash(null); undo(); }}
                    disabled={!undoLabel}
                    style={{ ...btn, padding: "4px 9px", opacity: undoLabel ? 1 : 0.4 }}>
                    ← {undoLabel || "上一步"}
                  </button>}
                  <button onClick={askEnd("drop", () => { undoAll(); setHist([]); setMatch(null); setEndArmed(null); setMView("games"); })}
                    style={{ ...btn, padding: "4px 9px", ...(endArmed === "drop" ? { background: C.red, color: C.paper } : {}) }}>
                    {match.follow && !revising ? endArmed === "drop" ? "確定不要" : "不補了" : revising ? endArmed === "drop" ? "確定，留原本的紀錄" : "不改了" : endArmed === "drop" ? `確定不要這 ${match.rallies.length} 球` : "重新開始"}
                  </button>
                  {(match.page !== "done" && !(isPart(match) && partDone(match))) && <button onClick={askEnd("finish", finishMatch)}
                    style={{ ...btn, padding: "4px 9px", color: C.warn, ...(endArmed === "finish" ? { background: C.ink, color: C.paper } : {}) }}>
                    {endArmed === "finish" ? "還沒打完，確定結束" : "結束並存檔"}
                  </button>}
                  {canHand && match.page !== "done" && (
                    <button disabled={handing || inRally(match)} onClick={handOver} style={{ ...btn, padding: "4px 9px", opacity: handing || inRally(match) ? 0.4 : 1 }}>{handing ? "交出去中…" : "交給別人記"}</button>
                  )}
                  {endArmed && <button onClick={() => setEndArmed(null)} style={{ ...btn, padding: "4px 9px" }}>不要，繼續記</button>}
                </div>
              </div>

              <VideoPanel url={match.video}
                from={resumeAt([...shownSets.filter((x) => x.gameId === match.gameId).flatMap((x) => x.rallies), ...match.rallies], match.video)}
                hold={match.input === "quick" ? !skipped && !!waitingFor(match.rallies[match.rallies.length - 1]) : !!(ink || pending || bFlash)}
                onChange={(video) => setMatch((m) => ({ ...m, video }))} />

              {match.input !== "quick" && said && (
                <div key={said.n} role="status" className="said" style={{ textAlign: "center", padding: "7px 10px", marginBottom: 8, borderRadius: 10, fontSize: 14, fontWeight: 800, color: "#fff", background: said.tone }}>{said.text}</div>
              )}

              {!mReady && (
                <div style={{ fontSize: 12, color: C.warn }}>名單有異動，這場記錄無法繼續。請按「結束」重開一場。</div>
              )}

              {mReady && showSub && !showFix && (
                <SubForm match={match} roster={roster} liberoId={mLiberoId} onSwap={swapIn} onClose={() => setSubbing(false)} />
              )}

              {mReady && !showSub && !showFix && match.input === "quick" && match.page !== "done" && (
                <QuickRecord match={match} lineupAt={(i) => entriesAt(match, i, byId)} liberoId={mLiberoId} roster={roster} server={server}
                  skipped={skipped} onSkip={quickSkip} onSub={() => setSubbing(true)} said={said} undoLabel={undoLabel} onFix={() => setFixing(true)}
                  onResult={quickResult} onWho={quickWho} onFirst={quickFirst} onUndo={undo} onStar={star} />
              )}

              {mReady && isPart(match) && !showSub && !showFix && (
                <PartRecord match={match} lineup={mLineup} liberoId={mLiberoId} roster={roster} server={server} undoLabel={undoLabel}
                  onNote={partNote} onEnd={partEnd} onUndo={undo} onSub={() => setSubbing(true)} onFix={() => setFixing(true)} onSave={finishMatch} />
              )}

              {mReady && fixing && !fixed && !inRally(match) && (
                <FixForm match={match} roster={roster} onFix={fixTo} onClose={() => setFixing(false)} />
              )}
              {mReady && fixed && (
                <FixedNote match={match} server={server ? server.name || "？" : "？"} lines={fixed} onUndo={undo} onGo={() => { setFixed(null); setFixing(false); }} />
              )}
              {mReady && !showFix && match.page === "done" && !isPart(match) && (
                <EndCheck match={match} undoLabel={undoLabel} onSave={finishMatch} onFix={() => setFixing(true)} onUndo={undo} />
              )}

              {mReady && !showSub && !showFix && match.input !== "quick" && !isPart(match) && match.page !== "done" && (
                <div className="flex items-baseline gap-2" style={{ marginBottom: 8 }}>
                  <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: "0.05em" }}>
                    {{ serve: "發球", def: "防守", atk: "攻擊", recv: "接發" }[match.page]}
                  </span>
                  <span style={{ fontSize: 11.5, color: C.muted }}>
                    {{
                      serve: "選這一球的發球結果",
                      def: "對方進攻，在圖上畫記號",
                      atk: "我方進攻，畫在該攻擊手身上",
                      recv: "對方發球，在圖上畫記號",
                    }[match.page]}
                  </span>
                </div>
              )}

              {mReady && !showSub && !showFix && !isPart(match) && match.page === "serve" && (() => {
                const fm = mForm("serve");
                return (
                  <div>
                    <div style={{ fontSize: 13, marginBottom: 6 }}>
                      發球員：<b>{server ? server.name || "？" : "？"}</b>
                      <span style={{ fontSize: 11, color: C.muted, marginLeft: 8 }}>本輪已發 {match.serveCount} 球</span>
                    </div>
                    <div style={{ maxWidth: 300, margin: "0 auto" }}>
                      {fm.ok ? <Court teamMode={teamMode} spots={fm.spots} fluid rowColor={false} /> : <div style={{ fontSize: 12, color: C.warn }}>{fm.reason}</div>}
                    </div>
                    <div className="flex gap-2 mt-3">
                      <button onClick={() => act({ page: "serve", kind: "in", serverId: server.id })}
                        style={{ ...btn, flex: 1, fontSize: 15, fontWeight: 800, padding: "12px 0", background: C.green, color: "#fff", border: `2px solid ${C.green}` }}>成功</button>
                      <button onClick={() => act({ page: "serve", kind: "miss", serverId: server.id })}
                        style={{ ...btn, flex: 1, fontSize: 15, fontWeight: 800, padding: "12px 0", color: C.red, border: `2px solid ${C.red}` }}>失誤</button>
                    </div>
                  </div>
                );
              })()}

              {mReady && !showSub && !showFix && !isPart(match) && (match.page === "def" || match.page === "recv" || match.page === "atk") && (() => {
                const isDef = match.page === "def";
                const isAtk = match.page === "atk";
                const kinds = isAtk
                  ? [["o", "過網", C.blue], ["v", "得分", C.green], ["x", "失誤", C.red]]
                  : [["o", "接起", C.blue], ["x", "失誤", C.red]];
                const KIND_NAME = { o: isAtk ? "過網" : "接起", x: "失誤", v: "得分" };
                const KIND_COLOR = { o: C.blue, x: C.red, v: C.green };
                // 這一筆有沒有碰到網線：只看整筆最高的那個點，畫在網附近但沒碰到就不算攔網
                const inNet = (k) => (
                  isDef && !!k && k.pts.length > 1
                  && Math.min(...k.pts.map((q) => q[1])) <= NET_TOUCH_INK);
                /* 認出來的手勢會不會送出：
                   攻擊頁 圈／勾／斜線 都收；
                   碰到網線 圈＝攔網 touch、勾＝攔網得分，斜線交給下面的按鈕指定；
                   其餘（沒碰到網線的防守、接發頁）維持原本行為，勾當成沒認出來 */
                const willCommit = (g, k) => !!g && (isAtk ? true : inNet(k) ? g !== "x" : g !== "v");
                const commit = (kind) => {
                  if (!ink || ink.pts.length < 2 || pending) return;
                  const xs = ink.pts.map((q) => q[0]), ys = ink.pts.map((q) => q[1]);
                  const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
                  const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
                  const fm = mForm(isAtk ? "atk" : isDef ? (ink.dir === "L" ? "d3" : ink.dir === "C" ? "d2" : "d1") : "recv");
                  if (!fm.ok) { clearInk(); return; }
                  // 碰到網線的記號＝攔網：記到離墨跡最近的「前排」那位，後排不算
                  if (inNet(ink)) {
                    if (kind === "x") return; // 斜線碰到網線沒有對應動作，墨跡留著讓使用者按按鈕
                    const front = fm.spots.filter((q) => FRONT_SLOTS.includes(q.slot));
                    const bmk = markAt(front.length ? front : fm.spots, cx, cy, kind, ink.dir);
                    clearInk();
                    setPending({
                      page: "def",
                      mark: bmk,
                      label: kind === "o" ? "攔網 touch" : "攔網得分",
                      // 找不到前排就不猜是誰；欄位與按鈕按出來的完全一樣
                      act: { page: "def", kind: kind === "o" ? "touch" : "blockPoint", by: front.length ? bmk.playerId : null },
                    });
                    return;
                  }
                  const mk = markAt(fm.spots, cx, cy, kind, ink.dir);
                  if (isAtk && mk.dist > 0.16) { clearInk(); setNote("記號要畫在球員身上"); return; }
                  clearInk();
                  setPending({ page: match.page, mark: mk });
                };
                const inkHandler = (dir) => (phase, pt) => {
                  if (phase === "start") setInk({ dir, pts: [pt] });
                  else if (phase === "move") setInk((k) => (k && k.dir === dir ? { ...k, pts: [...k.pts, pt] } : k));
                  else if (ink && ink.pts.length > 1) {
                    const g = recognize(ink.pts);
                    if (willCommit(g, ink)) commit(g);
                  }
                };
                const dirs = [["L", "副攻"], ["C", "中間"], ["R", "大砲"]];
                const raw = ink ? recognize(ink.pts) : null;
                const guess = willCommit(raw, ink) ? raw : null;
                return (
                  <div>
                    {(() => {
                      const base = mForm(isDef ? "d2" : "atk");
                      if (!base.ok) return null;
                      const back = ["BL", "BC", "BR"].map((k) => base.spots.find((s) => s.slot === k)).filter(Boolean);
                      if (back.length !== 3) return null;
                      const swapTo = (id) => {
                        if (!swapSel) { setSwapSel(id); return; }
                        if (swapSel === id) { setSwapSel(null); return; }
                        const ids = back.map((b) => b.e.id);
                        const i = ids.indexOf(swapSel), j = ids.indexOf(id);
                        if (i >= 0 && j >= 0) { [ids[i], ids[j]] = [ids[j], ids[i]]; act({ kind: "swapback", ovBack: ids }); }
                        setSwapSel(null);
                      };
                      return (
                        <div className="flex items-center gap-1 flex-wrap" style={{ marginBottom: 6 }}>
                          <span style={{ fontSize: 11, color: C.muted }}>
                            後排
                            <span style={{ marginLeft: 4 }}>
                              （{match.serving ? `${server ? server.name || "？" : "？"} 發球，整個回合留在場上` : "對方發球"}）
                            </span>
                            ：
                          </span>
                          {back.map((b, i) => {
                            const on = swapSel === b.e.id;
                            return (
                              <button key={b.e.id} onClick={() => swapTo(b.e.id)}
                                style={{
                                  ...btn, padding: "5px 9px", fontSize: 11.5, fontWeight: 700,
                                  background: on ? C.blue : C.panel, color: on ? "#fff" : C.ink,
                                }}>
                                <span style={{ fontSize: 10, opacity: 0.7, marginRight: 3 }}>{["左", "中", "右"][i]}</span>
                                {b.lib ? `${b.libName || "L"}（替${b.e.name || "？"}）` : b.e.name || "？"}
                              </button>
                            );
                          })}
                          {match.ovBack && (
                            <button onClick={() => { setSwapSel(null); act({ kind: "swapback", ovBack: null }); }}
                              style={{ ...btn, padding: "5px 8px", fontSize: 10.5, color: C.muted }}>復原</button>
                          )}
                          <span style={{ fontSize: 10, color: C.muted }}>
                            {swapSel ? "再點另一位就互換" : "點兩位可互換（只影響這一球）"}
                          </span>
                        </div>
                      );
                    })()}
                    {isDef ? (
                      <div className="flex gap-1" style={{ alignItems: "flex-start" }}>
                        {dirs.map(([d, l]) => {
                          const fm = mForm(d === "L" ? "d3" : d === "C" ? "d2" : "d1");
                          return (
                            <div key={d} style={{ flex: "1 1 0", minWidth: 0 }}>
                              <div style={{ fontSize: 10.5, color: C.muted, textAlign: "center", marginBottom: 2 }}>{l}</div>
                              {fm.ok ? (
                                <Court teamMode={teamMode} spots={fm.spots} fluid ball={d}
                                  marks={pending && pending.mark.dir === d ? [pending.mark] : null}
                                  ink={ink && ink.dir === d ? ink.pts : null}
                                  onInk={pending ? null : inkHandler(d)} />
                              ) : <div style={{ fontSize: 10, color: C.warn }}>{fm.reason}</div>}
                            </div>
                          );
                        })}
                      </div>
                    ) : (() => {
                      const fm = mForm(isAtk ? "atk" : "recv");
                      return (
                        <div style={{ maxWidth: 320, margin: "0 auto" }}>
                          {fm.ok ? (
                            <Court teamMode={teamMode} spots={fm.spots} fluid dimSlots={isAtk ? ["BL", "BR"] : null}
                              marks={pending ? [pending.mark] : null}
                              ink={ink ? ink.pts : null}
                              onInk={pending ? null : inkHandler(null)} />
                          ) : <div style={{ fontSize: 12, color: C.warn }}>{fm.reason}</div>}
                        </div>
                      );
                    })()}

                    <div style={{ minHeight: 26, marginTop: 6 }}>
                      {pending && (
                        <span style={{
                          fontSize: 16, fontWeight: 800, color: "#fff",
                          background: KIND_COLOR[pending.mark.kind], borderRadius: 8, padding: "3px 12px",
                        }}>
                          {pending.mark.kind === "o" ? "○" : pending.mark.kind === "x" ? "✕" : "✓"} {pending.label || KIND_NAME[pending.mark.kind]}
                        </span>
                      )}
                      {!pending && note && (
                        <span style={{ fontSize: 12.5, color: C.warn, fontWeight: 700 }}>{note}</span>
                      )}
                      {!pending && !note && ink && !guess && (
                        <span style={{ fontSize: 12.5, color: C.warn, fontWeight: 700 }}>
                          看不出畫的是什麼，按下面的按鈕指定
                        </span>
                      )}
                    </div>
                    {isDef && (() => {
                      const base = mForm("d2");
                      const front = base.ok
                        ? FRONT_SLOTS.map((k) => base.spots.find((q) => q.slot === k)).filter(Boolean)
                        : [];
                      // 三個攻擊方向裡，只要有一套把他放到網線上，就是攔網球員
                      const netIds = new Set();
                      ["d3", "d2", "d1"].forEach((sc) => {
                        const f = mForm(sc);
                        if (!f.ok) return;
                        f.spots.forEach((q) => {
                          if (FRONT_SLOTS.includes(q.slot) && q.xy[1] <= NET_TOUCH) netIds.add(q.e.id);
                        });
                      });
                      const fire = (kind, label, col) => {
                        if (bFlash) return;
                        clearInk();
                        setBFlash({ a: { page: "def", kind, by: blockBy }, label, col });
                      };
                      // touch 與得分改成用畫的（圈到網子），這裡只留三種失分
                      const lose = (label, kind) => (
                        <button key={kind} onClick={() => fire(kind, label, C.red)} disabled={!!bFlash}
                          style={{
                            ...btn, flex: 1, minWidth: 0, padding: "13px 0", fontSize: 13, fontWeight: 800,
                            background: C.red, color: "#fff", border: `2px solid ${C.red}`,
                          }}>
                          {label}
                        </button>
                      );
                      if (!base.ok) return null;
                      return (
                        <div style={{
                          marginTop: 10, padding: 8, borderRadius: 10,
                          border: `1.5px solid ${C.edge}`, background: C.paper,
                        }}>
                          <div className="flex items-center gap-1 flex-wrap" style={{ marginBottom: 6 }}>
                            <span style={{ fontSize: 12.5, fontWeight: 800, marginRight: 2 }}>攔網</span>
                            <span style={{ fontSize: 11, color: blockBy ? C.muted : C.warn, marginRight: 2 }}>
                              {blockBy ? "誰攔的" : "先點誰攔的"}
                            </span>
                            {front.map((f) => {
                              const on = blockBy === f.e.id;
                              // 沒有人被放到網線上時就不淡化，免得整排都變灰
                              const isBlocker = netIds.size === 0 || netIds.has(f.e.id);
                              return (
                                <button key={f.e.id} onClick={() => setBlockBy(on ? null : f.e.id)}
                                  style={{
                                    ...btn, padding: "6px 12px", fontSize: 13, fontWeight: 800,
                                    background: on ? C.ink : C.panel, color: on ? C.paper : C.ink,
                                    border: `2px solid ${on ? C.ink : C.edge}`,
                                    opacity: isBlocker ? 1 : 0.4,
                                  }}>
                                  {f.e.name || "？"}
                                </button>
                              );
                            })}
                            {bFlash ? (
                              <span style={{
                                marginLeft: "auto", fontSize: 12, fontWeight: 800, color: "#fff",
                                background: bFlash.col, borderRadius: 7, padding: "3px 10px",
                              }}>
                                已記錄 {bFlash.label}
                              </span>
                            ) : match.touched > 0 && (
                              <span style={{ fontSize: 10.5, color: C.blue, fontWeight: 700, marginLeft: "auto" }}>
                                已攔到 {match.touched} 次
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1" style={{ alignItems: "stretch" }}>
                            {lose("touch out", "blockOut")}
                            {lose("觸網", "netTouch")}
                            {lose("越界", "overLine")}
                          </div>
                          <div style={{ fontSize: 10.5, color: C.muted, marginTop: 5, lineHeight: 1.8 }}>
                            <b>攔到球</b>用畫的：筆畫<b>圈到網子</b>就算攔網——畫圈＝touch（球還在場上，留在這一頁繼續畫）、
                            打勾＝得分，都會算給離記號最近的前排球員。沒碰到網子的圈還是接起、斜線還是防守失誤。
                            上面這三顆是<b>攔網失分</b>：先點誰攔的，再按按鈕。
                          </div>
                        </div>
                      );
                    })()}
                    <div className="flex gap-2" style={{ marginTop: 10 }}>
                      {kinds.map(([k, l, col]) => (
                        <button key={k} onClick={() => commit(k)} disabled={!ink || !!pending}
                          style={{
                            ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 800,
                            background: C.panel, color: col, border: `2px solid ${col}`,
                            opacity: ink && !pending ? 1 : 0.35,
                          }}>
                          {k === "o" ? "○" : k === "x" ? "✕" : "✓"} {l}
                        </button>
                      ))}
                      {isDef && match.serving && match.marks.length === 0 && (
                        <button onClick={() => { clearInk(); act({ page: "def", kind: "ace" }); }}
                          style={{ ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 800, background: C.ink, color: C.paper }}>
                          Ace
                        </button>
                      )}
                      {!isDef && !isAtk && (
                        <button onClick={() => { clearInk(); act({ page: "recv", kind: "oppmiss" }); }}
                          style={{ ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 800, background: C.green, color: "#fff", border: `2px solid ${C.green}` }}>
                          對方發球失誤
                        </button>
                      )}
                      {isDef && (
                        <button onClick={() => { clearInk(); act({ page: "def", kind: "oppmiss" }); }}
                          style={{ ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 800, background: C.green, color: "#fff", border: `2px solid ${C.green}` }}>
                          對方失誤
                        </button>
                      )}
                      {(
                        <button onClick={() => { clearInk(); act({ page: match.page, skip: true }); }}
                          style={{ ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 700, color: C.muted }}>
                          跳過
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: 10.5, color: C.muted, marginTop: 6, lineHeight: 1.9 }}>
                      直接在球場上畫：<b style={{ color: C.blue }}>畫圈</b>＝接起／過網、
                      <b style={{ color: C.red }}>畫一條斜線</b>＝失誤{isAtk && <>、<b style={{ color: C.green }}>畫勾</b>＝得分</>}。
                      {isDef && " 畫在三張圖的哪一張，等於記下對方的攻擊方向。"}
                      {isAtk && " 記號要畫在球員身上；「跳過」＝球過網了但不記是誰打的。"}
                      {!isDef && !isAtk && " 「跳過」＝接發和攻擊都不記，直接跳到防守，並計入攻擊跳過。"}
                    </div>
                  </div>
                );
              })()}

              {mReady && !showFix && !isPart(match) && (
                <RallyList key={match.startedAt} match={match} roster={roster} busy={inRally(match) || !!pending || !!bFlash}
                  onStar={star} onUnswap={unswap}
                  onChange={(i, f) => amend(`改第 ${i + 1} 球`, changeRally(match, i, f, serverOn))}
                  onDrop={(i) => amend(`刪掉第 ${i + 1} 球`, dropRally(match, i, serverOn))}
                  onAdd={(i, kind) => amend(`補第 ${i + 1} 球`, addRally(match, i, kind, serverOn))}
                  onServe={() => amend("改先發球", flipServe(match, serverOn))} />
              )}
            </div>
          )}
        </div>
      )}

      {team && tab === "match" && mView === "report" && drawnCount > 0 && (() => {
        const mine = shownSets.map((x, i) => ({ ...x, _i: i })).filter((x) => x.teamId === activeId && x.input !== "quick");
        const live = match && matchHere && match.input !== "quick" && !isPart(match) && match.rallies.length
          ? [{ _i: -1, name: match.name, us: match.us, them: match.them, rallies: match.rallies,
               names: null, startedAt: match.startedAt || null }] : [];
        const pool = [...live, ...mine];
        const use = picked.length ? pool.filter((x) => picked.includes(x._i)) : mine.length ? countedSets(mine) : live;
        const liveOn = use.some((x) => x._i === -1);
        const multi = use.length > 1;
        // 帶上該場的起始時間，逐球回顧才算得出「第幾分幾秒」
        const rallies = use.flatMap((x) =>
          x.rallies.map((ra, j) => ({
            ...ra, _base: x.startedAt || null, _set: x._i, _ri: j,
            _name: x.name || (x.at ? new Date(x.at).toLocaleDateString("zh-TW") : "記錄中"),
          })));
        const assignBlock = (setIdx, ri, pid) => {
          if (setIdx === -1) {
            setMatch((mm) => ({ ...mm, rallies: mm.rallies.map((ra, i) => (i === ri ? { ...ra, blockBy: pid } : ra)) }));
          } else {
            setSets((S) => S.map((x, i) => (i === setIdx
              ? { ...x, rallies: x.rallies.map((ra, j) => (j === ri ? { ...ra, blockBy: pid } : ra)) } : x)));
          }
        };
        const st = statsOf(rallies);
        const atk = attackOf(rallies);
        const mayName = (id) => viewRole !== "member" || (!!id && id === myId) || id === "__opp";
        const veil = (spots) => (mayName(null) ? spots : spots.map((x) => ({
          ...x, ...(x.e && !mayName(x.e.id) ? { e: { ...x.e, name: x.tag || "？" } } : {}), ...(x.lib && !mayName(x.libId) ? { libName: null } : {}),
        })));
        const nameOf = (id) => {
          if (!id) return "未記錄";
          if (id === "__libero") return "自由球員";
          if (byId[id]) return byId[id].name || "？";
          const src = use.find((x) => x.names && x.names[id]);
          return src ? src.names[id] : "已離隊";
        };
        const bar = (v, max, col) => (
          <div style={{ flex: 1, height: 9, background: C.paper, borderRadius: 5, overflow: "hidden" }}>
            <div style={{ width: `${max ? (v / max) * 100 : 0}%`, height: "100%", background: col }} />
          </div>
        );
        const pct = (x, y) => (y ? Math.round((x / y) * 100) + "%" : "—");
        const winMax = Math.max(1, ...WIN_ENDS.map((k) => st.causes[k] || 0));
        const loseMax = Math.max(1, ...LOSE_ENDS.map((k) => st.causes[k] || 0));
        const full = lineup.length === 6 && lineup.every(Boolean);
        const formFor = (sc) => (full ? form(lineup, 0, sc) : { ok: false });

        const causeRow = (k, col, denom) => {
          const open = openCause === k;
          return (
            <div key={k}>
              <div className="flex items-center gap-2" style={{ marginBottom: 3, cursor: "pointer" }}
                onClick={() => setOpenCause(open ? null : k)}>
                <span style={{ fontSize: 11.5, width: 64 }}>{END_LABEL[k]}</span>
                {bar(st.causes[k] || 0, k === "ace" || k === "oppMiss" || k === "atkPoint" ? winMax : loseMax, col)}
                <span style={{ fontFamily: MONO, fontSize: 11, width: 46, textAlign: "right" }}>
                  {st.causes[k] || 0}（{pct(st.causes[k] || 0, denom)}）
                </span>
              </div>
              {open && (
                <div style={{ margin: "2px 0 6px 66px", fontSize: 11, lineHeight: 1.9 }}>
                  {blameOf(rallies, k).length === 0 ? (
                    <span style={{ color: C.muted }}>沒有紀錄</span>
                  ) : blameOf(rallies, k).filter(([id]) => mayName(id)).map(([id, list]) => {
                    const bk = k + "/" + id;
                    const bOpen = openBlame === bk;
                    const label = id === "__opp" ? "對方（不算我方球員）"
                      : id === "__none" ? "沒記到是誰（按了跳過）" : nameOf(id);
                    return (
                      <div key={id}>
                        <span onClick={() => setOpenBlame(bOpen ? null : bk)}
                          style={{ cursor: "pointer", color: bOpen ? C.ink : C.muted, fontWeight: bOpen ? 700 : 400 }}>
                          {label}
                          <span style={{ fontFamily: MONO, marginLeft: 6 }}>{list.length}</span>
                          <span style={{ marginLeft: 4, opacity: 0.6 }}>{bOpen ? "▾" : "▸"}</span>
                        </span>
                        {bOpen && (
                          <div style={{ margin: "0 0 4px 12px", color: C.muted, fontSize: 10.5 }}>
                            {list.map((o) => (
                              <div key={o.i} style={{ marginBottom: NO_BLAME.includes(k) && id === "__none" ? 5 : 0 }}>
                                <span style={{ fontFamily: MONO }}>
                                  {o.us}:{o.them}{"　"}R{o.rot + 1}
                                  {o.at && o.base ? "　" + clock(o.at - o.base) : ""}
                                </span>
                                {NO_BLAME.includes(k) && id === "__none" && (
                                  <span className="flex gap-1 flex-wrap" style={{ marginTop: 2 }}>
                                    <span style={{ fontSize: 10, alignSelf: "center" }}>補記：</span>
                                    {court.filter(Boolean).map((pidv) => (
                                      <button key={pidv} onClick={() => assignBlock(o.setIdx, o.ri, pidv)}
                                        style={{ ...btn, padding: "2px 7px", fontSize: 10.5 }}>
                                        {byId[pidv] ? byId[pidv].name || "？" : "？"}
                                      </button>
                                    ))}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        };

        return (
          <div>
            <div className="flex gap-1 mb-2 flex-wrap items-center">
              <button onClick={() => togglePick(-1)} disabled={!live.length}
                style={{ ...btn, fontSize: 11, padding: "5px 9px", opacity: live.length ? 1 : 0.4,
                  background: liveOn ? C.ink : C.panel, color: liveOn ? C.paper : C.ink }}>
                記錄中
              </button>
              <button onClick={() => setPicked([])}
                style={{ ...btn, fontSize: 11, padding: "5px 9px",
                  background: picked.length || liveOn ? C.panel : C.ink, color: picked.length || liveOn ? C.ink : C.paper }}>
                全部 {mine.length} 場
              </button>
              <span style={{ fontSize: 11, color: C.muted, marginLeft: 4 }}>
                {picked.length || liveOn
                  ? `已選 ${use.length} 場：${use.map((x) => x.name || "未命名").join("、")}`
                  : "下方可複選要合併的場次"}
              </span>
            </div>

            {mine.length > 0 && (
              <div style={{ ...card, marginBottom: 8, padding: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 2 }}>已存場次</div>
                <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 4 }}>
                  點一下勾選（可複選，合併計算），點兩下改名
                </div>
                {mine.slice().reverse().map((x) => (
                  <div key={x._i} className="flex items-center gap-2" style={{ padding: "3px 0", borderTop: `1px solid ${C.edge}` }}>
                    {renameSet === x._i ? (
                      <input autoFocus value={x.name || ""}
                        onChange={(ev) => guardSet(x._i, () => setSets((S) => S.map((y, i) => (i === x._i ? { ...y, name: ev.target.value } : y))))}
                        onBlur={() => setRenameSet(null)}
                        onKeyDown={(ev) => (ev.key === "Enter" || ev.key === "Escape") && setRenameSet(null)}
                        placeholder="比賽名稱"
                        style={{
                          flex: 1, fontFamily: FONT, fontSize: 12, fontWeight: 700, padding: "5px 8px",
                          borderRadius: 8, border: `1px solid ${C.ink}`, background: "#fff", color: C.ink,
                        }} />
                    ) : (
                      <button onClick={() => togglePick(x._i)}
                        onDoubleClick={() => setRenameSet(x._i)}
                        style={{
                          ...btn, flex: 1, textAlign: "left", padding: "4px 8px", fontSize: 11.5,
                          background: picked.includes(x._i) ? C.ink : C.panel,
                          color: picked.includes(x._i) ? C.paper : C.ink,
                        }}>
                        <span style={{ marginRight: 5, opacity: 0.8 }}>{picked.includes(x._i) ? "☑" : "☐"}</span>
                        {x.name || new Date(x.at).toLocaleDateString("zh-TW")}
                        <span style={{ fontFamily: MONO, marginLeft: 8, opacity: 0.75 }}>{x.us}:{x.them}</span>
                        {x.startedAt && x.endedAt && (
                          <span style={{ fontFamily: MONO, marginLeft: 8, opacity: 0.6 }}>{clock(x.endedAt - x.startedAt)}</span>
                        )}
                      </button>
                    )}
                    <button onClick={() => {
                        if (armedSet !== x._i) { setArmedSet(x._i); return; }
                        setArmedSet(null);
                        guardSet(x._i, () => setSets((S) => S.filter((_, i) => i !== x._i)));
                        setPicked([]); // 索引會位移，直接回到全部
                      }}
                      style={{ ...btn, padding: "4px 8px", fontSize: 11, color: armedSet === x._i ? C.paper : C.warn, background: armedSet === x._i ? C.red : C.panel }}>{armedSet === x._i ? "確定刪除" : "刪除"}</button>
                  </div>
                ))}
              </div>
            )}

            {rallies.length === 0 ? (
              <div style={{ ...card, fontSize: 12, color: C.muted }}>
                這個範圍還沒有資料。記完一局後按「結束並存檔」。
              </div>
            ) : (
              <>
                <div style={{ ...card, marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>
                    得分／失分怎麼來的
                    <span style={{ fontSize: 11, color: C.muted, fontWeight: 400, marginLeft: 6 }}>
                      共 {st.total} 球・{st.us} 得 {st.them} 失
                    </span>
                  </div>
                  <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 6 }}>{mayName(null) ? "點任一列看是誰" : "點任一列看你自己的"}</div>
                  {WIN_ENDS.map((k) => causeRow(k, C.green, st.us))}
                  <div className="flex items-center gap-2" style={{ marginTop: 4, fontSize: 11.5, color: C.muted }}>
                    <span style={{ width: 64 }}>攔網觸球</span>
                    <span style={{ flex: 1 }} />
                    <span style={{ fontFamily: MONO, width: 46, textAlign: "right" }}>{st.touches}</span>
                  </div>
                  <div style={{ height: 6 }} />
                  {LOSE_ENDS.map((k) => causeRow(k, C.red, st.them))}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div className="flex items-center justify-between" style={{ cursor: "pointer" }}
                    onClick={() => setOpenAtk((v) => !v)}>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>攻擊表現</div>
                    <span style={{ fontSize: 11, color: C.muted }}>{openAtk ? "收合 ▾" : mayName(null) ? "看每個人 ▸" : "看你自己的 ▸"}</span>
                  </div>
                  <div className="flex items-baseline gap-3" style={{ marginTop: 4 }}>
                    <span style={{ fontSize: 22, fontWeight: 800, fontFamily: MONO }}>
                      {atk.point}<span style={{ fontSize: 14, color: C.muted }}>/{atk.total}</span>
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 800, color: C.green }}>
                      得分率 {atk.rate === null ? "—" : atk.rate + "%"}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 4, lineHeight: 1.8 }}>
                    得分 {atk.point}・過網未得分 {atk.over}・失誤 {atk.miss}
                    <br />
                    按跳過沒記的 <b style={{ color: atk.skipRate > 30 ? C.warn : C.muted }}>
                      {atk.skipped}/{atk.all}
                    </b>
                    （{atk.skipRate === null ? "—" : atk.skipRate + "%"}）
                    {atk.skipRate > 30 && "，比例偏高，上面的得分率參考性會下降"}
                  </div>

                  {openAtk && (
                    <div style={{ marginTop: 8 }}>
                      <div className="flex" style={{ fontSize: 10.5, color: C.muted, paddingBottom: 2 }}>
                        <span style={{ flex: 1 }}>球員</span>
                        <span style={{ width: 54, textAlign: "right" }}>得分/出手</span>
                        <span style={{ width: 46, textAlign: "right" }}>得分率</span>
                        <span style={{ width: 66, textAlign: "right" }}>過網/失誤</span>
                      </div>
                      {attackByPlayer(rallies).length === 0 && (
                        <div style={{ fontSize: 11, color: C.muted }}>還沒有畫過攻擊記號</div>
                      )}
                      {attackByPlayer(rallies).filter((a) => mayName(a.id)).map((a) => {
                        const on = openAtkWho === a.id;
                        return (
                          <div key={a.id} style={{ borderTop: `1px solid ${C.edge}` }}>
                            <div className="flex items-center" style={{ padding: "4px 0", cursor: "pointer", fontSize: 11.5 }}
                              onClick={() => setOpenAtkWho(on ? null : a.id)}>
                              <span style={{ flex: 1, fontWeight: 700 }}>
                                {a.id === "__none" ? "沒記到是誰" : nameOf(a.id)}
                                <span style={{ marginLeft: 4, color: C.muted, fontWeight: 400 }}>{on ? "▾" : "▸"}</span>
                              </span>
                              <span style={{ width: 54, textAlign: "right", fontFamily: MONO }}>{a.point}/{a.total}</span>
                              <span style={{ width: 46, textAlign: "right", fontFamily: MONO, fontWeight: 800, color: C.green }}>
                                {a.rate === null ? "—" : a.rate + "%"}
                              </span>
                              <span style={{ width: 66, textAlign: "right", fontFamily: MONO, color: C.muted }}>
                                {a.over}/{a.miss}
                              </span>
                            </div>
                            {on && (
                              <div style={{ padding: "0 0 6px 10px", fontFamily: MONO, fontSize: 10.5, color: C.muted, lineHeight: 1.9 }}>
                                {a.list.map((o, i) => (
                                  <div key={i}>
                                    <span style={{ color: o.kind === "v" ? C.green : o.kind === "x" ? C.red : C.blue, fontWeight: 800 }}>
                                      {o.kind === "v" ? "得分" : o.kind === "x" ? "失誤" : "過網"}
                                    </span>
                                    {"　"}{o.us}:{o.them}{"　"}R{o.rot + 1}
                                    {o.at && o.base ? "　" + clock(o.at - o.base) : ""}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      <div style={{ fontSize: 10.5, color: C.muted, marginTop: 4 }}>
                        比分是那一球結束後的比分；時間是從開始記錄算起。
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>每一輪的表現</div>
                  <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 6, lineHeight: 1.8 }}>
                    這一輪打了幾球、贏了幾球。<b>我方發球</b>是我們發球開始的球（贏＝續發）；
                    <b>對方發球</b>是對方發球開始的球（贏＝搶回發球權）。球數少於 8 不看比率。
                  </div>
                  <div className="flex" style={{ fontSize: 10.5, color: C.muted, marginBottom: 2 }}>
                    <span style={{ width: 34 }} /><span style={{ flex: 1 }}>我方發球</span><span style={{ flex: 1 }}>對方發球</span>
                  </div>
                  {st.byRot.map((r, i) => {
                    const cell = (o) => (
                      <span style={{ flex: 1, fontSize: 11.5 }}>
                        {o.n === 0 ? <span style={{ color: C.muted }}>沒打到</span> : o.n < 8 ? (
                          <span style={{ color: C.muted }}>贏 {o.w} / {o.n} 球</span>
                        ) : (
                          <><b>{pct(o.w, o.n)}</b> <span style={{ color: C.muted }}>贏 {o.w} / {o.n} 球</span></>
                        )}
                      </span>
                    );
                    return (
                      <div key={i} className="flex items-center" style={{ padding: "3px 0", borderTop: `1px solid ${C.edge}` }}>
                        <span style={{ width: 34, fontFamily: MONO, fontSize: 11, color: C.muted }}>R{i + 1}</span>
                        {cell(r.srv)}{cell(r.rcv)}
                      </div>
                    );
                  })}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>對方攻擊方向</div>
                  {[["L", "副攻"], ["C", "中間"], ["R", "大砲"]].map(([k, l]) => (
                    <div key={k} className="flex items-center gap-2" style={{ marginBottom: 3 }}>
                      <span style={{ fontSize: 11.5, width: 64 }}>{l}</span>
                      {bar(st.dir[k].dug, Math.max(1, st.dir.L.n, st.dir.C.n, st.dir.R.n), C.blue)}
                      <span style={{ fontFamily: MONO, fontSize: 11, width: 74, textAlign: "right" }}>
                        接起 {st.dir[k].dug}/{st.dir[k].n}
                      </span>
                    </div>
                  ))}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div className="flex items-center justify-between mb-2">
                    <div style={{ fontSize: 13, fontWeight: 800 }}>落點圖</div>
                    <div className="flex gap-1">
                      {["recv", "def"].map((k) => (
                        <button key={k} onClick={() => setDropSrc(k)}
                          style={{
                            ...btn, fontSize: 11, padding: "4px 9px",
                            background: dropSrc === k ? C.ink : C.panel, color: dropSrc === k ? C.paper : C.ink,
                          }}>
                          {SRC_LABEL[k]}
                        </button>
                      ))}
                    </div>
                  </div>
                  {dropSrc === "def" ? (
                    <div className="flex gap-1" style={{ alignItems: "flex-start" }}>
                      {[["L", "副攻", "d3"], ["C", "中間", "d2"], ["R", "大砲", "d1"]].map(([d, l, sc]) => {
                        const fm = formFor(sc);
                        const mk = rallies.flatMap((ra) => (ra.marks || []).filter((q) => q.src === "def" && q.dir === d));
                        return (
                          <div key={d} style={{ flex: "1 1 0", minWidth: 0 }}>
                            <div style={{ fontSize: 10.5, color: C.muted, textAlign: "center", marginBottom: 2 }}>
                              {l}<span style={{ fontFamily: MONO, marginLeft: 3 }}>{mk.length}</span>
                            </div>
                            {fm.ok ? <Court teamMode={teamMode} spots={veil(fm.spots)} fluid ball={d} marks={mk} />
                              : <div style={{ fontSize: 10, color: C.warn }}>名單未滿</div>}
                          </div>
                        );
                      })}
                    </div>
                  ) : (() => {
                    const fm = formFor("recv");
                    const mk = rallies.flatMap((ra) => (ra.marks || []).filter((q) => q.src === "recv"));
                    return (
                      <div style={{ maxWidth: 300, margin: "0 auto" }}>
                        {fm.ok ? <Court teamMode={teamMode} spots={veil(fm.spots)} fluid marks={mk} />
                          : <div style={{ fontSize: 12, color: C.warn }}>還有格子沒排位置：到「比賽」的「正式陣容」按一個陣形，或把人排進場上。</div>}
                        <div style={{ fontSize: 10.5, color: C.muted, marginTop: 4, textAlign: "center" }}>
                          共 {mk.length} 個記號
                        </div>
                      </div>
                    );
                  })()}
                  <div style={{ fontSize: 10.5, color: C.muted, marginTop: 6 }}>
                    藍圈＝接起、紅叉＝失誤。底下的人名只是參考站位，不代表當時實際陣容。
                  </div>
                </div>

                <div style={card}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>逐球回顧</div>
                  <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 6 }}>點任一球，把那一球畫的記號調出來</div>
                  <div style={{ maxHeight: 320, overflowY: "auto" }}>
                    {st.trend.map((t, i) => {
                      const ra = rallies[i];
                      const open = openRally === i;
                      return (
                        <div key={i} style={{ borderTop: i ? `1px solid ${C.edge}` : "none" }}>
                          <div className="flex items-center gap-2"
                            style={{ fontSize: 11.5, padding: "3px 0", cursor: "pointer" }}
                            onClick={() => setOpenRally(open ? null : i)}>
                            {multi && (
                              <span style={{ width: 58, color: C.muted, fontSize: 10, overflow: "hidden", whiteSpace: "nowrap" }}>
                                {ra._name}
                              </span>
                            )}
                            <span style={{ fontFamily: MONO, width: 46, color: C.muted }}>{t.us}:{t.them}</span>
                            <span style={{ fontFamily: MONO, width: 40, color: C.muted }}>
                              {ra.at && ra._base ? clock(ra.at - ra._base) : "—"}
                            </span>
                            <span style={{ fontFamily: MONO, width: 24, color: C.muted }}>R{t.rot + 1}</span>
                            <span style={{ width: 52, color: C.muted }}>{t.serving ? "我方發" : "對方發"}</span>
                            <span style={{ color: WIN_ENDS.includes(t.end) ? C.green : C.red, fontWeight: 700 }}>
                              {END_LABEL[t.end] || "—"}
                            </span>
                            <span style={{ marginLeft: "auto", fontSize: 10, color: C.muted }}>
                              {(ra.marks || []).length ? `${ra.marks.length} 記號` : "無記號"}
                            </span>
                          </div>
                          {open && (ra.marks || []).length > 0 && (
                            <div className="flex gap-1 flex-wrap" style={{ padding: "4px 0 8px" }}>
                              {["recv", "def", "atk"].map((srcK) => {
                                const mk = ra.marks.filter((q) => q.src === srcK);
                                if (!mk.length) return null;
                                const sc = srcK === "def"
                                  ? (mk[0].dir === "L" ? "d3" : mk[0].dir === "C" ? "d2" : "d1")
                                  : srcK;
                                const fm = formFor(sc);
                                return (
                                  <div key={srcK} style={{ width: 130 }}>
                                    <div style={{ fontSize: 10, color: C.muted, textAlign: "center" }}>
                                      {SRC_LABEL[srcK]}
                                      {srcK === "def" && mk[0].dir ? `・${{ L: "副攻", C: "中間", R: "大砲" }[mk[0].dir]}` : ""}
                                    </div>
                                    {fm.ok && <Court teamMode={teamMode} spots={veil(fm.spots)} fluid marks={mk} ball={srcK === "def" ? mk[0].dir : null} />}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          {open && !(ra.marks || []).length && (
                            <div style={{ fontSize: 10.5, color: C.muted, padding: "2px 0 6px" }}>這一球沒有畫記號</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        );
      })()}

      {/* ② 全圖 */}
      {team && tab === "sheet" && (
        <>
        <div className="flex items-center gap-1 mb-2 no-print">
          <span style={{ fontSize: 11, color: C.muted }}>顯示：</span>
          {[["名字", "name"], ["背號", "number"], ["位置", "role"]].map(([l, v]) => (
            <button key={l} onClick={() => setShow(v)}
              style={{ ...btn, background: show === v ? C.ink : C.panel, color: show === v ? C.paper : C.ink }}>
              {l}
            </button>
          ))}
        </div>
        <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
          <div className="print-title" style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>排球輪轉表</div>
          <div style={{ minWidth: 632 }}>
            <div className="flex" style={{ paddingLeft: 92, marginBottom: 2 }}>
              <div style={{ width: 200, ...groupHead }}>發球權</div>
              <div style={{ width: 300, marginLeft: SHEET_GAP, ...groupHead }}>對方進攻（我方發球時）</div>
            </div>
            <div className="flex" style={{ paddingLeft: 92 }}>
              {SCENES.map((s, i) => (
                <div key={s.id} style={{
                  width: 100, marginLeft: i === 2 ? SHEET_GAP : 0,
                  fontSize: 11, fontWeight: 700, color: C.muted, textAlign: "center",
                }}>
                  {s.id === "recv" ? `接發（${RECV_N[recvMode] || "5"}人）` : s.label}
                </div>
              ))}
            </div>
            {[0, 1, 2, 3, 4, 5].map((r) => (
              <div key={r} className="flex items-center sheet-row" style={{ marginBottom: 6 }}>
                <div style={{ width: 92, flexShrink: 0, paddingRight: 6 }}>
                  <div style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: C.muted }}>R{r + 1}</div>
                  <div className="flex flex-wrap" style={{ marginTop: 2 }}>
                    {[...FRONT, ...BACK].map((p) => {
                      const e = occupancy(chart, r)[p];
                      const txt = e ? (showRole || !e.name ? tagOf(chart, r, e) : e.name) : "？";
                      return (
                        <span key={p} style={{
                          width: "33.3%", fontSize: String(txt).length > 1 ? 12 : 14, fontWeight: 800,
                          lineHeight: 1.45, textAlign: "center",
                          color: e && e.placeholder && !showRole ? C.muted : C.ink,
                        }}>
                          {txt}
                        </span>
                      );
                    })}
                  </div>
                </div>
                {SCENES.map((s, i) => {
                  const gap = i === 2 ? SHEET_GAP : 0;
                  const fm = form(chart, r, s.id);
                  if (!fm.ok)
                    return (
                      <div key={s.id} style={{ width: 100, marginLeft: gap, padding: "0 2px" }}>
                        <div style={{
                          height: 142, border: `1.5px dashed ${C.warn}`, borderRadius: 6,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: 10, color: C.warn, textAlign: "center", padding: 4, lineHeight: 1.5,
                        }}>
                          無法解析<br />{fm.reason}
                        </div>
                      </div>
                    );
                  const viol = s.id === "recv" ? checkLegal(fm.spots) : [];
                  return (
                    <button key={s.id} onClick={() => setZoom({ r, scene: s })}
                      style={{ width: 100, marginLeft: gap, background: "none", border: "none", padding: "0 2px" }}>
                      <div style={{ position: "relative" }}>
                        <Court teamMode={teamMode} spots={fm.spots} byRole={showRole} ball={s.ball && DEF_MAP[s.id]} size={96} reachOf={s.ball ? reachOf : null}
                          flag={viol.length > 0} rowColor={s.id !== "serve"} />
                        {hasTweak(r, s.id) && (
                          <span style={{
                            position: "absolute", top: 3, right: 5, fontSize: 9, fontWeight: 800,
                            color: C.paper, background: C.blue, borderRadius: 4, padding: "0 4px",
                          }}>調</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="no-print" style={{ marginTop: 8 }}>
            <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, marginRight: 10 }}>
              <span style={{ width: 11, height: 11, borderRadius: "50%", background: C.back, display: "inline-block" }} />＝後排
            </span>
            淺色大圓＝防守範圍，在球員頁設定；自由球員還沒設定時先畫兩步。
            對方進攻的三張圖是我方發球時的站位，所以 1 號位的人發完球留在場上，自由球員不會換他。
            紅框＝接發在擊球瞬間有位置錯誤。點小圖放大看細節。
            </div>
            <button onClick={exportPng} disabled={pngBusy}
              style={{ ...btn, background: C.ink, color: C.paper, fontWeight: 700, opacity: pngBusy ? 0.5 : 1 }}>
              {pngBusy ? "產生中…" : "輸出圖片"}
            </button>
          </div>
        </div>
        </>
      )}

      {/* 定點 */}
      {team && tab === "anchor" && (
        <AnchorPage key={team.id} team={team} teams={teams} anchors={anchors} setAnchors={setAnchors}
          recvMode={recvMode} onRecvMode={setRecvMode} onCopy={copyAnchorsFrom} />
      )}

      {/* 輸出圖片 */}
      {pngUrl && (
        <div onClick={() => setPngUrl(null)} className="fixed inset-0 flex items-center justify-center no-print"
          style={{ background: "rgba(34,29,23,0.78)", zIndex: 60, padding: 16 }}>
          <div style={{ ...card, padding: 12, maxWidth: "94vw", maxHeight: "92vh", overflow: "auto" }}
            onClick={(e) => e.stopPropagation()}>
            {pngUrl === "error" ? (
              <div style={{ fontSize: 13, color: C.warn }}>圖片產生失敗，請重試一次。</div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-2 gap-2">
                  <div style={{ fontSize: 12, color: C.muted }}>
                    手機長按圖片即可存到相簿，或直接分享到群組
                  </div>
                  <div className="flex gap-1">
                    <a href={pngUrl} download="排球輪轉表.png"
                      style={{ ...btn, background: C.ink, color: C.paper, fontWeight: 700, textDecoration: "none" }}>
                      下載
                    </a>
                    <button onClick={() => setPngUrl(null)} style={btn}>關閉</button>
                  </div>
                </div>
                <img src={pngUrl} alt="輪轉表"
                  style={{ display: "block", width: "100%", maxWidth: 900, border: `1px solid ${C.edge}`, borderRadius: 6 }} />
              </>
            )}
          </div>
        </div>
      )}

      {/* 放大 */}
      {zoom && (() => {
        const fm = form(chart, zoom.r, zoom.scene.id);
        const viol = fm.ok && zoom.scene.id === "recv" ? checkLegal(fm.spots) : [];
        return (
          <div onClick={() => setZoom(null)} className="fixed inset-0 flex items-center justify-center"
            style={{ background: "rgba(34,29,23,0.72)", zIndex: 50, padding: 20 }}>
            <div style={{ ...card, padding: 16 }} onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-baseline mb-2">
                <div style={{ fontWeight: 700 }}>
                  {zoom.scene.label}
                  <span style={{ fontFamily: MONO, fontSize: 12, color: C.muted, marginLeft: 8 }}>R{zoom.r + 1}</span>
                </div>
                <button onClick={() => setZoom(null)} style={btn}>關閉</button>
              </div>
              {fm.ok && (
                <div onPointerMove={(ev) => {
                    if (!zDrag || !zRef.current) return;
                    const rect = zRef.current.getBoundingClientRect();
                    const x = ((ev.clientX - rect.left) / rect.width);
                    const y = ((((ev.clientY - rect.top) / rect.height) * VB_H) - 30) / 100;
                    setTweak(zoom.r, zoom.scene.id, zDrag, [
                      +Math.max(0.04, Math.min(0.96, x)).toFixed(3),
                      +Math.max(-0.2, Math.min(1.15, y)).toFixed(3),
                    ]);
                  }}
                  onPointerUp={() => setZDrag(null)} onPointerLeave={() => setZDrag(null)}>
                  <Court teamMode={teamMode} spots={fm.spots} byRole={showRole} svgRef={zRef}
                    ball={zoom.scene.ball && DEF_MAP[zoom.scene.id]} reachOf={zoom.scene.ball ? reachOf : null} size={250} flag={viol.length > 0}
                    rowColor={zoom.scene.id !== "serve"}
                    onDown={lookOnly ? undefined : (ev, k) => { ev.preventDefault(); setZDrag(k); }} />
                </div>
              )}
              {viol.length > 0 && (
                <div style={{ fontSize: 11, color: C.warn, marginTop: 8, lineHeight: 1.7 }}>
                  位置錯誤：{viol.join("；")}
                </div>
              )}
              <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
                {!lookOnly && <span style={{ fontSize: 11, color: C.muted }}>
                  拖動球員可微調這一格的站位，只影響這一輪這一張圖
                </span>}
                {!lookOnly && hasTweak(zoom.r, zoom.scene.id) && (
                  <button onClick={() => clearTweaks(zoom.r, zoom.scene.id)}
                    style={{ ...btn, padding: "3px 8px", fontSize: 11, marginLeft: "auto", color: C.warn }}>
                    還原這張
                  </button>
                )}
              </div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                紅圈＝這一輪的舉球{"　"}深色底＝自由球員
              </div>
            </div>
          </div>
        );
      })()}
      {team && (
        <TabBar now={mainTab} onGo={goMain}
          tabs={viewRole === "member" ? [["practice", "練習"], ["match", "比賽"], ["players", "我的"]] : [["practice", "練習"], ["players", "球員"], ["match", "比賽"], ["analysis", "分析"]]} />
      )}
      </div>
    </div>
  );
}
