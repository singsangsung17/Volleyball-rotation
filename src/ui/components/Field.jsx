import { C } from "../../foundation/constants.js";

export function Field({ label, need, children }) {
  return (
    <label style={{ display: "block", minWidth: 0 }}>
      <span style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
        {label}{need && <span style={{ color: C.red, marginLeft: 4 }}>必填</span>}
      </span>
      {children}
    </label>
  );
}
