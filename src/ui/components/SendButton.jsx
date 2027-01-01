import { useState } from "react";
import { act, plainBtn } from "../theme.js";

export function SendButton({ done = false, ask, onDrills, onSend, children }) {
  const [asking, setAsking] = useState(false);
  if (asking && ask && !done) return (
    <div role="alert">
      <b style={{ display: "block", fontSize: 17 }}>「練什麼」還沒寫。</b>
      <button onClick={onDrills} style={{ ...act, marginTop: 8 }}>先去寫練什麼</button>
      <button onClick={onSend} style={{ ...plainBtn, marginTop: 8, width: "100%" }}>不寫，直接發給大家</button>
    </div>
  );
  return <button disabled={done} onClick={() => (ask ? setAsking(true) : onSend())} style={{ ...act, opacity: done ? 0.5 : 1 }}>{children}</button>;
}
