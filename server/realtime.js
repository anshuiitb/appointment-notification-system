/**
 * WebSocket hub at /ws. Every connected screen (doctor or display) receives
 * JSON messages shaped { type, payload }, which ws-primitive-bindings routes
 * to an action by `type` in the browser:
 *
 *   { type: "state",  payload: snapshot }      on connect and after every change
 *   { type: "called", payload: appointment }   when an appointment is called
 *
 * Uses the `ws` package because Node.js has a WebSocket client built in but no
 * WebSocket server.
 */
import { WebSocketServer, WebSocket } from "ws";

export function createRealtime(httpServer, { getSnapshot }) {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  const send = (socket, type, payload) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, payload }));
  };

  const broadcast = (type, payload) => {
    for (const socket of wss.clients) send(socket, type, payload);
  };

  wss.on("connection", async (socket) => {
    // A screen that just opened or refreshed gets the current state at once.
    try {
      send(socket, "state", await getSnapshot());
    } catch (error) {
      send(socket, "error", { message: error.message });
    }
  });

  return {
    wss,
    broadcast,
    /** Send the latest snapshot to every screen. */
    async broadcastState() {
      broadcast("state", await getSnapshot());
    },
    clientCount: () => wss.clients.size,
  };
}
