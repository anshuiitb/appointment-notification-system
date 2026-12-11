/**
 * Appointment rules: registration, numbering, calling and status changes.
 * Storage is delegated to store.js (the generated CRUD API).
 */
import { randomUUID } from "node:crypto";
import { store, withLock } from "./store.js";

export const STATUSES = ["Waiting", "Called", "Completed"];

export class ValidationError extends Error {
  status = 400;
}

/** Trims and checks the registration form. Returns clean values or throws. */
export function validateRegistration(input = {}) {
  const patientName = String(input.patientName ?? "").trim().replace(/\s+/g, " ");
  const mobileNumber = String(input.mobileNumber ?? "").replace(/[\s-]/g, "");

  if (patientName.length < 2 || patientName.length > 60) {
    throw new ValidationError("Patient name must be 2–60 characters.");
  }
  if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
    throw new ValidationError("Mobile number must be 10 digits and start with 6, 7, 8 or 9.");
  }
  return { patientName, mobileNumber };
}

/** Next appointment number: one more than the highest so far (1 for an empty list). */
export function nextAppointmentNumber(appointments) {
  return appointments.reduce((max, a) => Math.max(max, Number(a.appointmentNumber) || 0), 0) + 1;
}

/**
 * The appointment shown on the display: the one called most recently,
 * whatever its status is now (so a completed one shows "Completed").
 */
export function currentAppointment(appointments) {
  return appointments
    .filter((a) => a.calledAt)
    .reduce((latest, a) => (!latest || a.calledAt > latest.calledAt ? a : latest), null);
}

/** Everything a screen needs, in one object. Sent on connect and after every change. */
export function snapshot(appointments) {
  const sorted = [...appointments].sort((a, b) => a.appointmentNumber - b.appointmentNumber);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const a of sorted) counts[a.status] = (counts[a.status] ?? 0) + 1;
  return {
    appointments: sorted,
    current: currentAppointment(sorted),
    upNext: sorted.filter((a) => a.status === "Waiting").slice(0, 5),
    counts,
  };
}

export async function getSnapshot() {
  return snapshot(await store.list());
}

export function register(input) {
  const fields = validateRegistration(input);
  return withLock(async () => {
    const all = await store.list();
    const now = new Date().toISOString();
    return store.create({
      // The generated create handler falls back to Date.now() for the id,
      // which two quick registrations could share, so set a unique one here.
      id: randomUUID(),
      appointmentNumber: nextAppointmentNumber(all),
      ...fields,
      status: "Waiting",
      createdAt: now,
      updatedAt: now,
      calledAt: null,
      completedAt: null,
    });
  });
}

/**
 * Call an appointment. A doctor sees one patient at a time, so any other
 * appointment still marked "Called" is completed first. Calling an appointment
 * that is already "Called" calls it again (the display announces it again).
 */
export function callAppointment(id) {
  return withLock(async () => {
    const target = await store.read(id);
    if (target.status === "Completed") {
      throw new ValidationError(`Appointment ${target.appointmentNumber} is already completed.`);
    }
    const now = new Date().toISOString();
    const previous = (await store.list()).filter((a) => a.status === "Called" && String(a.id) !== String(id));
    for (const a of previous) {
      await store.update(a.id, { status: "Completed", completedAt: now, updatedAt: now });
    }
    return store.update(id, { status: "Called", calledAt: now, updatedAt: now });
  });
}

/** Set a status directly. Setting "Called" goes through callAppointment. */
export function setStatus(id, status) {
  if (!STATUSES.includes(status)) {
    throw new ValidationError(`Status must be one of: ${STATUSES.join(", ")}.`);
  }
  if (status === "Called") return callAppointment(id);

  return withLock(async () => {
    const now = new Date().toISOString();
    const changes = { status, updatedAt: now };
    if (status === "Completed") changes.completedAt = now;
    if (status === "Waiting") Object.assign(changes, { calledAt: null, completedAt: null });
    return store.update(id, changes);
  });
}

export function removeAppointment(id) {
  return withLock(() => store.remove(id));
}
