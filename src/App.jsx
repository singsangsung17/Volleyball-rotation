import { useState, useMemo, useRef, useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { ROLE_ABBR, recvOf, recvLabel, FRONT, BACK, ZONE_NAME, C, FONT, MONO } from "./foundation/constants.js";
import { DEF_MAP, anchorsOf } from "./domain/team/anchors.js";
import { PIN_NAME, NET_TOUCH, NET_TOUCH_INK, FRONT_SLOTS, showsReach, backRuleText, KEEP_ZONE_TEXT, backConflicts, fillSlots, occupancy, roleTagsAt, formation, liberoClash, checkLegal, setterPos, SCENES } from "./domain/rotation/rotation.js";
import { END_LABEL, WIN_ENDS, LOSE_ENDS, NO_BLAME, SRC_LABEL, statsOf, blameOf, clock, attackByPlayer, attackOf, labelOf, applyAction, inRally } from "./domain/match/match.js";
import { recognize } from "./domain/match/gesture.js";
import { practiceOf, dayText, comingDates, nextGameOf } from "./domain/practice/practice.js";
import { addDrill, dayOf, drillsOf, patchSquad, squadsOn, squadName, fullSquad } from "./domain/practice/squads.js";
import { drillFirst, recentOf, worthOf } from "./domain/match/worth.js";
import { dateOf } from "./domain/match/game.js";
import { FlowPanel } from "./ui/pages/FlowPanel.jsx";
import { SquadBar, SquadNote } from "./ui/pages/SquadPanel.jsx";
import { LineupPanel } from "./ui/pages/LineupPanel.jsx";
import { firstLineup } from "./domain/practice/arrange.js";
import { valuesOf } from "./domain/match/value.js";
import { Guide } from "./ui/components/Guide.jsx";
import { FirstRun } from "./ui/pages/FirstRun.jsx";
import { ModePick } from "./ui/pages/ModePick.jsx";
import { setupStep, GUIDE, MEMBER_GUIDE } from "./ui/steps.js";
import { TabBar, SubTabs } from "./ui/components/TabBar.jsx";
import { PracticePage } from "./ui/pages/PracticePage.jsx";
import { RecordPage } from "./ui/pages/RecordPage.jsx";
import { AnalysisPage } from "./ui/pages/AnalysisPage.jsx";
import { BackHead } from "./ui/components/BackHead.jsx";
import { SettingsList } from "./ui/components/SettingsList.jsx";
import { putTally, setBalls, tallyTrend } from "./domain/practice/tally.js";
import { EMPTY_COURT, newPlayer, newTeam, untouched, DEFAULT_TEAMS, syncCourtRoles, switchMode, clearCourt, roundsAhead, splitNames, ROSTER_LIMIT, PRESETS, slotRoleAt } from "./domain/team/team.js";
import { STORAGE_KEY, store, upgradeSave, buildBackup, parseBackup, backupFileName, createSaveGate, keepOld, oldBackup, dropOld } from "./data/storage.js";
import { share, freshLive } from "./data/share.js";
import { SYNC_ENABLED } from "./data/remote.js";
import { FRESH } from "./data/fresh.js";
import { setId, isHeld, isLooker, putTeams, putSets, putGames, wearLineup, squadLineup } from "./data/shareItems.js";
import { levelsOf } from "./domain/match/rating.js";
import { servingOf } from "./domain/practice/serving.js";
import { newGame, videoFor, countedSets } from "./domain/match/game.js";
import { QUICK, TEAM, firstChoices, changeRally, starRally, keepStars, dropRally, addRally, flipServe, stepBack, reopenSet, recordQuick, nameLast, howLast, HOW, markFirst, waitingFor, needsName, rankPlayers, turnText } from "./domain/match/quick.js";
import { clashFixes, lendPairs, pairOf, splitAt } from "./domain/match/pairs.js";
import { openRound, startOf } from "./domain/match/rounds.js";
import { whatText } from "./domain/practice/jobs.js";
import { joinParts, isPart, endBall, noteBall, noteLabel, stepBackPart, savePart, partDone, patchBalls, openPart } from "./domain/match/parts.js";
import { PartRecord } from "./ui/pages/PartRecord.jsx";
import { addSub, dropSub, entriesAt, idsOf, serverOn, startAt, stepBackOne } from "./domain/match/court.js";
import { stampClip, resumeAt, alignSets } from "./domain/match/video.js";
import { AnchorPage } from "./ui/pages/AnchorPage.jsx";
import { clipNow } from "./ui/youtube.js";
import { VideoPanel } from "./ui/components/VideoPanel.jsx";
import { lateMiss, receiveOf, serveOf } from "./domain/match/skill.js";
import { paceOf, reachArea } from "./domain/match/reach.js";
import { ACCENT, SOFT, SOFT_EDGE, btn as baseBtn, card as baseCard, lit, tint } from "./ui/theme.js";
import { SheetPage } from "./ui/pages/SheetPage.jsx";
import { drawCourt, drawSheet } from "./ui/sheetPng.js";
import { countTweaks, movesOf } from "./domain/rotation/moves.js";
import { anchorNews, clearMoves, lastMover, logAnchors, moveSpot, newsLine, newsOf, resetSpots, setWhy, startSpots } from "./domain/team/moved.js";
import { keepSeen, readSeen } from "./data/seen.js";
import { MovesPage } from "./ui/pages/MovesPage.jsx";
import { MyProgress } from "./ui/pages/MyProgress.jsx";
import { WishLine } from "./ui/pages/WishPick.jsx";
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

const HELPER_TRY = { id: "helper-try", name: "球經", role: "helper", playerId: null };
const practiceGame = (teamId, date) => `gm-practice-${teamId}-${date}`;

export default function RotationBoard() {
  const [teams, setTeams] = useState(DEFAULT_TEAMS);
  const [activeId, setActiveId] = useState(null);
  const [making, setMaking] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [renameSet, setRenameSet] = useState(null);

  const shared = useSyncExternalStore(share.subscribe, share.get, share.get);
  const [games, setGames] = useState([]);
  const [rawTab, setRawTab] = useState(null);
  const [tool, setTool] = useState(null);
  const [asMember, setAsMember] = useState(false);
  const [asHelper, setAsHelper] = useState(false);
  const [trying, setTrying] = useState(false);
  const sharedHere = shared.on && !!shared.team && shared.team.id === activeId;
  const viewRole = asMember || asHelper ? "member" : sharedHere ? (shared.me.role === "helper" ? "member" : shared.me.role) : "captain";
  const isHelper = asHelper || (!asMember && sharedHere && shared.me.role === "helper");
  const onlyLook = viewRole === "member" && (asMember || !trying);
  const matchDay = viewRole !== "coach" && !isHelper && (nextGameOf(games, activeId, dateOf()) || {}).date === dateOf();
  const wanted = rawTab || (matchDay ? "match" : viewRole === "member" || setupStep(teams.find((t) => t.id === activeId) || { roster: [], court: [] }).at > 0 ? "practice" : "players");
  const tab = tool ? "tool" : onlyLook && ["lineup", "setup"].includes(wanted) ? "sheet" : viewRole === "member" && wanted === "analysis" ? "players" : isHelper && wanted === "practice" ? "record" : wanted;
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
  const [png, setPng] = useState(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [show, setShow] = useState("name");
  const showRole = show === "role";
  const pickRef = useRef(null);
  useEffect(() => { if (selZone && pickRef.current && pickRef.current.scrollIntoView) pickRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [selZone]);
  const [pickSet, setPickSet] = useState(false);
  const [match, setMatch] = useState(null);
  const [sets, setSets] = useState([]);
  const heldId = match ? setId(match) : null;
  const shownSets = useMemo(() => lendPairs(joinParts(heldId ? sets.map((x) => (setId(x) === heldId ? { ...x, gameId: null, teamId: null } : x)) : sets)), [sets, heldId]);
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


  // 目前團隊的名單／場上陣容；setRoster / setCourt 只改到這一隊
  const [squadSel, setSquadSel] = useState(null);
  const baseTeam = teams.find((t) => t.id === activeId) || null;
  const liveSquad = match && tab === "match" && mView === "live" && (!match.teamId || match.teamId === activeId) ? match : null;
  const squad = useMemo(() => {
    if (liveSquad) return liveSquad.squad ? { i: liveSquad.squad - 1, date: liveSquad.practice, lineup: liveSquad.worn, fixed: true } : null;
    if (!baseTeam || !squadSel || squadSel.team !== activeId || ["players", "practice", "record", "analysis", "tool"].includes(tab)) return null;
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
  const goTab = (k) => { if (squadSel && squadSel.pub && ["setup", "lineup"].includes(k)) setSquadSel(null); setTab(k); };
  const inLineup = ["lineup", "setup", "sheet", "flow"].includes(tab);
  const mainTab = inLineup ? (squad ? (isHelper ? "record" : "practice") : viewRole === "member" ? "match" : "lineup") : tab;
  const [seeDrills, setSeeDrills] = useState(false);
  const goMain = (k) => { setSeeDrills(false); setTrying(false); setNewsBack(null); setSelZone(null); if (k === "lineup") setSquadSel(null); if (k === "match" && tab === "match" && mView !== "live") { setMView("games"); setOpenGame(null); } if (k === "practice") toPractice(); else goTab(k); };
  const leaveTeam = () => { setActiveId(null); setSelZone(null); setTool(null); setAsMember(false); setTrying(false); };
  const arrange = () => {
    if (squad && viewRole !== "member") { toPractice(squad.date, "squads"); return; }
    if (squad) { setTab("sheet"); return; }
    if (viewRole === "member") setTrying(true);
    setTab("lineup");
  };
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
  const form = (lu, r, scene, weServe, ovBack, moved = tweaks) => {
    const f = formation(lu, r, scene, anchors, recvMode, pri, backMode, weServe, ovBack, teamMode);
    if (!f.ok) return f;
    const tags = roleTagsAt(lu, r, teamMode);
    return {
      ...f,
      spots: f.spots.map((s) => {
        const t = moved[tweakKey(r, scene, s.pos)];
        const s2 = t ? { ...s, xy: t } : s;
        const s3 = s2.e ? { ...s2, tag: tags[s2.e.id] || "？" } : s2;
        return s3.lib ? { ...s3, libName: liberoName, libId: liberoId } : s3;
      }),
    };
  };
  const moverId = shared.on && !!team && !!shared.team && team.id === shared.team.id ? shared.me.id : null;
  const homeOf = (r, scene) => { const f = form(chart, r, scene, undefined, undefined, {}); return f.ok ? Object.fromEntries(f.spots.map((s) => [s.pos, s.xy])) : {}; };
  const setTweak = (r, scene, pos, xy) => {
    const base = homeOf(r, scene)[pos];
    patchTeam((t) => moveSpot(t, { r, scene, pos, xy, base, by: moverId }));
  };
  const clearTweaks = (r, scene) => {
    const base = homeOf(r, scene);
    patchTeam((t) => resetSpots(t, { r, scene, base, by: moverId }));
  };
  const hasTweak = (r, scene) => [1, 2, 3, 4, 5, 6].some((q) => tweaks[tweakKey(r, scene, q)]);
  const baseForm = (r, scene) => form(chart, r, scene, undefined, undefined, startSpots(team || {}));
  const hasMoved = (r, scene) => {
    if (!hasTweak(r, scene)) return false;
    const [old, now] = [baseForm(r, scene), form(chart, r, scene)];
    return old.ok && now.ok && movesOf(old.spots, now.spots).length > 0;
  };
  const recvMode = recvOf(team && team.mode, team && team.recvMode);
  const setAnchors = (u) => {
    patchTeam((t) => {
      const cur = anchorsOf(t);
      const next = typeof u === "function" ? u(cur) : u;
      const log = moverId ? logAnchors(t.anchorLog, cur, next, moverId) : t.anchorLog;
      return { ...t, anchors: next, ...(log ? { anchorLog: log } : {}) };
    });
  };
  const [askMoves, setAskMoves] = useState(null);
  const [seen, setSeen] = useState(readSeen);
  const [newsBack, setNewsBack] = useState(null);
  const changeShape = (fn, scene, what) => {
    const n = countTweaks(tweaks, scene);
    if (!n) { patchTeam(fn); return; }
    setAskMoves({ n, what, keep: () => patchTeam(fn), clear: () => patchTeam((t) => fn(clearMoves(t, scene))) });
  };
  const setRecvMode = (m) => { if (m !== team.recvMode) changeShape((t) => ({ ...t, recvMode: m }), "recv", "接發人數"); };
  // 把另一隊的定點整包複製過來
  const copyAnchorsFrom = (srcId) => {
    const src = teams.find((t) => t.id === srcId);
    if (!src) return;
    const a = anchorsOf(src);
    setAnchors(JSON.parse(JSON.stringify(a)));
    patchTeam((t) => ({ ...t, recvMode: src.recvMode || "R5" }));
  };
  const setPri = (r, slot, id) =>
    patchTeam((t) => {
      const next = { ...(t.pri || {}) };
      const key = `${r}:${slot}`;
      if (next[key] === id) delete next[key]; else next[key] = id;
      return { ...t, pri: next };
    });
  const setRoster = (u) => patchTeam((t) => ({ ...t, roster: typeof u === "function" ? u(t.roster) : u }));

  const addTeam = ({ name, roster: people, plan, daily }) => {
    const t = newTeam(name);
    setTeams((T) => [...T.filter((x) => !untouched(x, games, sets)), { ...t, roster: people, practice: { ...practiceOf(t), plan } }]);
    setActiveId(t.id);
    setMaking(false);
    setSquadSel(null);
    setOpenGame(null);
    setMView("games");
    toPractice(null, daily ? "plan" : null);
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
  const showNews = !!team && tab === "sheet" && !!newsBack && !lookOnly;
  const mayNews = !!moverId && viewRole === "captain";
  const setNews = mayNews ? anchorNews(baseTeam.anchorLog, anchors, moverId, seen) : [];
  const spotNews = (t) => (mayNews ? newsOf(t, moverId, seen) : []);
  const newsText = (t, withSets = true) => newsLine(spotNews(t), withSets ? setNews : [], nameBy);
  const openNews = (back) => { setNewsBack(back); setTab("sheet"); window.scrollTo(0, 0); };
  const closeNews = () => {
    const back = newsBack;
    setNewsBack(null);
    if (back === "squads" && squad) toPractice(squad.date, "squads"); else if (back === "lineup") setTab("lineup");
  };
  const putBack = (list) => {
    const [{ r, scene }] = list;
    const base = homeOf(r, scene);
    patchTeam((t) => setWhy(list.reduce((x, { pos, prev }) => (base[pos] && Math.hypot(prev[0] - base[pos][0], prev[1] - base[pos][1]) < 0.001
      ? resetSpots(x, { r, scene, base, by: moverId, only: [pos] }) : moveSpot(x, { r, scene, pos, xy: prev, base: base[pos], by: moverId })), t), r, scene, ""));
  };
  const signOf = (r, scene) => { const x = mayNews && lastMover(team, r, scene); return !x || !x.by ? "" : x.by === moverId ? "你移的" : `${nameBy(x.by)}移的`; };
  const whyOf = (r, scene) => (!lookOnly && ((team || {}).why || {})[`${r}:${scene}`]) || "";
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

  const reachOf = (s, pace) => {
    const e = s.lib ? byId[liberoId] : s.e;
    if (!s.lib && (!e || e.placeholder)) return null;
    return reachArea(e, pace, s.lib || viewRole !== "member");
  };
  const reachIn = (scene) => (showsReach(scene) ? (s) => reachOf(s, paceOf(scene)) : null);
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

  const roundOn = (date, pair = null) => (baseTeam ? openRound({ gameId: practiceGame(activeId, date), lives: inShared ? freshLive(shared) : [], sets, by: (x) => (shared.on && shared.meta[`set:${setId(x)}`] ? nameBy(shared.meta[`set:${setId(x)}`].by) : "有人"), pair }) : null);
  const squadTeams = squad && !squad.fixed ? ((practiceOf(baseTeam)[squad.pub ? "pubs" : "days"][squad.date] || {}).teams || []).length : 0;
  const pairing = startOf(squad, squadTeams, squad && squadTeams > 1 ? (pair) => roundOn(squad.date, pair) : () => null);
  const canReopen = (x) => !!x.court && idsOf(x).every((id) => byId[id]);
  const recordBy = (x) => (inShared ? (shared.meta[`set:${setId(x)}`] || {}).by || (match && setId(x) === setId(match) ? keeper.id : null) : keeper.id);
  const keeper = asHelper || !inShared ? HELPER_TRY : shared.me;
  const keptOf = (x) => ({
    id: setId(x), name: x.name, by: recordBy(x), mine: recordBy(x) === keeper.id, squad: x.squad, setNo: x.setNo, us: x.us, them: x.them, at: x.startedAt || 0, ...(isPart(x) ? { part: x.part } : {}),
    unnamed: isPart(x) || !canReopen(x) ? 0 : x.rallies.filter(needsName).length,
  });
  const practiceSets = sets.filter((x) => x.teamId === activeId && setId(x) !== heldId && (x.gameId || "").startsWith(practiceGame(activeId, "")));
  const keptOn = (date) => practiceSets.filter((x) => x.gameId === practiceGame(activeId, date)).map(keptOf);
  const livesOn = (date) => [
    ...(match && match.gameId === practiceGame(activeId, date) ? [{ ...keptOf(match), ended: !!match.winner }] : []),
    ...(inShared ? freshLive(shared) : []).filter((x) => x.gameId === practiceGame(activeId, date) && !x.hand).map((x) => ({ ...x, by: x.id })),
  ];
  const personOf = (id) => {
    if (id === keeper.id || !inShared) return id;
    const p = shared.people.find((x) => !x.revoked && (x.id === id || x.playerId === id));
    return p ? p.id : null;
  };
  const newTo = (id) => inShared && !Object.entries(shared.meta).some(([k, x]) => k.startsWith("set:") && x.by === id);
  const openPub = (date, i, k) => { setSquadSel({ team: activeId, date, i, pub: true }); setSelZone(null); setTab(k); };
  const recordFrom = (date, i, what, more = {}) => recordSquad({ date, i, what, ...(more.vs === undefined ? {} : { vs: more.vs, serve: more.serve, round: more.round }) });
  const recordSquad = (to = null) => {
    const { date } = to || squad;
    const id = practiceGame(activeId, date);
    if (to) { setSquadSel({ team: activeId, pub: true, ...to }); setSelZone(null); }
    setGames((G) => (G.some((g) => g.id === id) ? G : [...G, { ...newGame(activeId, { name: `${dayText(date)}練習`, date, kind: "練習賽", bestOf: 5 }), id }]));
    setOpenGame(id);
    setMView("games");
    setTab("match");
  };
  const startMatch = ({ game, setNo, input, part, split, weServe, back, target, main }) => {
    const from = (list) => (back ? stepBackOne(list) : [...list]);
    setHist([]);
    setSaid(null);
    setSkipAt(null);
    setSubbing(false);
    setFixing(false);
    setFixed(null);
    setEndArmed(null);
    setMatch({
      name: game.name, gameId: game.id, setNo, input, target, teamId: activeId, ...(videoFor(game, setNo) ? { video: videoFor(game, setNo) } : {}),
      startedAt: Date.now(), ...(squad ? { squad: squad.i + 1, practice: squad.date, worn: squadLineup(team) } : {}), ...(pairing && pairing.vs ? { vs: pairing.vs, round: pairing.round || `r${Date.now()}` } : {}),
      court: from(court), libs: from(court).flatMap((id, i) => (byId[id] && byId[id].libero ? [i] : [])), liberoId, setters: from(settersNow()), us: 0, them: 0, rot: 0, serving: weServe, serveCount: 0,
      ...(part ? { part, notes: [] } : {}), ...(split ? { split: true } : {}),
      ...(main ? {
        follow: main.rallies.map((ra) => ra.won), libs: main.libs, court: main.court, setters: main.setters, liberoId: main.liberoId || null, serving: main.rallies[0].serving, target: main.target || target,
        ...(main.subs ? { subs: main.subs } : {}), ...(main.squad ? { squad: main.squad, practice: main.practice, worn: main.worn } : {}), ...pairOf(main),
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
    const next = nameLast(match, who);
    setMatch(next);
    tell(match, `✓ 記到了：${personName(who)}${waitingFor(next.rallies[next.rallies.length - 1]) ? "" : `。${turnText(match, serverName(match))}`}`);
  };
  const quickHow = (how) => {
    remember("怎麼失誤的");
    const next = howLast(match, how);
    const last = next.rallies[next.rallies.length - 1];
    setMatch(next);
    tell(match, how === "serve" ? `✓ ${last.who ? personName(last.who) : ""}發球失誤。${turnText(match, serverName(match))}` : how === "none" ? "✓ 原因不確定" : `✓ 記到了：${HOW[how]}`);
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
        ...(match.video ? { video: match.video } : {}), ...(match.squad ? { squad: match.squad, practice: match.practice, worn: match.worn } : {}), ...pairOf(match),
        court: match.court, setters: match.setters, mode: teamMode, liberoId: mLiberoId,
        ...(match.subs && match.subs.length ? { subs: match.subs } : {}), ...(match.libs ? { libs: match.libs } : {}),
        name: match.name || "", us: match.us, them: match.them, ...(match.split ? { split: true } : {}), ...(isPart(match) ? savePart(match) : { rallies: match.rallies }),
        startedAt: match.startedAt || null, endedAt: Date.now(),
        names: Object.fromEntries(roster.map((e) => [e.id, e.name || "？"])),
      }]);
    }
    if (match) setOpenGame(match.gameId);
    if (match && match.vs) setSquadSel((s) => s && { team: s.team, date: s.date, i: s.i, pub: s.pub, what: s.what, ended: true });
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
    return zoneOf(id) ? "這個人在場上，要先到「陣容」換下來才能刪除。" : null;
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
  const ownSets = () => countedSets(shownSets.filter((x) => x.teamId === activeId));
  const levels = () => levelsOf(roster, ownSets(), 30);
  const valuesNow = () => valuesOf(roster, ownSets(), (e, key) => tallyTrend(e, key).now);
  const servingNow = () => {
    const counted = ownSets();
    return servingOf(roster, (id) => { const { ok, point, good } = serveOf(id, counted); const quick = serveOf(id, counted.filter((x) => x.input === "quick")); return { total: ok.total, point: point.part, miss: ok.total - ok.part, broke: good.part - quick.point.part, landed: quick.ok.part - quick.point.part }; });
  };
  const worthNow = () => drillFirst(worthOf(recentOf(shownSets.filter((x) => x.teamId === activeId), games.filter((g) => g.teamId === activeId)).sets, valuesNow().odds));
  const nextDrills = () => {
    const practice = practiceOf(baseTeam);
    const [date] = comingDates(practice.plan, dateOf(), nextGameOf(games, activeId, dateOf()));
    return date ? { date, drills: drillsOf(practice, date).map((d) => d.name) } : null;
  };
  const lateNow = () => { const counted = ownSets(); return (id) => lateMiss(id, counted); };
  const missNow = () => { const counted = ownSets(); return (id) => receiveOf(id, counted).miss; };
  const applyPreset = (key) => { if (key !== teamMode) changeShape((t) => switchMode(t, key), null, "陣形"); };
  const [armedSet, setArmedSet] = useState(null);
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
        const PAD = 18, LABEL_W = 92, CW = 100, CH = 124, GAP = 26, ROWGAP = 10, HEAD = 52, SEP = 10;
        const W = PAD * 2 + LABEL_W + (CW + SEP) * SCENES.length + GAP;
        const H = PAD * 2 + HEAD + (CH + ROWGAP) * 6;
        const cv = document.createElement("canvas");
        cv.width = Math.round(W * S);
        cv.height = Math.round(H * S);
        const ctx = cv.getContext("2d");
        ctx.scale(S, S);
        ctx.fillStyle = C.panel;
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

        const colX = (i) => PAD + LABEL_W + (CW + SEP) * i + (i >= 2 ? GAP : 0);

        txt("排球輪轉表", PAD, PAD + 15, { size: 15, weight: 800, align: "left" });
        const gy = PAD + HEAD - 20;
        txt("發球權", colX(0) + CW + SEP / 2, gy, { size: 9.5, color: C.muted });
        txt("防守（我們發球之後）", colX(2) + CW * 1.5 + SEP, gy, { size: 9.5, color: C.muted });
        hline(colX(0), gy + 4, colX(1) + CW, C.edge, 1);
        hline(colX(2), gy + 4, colX(4) + CW, C.edge, 1);
        SCENES.forEach((sc, i) => {
          const lb = sc.id === "recv" ? `接發（${recvLabel(team && team.mode, recvMode)}）` 
            : { d3: "對方左邊打", d2: "對方中間打", d1: "對方右邊打" }[sc.id] || sc.label;
          txt(lb, colX(i) + CW / 2, PAD + HEAD - 4, { size: 10.5, weight: 700, color: C.muted });
        });

        let anyMoved = false;
        for (let r = 0; r < 6; r++) {
          const oy = PAD + HEAD + (CH + ROWGAP) * r;
          txt(`第 ${r + 1} 輪`, PAD, oy + 20, { size: 11, weight: 700, color: C.muted, align: "left" });
          const occ = occupancy(chart, r);
          [...FRONT, ...BACK].forEach((pz, n) => {
            const e = occ[pz];
            const lb = e ? (showRole || !e.name ? tagOf(chart, r, e) : e.name) : "？";
            txt(lb, PAD + 14 + (n % 3) * 26, oy + 42 + Math.floor(n / 3) * 20,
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
              rr(ox, oy + 10, CW, CW, 2);
              ctx.stroke();
              ctx.restore();
              txt("無法解析", ox + CW / 2, oy + 62, { size: 10, color: C.warn });
              txt(fm.reason, ox + CW / 2, oy + 76, { size: 10, color: C.warn });
              return;
            }
            const old = baseForm(r, sc.id).spots;
            anyMoved = anyMoved || movesOf(old, fm.spots).length > 0;
            drawCourt(ctx, ox, oy + 10, CW, { spots: fm.spots, base: old, ball: sc.ball && DEF_MAP[sc.id], reach: reachIn(sc.id), showRole });
          });
        }

        if (anyMoved) txt("黃底是移動過的人", PAD + 90, PAD + 15, { size: 10, color: C.muted, align: "left" });
        setPng({ url: cv.toDataURL("image/png"), name: "排球輪轉表" });
      } catch {
        setPng({ error: true });
      }
      setPngBusy(false);
    }, 30);
  };
  const exportScene = (scene, label) => {
    setPngBusy(true);
    setTimeout(() => {
      try {
        const title = `${squad ? `${dayText(squad.date)}${squadName(squad.i)}` : team.name || "未命名"} ${label}`;
        const url = drawSheet({ title, scene, form: (r, k) => form(chart, r, k), base: baseForm, ball: DEF_MAP[scene], reach: reachIn(scene), showRole, whyOf });
        setPng({ url, name: title.replace(/[\\/:*?"<>|：\s]/g, "-"), one: true });
      } catch {
        setPng({ error: true });
      }
      setPngBusy(false);
    }, 30);
  };
  const btn = baseBtn;
  const card = baseCard;

  const selEntry = selZone ? zoneEntry(selZone) : null;
  const selOpen = !!selZone;
  const libPair = liberoClash(court.map((id) => byId[id]));
  const libBlock = selEntry && !selEntry.libero && !libPair
    ? liberoClash(court.map((id) => (id === selEntry.id ? { ...selEntry, libero: true } : byId[id]))) : null;

  const arranging = !!squad && !squad.fixed && !squad.pub && ["setup", "sheet"].includes(tab) && isCaptain;
  const patchPractice = (fn) => patchBase((t) => ({ ...t, practice: fn(practiceOf(t)) }));
  const liberoPick = team && (<>
          <div className="flex items-center gap-1 flex-wrap mt-2">
            <span style={{ fontSize: 14, color: C.muted }}>自由球員：</span>
            <select value={liberoId || ""} onChange={(e) => setLiberoId(e.target.value)}
              style={{
                fontFamily: FONT, fontSize: 14, padding: "5px 6px", borderRadius: 8,
                border: `1px solid ${liberoId ? C.ink : C.edge}`, background: C.panel, color: C.ink,
              }}>
              <option value="">未指定（圖上顯示 L）</option>
              {roster.filter((e) => e.id === liberoId || (!court.includes(e.id) && inSquad(e.id))).map((e) => (
                <option key={e.id} value={e.id}>{e.name || "？"}{court.includes(e.id) ? "（也在場上，請換人）" : ""}</option>
              ))}
            </select>
          </div>

          <div style={{ fontSize: 14, color: C.muted, marginTop: 4, lineHeight: 1.7 }}>
            自由球員不算在場上六個人裡。先在上面選誰當自由球員，再點球場上要讓他替的人，按「替自由 L」。
          </div>
  </>);
  const firstRun = making || (loaded && !otherTab && !newerSave && !invite && !shared.on && teams.every((t) => untouched(t, games, sets)));
  const choosing = !!team && !team.mode && !court.some(Boolean) && isCaptain;
  const lockedTeam = (id) => shared.on && isLooker(shared.me) && shared.team.id === id;
  const backupBox = (
    <div style={{ marginTop: 16, paddingTop: 10, borderTop: `1px solid ${C.edge}` }}>
      <div style={{ fontSize: 14, fontWeight: 800 }}>資料備份</div>
      <div style={{ fontSize: 14, color: C.muted, marginTop: 3, marginBottom: 6 }}>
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
          <div style={{ fontSize: 14, color: C.muted, marginTop: 3 }}>換成新版時，原本的紀錄另外留了一份。要還原就下載後按「匯入備份」。</div>
        </div>
      )}
      <button onClick={clearSaved} disabled={otherTab || newerSave} style={{ ...btn, border: "none", background: "none", paddingLeft: 0, color: C.muted, fontSize: 14, opacity: otherTab || newerSave ? 0.4 : 1 }}>
        {armedTeam === "__all" ? "確定全部清除，救不回來" : "清除儲存並還原預設"}
      </button>
      {pendingImport && (
        <div style={{ fontSize: 14, marginTop: 6, color: C.red, fontWeight: 700 }}>{newerSave ? "匯入會覆蓋這台裝置上比較新的資料，確定嗎？3 秒內再按一次確認。" : "匯入會覆蓋目前所有資料，確定嗎？3 秒內再按一次確認。"}</div>
      )}
      {backupMsg && (
        <div style={{ fontSize: 14, marginTop: 6, color: backupMsg.ok ? C.green : C.red, fontWeight: 700 }}>{backupMsg.text}</div>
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
        .sheet-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        @media (min-width: 760px) { .sheet-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        @media print {
          .no-print { display: none !important; }
          .print-title { display: block !important; }
          .sheet-row { break-inside: avoid; }
        }
      `}</style>
      {saveFailed && (
        <div className="no-print" style={{ ...card, borderColor: C.red, background: C.red, color: C.paper, marginBottom: 8, padding: 9, fontSize: 14, fontWeight: 700 }}>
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
        <div className="no-print flex items-center gap-2 flex-wrap" style={{ ...card, borderColor: "#D9A621", background: "#F6E3A1", color: C.ink, marginBottom: 8, padding: 9, fontSize: 14, fontWeight: 700 }}>
          <span style={{ flex: 1, minWidth: 0 }}>這份資料在另一個分頁被修改了，請重新整理這一頁，避免互相覆蓋（這一頁已暫停存檔）</span>
          <button onClick={() => window.location.reload()} style={{ ...btn, fontWeight: 700 }}>重新整理</button>
        </div>
      )}
      {FRESH && (
        <div role="note" aria-label="從頭試用" className="no-print" style={{ ...card, padding: 10, marginBottom: 8, fontSize: 14 }}>
          <div><b>從頭試用</b>：這裡的資料關掉分頁就不見，不會動到你原本的隊伍。</div>
          <div className="flex gap-2" style={{ marginTop: 8 }}>
            <button onClick={() => window.location.assign("/?try=new")} style={btn}>再從頭來一次</button>
            <button onClick={() => window.location.assign("/")} style={btn}>回到原本的資料</button>
          </div>
        </div>
      )}
      {newerSave && (
        <div className="no-print flex items-center gap-2 flex-wrap" style={{ ...card, borderColor: "#D9A621", background: "#F6E3A1", color: C.ink, marginBottom: 8, padding: 9, fontSize: 14, fontWeight: 700 }}>
          <span style={{ flex: 1, minWidth: 0 }}>這台裝置的資料是比較新的版本存的，這一頁讀不出來，所以先顯示預設隊伍。原本的資料還在；這一頁已暫停存檔，現在匯出的備份也不會有原本的資料。請重新整理，更新網頁</span>
          <button onClick={() => window.location.reload()} style={{ ...btn, fontWeight: 700 }}>重新整理</button>
        </div>
      )}
      <div className="flex items-baseline justify-between flex-wrap gap-2 mb-2 no-print">
        <div>
          {team ? (
            <button onClick={leaveTeam} aria-label={`${team.name || "未命名"}，切換隊伍`} title="切換隊伍" style={{ border: "none", background: "none", padding: "6px 0", fontFamily: FONT, fontSize: 19, fontWeight: 800, color: C.ink, cursor: "pointer" }}>
              {team.name || "未命名"} <span aria-hidden style={{ fontSize: 14, color: C.muted }}>▾</span>
            </button>
          ) : <div style={{ fontSize: 19, fontWeight: 800 }}>排球解析度</div>}
          
        </div>
        {team && tool !== "settings" && <button aria-label="隊伍設定" onClick={() => { setTool("settings"); window.scrollTo(0, 0); }} style={{ ...baseBtn, border: "none", background: "none", color: C.muted, fontSize: 15, minHeight: 44, padding: "0 2px" }}>設定</button>}
      </div>
      {team && asMember && (
        <div role="note" className="no-print flex items-center gap-2" style={{ ...card, padding: 10, marginBottom: 8, borderColor: SOFT_EDGE, fontSize: 14, fontWeight: 700 }}>
          <span style={{ flex: 1 }}>這是隊員看到的樣子。{myId ? "「我的」是你自己的。" : "你的連結沒有對到名單上的人，所以「我的」是空的。"}</span>
          <button onClick={() => { setAsMember(false); setSquadSel(null); toPractice(); }} style={btn}>回到管理</button>
        </div>
      )}
      {team && asHelper && (
        <div role="note" className="no-print flex items-center gap-2" style={{ ...card, padding: 10, marginBottom: 8, borderColor: SOFT_EDGE, fontSize: 14, fontWeight: 700 }}>
          <span style={{ flex: 1 }}>這是球經看到的樣子。</span>
          <button onClick={() => { setAsHelper(false); setSquadSel(null); toPractice(); }} style={btn}>回到管理</button>
        </div>
      )}
      {team && tool === "anchor" && (
        <>
          <BackHead text="每種陣形預設站哪裡" onBack={() => setTool("settings")} />
          <AnchorPage key={team.id} team={team} teams={teams} anchors={anchors} setAnchors={setAnchors}
            recvMode={team.recvMode || "R5"} onRecvMode={setRecvMode} onCopy={copyAnchorsFrom} warn />
        </>
      )}
      {team && tool && tool !== "anchor" && (
        <div style={card}>
          <BackHead text={{ settings: "設定", help: "怎麼用", share: "大家的連結", backup: "資料備份" }[tool]} onBack={() => setTool(tool === "settings" ? null : "settings")} />
          {tool === "settings" ? <SettingsList rows={[
            ...(SYNC_ENABLED ? [] : [["大家的連結", "傳連結給隊友，一起更新", () => setTool("share")]]),
            ["資料備份", "存一份檔案，或從檔案還原", () => setTool("backup")],
            ...(!asMember && viewRole !== "member" ? [["看隊員看到的樣子", "確認學妹看得到什麼", () => { setAsMember(true); setSquadSel(null); setMView("games"); toPractice(); }]] : []),
            ...(FRESH && viewRole !== "member" ? [["看球經看到的樣子", "會不會來、誰來記、怎麼記", () => { setAsHelper(true); setSquadSel(null); setMView("games"); toPractice(); }]] : []),
            ...(!asMember && viewRole !== "member" ? [["每種陣形預設站哪裡", "整套一起改，平常不用動", () => setTool("anchor")]] : []),
            ["怎麼用", "每件事的步驟", () => setTool("help")],
          ]} /> : tool === "help" ? <Guide list={viewRole === "member" ? MEMBER_GUIDE : GUIDE} onGo={goMain} /> : tool === "share" ? FRESH ? <div style={{ marginTop: 14, fontSize: 14 }}>從頭試用不會連到大家的資料，所以這裡不能共用。</div> : loaded && <SharePanel shared={shared} teams={teams} /> : backupBox}
        </div>
      )}

      {team && inLineup && tab !== "lineup" && !squad && !showNews && <BackHead text={tab === "setup" ? "陣容的其他設定" : viewRole === "member" && onlyLook ? "正式陣容" : "六輪全圖"} onBack={() => { setSelZone(null); setTab(onlyLook ? "match" : "lineup"); }} />}

      {/* 團隊選擇：沒有選定團隊時就只有這一頁 */}
      {!team && firstRun && <FirstRun key={making ? "more" : "first"} onDone={addTeam} onBack={making ? () => setMaking(false) : null} backup={backupBox} />}
      {!team && !firstRun && (
        <div style={card}>
          <div style={{ fontSize: 14, fontWeight: 800, borderBottom: `2px solid ${C.ink}`, display: "inline-block", paddingBottom: 2 }}>
            選擇隊伍
          </div>
          <div style={{ fontSize: 14, color: C.muted, marginTop: 6, marginBottom: 10 }}>
            {shared.on && isLooker(shared.me) ? "點「進入」就看得到你的隊伍。" : "按「進入」。點兩下隊伍名稱可以改名。"}
          </div>

          {teams.length === 0 && (
            <div style={{
              fontSize: 14, color: C.muted, padding: "14px 10px", marginBottom: 10,
              border: `1px dashed ${C.edge}`, borderRadius: 8, textAlign: "center",
            }}>
              還沒有任何隊伍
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
                      border: `1px solid ${SOFT_EDGE}`, background: "#fff",
                    }} />
                ) : (
                  <div onDoubleClick={() => { if (!lockedTeam(t.id)) setRenaming(t.id); }}
                    style={{ fontSize: 14, fontWeight: 800, cursor: "text" }}>
                    {t.name || "未命名"}
                  </div>
                )}
                <div style={{ fontSize: 14, color: C.muted, marginTop: 2 }}>
                  {t.roster.length} 名球員・場上 {t.court.filter(Boolean).length}/6
                </div>
              </div>
              <button onClick={() => { setActiveId(t.id); setSquadSel(null); toPractice(); setTab(null); setOpenGame(null); setMView("games"); setSelZone(null); }}
                style={{ ...btn, background: ACCENT, color: "#fff", fontWeight: 700 }}>
                進入
              </button>
              {!lockedTeam(t.id) && <button onClick={() => removeTeam(t.id)} style={{ ...btn, color: armedTeam === t.id ? C.paper : C.red, background: armedTeam === t.id ? C.red : C.panel }}>
                {armedTeam === t.id ? (shared.on && shared.team.id === t.id ? "只從這台裝置拿掉" : "連同比賽紀錄一起刪除") : "刪除"}
              </button>}
            </div>
          ))}

          {!(shared.on && isLooker(shared.me)) && <button onClick={() => setMaking(true)} style={{ ...tint, width: "100%", minHeight: 46, fontSize: 16, marginTop: 8 }}>＋ 新增一隊</button>}

          {!SYNC_ENABLED && !FRESH && loaded && <SharePanel shared={shared} teams={teams} />}

          {backupBox}
        </div>
      )}

      {team && tab === "record" && isHelper && (
        <RecordPage key={`${team.id}-${practiceAt.n}`} team={team} games={games} me={keeper} helpers={inShared ? shared.people.filter((p) => p.role === "helper" && !p.revoked) : []}
          setsOn={keptOn} livesOn={livesOn} personOf={personOf} newTo={newTo} nameBy={nameBy}
          late={practiceSets.filter((x) => x.gameId < practiceGame(activeId, dateOf())).map(keptOf).filter((x) => x.mine && x.unnamed)}
          start={practiceAt.date} at={practiceAt.view} roundOn={roundOn} onRecord={recordFrom} onOpen={openPub}
          onPractice={patchPractice} onResume={() => { setMView("live"); setTab("match"); }}
          onNames={(id) => { const x = sets.find((y) => setId(y) === id); setOpenGame(x.gameId); setAsking({ id, saved: false }); setMView("names"); setTab("match"); window.scrollTo(0, 0); }} />
      )}

      {team && tab === "practice" && !isHelper && (
        <PracticePage key={`${team.id}-${practiceAt.n}`} team={team} games={games} me={asMember ? { id: "me", name: "", playerId: null, ...(inShared ? shared.me : {}), role: "member" } : inShared ? shared.me : null}
          start={practiceAt.date} at={practiceAt.view} lineup={squadLineup(team)} levelOf={levels()} serving={servingNow()} values={valuesNow()} missOf={missNow()} lateOf={lateNow()} worth={worthNow()}
          onOpen={openPub}
          onRecord={recordFrom} roundOn={roundOn}
          newsOf={(t, i) => newsText(t, i === 0)}
          onLineup={(date, i, k) => { setSquadSel({ team: activeId, date, i }); setSelZone(null); if (k === "moves") openNews("squads"); else setTab(k); }}
          onPractice={patchPractice} helpers={inShared ? shared.people.filter((p) => p.role === "helper" && !p.revoked) : []}
          whoDid={(ids) => {
            const [x] = inShared ? ids.map((id) => shared.meta[`day:${id}`]).filter(Boolean).sort((a, b) => b.at - a.at) : [];
            return x ? { name: nameBy(x.editor), at: x.at } : null;
          }}
          onTally={(id, date, key, value) => patchBase((t) => ({ ...t, roster: putTally(t.roster, id, date, key, value) }))}
          onBalls={(date, key, n) => patchBase((t) => ({ ...t, roster: setBalls(t.roster, date, key, n) }))}
          onAnalysis={() => { goMain("analysis"); setSeeDrills(true); }}
          onGames={() => { setTab("match"); setMView("games"); }} />
      )}

      {team && tab === "analysis" && (
        <AnalysisPage key={team.id} start={seeDrills ? "practice" : "game"} roster={baseTeam.roster} sets={countedSets(shownSets.filter((x) => x.teamId === activeId))}
          games={games.filter((g) => g.teamId === activeId)} all={shownSets.filter((x) => x.teamId === activeId)} onRecord={isCaptain && viewRole === "captain" ? () => toPractice(null, "tally") : null}
          mode={baseTeam.mode} values={valuesNow()} next={nextDrills()} onSee={() => toPractice(nextDrills().date, "drills")}
          onDrill={isCaptain && viewRole === "captain" ? (date, name) => patchPractice((p) => addDrill(p, date, name)) : null} />
      )}

      {arranging && !showNews && <BackHead text={`${dayText(squad.date)}${squadName(squad.i)}${tab === "setup" ? "的其他設定" : "六輪全圖"}`} onBack={() => toPractice(squad.date, "squads")} />}
      {squad && !squad.fixed && !arranging && tab !== "record" && (
        <SquadBar i={squad.i} date={dayText(squad.date)} seeOnly={!!squad.pub} onBack={() => toPractice(squad.date, squad.pub ? null : "squads")}
          recording={tab === "match"} onRecord={() => recordSquad()} onFormal={() => setSquadSel(null)}
          note={((squad.pub ? practiceOf(baseTeam).pubs[squad.date] : dayOf(practiceOf(baseTeam), squad.date)).teams[squad.i] || {}).note || ""} />
      )}
      {team && inLineup && (
        <>
          {(onlyLook || (squad && squad.pub)) && <SubTabs label="怎麼看陣容" now={tab} onGo={(k) => { setSelZone(null); setTab(k); }}
            tabs={[["flow", "一球一球走"], ["sheet", "六輪全圖"]]} />}
          {(inShared || asMember) && !squad && (
            <div role="note" className="flex items-center gap-2 flex-wrap no-print" style={{ marginBottom: 8, padding: 10, borderRadius: 10, background: C.panel, border: `1px solid ${C.edge}`, fontSize: 14 }}>
              <span style={{ flex: 1, minWidth: 180 }}>
                {isCaptain ? "你排的陣容會更新給全隊看。" : shared.own ? "這是你自己試排的，只有你看得到。" : onlyLook ? "這是管理員排的陣容。" : "這是管理員排的陣容。你可以改來試試看，改了只有你看得到。"}
              </span>
              {!isCaptain && shared.own && <button onClick={() => share.useOfficial()} style={btn}>換回管理員排的</button>}
              {onlyLook && !asMember && <button onClick={arrange} style={btn}>我要試排</button>}
              {viewRole === "member" && !onlyLook && <button onClick={() => { setTrying(false); setTab("flow"); }} style={btn}>試排好了</button>}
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
      {team && inLineup && !showNews && issues.length > 0 && (
        <div className="no-print" style={{ ...card, borderColor: C.warn, marginBottom: 8, padding: 9 }}>
          <div style={{ fontSize: 14, color: C.warn, fontWeight: 700 }}>
            位置錯誤 {issues.length} 處
          </div>
          <div style={{ fontSize: 14, color: C.muted, marginTop: 3, lineHeight: 1.8 }}>
            {issues.slice(0, 3).map((t) => <div key={t}>{t}</div>)}
            <div style={{ marginTop: 3 }}>
              判定只看<b>發球員擊球那一瞬間</b>；球一離手就可以自由跑位。
            </div>
          </div>
        </div>
      )}

      {/* ① 名單 */}
      {team && tab === "lineup" && choosing && <ModePick onPick={(k) => patchTeam((t) => firstLineup(t, k, levels(), servingNow().scoreOf, valuesNow()))} />}
      {team && tab === "lineup" && !choosing && (
        <LineupPanel key={team.id} team={team} onTeam={patchTeam} onMode={applyPreset} onSheet={() => setTab("sheet")} news={newsText(team)} onNews={() => openNews("lineup")} onMore={() => setTab("setup")} onPlayers={() => goMain("players")}
          onBack={openGame || viewRole === "member" ? () => { setTrying(false); setTab("match"); } : null} />
      )}
      {team && tab === "setup" && (
        <div style={card}>
          <span style={{ fontSize: 14, color: C.muted }}>點一個人，設定輪到後排時誰來替、守哪裡。換人和換陣形在前一頁。</span>

          <CourtEditor teamMode={teamMode} zoneEntry={zoneEntry} selZone={selZone} onTap={setSelZone} onSwap={swapZones} zoneRole={zoneRole} />

          {selOpen && (
            <div ref={pickRef} onClick={(ev) => ev.stopPropagation()}
              style={{
                scrollMarginBottom: 80, marginTop: 10, padding: 10, borderRadius: 10,
                border: `1px solid ${SOFT_EDGE}`, background: "#fff",
              }}>
              <div className="flex items-center justify-between mb-2">
                <div style={{ fontWeight: 800, fontSize: 14 }}>
                  {selZone}號位
                  <span style={{ fontSize: 14, color: C.muted, fontWeight: 400, marginLeft: 6 }}>
                    {ZONE_NAME[selZone]}・{selEntry ? selEntry.name || "？" : "空位"}
                  </span>
                </div>
                <button onClick={() => setSelZone(null)} style={{ ...btn, padding: "3px 8px" }}>收合</button>
              </div>

              <div className="flex gap-1 flex-wrap mb-2">
                {roster.length === 0 && (
                  <span style={{ fontSize: 14, color: C.muted }}>還沒有球員，先到「球員」新增</span>
                )}
                {bench.slice(0, pickLimit).map((e) => (
                  <button key={e.id} onClick={() => assign(selZone, e.id)}
                    style={{ ...btn, padding: "5px 9px", opacity: e.name ? 1 : 0.5 }}>
                    {e.name || "？"}
                    {Number.isInteger(e.number) && <span style={{ fontSize: 10, color: C.muted, marginLeft: 4 }}>#{e.number}</span>}
                  </button>
                ))}
                {roster.length > 0 && bench.length === 0 && (
                  <span style={{ fontSize: 14, color: C.muted }}>沒有其他球員可以排了</span>
                )}
                {selEntry && (
                  <button onClick={() => assign(selZone, null)}
                    style={{ ...btn, padding: "5px 9px", color: C.warn }}>清空此位</button>
                )}
              </div>
              <div className="flex items-center gap-1 flex-wrap" style={{ fontSize: 14, color: C.muted, marginBottom: 4 }}>
                <span style={{ flex: 1 }}>
                  比賽表現好的排在前面
                  {bench.length > pickLimit && `，還有 ${bench.length - pickLimit} 人沒顯示`}
                </span>
                <button onClick={() => setPickSet(!pickSet)} aria-expanded={pickSet} style={{ ...btn, padding: "3px 8px", fontSize: 14 }}>設定</button>
              </div>
              {pickSet && (
                <div className="flex items-center gap-1 flex-wrap mb-2" style={{ fontSize: 14 }}>
                  <span style={{ color: C.muted }}>最多顯示：</span>
                  {[5, 10, 15, 20, 40].map((n) => (
                    <button key={n} onClick={() => patchTeam((t) => ({ ...t, pickLimit: n }))} aria-pressed={pickLimit === n}
                      style={{ ...btn, padding: "3px 9px", ...lit(pickLimit === n) }}>
                      {n} 人
                    </button>
                  ))}
                </div>
              )}

              {selEntry && (<>
              {backMode === "custom" && (
                <>
                  <div style={{ fontSize: 14, color: C.muted, marginBottom: 4 }}>
                    後排防守位置<span style={{ marginLeft: 4 }}>（他輪到後排時要守哪裡）</span>
                  </div>
                  <div className="flex gap-1 flex-wrap mb-1">
                    {[[null, "不指定"], ["L", "守左"], ["C", "守中"], ["R", "守右"]].map(([k, l]) => {
                      const on = (selEntry.back || null) === k;
                      return (
                        <button key={l} onClick={() => setMember(selEntry.id, { back: k })}
                          style={{
                            ...btn, padding: "6px 11px", fontWeight: on ? 700 : 400,
                            ...lit(on),
                          }}>
                          {l}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-1 flex-wrap items-center mb-2">
                    {selEntry.role && (
                      <button onClick={() => applyBackToRole(selEntry.role, selEntry.back || null)}
                        style={{ ...btn, padding: "5px 9px", fontSize: 14 }}>
                        套用到所有{selEntry.role}
                      </button>
                    )}
                    {roster.some((e) => e.libero || e.back) && (
                      <button onClick={clearAllPins}
                        style={{ ...btn, padding: "5px 9px", fontSize: 14, marginLeft: "auto", color: C.warn }}>
                        全部清除
                      </button>
                    )}
                  </div>
                </>
              )}
              <div className="flex gap-1 flex-wrap items-center">
                <button onClick={() => setMember(selEntry.id, { libero: !selEntry.libero })} disabled={!!libBlock}
                  style={{
                    ...btn, padding: "5px 9px", fontSize: 14,
                    ...lit(selEntry.libero), opacity: libBlock ? 0.4 : 1,
                  }}>
                  替自由 L
                </button>
                <span style={{ fontSize: 14, color: C.muted }}>
                  {libBlock
                    ? `自由球員一次只能換一個人。${libBlock.map((e) => e.name || "？").join("和")}會同時在後排，要先取消另一位，或改選對角的人`
                    : selEntry.libero ? "已經設定好，再按一次取消" : "按下去，後排就由自由球員替他守"}
                </span>
              </div>
              {!libBlock && (
                <ul style={{ fontSize: 14, color: C.muted, lineHeight: 1.7, margin: "6px 0 0", paddingLeft: 18, listStyle: "disc" }}>
                  <li><b>輪到{selEntry.name || "他"}發球：</b>自己發，自由球員不能幫忙發。發完留在場上，把這一球打完。</li>
                  <li><b>這一球死球後：</b>我們得分，{selEntry.name || "他"}繼續發；對方得分，就可以換自由球員上來。</li>
                  <li><b>轉到前排：</b>自由球員下去，{selEntry.name || "他"}回來打。</li>
                </ul>
              )}
              </>)}
            </div>
          )}

          {liberoPick}
          {libPair && (
            <div role="alert" style={{ fontSize: 14, color: C.red, fontWeight: 700, marginTop: 4, lineHeight: 1.7 }}>
              {libPair.map((e) => e.name || "？").join("和")}都設了「替自由 L」，但是會同時在後排，自由球員只能換其中一位。請取消一位，或讓他們站對角。
            </div>
          )}
          {arranging && (
            <SquadNote i={squad.i} onRecord={() => recordSquad()} value={(dayOf(practiceOf(baseTeam), squad.date).teams[squad.i] || {}).note || ""}
              onNote={(note) => patchPractice((p) => patchSquad(p, squad.date, squad.i, { note }))} />
          )}
          <div className="flex items-center gap-1 flex-wrap mt-2">
            <span style={{ fontSize: 14, color: C.muted }}>後排防守：</span>
            {[["def", "預設換位"], ["none", "照輪轉"], ["custom", "特殊"]].map(([k, l]) => (
              <button key={k} onClick={() => setBackMode(k)}
                style={{
                  ...btn,
                  ...lit(backMode === k),
                }}>
                {l}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 14, color: C.muted, marginTop: 4, lineHeight: 1.7 }}>
            {backMode === "def" && backRuleText(teamMode)}
            {backMode === "none" && KEEP_ZONE_TEXT}
            {backMode === "custom" && "自己決定每個人守哪裡：點場上的人，選他輪到後排時守左、守中或守右。沒選的人會補上剩下的位置。"}
          </div>

          {clashes.length > 0 && (
            <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 12, paddingTop: 10 }}>
              <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 2 }}>有兩個人要守同一個位置</div>
              <div style={{ fontSize: 14, color: C.muted, marginBottom: 6 }}>
                點名字，選那一輪由誰守，另一個人會去守剩下的位置
              </div>
              {clashes.map((c) => {
                const key = `${c.r}:${c.slot}`;
                const win = pri[key];
                return (
                  <div key={key} className="flex items-center gap-1 flex-wrap mb-1">
                    <span style={{ fontFamily: MONO, fontSize: 14, color: C.muted, width: 26 }}>R{c.r + 1}</span>
                    <span style={{ fontSize: 14, fontWeight: 700, width: 40 }}>{PIN_NAME[c.slot]}</span>
                    {c.players.map((e) => (
                      // 還沒指定球員的格子沒有個人設定可調，顯示位置簡寫但不能點
                      <button key={e.id} onClick={e.placeholder ? undefined : () => setPri(c.r, c.slot, e.id)}
                        disabled={!!e.placeholder}
                        style={{
                          ...btn, padding: "4px 10px", fontWeight: 700,
                          ...lit(win === e.id), ...(e.placeholder ? { color: C.muted } : {}),
                        }}>
                        {e.name || ROLE_ABBR[e.role] || "？"}
                      </button>
                    ))}
                    {!win && <span style={{ fontSize: 14, color: C.muted }}>還沒選，先照 5、6、1 號位的順序</span>}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between" style={{ borderTop: `1px solid ${C.edge}`, marginTop: 12, paddingTop: 10 }}>
            <button onClick={save} disabled={otherTab || newerSave} style={{ ...btn, opacity: otherTab || newerSave ? 0.4 : 1 }}>
              {saveState === "saving" ? "儲存中…" : saveState === "saved" ? "已儲存 ✓" : saveState === "error" ? "儲存失敗" : "儲存"}
            </button>
          </div>
          <div style={{ textAlign: "right", marginTop: 10 }}>
            <button onClick={pressClearCourt} style={{ background: "none", border: "none", padding: "4px 2px", fontFamily: FONT, fontSize: 14, color: C.red, cursor: "pointer", fontWeight: clearArmed ? 800 : 400 }}>
              {clearArmed ? "再按一次確認清除" : "清除場上"}
            </button>
          </div>
        </div>
      )}

      {team && tab === "players" && viewRole === "member" && baseTeam.roster.filter((e) => e.id === myId).map((e) => (
        <div key={e.id} style={{ display: "grid", gap: 12, marginBottom: 12 }}>
          <WishLine player={e} onWish={(f) => patchBase((t) => ({ ...t, roster: t.roster.map((x) => (x.id === myId ? { ...x, ...f, wishAt: Date.now() } : x)) }))} />
          <MyProgress player={e} sets={countedSets(shownSets.filter((x) => x.teamId === activeId))} />
        </div>
      ))}
      {team && tab === "players" && (
        <PlayersPage key={team.id} roster={roster} sets={countedSets(shownSets.filter((x) => x.teamId === activeId))} games={games} keepWhy={keepWhy}
          locked={!isCaptain} seeOnly={viewRole === "member" ? myId || "none" : null} onAdd={(f) => { setRawTab("players"); addMember(f); }} onAddNames={(text) => { setRawTab("players"); addNames(text); }} onImport={(fn) => { setRawTab("players"); setRoster(fn); }}
          onPatch={(id, f) => {
            const had = byId[id] || {};
            const moved = ["wish1", "wish2"].some((k) => k in f && (f[k] || "") !== (had[k] || ""));
            setMember(id, moved ? { ...f, wishAt: Date.now() } : f);
            if (f.name) setSets((S) => S.map((x) => (x.names && x.names[id] && x.names[id] !== f.name ? { ...x, names: { ...x.names, [id]: f.name } } : x)));
          }}
          onRemove={removeMember} />
      )}

      {/* ③ 比賽 */}
      {team && tab === "match" && (
        <div>
          {((match && matchHere) || drawnCount > 0) && <div className="flex gap-1 mb-2">
            {[["games", "比賽清單"], ...(match && matchHere ? [["live", "記分畫面"]] : []), ...(drawnCount ? [["report", `畫記分析 (${drawnCount})`]] : [])].map(([k, l]) => (
              <button key={k} onClick={() => setMView(k)}
                style={{ ...btn, ...lit(mView === k) }}>
                {l}
              </button>
            ))}
          </div>}

          {mView === "names" && nameSet && (
            <NameLater key={asking.id} set={nameSet} roster={roster} saved={asking.saved} onClose={() => { setAsking(null); setMView("games"); }}
              onWho={(ri, who) => nameIn(nameIdx, ri, who)} />
          )}
          {(mView === "games" || (mView === "names" && !nameSet) || (mView === "live" && !(match && matchHere)) || (mView === "report" && !drawnCount)) && (
            <GamesPage key={team.id} want={(squadSel && squad && squadSel.what) || "all"} role={viewRole} myId={myId}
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
              onReopen={(idx) => guardSet(idx, () => reopen(idx))} canReopen={canReopen}
              onStart={startMatch} onResume={() => setMView("live")} onLineup={arrange} formal={{ ...setupStep(baseTeam), mode: baseTeam.mode, own: inShared && shared.own }} onFormal={() => { setSquadSel(null); setSelZone(null); setTab(onlyLook ? "flow" : "lineup"); }} parts={sets.map((x, i) => ({ ...x, _i: i })).filter((x) => isPart(x) && x.teamId === activeId && setId(x) !== heldId)}
              onRepair={(idx, balls) => guardSet(idx, () => setSets((S) => S.map((x, i) => (i === idx ? patchBalls(x, balls) : x))))}
              pairing={pairing} onNextPair={() => toPractice(squad.date, "pair")} mineSet={(x) => !inShared || (shared.meta[`set:${setId(x)}`] || { by: shared.me.id }).by === shared.me.id}
              onClash={(idx, other, key) => guardSet(idx, () => setSets((S) => {
                const [x, y] = [S[idx], S[other]];
                const diff = x && y && splitAt(x, y);
                const fix = diff && clashFixes(x, y, diff).find((f) => f.key === key);
                return fix ? S.map((z) => (z === x ? fix.run() : z)) : S;
              }))}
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
                  <b style={{ fontSize: 15 }}>{match.name}・第 {match.setNo} 局・{isPart(match) ? whatText(match.part) : match.split ? whatText("score") : `打到 ${match.target} 分`}</b>
                ) : (
                <div className="flex items-baseline gap-2">
                  <span style={{ fontSize: 26, fontWeight: 800, fontFamily: MONO }}>
                    {match.us}<span style={{ color: C.muted, margin: "0 4px" }}>:</span>{match.them}
                  </span>
                  <span style={{ fontSize: 14, color: C.muted }}>
                    {match.name ? match.name + "・" : ""}R{match.rot + 1}・{match.serving ? "我方發球" : "對方發球"}
                  </span>
                  {match.serving && (
                    <span style={{
                      fontSize: 14, fontWeight: 700, color: ACCENT, background: SOFT,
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
                    style={{ ...btn, padding: "4px 9px", color: C.warn, ...(endArmed === "finish" ? { background: ACCENT, color: "#fff" } : {}) }}>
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
                <div style={{ fontSize: 14, color: C.warn }}>名單有異動，這場記錄無法繼續。請按「結束」重開一場。</div>
              )}

              {mReady && showSub && !showFix && (
                <SubForm match={match} roster={roster} liberoId={mLiberoId} onSwap={swapIn} onClose={() => setSubbing(false)} />
              )}

              {mReady && !showSub && !showFix && match.input === "quick" && match.page !== "done" && (
                <QuickRecord match={match} lineupAt={(i) => entriesAt(match, i, byId)} liberoId={mLiberoId} roster={roster} server={server}
                  skipped={skipped} onSkip={quickSkip} onSub={() => setSubbing(true)} said={said} undoLabel={undoLabel} onFix={() => setFixing(true)}
                  onResult={quickResult} onHow={quickHow} onWho={quickWho} onFirst={quickFirst} onUndo={undo} onStar={star} />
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
                  <span style={{ fontSize: 14, color: C.muted }}>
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
                    <div style={{ fontSize: 14, marginBottom: 6 }}>
                      發球員：<b>{server ? server.name || "？" : "？"}</b>
                      <span style={{ fontSize: 14, color: C.muted, marginLeft: 8 }}>本輪已發 {match.serveCount} 球</span>
                    </div>
                    <div style={{ maxWidth: 300, margin: "0 auto" }}>
                      {fm.ok ? <Court teamMode={teamMode} spots={fm.spots} fluid rowColor={false} /> : <div style={{ fontSize: 14, color: C.warn }}>{fm.reason}</div>}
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
                          <span style={{ fontSize: 14, color: C.muted }}>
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
                                  ...btn, padding: "5px 9px", fontSize: 14, fontWeight: 700,
                                  ...lit(on),
                                }}>
                                <span style={{ fontSize: 10, opacity: 0.7, marginRight: 3 }}>{["左", "中", "右"][i]}</span>
                                {b.lib ? `${b.libName || "L"}（替${b.e.name || "？"}）` : b.e.name || "？"}
                              </button>
                            );
                          })}
                          {match.ovBack && (
                            <button onClick={() => { setSwapSel(null); act({ kind: "swapback", ovBack: null }); }}
                              style={{ ...btn, padding: "5px 8px", fontSize: 14, color: C.muted }}>復原</button>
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
                              <div style={{ fontSize: 14, color: C.muted, textAlign: "center", marginBottom: 2 }}>{l}</div>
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
                          ) : <div style={{ fontSize: 14, color: C.warn }}>{fm.reason}</div>}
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
                        <span style={{ fontSize: 14, color: C.warn, fontWeight: 700 }}>{note}</span>
                      )}
                      {!pending && !note && ink && !guess && (
                        <span style={{ fontSize: 14, color: C.warn, fontWeight: 700 }}>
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
                            ...btn, flex: 1, minWidth: 0, padding: "13px 0", fontSize: 14, fontWeight: 800,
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
                            <span style={{ fontSize: 14, fontWeight: 800, marginRight: 2 }}>攔網</span>
                            <span style={{ fontSize: 14, color: blockBy ? C.muted : C.warn, marginRight: 2 }}>
                              {blockBy ? "誰攔的" : "先點誰攔的"}
                            </span>
                            {front.map((f) => {
                              const on = blockBy === f.e.id;
                              // 沒有人被放到網線上時就不淡化，免得整排都變灰
                              const isBlocker = netIds.size === 0 || netIds.has(f.e.id);
                              return (
                                <button key={f.e.id} onClick={() => setBlockBy(on ? null : f.e.id)}
                                  style={{
                                    ...btn, padding: "6px 12px", fontSize: 14, fontWeight: 800,
                                    ...lit(on),
                                    border: `2px solid ${on ? SOFT_EDGE : C.edge}`,
                                    opacity: isBlocker ? 1 : 0.4,
                                  }}>
                                  {f.e.name || "？"}
                                </button>
                              );
                            })}
                            {bFlash ? (
                              <span style={{
                                marginLeft: "auto", fontSize: 14, fontWeight: 800, color: "#fff",
                                background: bFlash.col, borderRadius: 7, padding: "3px 10px",
                              }}>
                                已記錄 {bFlash.label}
                              </span>
                            ) : match.touched > 0 && (
                              <span style={{ fontSize: 14, color: C.blue, fontWeight: 700, marginLeft: "auto" }}>
                                已攔到 {match.touched} 次
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1" style={{ alignItems: "stretch" }}>
                            {lose("touch out", "blockOut")}
                            {lose("觸網", "netTouch")}
                            {lose("越界", "overLine")}
                          </div>
                          <div style={{ fontSize: 14, color: C.muted, marginTop: 5, lineHeight: 1.8 }}>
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
                          style={{ ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 800, background: ACCENT, color: "#fff" }}>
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
                    <div style={{ fontSize: 14, color: C.muted, marginTop: 6, lineHeight: 1.9 }}>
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
                  onServe={() => amend("改先發球", flipServe(startAt(match, court, !(match.rallies.length ? match.rallies[0].serving : match.serving)), serverOn))} />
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
                <span style={{ fontSize: 14, width: 64 }}>{END_LABEL[k]}</span>
                {bar(st.causes[k] || 0, k === "ace" || k === "oppMiss" || k === "atkPoint" ? winMax : loseMax, col)}
                <span style={{ fontFamily: MONO, fontSize: 14, width: 46, textAlign: "right" }}>
                  {st.causes[k] || 0}（{pct(st.causes[k] || 0, denom)}）
                </span>
              </div>
              {open && (
                <div style={{ margin: "2px 0 6px 66px", fontSize: 14, lineHeight: 1.9 }}>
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
                          <div style={{ margin: "0 0 4px 12px", color: C.muted, fontSize: 14 }}>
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
                                        style={{ ...btn, padding: "2px 7px", fontSize: 14 }}>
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
                style={{ ...btn, fontSize: 14, padding: "5px 9px", opacity: live.length ? 1 : 0.4,
                  ...lit(liveOn) }}>
                記錄中
              </button>
              <button onClick={() => setPicked([])}
                style={{ ...btn, fontSize: 14, padding: "5px 9px",
                  ...lit(!picked.length && !liveOn) }}>
                全部 {mine.length} 場
              </button>
              <span style={{ fontSize: 14, color: C.muted, marginLeft: 4 }}>
                {picked.length || liveOn
                  ? `已選 ${use.length} 場：${use.map((x) => x.name || "未命名").join("、")}`
                  : "下方可複選要合併的場次"}
              </span>
            </div>

            {mine.length > 0 && (
              <div style={{ ...card, marginBottom: 8, padding: 10 }}>
                <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 2 }}>已存場次</div>
                <div style={{ fontSize: 14, color: C.muted, marginBottom: 4 }}>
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
                          flex: 1, fontFamily: FONT, fontSize: 14, fontWeight: 700, padding: "5px 8px",
                          borderRadius: 8, border: `1px solid ${SOFT_EDGE}`, background: "#fff", color: C.ink,
                        }} />
                    ) : (
                      <button onClick={() => togglePick(x._i)}
                        onDoubleClick={() => setRenameSet(x._i)}
                        style={{
                          ...btn, flex: 1, textAlign: "left", padding: "4px 8px", fontSize: 14,
                          ...lit(picked.includes(x._i)),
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
                      style={{ ...btn, padding: "4px 8px", fontSize: 14, color: armedSet === x._i ? C.paper : C.warn, background: armedSet === x._i ? C.red : C.panel }}>{armedSet === x._i ? "確定刪除" : "刪除"}</button>
                  </div>
                ))}
              </div>
            )}

            {rallies.length === 0 ? (
              <div style={{ ...card, fontSize: 14, color: C.muted }}>
                這個範圍還沒有資料。記完一局後按「結束並存檔」。
              </div>
            ) : (
              <>
                <div style={{ ...card, marginBottom: 8 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 2 }}>
                    得分／失分怎麼來的
                    <span style={{ fontSize: 14, color: C.muted, fontWeight: 400, marginLeft: 6 }}>
                      共 {st.total} 球・{st.us} 得 {st.them} 失
                    </span>
                  </div>
                  <div style={{ fontSize: 14, color: C.muted, marginBottom: 6 }}>{mayName(null) ? "點任一列看是誰" : "點任一列看你自己的"}</div>
                  {WIN_ENDS.map((k) => causeRow(k, C.green, st.us))}
                  <div className="flex items-center gap-2" style={{ marginTop: 4, fontSize: 14, color: C.muted }}>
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
                    <div style={{ fontSize: 14, fontWeight: 800 }}>攻擊表現</div>
                    <span style={{ fontSize: 14, color: C.muted }}>{openAtk ? "收合 ▾" : mayName(null) ? "看每個人 ▸" : "看你自己的 ▸"}</span>
                  </div>
                  <div className="flex items-baseline gap-3" style={{ marginTop: 4 }}>
                    <span style={{ fontSize: 22, fontWeight: 800, fontFamily: MONO }}>
                      {atk.point}<span style={{ fontSize: 14, color: C.muted }}>/{atk.total}</span>
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 800, color: C.green }}>
                      得分率 {atk.rate === null ? "—" : atk.rate + "%"}
                    </span>
                  </div>
                  <div style={{ fontSize: 14, color: C.muted, marginTop: 4, lineHeight: 1.8 }}>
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
                      <div className="flex" style={{ fontSize: 14, color: C.muted, paddingBottom: 2 }}>
                        <span style={{ flex: 1 }}>球員</span>
                        <span style={{ width: 54, textAlign: "right" }}>得分/出手</span>
                        <span style={{ width: 46, textAlign: "right" }}>得分率</span>
                        <span style={{ width: 66, textAlign: "right" }}>過網/失誤</span>
                      </div>
                      {attackByPlayer(rallies).length === 0 && (
                        <div style={{ fontSize: 14, color: C.muted }}>還沒有畫過攻擊記號</div>
                      )}
                      {attackByPlayer(rallies).filter((a) => mayName(a.id)).map((a) => {
                        const on = openAtkWho === a.id;
                        return (
                          <div key={a.id} style={{ borderTop: `1px solid ${C.edge}` }}>
                            <div className="flex items-center" style={{ padding: "4px 0", cursor: "pointer", fontSize: 14 }}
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
                              <div style={{ padding: "0 0 6px 10px", fontFamily: MONO, fontSize: 14, color: C.muted, lineHeight: 1.9 }}>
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
                      <div style={{ fontSize: 14, color: C.muted, marginTop: 4 }}>
                        比分是那一球結束後的比分；時間是從開始記錄算起。
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 2 }}>每一輪的表現</div>
                  <div style={{ fontSize: 14, color: C.muted, marginBottom: 6, lineHeight: 1.8 }}>
                    這一輪打了幾球、贏了幾球。<b>我方發球</b>是我們發球開始的球（贏＝續發）；
                    <b>對方發球</b>是對方發球開始的球（贏＝搶回發球權）。球數少於 8 不看比率。
                  </div>
                  <div className="flex" style={{ fontSize: 14, color: C.muted, marginBottom: 2 }}>
                    <span style={{ width: 34 }} /><span style={{ flex: 1 }}>我方發球</span><span style={{ flex: 1 }}>對方發球</span>
                  </div>
                  {st.byRot.map((r, i) => {
                    const cell = (o) => (
                      <span style={{ flex: 1, fontSize: 14 }}>
                        {o.n === 0 ? <span style={{ color: C.muted }}>沒打到</span> : o.n < 8 ? (
                          <span style={{ color: C.muted }}>贏 {o.w} / {o.n} 球</span>
                        ) : (
                          <><b>{pct(o.w, o.n)}</b> <span style={{ color: C.muted }}>贏 {o.w} / {o.n} 球</span></>
                        )}
                      </span>
                    );
                    return (
                      <div key={i} className="flex items-center" style={{ padding: "3px 0", borderTop: `1px solid ${C.edge}` }}>
                        <span style={{ width: 34, fontFamily: MONO, fontSize: 14, color: C.muted }}>R{i + 1}</span>
                        {cell(r.srv)}{cell(r.rcv)}
                      </div>
                    );
                  })}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>對方攻擊方向</div>
                  {[["L", "副攻"], ["C", "中間"], ["R", "大砲"]].map(([k, l]) => (
                    <div key={k} className="flex items-center gap-2" style={{ marginBottom: 3 }}>
                      <span style={{ fontSize: 14, width: 64 }}>{l}</span>
                      {bar(st.dir[k].dug, Math.max(1, st.dir.L.n, st.dir.C.n, st.dir.R.n), C.blue)}
                      <span style={{ fontFamily: MONO, fontSize: 14, width: 74, textAlign: "right" }}>
                        接起 {st.dir[k].dug}/{st.dir[k].n}
                      </span>
                    </div>
                  ))}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div className="flex items-center justify-between mb-2">
                    <div style={{ fontSize: 14, fontWeight: 800 }}>落點圖</div>
                    <div className="flex gap-1">
                      {["recv", "def"].map((k) => (
                        <button key={k} onClick={() => setDropSrc(k)}
                          style={{
                            ...btn, fontSize: 14, padding: "4px 9px",
                            ...lit(dropSrc === k),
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
                            <div style={{ fontSize: 14, color: C.muted, textAlign: "center", marginBottom: 2 }}>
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
                          : <div style={{ fontSize: 14, color: C.warn }}>還有格子沒排位置：到「陣容」選一個陣形，或把人排進場上。</div>}
                        <div style={{ fontSize: 14, color: C.muted, marginTop: 4, textAlign: "center" }}>
                          共 {mk.length} 個記號
                        </div>
                      </div>
                    );
                  })()}
                  <div style={{ fontSize: 14, color: C.muted, marginTop: 6 }}>
                    藍圈＝接起、紅叉＝失誤。底下的人名只是參考站位，不代表當時實際陣容。
                  </div>
                </div>

                <div style={card}>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 2 }}>逐球回顧</div>
                  <div style={{ fontSize: 14, color: C.muted, marginBottom: 6 }}>點任一球，把那一球畫的記號調出來</div>
                  <div style={{ maxHeight: 320, overflowY: "auto" }}>
                    {st.trend.map((t, i) => {
                      const ra = rallies[i];
                      const open = openRally === i;
                      return (
                        <div key={i} style={{ borderTop: i ? `1px solid ${C.edge}` : "none" }}>
                          <div className="flex items-center gap-2"
                            style={{ fontSize: 14, padding: "3px 0", cursor: "pointer" }}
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
                            <div style={{ fontSize: 14, color: C.muted, padding: "2px 0 6px" }}>這一球沒有畫記號</div>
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
      {showNews && (
        <MovesPage news={spotNews(team)} sets={!squad || squad.i === 0 ? setNews : []} mode={team.mode} form={(r, scene) => form(chart, r, scene)} reachOf={reachOf} whyOf={whyOf} nameBy={nameBy}
          onPutBack={putBack} onSeen={(ids) => setSeen(keepSeen([...seen, ...ids]))} onClose={closeNews} />
      )}
      {team && tab === "sheet" && !showNews && (
        <SheetPage mode={team.mode} form={(r, scene) => form(chart, r, scene)} base={baseForm} changed={hasTweak} moved={hasMoved} signOf={signOf} whyOf={whyOf} onWhy={(r, scene, text) => patchTeam((t) => setWhy(t, r, scene, text))}
          news={lookOnly ? "" : newsText(team, !squad || squad.i === 0)} onNews={() => openNews("sheet")} reachOf={reachOf} paces={viewRole !== "member"} show={show} onShow={setShow}
          recvMode={recvMode} onRecv={setRecvMode} lookOnly={lookOnly} onMove={setTweak} onUndo={clearTweaks} onExport={exportScene} busy={pngBusy} />
      )}

      {askMoves && (
        <div onClick={() => setAskMoves(null)} className="fixed inset-0 flex items-center justify-center no-print" style={{ background: "rgba(27,36,48,0.6)", zIndex: 60, padding: 12 }}>
          <div role="dialog" aria-label={`換${askMoves.what}`} onClick={(ev) => ev.stopPropagation()} style={{ ...card, width: "100%", maxWidth: 400 }}>
            <b style={{ fontSize: 19 }}>之前移過的位置要清掉嗎？</b>
            <div style={{ fontSize: 16, lineHeight: 1.6, margin: "8px 0 14px" }}>六輪全圖有 {askMoves.n} 張移動過。換{askMoves.what}以後，原本的站位會不一樣，之前移的可能就不對了。</div>
            <button onClick={() => { askMoves.clear(); setAskMoves(null); }} style={{ ...btn, width: "100%", minHeight: 48, fontSize: 16, fontWeight: 700, background: ACCENT, borderColor: ACCENT, color: "#fff" }}>清掉，換{askMoves.what}</button>
            <button onClick={() => { askMoves.keep(); setAskMoves(null); }} style={{ ...btn, width: "100%", minHeight: 44, fontSize: 15, marginTop: 8 }}>留著，換{askMoves.what}</button>
            <button onClick={() => setAskMoves(null)} style={{ ...btn, width: "100%", minHeight: 44, fontSize: 15, marginTop: 8 }}>先不換</button>
          </div>
        </div>
      )}

      {/* 輸出圖片 */}
      {png && (
        <div onClick={() => setPng(null)} className="fixed inset-0 flex items-center justify-center no-print"
          style={{ background: "rgba(34,29,23,0.78)", zIndex: 60, padding: 16 }}>
          <div style={{ ...card, padding: 12, maxWidth: "94vw", maxHeight: "92vh", overflow: "auto" }}
            onClick={(e) => e.stopPropagation()}>
            {png.error ? (
              <div style={{ fontSize: 14, color: C.warn }}>圖片產生失敗，請重試一次。</div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-2 gap-2">
                  <div style={{ fontSize: 14, color: C.muted }}>
                    手機長按圖片即可存到相簿，或直接分享到群組
                  </div>
                  <div className="flex gap-1">
                    <a href={png.url} download={`${png.name}.png`}
                      style={{ ...btn, background: ACCENT, color: "#fff", fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>
                      下載
                    </a>
                    <button onClick={() => setPng(null)} style={{ ...btn, whiteSpace: "nowrap" }}>關閉</button>
                  </div>
                </div>
                <img src={png.url} alt="輪轉表"
                  style={{ display: "block", width: "100%", maxWidth: png.one ? 480 : 900, margin: "0 auto", border: `1px solid ${C.edge}`, borderRadius: 6 }} />
                {png.one && <button onClick={exportPng} disabled={pngBusy} style={{ ...btn, border: "none", background: "none", padding: "10px 0", minHeight: 44, color: ACCENT, fontSize: 15 }}>{pngBusy ? "產生中…" : "發球、接發、防守全部放一張（列印用）"}</button>}
              </>
            )}
          </div>
        </div>
      )}

      {team && (
        <TabBar now={mainTab} onGo={goMain}
          tabs={isHelper ? [["record", "記錄"], ["match", "比賽"]] : viewRole === "member" ? [["practice", "練習"], ["match", "比賽"], ["players", "我的"]] : [["practice", "練習"], ["players", "球員"], ["lineup", "陣容"], ["match", "比賽"], ["analysis", "分析"]]} />
      )}
      </div>
    </div>
  );
}
