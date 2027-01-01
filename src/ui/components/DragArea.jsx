import { useEffect, useRef, useState } from "react";
import { ACCENT } from "../theme.js";
import { C } from "../../foundation/constants.js";

const HOLD = 200;
const SLACK = 8;
const EDGE = 90;
const TAB_BAR = 66;
const KEY = "[data-drag]";
const ghostStyle = { position: "fixed", left: 0, top: 0, zIndex: 60, pointerEvents: "none", background: C.panel, border: `2px solid ${ACCENT}`, borderRadius: 8, padding: "6px 14px", fontSize: 20, fontWeight: 700, whiteSpace: "nowrap", boxShadow: "0 4px 12px rgba(27,36,48,0.22)" };
const spotOf = (x, y) => `translate(${x}px, ${y}px) translate(-50%, calc(-100% - 32px))`;

const targetAt = (box, x, y) => {
  const el = document.elementFromPoint(x, y);
  const spot = el && el.closest(KEY);
  return spot && box.contains(spot) ? spot.dataset.drag : null;
};
const pullAt = (y) => (y < EDGE ? -8 : y > window.innerHeight - TAB_BAR - EDGE ? 8 : 0);

function useDrag({ active, canStart, onDrop }) {
  const box = useRef(null);
  const ghost = useRef(null);
  const latest = useRef({ canStart, onDrop });
  const [drag, setDrag] = useState(null);
  useEffect(() => { latest.current = { canStart, onDrop }; });
  useEffect(() => {
    const root = box.current;
    if (!active || !root) return undefined;
    let now = null;
    let dragged = false;
    const place = () => {
      if (ghost.current) ghost.current.style.transform = spotOf(now.x, now.y);
      const over = targetAt(root, now.x, now.y);
      if (over !== now.over) { now.over = over; setDrag({ key: now.key, over, x: now.x, y: now.y }); }
    };
    const roll = () => {
      if (!now || !now.on) return;
      const by = now.moved ? pullAt(now.y) : 0;
      if (by) { window.scrollBy(0, by); place(); }
      now.frame = requestAnimationFrame(roll);
    };
    const lift = () => {
      now.on = true;
      now.over = now.key;
      setDrag({ key: now.key, over: now.key, x: now.x, y: now.y });
      now.frame = requestAnimationFrame(roll);
    };
    const stop = () => {
      if (!now) return;
      clearTimeout(now.timer);
      cancelAnimationFrame(now.frame);
      now = null;
      setDrag(null);
    };
    const down = (ev) => {
      dragged = false;
      if (now) { stop(); return; }
      const el = ev.target.closest(KEY);
      if (!el || ev.button || !latest.current.canStart(el.dataset.drag)) return;
      now = { key: el.dataset.drag, id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, on: false, moved: false, mouse: ev.pointerType === "mouse" };
      if (!now.mouse) now.timer = setTimeout(lift, HOLD);
    };
    const move = (ev) => {
      if (!now || ev.pointerId !== now.id) return;
      now.x = ev.clientX;
      now.y = ev.clientY;
      const far = Math.hypot(now.x - now.x0, now.y - now.y0) >= SLACK;
      if (!now.on) {
        if (!far) return;
        if (!now.mouse) { stop(); return; }
        lift();
      }
      if (far) { now.moved = true; dragged = true; }
      place();
    };
    const up = (ev) => {
      if (!now || ev.pointerId !== now.id) return;
      const { on, moved, key } = now;
      const over = on && moved ? targetAt(root, ev.clientX, ev.clientY) : null;
      stop();
      if (over && over !== key) latest.current.onDrop(key, over);
    };
    const cancel = (ev) => { if (now && ev.pointerId === now.id) stop(); };
    const still = (ev) => { if (now && now.on && ev.cancelable) ev.preventDefault(); };
    const menu = (ev) => { if (now && !now.mouse) ev.preventDefault(); };
    const click = (ev) => { if (dragged) { dragged = false; ev.preventDefault(); ev.stopPropagation(); } };
    const key = (ev) => { if (ev.key === "Escape") stop(); };
    const own = [["pointerdown", down], ["contextmenu", menu], ["click", click, true], ["touchmove", still, { passive: false }]];
    const all = [["pointermove", move], ["pointerup", up], ["pointercancel", cancel], ["blur", stop], ["keydown", key]];
    own.forEach(([name, fn, how]) => root.addEventListener(name, fn, how));
    all.forEach(([name, fn]) => window.addEventListener(name, fn));
    return () => {
      stop();
      own.forEach(([name, fn, how]) => root.removeEventListener(name, fn, how));
      all.forEach(([name, fn]) => window.removeEventListener(name, fn));
    };
  }, [active]);
  return { box, ghost, drag };
}

export function DragArea({ active, canStart, onDrop, textOf, children }) {
  const { box, ghost, drag } = useDrag({ active, canStart, onDrop });
  return (
    <div ref={box}>
      {children(drag)}
      {drag && <div ref={ghost} aria-hidden="true" data-ghost="" style={{ ...ghostStyle, transform: spotOf(drag.x, drag.y) }}>{textOf(drag.key)}</div>}
    </div>
  );
}
