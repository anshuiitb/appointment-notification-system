/**
 * Entry point: starts the HTTP server and attaches the WebSocket hub to it.
 * Run from the project root: `npm start`.
 */
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { createRealtime } from "./realtime.js";
import { ensureDataFile } from "./store.js";
import { getSnapshot } from "./queue.js";

const port = Number(process.env.PORT ?? 3000);

// Static files are served from paths relative to the project root.
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
ensureDataFile();

// The app needs the hub to broadcast, and the hub needs the HTTP server the
// app runs on, so the app reaches the hub through this holder.
let realtime;
const app = createApp({
  broadcast: (type, payload) => realtime.broadcast(type, payload),
  broadcastState: () => realtime.broadcastState(),
});

const server = serve({ fetch: app.fetch, port }, () => {
  console.log(`Appointment system running:
  Doctor / registration  http://localhost:${port}/doctor/
  Display                http://localhost:${port}/display/`);
});

realtime = createRealtime(server, { getSnapshot });
