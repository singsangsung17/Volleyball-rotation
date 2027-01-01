import { C } from "../../foundation/constants.js";
import { ABILITIES, abilityOf } from "../../domain/team/ability.js";
import { FEW, RATED, rankItem, STRONG_PR, WEAK_PR } from "../../domain/match/rating.js";
import { serveOf, receiveOf, spikeOf, spikeRateOf, settingOf, steadyRank } from "../../domain/match/skill.js";
import { btn, title, hint, pick } from "../theme.js";
import { Level } from "../components/Level.jsx";

const ORDER = ["srv", "rcv", "dig", "atk", "set", "iq", "std"];
const STEPS = [[null, "還沒設定"], [1, "一步"], [2, "兩步"], [3, "三步"]];
const pctText = (r) => (r.pct === null ? "—" : `${r.pct}%`);
const countText = (r) => (r.total ? `${r.part}／${r.total}` : "還沒有資料");

function Rates({ list: every }) {
  const list = every.filter(([, r]) => r.total);
  if (!list.length) return null;
  return (
    <div style={{ display: "grid", gap: 6, gridTemplateColumns: `repeat(${list.length}, 1fr)` }}>
      {list.map(([label, r]) => (
        <div key={label} role="group" aria-label={label} style={{ background: C.paper, borderRadius: 10, padding: "8px 10px" }}>
          <div style={{ fontSize: 14, color: C.muted }}>{label}</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{pctText(r)}</div>
          <div style={{ fontSize: 14, color: C.muted }}>{countText(r)}</div>
        </div>
      ))}
    </div>
  );
}

function Lines({ label, list, nameOf, tail }) {
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ fontSize: 14, fontWeight: 700 }}>{label}</div>
      {list.map((x) => (
        <div key={x.id} className="flex items-center gap-2" style={{ fontSize: 14, padding: "6px 0", borderTop: `1px solid ${C.edge}` }}>
          <b style={{ flex: 1 }}>{nameOf(x.id)}</b>
          <span style={{ color: C.muted, fontSize: 14 }}>{countText(x)}{tail && tail(x)}</span>
          <b style={{ width: 44, textAlign: "right" }}>{pctText(x)}</b>
        </div>
      ))}
    </div>
  );
}

export function PersonSkills({ e, roster, sets, levelOf, alone = false, onPatch, onItem }) {
  const nameOf = (id) => (roster.find((x) => x.id === id) || {}).name || "已刪除的球員";
  const few = (k) => !!RATED[k] && rankItem(k, roster, sets).length < FEW;
  const level = (k) => (alone || few(k) ? null : !onItem ? <Level v={levelOf(e.id, k)} /> : (
    <button onClick={() => onItem(k)} aria-label={`看${abilityOf(k).name}排名`} style={{ ...btn, border: "none", background: "none", padding: 0 }}>
      <Level v={levelOf(e.id, k)} />
    </button>
  ));
  const serve = serveOf(e.id, sets);
  const receive = receiveOf(e.id, sets);
  const spike = spikeOf(e.id, sets);
  const rate = spikeRateOf(e.id, sets);
  const setting = settingOf(e.id, sets);
  const steady = steadyRank(roster, sets).filter((x) => !alone || x.id === e.id);
  const body = {
    srv: <Rates list={[["成功率", serve.ok], ["得分率", serve.point], ["有效發球", serve.good]]} />,
    rcv: <Rates list={[["到位率", receive.good], ["失誤率", receive.miss]]} />,
    dig: (
      <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="防守範圍">
        <span style={{ fontSize: 14, marginRight: 4 }}>防守範圍</span>
        {STEPS.map(([v, l]) => (
          <button key={l} aria-pressed={(e.steps || null) === v} disabled={!onPatch} onClick={() => onPatch(e.id, { steps: v })} style={pick((e.steps || null) === v)}>{l}</button>
        ))}
      </div>
    ),
    atk: <Rates list={[["得分率", spike.point], ["失誤率", spike.miss], ["打下率", rate]]} />,
    set: (
      <>
        {setting.team.total > 0 && <Rates list={[["輪到這個人舉球時，團隊勝率", setting.team]]} />}
        {setting.hitters.length > 0 && <Lines label="這個人舉球時，誰打下來" list={setting.hitters} nameOf={nameOf} />}
        {setting.setters.length > 0 && (
          <Lines label="誰舉球時，這個人打下最多" list={setting.setters} nameOf={nameOf} tail={(x) => `・團隊勝率 ${pctText(x.team)}`} />
        )}
        {!setting.team.total && !setting.setters.length && <div style={hint}>還沒有資料。</div>}
      </>
    ),
    iq: <div style={hint}>還沒有算法，先當作不確定。</div>,
    std: steady.length === 0 ? <div style={hint}>還沒有比賽記錄。</div> : (
      <ol aria-label={alone ? "比賽穩定度" : "比賽穩定度排名"} style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {steady.map((x) => (
          <li key={x.id} className="flex items-center gap-2" style={{ padding: "6px 8px", borderRadius: 8, fontSize: 14, background: x.id === e.id ? C.edge : "none" }}>
            {!alone && <span style={{ width: 24, color: C.muted }}>{x.rank}</span>}
            <b style={{ flex: 1 }}>{nameOf(x.id)}</b>
            <span>能改 {x.gift} 顆<span style={{ color: C.muted }}>・{x.sets} 局</span></span>
          </li>
        ))}
      </ol>
    ),
  };
  const has = { srv: serve.ok.total, rcv: receive.miss.total, atk: spike.point.total || rate.total, set: setting.team.total || setting.setters.length, std: steady.length, dig: e.steps };
  const shown = ORDER.filter((k) => has[k]);
  const empty = ORDER.filter((k) => !has[k]);
  const why = (k) => {
    const list = alone || !RATED[k] ? [] : rankItem(k, roster, sets);
    const at = list.find((x) => x.id === e.id);
    return at && <div style={{ ...hint, marginBottom: 8 }}>照{RATED[k].by.split("（")[0]}排，有數據的 {list.length} 個人裡第 {at.rank}。{list.length < FEW ? "人太少，先不標強弱。" : ""}</div>;
  };
  return (
    <div style={{ marginTop: 16 }}>
      {!alone && shown.some((k) => RATED[k] && !few(k)) && <div style={{ ...hint, marginBottom: 10 }}>強弱是跟隊上有數據的人比：前 {100 - STRONG_PR}% 左右是強，後 {WEAK_PR}% 左右是弱，中間是普通。</div>}
      {shown.map((k) => (["iq", "std"].includes(k) ? (
        <details key={k} style={{ borderTop: `1px solid ${C.edge}`, padding: "12px 0" }}>
          <summary style={{ ...title, fontSize: 15, cursor: "pointer" }}>{abilityOf(k).name}</summary>
          {!alone && <div style={{ margin: "10px 0" }}>{level(k)}</div>}
          {why(k)}
          {body[k]}
        </details>
      ) : (
        <section key={k} aria-label={abilityOf(k).name} style={{ borderTop: `1px solid ${C.edge}`, padding: "12px 0" }}>
          <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
            <div style={{ ...title, fontSize: 15 }}>{abilityOf(k).name}</div>{level(k)}
          </div>
          {why(k)}
          {body[k]}
        </section>
      )))}
      {empty.length > 0 && (
        <details style={{ borderTop: `1px solid ${C.edge}`, padding: "12px 0" }}>
          <summary style={{ ...hint, cursor: "pointer" }}>還沒有資料：{empty.map((k) => abilityOf(k).name).join("、")}</summary>
          {empty.map((k) => (
            <section key={k} aria-label={abilityOf(k).name} style={{ marginTop: 12 }}>
              <div style={{ ...title, fontSize: 15, marginBottom: 6 }}>{abilityOf(k).name}</div>
              {k === "dig" || k === "iq" ? body[k] : <div style={hint}>記了比賽就會算出來。</div>}
            </section>
          ))}
        </details>
      )}
      {!alone && <div className="flex gap-1 flex-wrap" style={{ borderTop: `1px solid ${C.edge}`, paddingTop: 12 }}>
        {ABILITIES.filter((a) => !ORDER.includes(a.k)).map((a) => (
          <button key={a.k} disabled={!onItem} onClick={() => onItem(a.k)} aria-label={`看${a.name}排名`} className="flex items-center gap-1"
            style={{ ...btn, padding: "4px 5px 4px 10px" }}>
            {a.name}<Level v={levelOf(e.id, a.k)} />
          </button>
        ))}
      </div>}
    </div>
  );
}
