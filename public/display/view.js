/** Display page rendering with json-to-tag (same approach as the doctor page). */
import { buildSpecElement } from "@keshavsoft/json-to-tag";
import { token, time, statusClass } from "../shared/format.js";

const render = (target, specs) => {
  target.replaceChildren(...specs.map((spec) => buildSpecElement({ inSpec: spec })));
};

const LABEL = {
  Called: "Now calling",
  Completed: "Consultation completed",
  Waiting: "Returned to the queue",
};

export function renderNow(target, current) {
  target.classList.toggle("idle", !current);
  if (!current) {
    render(target, [
      { tagName: "div", classList: "label", textContent: "Welcome" },
      { tagName: "div", classList: "token", textContent: "Please wait" },
      { tagName: "div", classList: "since", textContent: "Your number will appear here when the doctor calls you." },
    ]);
    return;
  }
  render(target, [
    { tagName: "div", classList: "label", textContent: LABEL[current.status] ?? current.status },
    { tagName: "div", classList: "token", textContent: token(current.appointmentNumber) },
    { tagName: "div", classList: "name", textContent: current.patientName },
    { tagName: "span", classList: statusClass(current.status), textContent: current.status },
    { tagName: "div", classList: "since", textContent: `Called at ${time(current.calledAt)}` },
  ]);
}

export function renderUpNext(target, upNext) {
  if (upNext.length === 0) {
    render(target, [{ tagName: "li", classList: "empty", textContent: "No one waiting" }]);
    return;
  }
  render(target, upNext.map((a) => ({
    tagName: "li",
    children: [
      { tagName: "b", textContent: token(a.appointmentNumber) },
      { tagName: "span", textContent: a.patientName },
    ],
  })));
}

/** Replays the flash animation on the "now" panel. */
export function flash(target) {
  target.classList.remove("flash");
  void target.offsetWidth; // restart the CSS animation
  target.classList.add("flash");
}
