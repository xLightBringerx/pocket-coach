import { useState } from "react";
import { SLEEP_GOAL_HOURS, formatSleep } from "../utils/format";

const STEP = 0.5; // the - and + buttons move by half an hour
const MIN = 0.5;
const MAX = 16;

// Last night's sleep for the chosen day. One entry per night: saving again replaces it.
export default function SleepCard({ sleepLog, busy, onSave, onRemove }) {
  const [hours, setHours] = useState("");
  const saved = sleepLog?.sleepHours;

  function nudge(direction) {
    const current = Number(hours) || saved || SLEEP_GOAL_HOURS;
    const next = Math.min(MAX, Math.max(MIN, current + direction * STEP));
    setHours(String(next));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const value = Number(hours);
    if (!value) return;
    onSave(value);
    setHours("");
  }

  return (
    <section className="card">
      <h2>Sleep</h2>
      <p className="water-total">
        <strong>{saved ? formatSleep(saved) : "Not logged"}</strong>{" "}
        <span className="muted">of {SLEEP_GOAL_HOURS} hours last night</span>
      </p>
      <progress
        className="water-bar"
        max={SLEEP_GOAL_HOURS}
        value={Math.min(saved || 0, SLEEP_GOAL_HOURS)}
        aria-label="Sleep last night"
      />

      <form className="water-form" onSubmit={handleSubmit}>
        <label htmlFor="sleep-hours">How many hours did you sleep last night?</label>
        <div className="stepper">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => nudge(-1)}
            disabled={busy}
            aria-label="Less, by half an hour"
          >
            −
          </button>
          <input
            id="sleep-hours"
            type="number"
            name="sleepHours"
            inputMode="decimal"
            min={MIN}
            max={MAX}
            step="0.25"
            placeholder={saved ? String(saved) : "e.g. 7.5"}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => nudge(1)}
            disabled={busy}
            aria-label="More, by half an hour"
          >
            +
          </button>
          <button className="btn btn-primary" disabled={busy || !hours}>
            {saved ? "Update" : "Save"}
          </button>
        </div>
      </form>

      {saved && (
        <button type="button" className="btn btn-outline btn-small water-undo" disabled={busy} onClick={onRemove}>
          Remove
        </button>
      )}
      <p className="muted small">
        Skip it if you don't know. A general goal of {SLEEP_GOAL_HOURS} hours a night helps recovery, and your weekly
        check-in uses it to plan next week.
      </p>
    </section>
  );
}