/**
 * Data access for appointments.
 *
 * Every read and write goes through the CRUD router that JSON API Builder
 * generated (generated/api/v1/appointments). We call it in-process with Hono's
 * `router.request()`, so the generated handlers stay the only code that touches
 * the JSON file.
 *
 * The generated handlers read the whole file, change it and write it back, so
 * two writes at the same time could overwrite each other. `withLock` runs
 * writes one after another.
 */
import fs from "node:fs";
import crud from "../generated/api/v1/appointments/end-points.js";

export const DATA_FILE = new URL("../generated/data/appointments.json", import.meta.url);

/** The generated handlers expect the file to exist. */
export function ensureDataFile() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.mkdirSync(new URL(".", DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, "[]\n");
  }
}

let queue = Promise.resolve();

/** Run `task` after every earlier locked task has finished. */
export function withLock(task) {
  const run = queue.then(task, task);
  queue = run.catch(() => {}); // a failed task must not block the next one
  return run;
}

async function call(method, path = "/", body) {
  const init = { method };
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  const res = await crud.request(path, init);
  const data = await res.json();
  if (!res.ok) {
    const error = new Error(data?.error ?? `CRUD ${method} ${path} failed`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const store = {
  list: () => call("GET"),
  read: (id) => call("GET", `/${encodeURIComponent(id)}`),
  create: (row) => call("POST", "/", row),
  update: (id, changes) => call("PUT", `/${encodeURIComponent(id)}`, changes),
  remove: (id) => call("DELETE", `/${encodeURIComponent(id)}`),
};
