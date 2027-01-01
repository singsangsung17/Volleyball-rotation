import { WISHES } from "../../foundation/constants.js";
import { choose, note, sub } from "../theme.js";

const MARKS = [[2, "可以上"], [1, "還在練"]];

export function AblePick({ player, onPick }) {
  const able = player.able || {};
  return (
    <div>
      <div style={sub}>會打哪些位置</div>
      <div style={note}>分隊會照這個排。還不知道就不用選，學妹看不到。</div>
      {WISHES.map((pos) => (
        <div key={pos} role="group" aria-label={`會打${pos}`} className="flex items-center" style={{ gap: 8, marginTop: 8 }}>
          <span style={{ width: 52, fontSize: 16 }}>{pos}</span>
          {MARKS.map(([k, l]) => (
            <button key={k} aria-pressed={able[pos] === k} onClick={() => onPick({ ...able, [pos]: able[pos] === k ? 0 : k })} style={{ ...choose(able[pos] === k), flex: 1, minHeight: 44, fontSize: 16 }}>{l}</button>
          ))}
        </div>
      ))}
    </div>
  );
}
