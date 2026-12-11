/**
 * Doctor page behaviour. Two sets of actions, each wired by a KeshavSoft
 * binding library from a JSON blueprint:
 *
 *   domActions  ← bindings.json     via dom-primitive-bindings (clicks, form submit, typing)
 *   wsActions   ← ws-bindings.json  via ws-primitive-bindings  (live state from the server)
 *
 * The page never changes its own list after a request. It waits for the
 * server's "state" message, so every open doctor page stays identical.
 */
import { renderRows, renderNowServing, renderStats } from "./view.js";

const API = "/api/v1/queue";
const state = { snapshot: null, filter: "All" };
const $ = (id) => document.getElementById(id);

async function request(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

function showMessage(text, kind) {
  const box = $("form-message");
  box.className = `alert alert-${kind}`;
  box.textContent = text;
}

export function render() {
  const s = state.snapshot;
  if (!s) return;
  renderNowServing($("now-serving"), s.current);
  renderStats($("stats"), s.counts);
  renderRows($("appointment-rows"), s.appointments, state.filter);
  document.querySelector('[data-action="call-next"]').disabled = s.upNext.length === 0;
  for (const b of document.querySelectorAll('[data-action="filter"]')) {
    b.setAttribute("aria-pressed", String(b.dataset.filter === state.filter));
  }
}

/** Runs a row/button action and reports failures without breaking the page. */
async function run(buttonEl, task) {
  buttonEl.disabled = true;
  try {
    await task();
  } catch (error) {
    alert(error.message);
  } finally {
    buttonEl.disabled = false;
  }
}

const clickHandlers = {
  call: (id) => request("POST", `/${id}/call`),
  complete: (id) => request("PATCH", `/${id}/status`, { status: "Completed" }),
  requeue: (id) => request("PATCH", `/${id}/status`, { status: "Waiting" }),
  delete: (id) => {
    const a = state.snapshot?.appointments.find((x) => x.id === id);
    if (!confirm(`Delete appointment ${a ? `${a.appointmentNumber} (${a.patientName})` : id}?`)) return null;
    return request("DELETE", `/${id}`);
  },
  "call-next": () => {
    const next = state.snapshot?.upNext[0];
    return next ? request("POST", `/${next.id}/call`) : null;
  },
};

export const domActions = {
  onClick(event) {
    const el = event.target.closest("[data-action]");
    if (!el) return;
    const { action, id, filter } = el.dataset;
    if (action === "filter") {
      state.filter = filter;
      render();
      return;
    }
    const handler = clickHandlers[action];
    if (handler) run(el, () => handler(id));
  },

  async onSubmit(event) {
    if (event.target.id !== "register-form") return;
    event.preventDefault();
    const form = event.target;
    const submit = form.querySelector('button[type="submit"]');
    const body = Object.fromEntries(new FormData(form));
    submit.disabled = true;
    try {
      const a = await request("POST", "/register", body);
      showMessage(`Registered ${a.patientName}. Appointment number ${a.appointmentNumber}.`, "success");
      form.reset();
      form.patientName.focus();
    } catch (error) {
      showMessage(error.message, "error");
      const field = /mobile/i.test(error.message) ? form.mobileNumber : form.patientName;
      field.setAttribute("aria-invalid", "true");
      field.focus();
    } finally {
      submit.disabled = false;
    }
  },

  onInput(event) {
    event.target.removeAttribute?.("aria-invalid");
  },
};

export const wsActions = {
  onState(message) {
    state.snapshot = message.payload;
    render();
  },
  onServerError(message) {
    console.error("Server error:", message.payload?.message);
  },
};
