/**
 * Doctor page rendering. Each piece of UI is described as a JSON spec
 * ({ tagName, classList, textContent, attributes, children }) and turned into
 * DOM nodes by KeshavSoft's json-to-tag. Patient data only ever goes into
 * `textContent`, so a name like "<img onerror=…>" is shown as text, not run.
 */
import { buildSpecElement } from "@keshavsoft/json-to-tag";
import { token, mobile, time, statusClass } from "../shared/format.js";

const render = (target, specs) => {
  target.replaceChildren(...specs.map((spec) => buildSpecElement({ inSpec: spec })));
};

const button = (text, action, id, extraClass = "") => ({
  tagName: "button",
  classList: `btn btn-sm ${extraClass}`.trim(),
  textContent: text,
  attributes: { type: "button", "data-action": action, "data-id": id },
});

/** The buttons a row offers depend on its status. */
function rowActions(a) {
  switch (a.status) {
    case "Waiting":
      return [button("Call", "call", a.id, "btn-call"), button("Delete", "delete", a.id, "btn-danger")];
    case "Called":
      return [
        button("Call again", "call", a.id, "btn-outline"),
        button("Complete", "complete", a.id, "btn-done"),
      ];
    default: // Completed
      return [button("Back to waiting", "requeue", a.id, "btn-outline"), button("Delete", "delete", a.id, "btn-danger")];
  }
}

const rowSpec = (a) => ({
  tagName: "tr",
  classList: a.status === "Called" ? "is-called" : "",
  attributes: { "data-id": a.id },
  children: [
    { tagName: "td", classList: "token-cell", textContent: token(a.appointmentNumber) },
    {
      tagName: "td",
      children: [
        { tagName: "span", textContent: a.patientName },
        // Phones hide the Status column and show the badge here instead.
        { tagName: "span", classList: `${statusClass(a.status)} phone-only`, textContent: a.status },
      ],
    },
    { tagName: "td", classList: "col-mobile", textContent: mobile(a.mobileNumber) },
    { tagName: "td", classList: "col-time", textContent: time(a.createdAt) },
    { tagName: "td", classList: "col-status", children: [{ tagName: "span", classList: statusClass(a.status), textContent: a.status }] },
    { tagName: "td", classList: "row-actions", children: rowActions(a) },
  ],
});

export function renderRows(target, appointments, filter) {
  const rows = filter === "All" ? appointments : appointments.filter((a) => a.status === filter);
  if (rows.length === 0) {
    const text = appointments.length === 0 ? "No appointments yet. Register a patient to start." : `No ${filter.toLowerCase()} appointments.`;
    render(target, [{ tagName: "tr", children: [{ tagName: "td", classList: "empty", attributes: { colspan: "6" }, textContent: text }] }]);
    return;
  }
  render(target, rows.map(rowSpec));
}

export function renderNowServing(target, current) {
  if (!current) {
    render(target, [{ tagName: "span", classList: "muted", textContent: "Nobody has been called yet. Use “Call next” or a row’s Call button." }]);
    return;
  }
  const actions = current.status === "Called"
    ? [button("Call again", "call", current.id, "btn-outline"), button("Complete", "complete", current.id, "btn-done")]
    : [];
  render(target, [
    { tagName: "div", classList: "token", textContent: token(current.appointmentNumber) },
    {
      tagName: "div",
      classList: "who",
      children: [
        { tagName: "strong", textContent: current.patientName },
        { tagName: "span", classList: "muted", textContent: `Called at ${time(current.calledAt)}` },
      ],
    },
    { tagName: "span", classList: statusClass(current.status), textContent: current.status },
    { tagName: "div", classList: "actions", children: actions },
  ]);
}

export function renderStats(target, counts) {
  render(target, ["Waiting", "Called", "Completed"].map((status) => ({
    tagName: "div",
    classList: `stat ${status.toLowerCase()}`,
    children: [
      { tagName: "b", textContent: String(counts[status] ?? 0) },
      { tagName: "span", textContent: status },
    ],
  })));
}
