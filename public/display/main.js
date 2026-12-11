/** Display page entry: load the blueprints, wire them, start the clock. */
import { bindEvents } from "dom-primitive-bindings";
import { connectLive, loadJson } from "../shared/live.js";
import { connectionText } from "../shared/format.js";
import { domActions, wsActions, updateSoundButton } from "./actions.js";

const [domBindings, wsBindings] = await Promise.all([
  loadJson("./bindings.json"),
  loadJson("./ws-bindings.json"),
]);

bindEvents("display-app", domBindings, domActions);
updateSoundButton();

const pill = document.getElementById("connection");
connectLive(wsBindings, wsActions, (status) => {
  pill.dataset.state = status;
  pill.textContent = connectionText[status];
});

const clock = document.getElementById("clock");
const tick = () => {
  clock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};
tick();
setInterval(tick, 10_000);
