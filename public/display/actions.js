/**
 * Display page behaviour.
 *
 *   wsActions   ← ws-bindings.json via ws-primitive-bindings
 *     onState   full snapshot: on connect (also after a refresh) and after every change
 *     onCalled  someone was just called: flash, chime and announce
 *   domActions  ← bindings.json via dom-primitive-bindings
 *     onClick   the sound on/off button
 */
import { renderNow, renderUpNext, flash } from "./view.js";
import { sound, notify } from "./notify.js";

const $ = (id) => document.getElementById(id);

export function updateSoundButton() {
  const btn = $("sound-btn");
  const on = sound.wanted && sound.ready;
  btn.setAttribute("aria-pressed", String(on));
  btn.textContent = on ? "🔔 Sound on" : sound.wanted ? "🔔 Enable sound" : "🔕 Sound off";
}

export const wsActions = {
  onState(message) {
    const { current, upNext } = message.payload;
    renderNow($("now"), current);
    renderUpNext($("up-next"), upNext);
  },

  onCalled(message) {
    const appointment = message.payload;
    renderNow($("now"), appointment); // show it at once; the state message follows
    flash($("now"));
    notify(appointment);
  },

  onServerError(message) {
    console.error("Server error:", message.payload?.message);
  },
};

export const domActions = {
  async onClick(event) {
    if (!event.target.closest('[data-action="toggle-sound"]')) return;
    if (sound.wanted && sound.ready) sound.disable();
    else await sound.enable();
    updateSoundButton();
  },
};
