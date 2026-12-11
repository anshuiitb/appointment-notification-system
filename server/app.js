/**
 * HTTP application (Hono). Kept separate from index.js so tests can call
 * `app.request()` without opening a port.
 *
 *   /                      static files from public/ (doctor and display pages)
 *   /vendor/<package>/...  browser ES modules of the KeshavSoft npm packages
 *   /api/v1/queue/...      appointment workflow: register, call, status (server/queue.js)
 *   /api/v1/appointments   generated CRUD API (JSON API Builder)
 *   /fs/file-sync          generated raw view of the JSON data file
 */
import { Hono } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import generatedApi from "../generated/api/routes.js";
import generatedFs from "../generated/endpoints/fs/routes.js";
import { withLock } from "./store.js";
import * as queue from "./queue.js";

/** npm packages the browser may load from /vendor (see the import map in the pages). */
const VENDOR = {
  "json-to-tag": "node_modules/@keshavsoft/json-to-tag",
  "json-traversal": "node_modules/json-traversal",
  "dom-primitive-bindings": "node_modules/dom-primitive-bindings",
};

/**
 * @param {object} hooks
 * @param {(type: string, payload: unknown) => void} hooks.broadcast
 * @param {() => Promise<void>} hooks.broadcastState
 */
export function createApp({ broadcast = () => {}, broadcastState = async () => {} } = {}) {
  const app = new Hono({ strict: false }); // "/x" and "/x/" are the same route

  app.onError((error, c) => {
    const status = error.status ?? 500;
    if (status >= 500) console.error(error);
    return c.json({ error: error.message }, status);
  });

  // --- Appointment workflow -------------------------------------------------
  const api = new Hono({ strict: false });

  api.get("/", async (c) => c.json(await queue.getSnapshot()));

  api.get("/current", async (c) => c.json((await queue.getSnapshot()).current));

  api.post("/register", async (c) => {
    const appointment = await queue.register(await readJson(c));
    await broadcastState();
    return c.json(appointment, 201);
  });

  api.post("/:id/call", async (c) => {
    const appointment = await queue.callAppointment(c.req.param("id"));
    broadcast("called", appointment);
    await broadcastState();
    return c.json(appointment);
  });

  api.patch("/:id/status", async (c) => {
    const { status } = await readJson(c);
    const appointment = await queue.setStatus(c.req.param("id"), status);
    if (status === "Called") broadcast("called", appointment);
    await broadcastState();
    return c.json(appointment);
  });

  api.delete("/:id", async (c) => {
    const removed = await queue.removeAppointment(c.req.param("id"));
    await broadcastState();
    return c.json(removed);
  });

  app.route("/api/v1/queue", api);

  // --- Generated CRUD API ---------------------------------------------------
  // Writes made directly to the generated endpoints share the same lock and
  // also update every screen.
  app.use("/api/v1/appointments/*", async (c, next) => {
    if (c.req.method === "GET") return next();
    await withLock(next);
    if (c.res.ok) await broadcastState();
  });
  app.route("/api", generatedApi);
  app.route("/fs", generatedFs);

  // --- Static files ---------------------------------------------------------
  // Browsers must re-check files on each load, or an edited page keeps
  // running the old cached JavaScript.
  app.use("/*", async (c, next) => {
    await next();
    if (!c.req.path.startsWith("/api/")) c.res.headers.set("Cache-Control", "no-cache");
  });
  for (const [name, dir] of Object.entries(VENDOR)) {
    app.use(
      `/vendor/${name}/*`,
      serveStatic({ root: `./${dir}`, rewriteRequestPath: (p) => p.replace(`/vendor/${name}`, "") }),
    );
  }
  app.get("/", (c) => c.redirect("/doctor/"));
  app.use("/*", serveStatic({ root: "./public" }));

  return app;
}

async function readJson(c) {
  try {
    return await c.req.json();
  } catch {
    throw new queue.ValidationError("Request body must be JSON.");
  }
}
