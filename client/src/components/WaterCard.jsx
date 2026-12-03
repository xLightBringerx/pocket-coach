import { useState } from "react";
import { ML_PER_OZ, formatWater, waterTargetMl } from "../utils/format";

// How the amount box works in each unit system
const UNIT_SETTINGS = {
  imperial: { label: "oz", step: 1, min: 1, max: 67, toMl: (amount) => amount * ML_PER_OZ },
  metric: { label: "ml", step: 50, min: 10, max: 2000, toMl: (amount) => amount },
};

export default function WaterCard({ waterLogs, profile, busy, onAdd, onUndo }) {
  const units = profile?.units === "metric" ? "metric" : "imperial";
  const settings = UNIT_SETTINGS[units];
  const target = waterTargetMl(profile?.weightKg);
  const total = waterLogs.reduce((sum, l) => sum + (l.amountMl || 0), 0);
  const [amount, setAmount] = useState("");

  // The - and + buttons move by 1 oz (or 50 ml) and stay inside the allowed range
  function nudge(direction) {
    const current = Number(amount) || 0;
    const next = Math.min(settings.max, Math.max(settings.min, current + direction * settings.step));
    setAmount(String(next));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const value = Number(amount);
    if (!value) return;
    onAdd(Math.round(settings.toMl(value)));
    setAmount("");
  }

  return (
    <section className="card">
      <h2>Water</h2>
      <p className="water-total">
        <strong>{formatWater(total, units)}</strong> <span className="muted">of {formatWater(target, units)}</span>
      </p>
      <progress className="water-bar" max={target} value={Math.min(total, target)} aria-label="Water today" />

      <form className="water-form" onSubmit={handleSubmit}>
        <label htmlFor="water-amount">How much did you drink? ({settings.label})</label>
        <div className="stepper">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => nudge(-1)}
            disabled={busy}
            aria-label={`Less, by ${settings.step} ${settings.label}`}
          >
            −
          </button>
          <input
            id="water-amount"
            type="number"
            name="waterAmount"
            inputMode="numeric"
            min={settings.min}
            max={settings.max}
            step="1"
            placeholder={units === "metric" ? "e.g. 330" : "e.g. 12"}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => nudge(1)}
            disabled={busy}
            aria-label={`More, by ${settings.step} ${settings.label}`}
          >
            +
          </button>
          <button className="btn btn-primary" disabled={busy || !amount}>
            Add
          </button>
        </div>
      </form>

      {waterLogs.length > 0 && (
        <button type="button" className="btn btn-outline btn-small water-undo" disabled={busy} onClick={onUndo}>
          Undo last
        </button>
      )}
      <p className="muted small">
        {profile?.weightKg
          ? "A general guide based on your weight. "
          : "A general guide. Add your weight to your profile for a personal target. "}
        You'll need more on hot days and hard training days.
      </p>
    </section>
  );
}