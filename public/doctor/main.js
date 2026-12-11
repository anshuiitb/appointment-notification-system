/** Doctor page entry: load the two blueprints and wire them up. */
import { bindEvents } from "dom-primitive-bindings";
import { connectLive, loadJson } from "../shared/live.js";
import { connectionText } from "../shared/format.js";
import { domActions, wsActions } from "./actions.js";

const [domBindings, wsBindings] = await Promise.all([
  loadJson("./bindings.json"),
  loadJson("./ws-bindings.json"),
]);

// One delegated listener per event type on the page container.
bindEvents("doctor-app", domBindings, domActions);

const pill = document.getElementById("connection");
connectLive(wsBindings, wsActions, (status) => {
  pill.dataset.state = status;
  pill.textContent = connectionText[status];
});
