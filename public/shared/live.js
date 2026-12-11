/**
 * Opens the WebSocket to /ws and wires it with ws-primitive-bindings:
 * `bindings` (from a bindings.json file) map events and message types to
 * names in `actions`. If the connection drops, it reconnects with a growing
 * delay (1 s, 2 s, 4 s ... up to 10 s); the server sends the full state again
 * on every connect, so nothing is missed.
 */
import { bindWs } from "ws-primitive-bindings";

export async function loadJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  return res.json();
}

/**
 * @param {object[]} bindings ws-primitive-bindings blueprint
 * @param {Record<string, Function>} actions handlers named in the blueprint
 * @param {(state: "connecting"|"online"|"offline") => void} onStatus
 */
export function connectLive(bindings, actions, onStatus = () => {}) {
  const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
  let delay = 1000;

  const open = () => {
    onStatus("connecting");
    const socket = new WebSocket(url);
    bindWs(socket, bindings, actions);
    socket.addEventListener("open", () => {
      delay = 1000;
      onStatus("online");
    });
    socket.addEventListener("close", () => {
      onStatus("offline");
      setTimeout(open, delay);
      delay = Math.min(delay * 2, 10_000);
    });
  };

  open();
}
