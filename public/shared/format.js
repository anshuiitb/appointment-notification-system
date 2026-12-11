/** Small display helpers shared by both pages. */

/** 7 -> "A-007" */
export const token = (n) => `A-${String(n).padStart(3, "0")}`;

/** "9848163021" -> "98481 63021" */
export const mobile = (m) => String(m).replace(/^(\d{5})(\d{5})$/, "$1 $2");

/** ISO time -> "10:42 am" (local time) */
export const time = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "—";

/** CSS class for a status badge */
export const statusClass = (status) => `status status-${String(status).toLowerCase()}`;

/** Text of the connection indicator */
export const connectionText = {
  connecting: "Connecting…",
  online: "Live",
  offline: "Offline: reconnecting",
};
