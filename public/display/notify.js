/**
 * Notification sound and voice announcement, using only browser APIs:
 * a two-tone chime from the Web Audio API (no audio file needed) and the
 * Speech Synthesis API for the spoken announcement.
 *
 * Browsers block sound until the user interacts with the page, so the display
 * shows an "Enable sound" button. The choice is remembered, but after a reload
 * the browser still needs one click before sound can play again.
 */
const STORAGE_KEY = "display.sound";
let audio = null;

export const sound = {
  wanted: localStorage.getItem(STORAGE_KEY) !== "off",
  get ready() {
    return audio?.state === "running";
  },

  /** Must be called from a click. */
  async enable() {
    audio ??= new AudioContext();
    await audio.resume();
    this.wanted = true;
    localStorage.setItem(STORAGE_KEY, "on");
  },

  disable() {
    this.wanted = false;
    localStorage.setItem(STORAGE_KEY, "off");
    speechSynthesis?.cancel();
  },
};

function chime() {
  const now = audio.currentTime;
  [[880, 0], [660, 0.35]].forEach(([freq, offset]) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.35, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.6);
    osc.connect(gain).connect(audio.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.65);
  });
}

function announce(appointment) {
  if (!("speechSynthesis" in window)) return;
  const text = `Appointment number ${appointment.appointmentNumber}. ${appointment.patientName}, please proceed to the doctor.`;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.95;
  setTimeout(() => speechSynthesis.speak(utterance), 900); // after the chime
}

/** Play the chime and announcement if sound is on and allowed. Returns whether it played. */
export function notify(appointment) {
  if (!sound.wanted || !sound.ready) return false;
  chime();
  announce(appointment);
  return true;
}
