/**
 * Run with `npm test` (Node's built-in test runner, no extra packages).
 * The API tests use the real JSON file; its contents are saved first and
 * restored afterwards, so existing appointments are not lost.
 */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createApp } from "../server/app.js";
import { DATA_FILE, ensureDataFile } from "../server/store.js";
import {
  validateRegistration,
  nextAppointmentNumber,
  currentAppointment,
  snapshot,
} from "../server/queue.js";

// ---------- Rules (pure functions) ----------

test("validateRegistration trims the name and normalises the mobile number", () => {
  assert.deepEqual(validateRegistration({ patientName: "  Ravi   Kumar ", mobileNumber: "98481-63021" }), {
    patientName: "Ravi Kumar",
    mobileNumber: "9848163021",
  });
});

test("validateRegistration rejects bad input", () => {
  assert.throws(() => validateRegistration({ patientName: "R", mobileNumber: "9848163021" }), /name/);
  assert.throws(() => validateRegistration({ patientName: "Ravi", mobileNumber: "12345" }), /Mobile/);
  assert.throws(() => validateRegistration({ patientName: "Ravi", mobileNumber: "1848163021" }), /Mobile/);
  assert.throws(() => validateRegistration({}), /name/);
});

test("nextAppointmentNumber continues after the highest number", () => {
  assert.equal(nextAppointmentNumber([]), 1);
  assert.equal(nextAppointmentNumber([{ appointmentNumber: 3 }, { appointmentNumber: 7 }]), 8);
});

test("currentAppointment is the most recently called, whatever its status", () => {
  const list = [
    { id: "a", calledAt: "2026-01-01T10:00:00Z", status: "Completed" },
    { id: "b", calledAt: "2026-01-01T10:05:00Z", status: "Completed" },
    { id: "c", calledAt: null, status: "Waiting" },
  ];
  assert.equal(currentAppointment(list).id, "b");
  assert.equal(currentAppointment([{ calledAt: null }]), null);
});

test("snapshot sorts, counts and lists who is next", () => {
  const s = snapshot([
    { appointmentNumber: 2, status: "Waiting", calledAt: null },
    { appointmentNumber: 1, status: "Called", calledAt: "2026-01-01T10:00:00Z" },
  ]);
  assert.deepEqual(s.appointments.map((a) => a.appointmentNumber), [1, 2]);
  assert.deepEqual(s.counts, { Waiting: 1, Called: 1, Completed: 0 });
  assert.equal(s.current.appointmentNumber, 1);
  assert.deepEqual(s.upNext.map((a) => a.appointmentNumber), [2]);
});

// ---------- HTTP API (generated CRUD + workflow routes) ----------

let saved = null;
const events = [];
const app = createApp({
  broadcast: (type, payload) => events.push({ type, payload }),
  broadcastState: async () => events.push({ type: "state" }),
});

before(() => {
  ensureDataFile();
  saved = fs.readFileSync(DATA_FILE, "utf8");
  fs.writeFileSync(DATA_FILE, "[]\n");
});
after(() => fs.writeFileSync(DATA_FILE, saved));

async function api(method, path, body) {
  const res = await app.request(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

test("full appointment workflow", async (t) => {
  let ravi, sita;

  await t.test("register assigns numbers 1, 2 and saves to the JSON file", async () => {
    ravi = (await api("POST", "/api/v1/queue/register", { patientName: "Ravi Kumar", mobileNumber: "9848163021" })).body;
    sita = (await api("POST", "/api/v1/queue/register", { patientName: "Sita Devi", mobileNumber: "9000000001" })).body;
    assert.equal(ravi.appointmentNumber, 1);
    assert.equal(sita.appointmentNumber, 2);
    assert.equal(ravi.status, "Waiting");
    const onDisk = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    assert.equal(onDisk.length, 2);
  });

  await t.test("invalid registration returns 400 and saves nothing", async () => {
    const res = await api("POST", "/api/v1/queue/register", { patientName: "X", mobileNumber: "1" });
    assert.equal(res.status, 400);
    assert.equal((await api("GET", "/api/v1/appointments")).body.length, 2);
  });

  await t.test("calling sets Called and notifies the displays", async () => {
    events.length = 0;
    const res = await api("POST", `/api/v1/queue/${ravi.id}/call`);
    assert.equal(res.body.status, "Called");
    assert.ok(res.body.calledAt);
    assert.equal(events[0].type, "called");
    assert.equal(events[0].payload.id, ravi.id);
  });

  await t.test("calling the next patient completes the previous one", async () => {
    await api("POST", `/api/v1/queue/${sita.id}/call`);
    const { body } = await api("GET", "/api/v1/queue");
    const byId = Object.fromEntries(body.appointments.map((a) => [a.id, a]));
    assert.equal(byId[ravi.id].status, "Completed");
    assert.equal(byId[sita.id].status, "Called");
    assert.equal(body.current.id, sita.id);
  });

  await t.test("a completed appointment cannot be called", async () => {
    assert.equal((await api("POST", `/api/v1/queue/${ravi.id}/call`)).status, 400);
  });

  await t.test("status can be set to Completed or back to Waiting", async () => {
    assert.equal((await api("PATCH", `/api/v1/queue/${sita.id}/status`, { status: "Completed" })).body.status, "Completed");
    const back = (await api("PATCH", `/api/v1/queue/${ravi.id}/status`, { status: "Waiting" })).body;
    assert.equal(back.status, "Waiting");
    assert.equal(back.calledAt, null);
    assert.equal((await api("PATCH", `/api/v1/queue/${ravi.id}/status`, { status: "Lost" })).status, 400);
  });

  await t.test("the generated CRUD API reads, and 404s unknown ids", async () => {
    assert.equal((await api("GET", `/api/v1/appointments/${sita.id}`)).body.patientName, "Sita Devi");
    assert.equal((await api("POST", "/api/v1/queue/does-not-exist/call")).status, 404);
  });

  await t.test("simultaneous registrations get unique numbers", async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        api("POST", "/api/v1/queue/register", { patientName: `Patient ${i}`, mobileNumber: `90000000${10 + i}` }),
      ),
    );
    const numbers = (await api("GET", "/api/v1/appointments")).body.map((a) => a.appointmentNumber);
    assert.equal(new Set(numbers).size, numbers.length);
    assert.equal(Math.max(...numbers), 12);
  });

  await t.test("delete removes the appointment", async () => {
    await api("DELETE", `/api/v1/queue/${ravi.id}`);
    assert.equal((await api("GET", `/api/v1/appointments/${ravi.id}`)).status, 404);
  });
});
