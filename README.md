# Clinic Queue: Appointment Registration & Notification System

**Live demo:** https://appointment-notification-system.onrender.com
([doctor page](https://appointment-notification-system.onrender.com/doctor/) ·
[display](https://appointment-notification-system.onrender.com/display/), best opened side by side).
It's hosted on Render's free plan, so the first visit after a quiet period can take up to a minute to wake the server, and the demo's appointments are cleared whenever it sleeps or redeploys. To prevent that, the scheduled workflow `.github/workflows/keep-awake.yml` pings it every 10 minutes, so in practice it only resets when Render restarts or redeploys it.

A small clinic queue built with **KeshavSoft libraries**:

- At the **doctor desk**, staff register patients. Each patient gets an appointment number and is saved to a JSON file. The doctor calls patients and updates their status.
- The **display** screen in the waiting room shows who is being called. It updates the moment the doctor calls, flashes, plays a chime and reads the number aloud.

| Doctor / registration interface | Display interface |
| --- | --- |
| ![Doctor desk](docs/screenshots/doctor.jpg) | ![Display](docs/screenshots/display.jpg) |

<p align="center"><img src="docs/screenshots/doctor-mobile.jpg" alt="Doctor desk on a phone" width="260"><br><em>Doctor desk on a phone</em></p>

---

## Contents

1. [Quick start](#quick-start)
2. [Requirements coverage](#requirements-coverage)
3. [KeshavSoft libraries used](#keshavsoft-libraries-used)
4. [Other dependencies, and why](#other-dependencies-and-why)
5. [Architecture](#architecture)
6. [API](#api)
7. [Project structure](#project-structure)
8. [Testing](#testing)
9. [Troubleshooting](#troubleshooting)
10. [Known limitations](#known-limitations)

---

## Quick start

Requirements: **Node.js 20.6 or newer**, npm and Git. It was tested on Node 24.

```bash
git clone https://github.com/anshuiitb/appointment-notification-system.git
cd appointment-notification-system
npm install
npm start
```

Then open:

| Page | URL | Use it on |
| --- | --- | --- |
| Doctor / registration | http://localhost:3000/doctor/ | the reception or doctor's computer |
| Display | http://localhost:3000/display/ | the waiting-room screen (open as many as you like) |

On the display, click **🔔 Enable sound** once. Browsers block sound until someone interacts with the page.

To try it on other devices on the same network, open `http://<this-computer's-IP>:3000/display/`. To use another port, set `PORT`: `PORT=4000 npm start` (in PowerShell: `$env:PORT=4000; npm start`).

| Command | What it does |
| --- | --- |
| `npm start` | Start the server |
| `npm run dev` | Start and restart automatically when a server file changes |
| `npm test` | Run the automated tests (15 tests) |
| `npm run generate` | Regenerate the CRUD API from `builder/input` (**this also empties the data file**) |

**Deploying:** `render.yaml` describes the live demo (a free Render web service: `npm install`, then `npm start`; Render supplies `PORT`).

---

## Requirements coverage

**A. Registration / Doctor interface**

| Requirement | How |
| --- | --- |
| Register a patient using name and mobile number | Form on `/doctor/`, validated on the server (name 2–60 characters; mobile 10 digits starting 6–9; spaces and dashes are ignored) |
| Generate an appointment number | The server assigns the next number (`1, 2, 3 …`), shown as `A-001` |
| Save appointment details in a JSON file | `generated/data/appointments.json`, written by the CRUD handlers that **JSON API Builder** generated |
| Display registered appointments | Live table with status filters (All / Waiting / Called / Completed) and counts |
| Call an appointment using a button | **Call** on each row, plus **Call next ▶** for the first waiting patient |
| Update status: Waiting, Called or Completed | **Call**, **Complete**, **Back to waiting**; also `PATCH /api/v1/queue/:id/status` |

**B. Display interface**

| Requirement | How |
| --- | --- |
| Show the currently called appointment | Large "Now calling" panel |
| Display the patient name and appointment number | `A-003`, then the patient's name |
| Update when the doctor calls an appointment | Pushed over a WebSocket. No polling and no refresh. |
| Show the latest appointment status | The panel shows the latest status of the last called patient: *Now calling* / *Consultation completed* |
| Play a notification sound when called (bonus) | Two-tone chime (Web Audio API) plus a flashing panel |

**Optional bonus features: all four are done**

| Bonus | How |
| --- | --- |
| WebSocket real-time updates | `/ws` hub (`server/realtime.js`). Clients are wired with **ws-primitive-bindings**. |
| Audio announcements | Spoken: "Appointment number 3. Arjun Mehta, please proceed to the doctor." (Speech Synthesis API) |
| Multiple display screens | Every connected display (and doctor page) gets every update |
| Recovery after a browser refresh | On every (re)connect the server sends the full current state, and the page reconnects by itself if the server restarts |

Also: an "Up next" list on the display, live sync between several doctor pages, a connection indicator, protection against HTML injection in patient names, and a phone-friendly layout.

---

## KeshavSoft libraries used

I explored the [KeshavSoft GitHub organization](https://github.com/keshavsoft) (600+ public repositories; I reviewed the 200 most recently updated) and its npm packages, then used one library for each area named in the brief: **CRUD**, **UI** and **Communication**.

| Area | Repository | Package (version) | What it does here | Where |
| --- | --- | --- | --- | --- |
| **CRUD + JSON storage** | [json-api-builder-orchestrator](https://github.com/keshavsoft/json-api-builder-orchestrator) | `json-api-builder-orchestrator` (GitHub commit `ab79f24`, v1.3.1) | Generates the whole REST API for appointments (list, create, read, update, delete) as Hono route files that read and write the JSON file. The generated code is committed in `generated/`. | `builder/`, `generated/` |
| ↳ pipeline stages | [create-folders](https://github.com/keshavsoft/json-api-builder-create-folders), [create-files](https://github.com/keshavsoft/json-api-builder-create-files), [insert-content](https://github.com/keshavsoft/json-api-builder-insert-content), [alter-content](https://github.com/keshavsoft/json-api-builder-alter-content), [create-app](https://github.com/keshavsoft/json-api-builder-create-app), [create-endpoints](https://github.com/keshavsoft/json-api-builder-create-endpoints), [validation](https://github.com/keshavsoft/json-api-builder-validation) | `json-api-builder-*` | The orchestrator's 7 stages: folders → files → AST templates → route hooking → app → CRUD endpoints | (dependencies of the above) |
| **UI rendering** | [json-to-tag](https://github.com/keshavsoft/json-to-tag) | `@keshavsoft/json-to-tag` 1.13.1 | Every dynamic part of both pages (table rows, buttons, badges, "Now calling" panel, up-next list) is written as a JSON spec and built into DOM by `buildSpecElement`. Text goes in as `textContent`, so names can't inject HTML. | `public/doctor/view.js`, `public/display/view.js` |
| ↳ used by json-to-tag | [json-traversal](https://github.com/keshavsoft/json-traversal) | `json-traversal` 1.20.1 | Walks the nested spec | (dependency) |
| **UI events** | [dom-primitive-bindings](https://github.com/keshavsoft/dom-primitive-bindings) | `dom-primitive-bindings` 1.9.1 | Declarative event delegation: `bindings.json` names the events and `actions.js` holds the handlers. One listener per event type on the page container. | `public/*/bindings.json`, `public/*/actions.js` |
| **Communication** | [ws-primitive-bindings](https://github.com/keshavsoft/ws-primitive-bindings) | not on npm. `dist/v1/min.js` from KeshavSoft's GitHub Pages, vendored in `public/vendor/` | Declarative WebSocket wiring: `ws-bindings.json` routes each message `type` (`state`, `called`) to an action. It also has a sample appointment display. | `public/*/ws-bindings.json`, `public/shared/live.js` |

Both pages follow the **3-file pattern** that the two binding libraries document: a `bindings.json` blueprint, an `actions.js` with the behaviour, and one wiring call (`bindEvents(...)` / `bindWs(...)`) in `main.js`.

**How the browser loads them:** the server serves the installed npm packages under `/vendor/…`, and an import map in each page maps the package names to those URLs. So the browser runs exactly the versions in `package-lock.json`, with no bundler and no CDN.

### Notes from integrating them

- **`json-api-builder-orchestrator` on npm (1.2.3) is broken against its own latest stages.** On 11 Dec 2026, `json-api-builder-create-app` 1.4.3 renamed an export, so importing the npm orchestrator fails with *"does not provide an export named 'createApp'"*. The GitHub version (1.3.1, v3 pipeline) already matches the new stages, so it is installed from GitHub, pinned to commit `ab79f24`.
- **The v3 pipeline** takes `{ tree, outputRoot, clientRoot, templatePath, sourceRoot }`, with template names relative to `templates/`. The input format here follows the repository's `test/v3` client project.
- The builder also generates a standalone `app.js`. It starts a server as soon as it is imported, and it has no WebSocket, so `builder/build.js` removes it and `server/app.js` mounts the generated routers instead.
- **ws-primitive-bindings** passes message handlers the whole parsed message (`{ type, payload }`), so the actions read `message.payload`.
- KeshavSoft packages change often, so the KeshavSoft versions are pinned exactly.

### Explored but not used

| Repository | Why not |
| --- | --- |
| `appointment-notifier`, `appointment-notifier-v1/v2`, `appointment-booking`, `appointment-notifier-display/screens` | These are ready-made appointment apps, which rule 4 forbids using. I only read their `package.json` to see which libraries KeshavSoft uses (Hono, `ws`, socket.io). No code was copied. |
| `json-to-dom-table` | A full table component (filters, footers, a 7-package dependency tree). The appointment table needs per-row action buttons that change with the status; `json-to-tag` builds those directly from a spec. |
| `@keshavsoft/json-to-dom`, `declarative-*`, `json-renderers-*` | Higher-level layers over `json-to-tag`. More machinery than two small pages need. |
| `kschema-*`, `express-*` | Older scaffolding CLIs built on Express. `json-api-builder` is the newer, maintained CRUD generator. |

---

## Other dependencies, and why

Everything else uses standard Node.js and browser APIs (`node:fs`, `node:crypto`, `node:test`, `fetch`, `WebSocket`, Web Audio, Speech Synthesis). Three extra npm packages are needed:

| Package | Why it is needed |
| --- | --- |
| `hono` | The code JSON API Builder generates is Hono route modules (`import { Hono } from "hono"`), so the server uses Hono too. KeshavSoft's own apps use it as well. |
| `@hono/node-server` | Runs a Hono app on Node.js's HTTP server and serves static files. The generated app uses it too. |
| `ws` | WebSocket **server**. Node.js has a built-in WebSocket client but no server. KeshavSoft's `appointment-notifier` apps use the same package. |

---

## Architecture

```
   Doctor page(s)                                   Display page(s)
   /doctor/                                         /display/
   json-to-tag  (render)                            json-to-tag   (render)
   dom-primitive-bindings (clicks, form)            dom-primitive-bindings (sound button)
   ws-primitive-bindings  (live state)              ws-primitive-bindings  (state, called)
        │  HTTP: register / call / status                 ▲
        │                                                 │ WebSocket /ws
        ▼                                                 │ { type: "state",  payload: snapshot }
 ┌──────────────────────────── Node.js server ────────────┴───────────────────┐
 │ server/app.js      Hono app: routes, static files, /vendor modules         │
 │ server/queue.js    rules: validation, numbering, calling, statuses         │
 │ server/store.js    data access: calls the generated CRUD router in-process │
 │                    + a lock so writes happen one at a time                 │
 │ server/realtime.js WebSocket hub: sends state on connect, broadcasts       │
 │                                                                            │
 │ generated/  ← made by JSON API Builder from builder/input                  │
 │   api/v1/appointments/end-points.js   GET / POST / GET :id / PUT / DELETE  │
 │   api/v1/appointments/handlers/*.js   read/write the JSON file             │
 │   data/appointments.json              ← the data                           │
 └────────────────────────────────────────────────────────────────────────────┘
```

### What happens when the doctor clicks **Call**

1. The doctor page's click reaches the container listener (`dom-primitive-bindings`) → `actions.onClick` → `POST /api/v1/queue/:id/call`.
2. `queue.callAppointment` takes the write lock and:
   - reads the appointment through the generated `GET /:id`;
   - marks any other `Called` appointment `Completed` (one patient with the doctor at a time);
   - sets this one to `Called` with `calledAt`, through the generated `PUT /:id`.
3. The server broadcasts `{ type: "called" }` and then `{ type: "state" }` to every connected screen.
4. On the display, `ws-primitive-bindings` routes:
   - `called` → `onCalled`: show the patient, flash, chime and announce;
   - `state` → `onState`: re-render the panel and the up-next list.
5. Every doctor page also gets `state` and re-renders its table. Pages never update themselves after their own request, so all screens always show the server's data.

### Key decisions

| Decision | Reason |
| --- | --- |
| **All storage goes through the generated CRUD router**, which `store.js` calls in-process with Hono's `router.request()` | Only the generated handlers touch the JSON file; the workflow code reads as API calls |
| **One write at a time** (`withLock` in `store.js`) | The generated handlers read the whole file, change it and write it back, so two at once would lose a write. Ten simultaneous registrations are tested to get ten unique numbers. |
| **Number = highest existing + 1** | Simple, and continues correctly after a restart, because the JSON file is the only state |
| **IDs are UUIDs** | The generated `create` falls back to `Date.now()`, which two quick registrations could share |
| **Calling a new patient completes the previous one** | A single doctor sees one patient at a time, so the display always has exactly one "Now calling" |
| **"Current" = the most recently called appointment, in any status** | The display keeps showing the last patient with their latest status (*Completed*) until the next call |
| **The full state is sent on connect** | Refresh recovery and reconnecting after a server restart need no extra code |
| **The server sends `Cache-Control: no-cache` on pages and scripts** | Browsers always pick up edited files |

### Appointment record (`generated/data/appointments.json`)

```json
{
  "id": "1f6c1f0e-5a1b-4a45-9d0a-7f8c2a1b3c4d",
  "appointmentNumber": 3,
  "patientName": "Arjun Mehta",
  "mobileNumber": "9812345670",
  "status": "Called",
  "createdAt": "2026-12-11T18:37:12.000Z",
  "updatedAt": "2026-12-11T18:41:03.000Z",
  "calledAt": "2026-12-11T18:41:03.000Z",
  "completedAt": null
}
```

---

## API

**Workflow routes**, hand-written in `server/app.js` and `server/queue.js`. Each change is broadcast to every screen.

| Method | Path | Body | Result |
| --- | --- | --- | --- |
| `GET` | `/api/v1/queue` | | Snapshot: `{ appointments, current, upNext, counts }` |
| `GET` | `/api/v1/queue/current` | | The current appointment, or `null` |
| `POST` | `/api/v1/queue/register` | `{ patientName, mobileNumber }` | `201` with the new appointment, or `400` |
| `POST` | `/api/v1/queue/:id/call` | | Calls it (`400` if completed, `404` if unknown) |
| `PATCH` | `/api/v1/queue/:id/status` | `{ status: "Waiting" \| "Called" \| "Completed" }` | Updated appointment |
| `DELETE` | `/api/v1/queue/:id` | | Removed appointment |

**Generated CRUD API**, from JSON API Builder, unchanged. Its writes also take the lock and are broadcast.

| Method | Path |
| --- | --- |
| `GET` / `POST` | `/api/v1/appointments` |
| `GET` / `PUT` / `DELETE` | `/api/v1/appointments/:id` |
| `GET` | `/fs/file-sync`: the raw JSON file |

**WebSocket** `ws://localhost:3000/ws`. The server sends:

| Message | When |
| --- | --- |
| `{ "type": "state", "payload": <snapshot> }` | on connect and after every change |
| `{ "type": "called", "payload": <appointment> }` | when an appointment is called |

Try it from a terminal:

```bash
curl -X POST localhost:3000/api/v1/queue/register -H "Content-Type: application/json" -d '{"patientName":"Ravi Kumar","mobileNumber":"9848163021"}'
curl localhost:3000/api/v1/queue
```

---

## Project structure

```
builder/                     JSON API Builder input ("source of truth")
  build.js                   runs the builder → generated/
  input/api.json             resource, endpoints and data file
  input/source-of-truth/     tree.json + ESTree templates
generated/                   ← generated code (committed; do not edit by hand)
  api/v1/appointments/       end-points.js + handlers/{list,create,read,update,delete}.js
  endpoints/fs/routes.js     raw file view
  data/appointments.json     the data (git-ignored, created on first start)
server/
  index.js                   starts HTTP + WebSocket
  app.js                     routes and static files
  queue.js                   rules (validation, numbering, calling, statuses)
  store.js                   data access through the generated CRUD + write lock
  realtime.js                WebSocket hub
public/
  doctor/   index.html, main.js, actions.js, view.js, bindings.json, ws-bindings.json
  display/  index.html, main.js, actions.js, view.js, notify.js, bindings.json, ws-bindings.json
  shared/   live.js (WebSocket + reconnect), format.js, styles.css
  vendor/ws-primitive-bindings/min.js   KeshavSoft build (not on npm)
test/queue.test.js           rules + API tests (node:test)
docs/screenshots/            README images
```

---

## Testing

`npm test` runs 15 tests with Node's built-in test runner:

- **Rules:** validation, numbering, the "current" choice and snapshot counts.
- **API, through the real generated CRUD and JSON file:**
  - register;
  - invalid input saves nothing;
  - call broadcasts `called`;
  - calling the next patient completes the previous one;
  - a completed appointment can't be called;
  - status changes;
  - an unknown ID returns 404;
  - **10 simultaneous registrations get unique numbers**;
  - delete.

The tests save the data file first and restore it afterwards.

I also checked these by hand in a browser:

- registering through the form, including the validation messages;
- a call reaching an open display instantly, with flash and announcement;
- completing an appointment;
- refreshing the display (it recovers the current call);
- stopping and restarting the server (both pages reconnect by themselves);
- an HTML tag as a patient name (shown as text, not run);
- the phone layout at 375 px with no sideways scrolling.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| No sound on the display | Click **🔔 Enable sound** once after each page load (browser autoplay rule). Check the device volume. |
| Display shows **Offline: reconnecting** | The server is stopped or unreachable. It reconnects by itself once the server is back. |
| `Cannot find module …/generated/…` | Run `npm run generate` (or check out `generated/` again from git) |
| `EADDRINUSE: … 3000` | Another program uses port 3000. Start with another `PORT`. |
| Other devices can't open the pages | Allow Node.js through the firewall and use the computer's LAN IP |

---

## Known limitations

- **Single clinic, single doctor, no login.** Anyone who can open the doctor page can call patients.
- **Numbers never reset.** If the most recent appointment is deleted, its number is used again for the next registration. A real clinic would reset daily and keep a counter.
- **One server process.** The write lock is in memory, so running two servers against the same file is not safe.
- Browsers need one click on the display before sound plays after each reload.
