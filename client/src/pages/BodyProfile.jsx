import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useApiData from "../hooks/useApiData";
import { deleteBody, fetchBody, saveBody } from "../api/bodyApi";
import { getErrorMessage } from "../api/client";
import {
  BODY_AREAS,
  CLEARED,
  INJURY_STATUSES,
  INJURY_WHEN,
  MAX_INJURIES,
  MAX_TEXT_LENGTH,
  MOBILITY,
  MOVEMENTS,
  PREFERENCES,
  SIDES,
  SITUATIONS,
  labelFor,
  newInjury,
} from "../utils/body";

// Add or remove one value from a list, keeping the order of the options
function toggle(list, value, options) {
  const chosen = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  return options.map((option) => option.value).filter((v) => chosen.includes(v));
}

// A group of on/off chips. Each chip is a button that says whether it's pressed.
function ChipGroup({ legend, hint, options, selected, onChange }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {hint && <p className="muted small">{hint}</p>}
      <div className="chip-row">
        {options.map((option) => {
          const on = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              className={on ? "chip active" : "chip"}
              aria-pressed={on}
              onClick={() => onChange(toggle(selected, option.value, options))}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

// One optional dropdown
function Choice({ label, value, options, onChange, id, blankLabel = "Skip" }) {
  return (
    <label>
      {label}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{blankLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// "Right knee", "Lower back" or "Knee (both sides)"
function injuryName(injury) {
  if (!injury.area) return "";
  const area = labelFor(BODY_AREAS, injury.area);
  if (injury.side === "both") return `${area} (both sides)`;
  return injury.side ? `${labelFor(SIDES, injury.side)} ${area.toLowerCase()}` : area;
}

function InjuryEditor({ injury, number, onChange, onRemove }) {
  const set = (field) => (value) => onChange({ ...injury, [field]: value });
  const name = injuryName(injury);

  return (
    <fieldset className="injury-item">
      <legend>
        Injury {number}
        {name && `: ${name}`}
        {injury.status === "healed" && " (healed)"}
      </legend>

      <div className="form-row">
        <Choice
          id={`injury-area-${injury.id}`}
          label="Body area"
          value={injury.area}
          options={BODY_AREAS}
          onChange={set("area")}
          blankLabel="Choose one"
        />
        <Choice label="Side" value={injury.side} options={SIDES} onChange={set("side")} />
      </div>

      <div className="form-row">
        <label>
          Status
          <select value={injury.status} onChange={(e) => set("status")(e.target.value)}>
            {INJURY_STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <Choice label="Roughly when it happened" value={injury.when} options={INJURY_WHEN} onChange={set("when")} />
      </div>

      <div className="form-row">
        <label>
          Pain right now (0 to 10)
          <input
            type="number"
            min="0"
            max="10"
            step="1"
            value={injury.painLevel}
            onChange={(e) => set("painLevel")(e.target.value)}
          />
        </label>
        <Choice
          label="Cleared to exercise by a doctor or physical therapist?"
          value={injury.cleared}
          options={CLEARED}
          onChange={set("cleared")}
        />
      </div>

      <ChipGroup
        legend="Movements that hurt or that you avoid"
        options={MOVEMENTS}
        selected={injury.avoids}
        onChange={set("avoids")}
      />

      <label>
        Restrictions from your doctor or physical therapist
        <textarea
          rows="2"
          maxLength={MAX_TEXT_LENGTH}
          value={injury.restrictions}
          onChange={(e) => set("restrictions")(e.target.value)}
        />
      </label>
      <label>
        Notes
        <textarea
          rows="2"
          maxLength={MAX_TEXT_LENGTH}
          value={injury.notes}
          onChange={(e) => set("notes")(e.target.value)}
        />
      </label>

      <div className="manage-actions">
        <button type="button" className="btn btn-outline btn-small btn-danger" onClick={onRemove}>
          Remove injury {number}
        </button>
      </div>
    </fieldset>
  );
}

// Saved info (or nothing) -> what the form needs. Blank numbers become "" so the inputs stay controlled.
function formFromBody(body) {
  return {
    injuries: (body?.injuries || []).map((injury) => ({
      ...newInjury(),
      ...injury,
      painLevel: Number.isInteger(injury.painLevel) ? String(injury.painLevel) : "",
    })),
    mobility: body?.mobility || [],
    situations: body?.situations || [],
    preferences: body?.preferences || [],
    consent: Boolean(body),
  };
}

function BodyForm({ saved, firstTime, onDeleted }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(() => formFromBody(saved));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Where keyboard focus goes after adding or removing an injury.
  // "at" counts up, making each request new, so focus moves even when the target is the same as last time.
  const [focus, setFocus] = useState({ id: "", at: 0 });

  useEffect(() => {
    if (focus.id) document.getElementById(focus.id)?.focus();
  }, [focus]);

  const setField = (field) => (value) => setForm({ ...form, [field]: value });

  function addInjury() {
    const injury = newInjury();
    setForm({ ...form, injuries: [...form.injuries, injury] });
    setFocus((prev) => ({ id: `injury-area-${injury.id}`, at: prev.at + 1 })); // straight to its Body area
  }

  function updateInjury(updated) {
    setForm({ ...form, injuries: form.injuries.map((i) => (i.id === updated.id ? updated : i)) });
  }

  function removeInjury(id) {
    setForm({ ...form, injuries: form.injuries.filter((i) => i.id !== id) });
    setFocus((prev) => ({ id: "add-injury", at: prev.at + 1 })); // its card is gone, so go to the Add button
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (form.injuries.some((injury) => !injury.area)) {
      setError("Pick a body area for each injury, or remove the ones you don't need.");
      return;
    }
    if (!form.consent) {
      setError("Please tick the box to agree before saving.");
      return;
    }
    setBusy(true);
    try {
      await saveBody(form);
      const message = firstTime
        ? "Saved! Now let your AI coach build this week's plan."
        : "Saved! Click Regenerate to rebuild this week's plan around it.";
      navigate("/plan", { state: { message } });
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete all of your body and movement info? This can't be undone.")) return;
    setError("");
    setBusy(true);
    try {
      await deleteBody();
      onDeleted();
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form className="body-form" onSubmit={handleSubmit}>
      <section className="card plan-section">
        <h2>Injuries, past and current</h2>
        <p className="muted small">
          Add as many as you need. Set an injury to "Healed" to keep it as history, or remove it.
        </p>
        {form.injuries.map((injury, index) => (
          <InjuryEditor
            key={injury.id}
            injury={injury}
            number={index + 1}
            onChange={updateInjury}
            onRemove={() => removeInjury(injury.id)}
          />
        ))}
        <div>
          <button
            id="add-injury"
            type="button"
            className="btn btn-outline"
            onClick={addInjury}
            disabled={form.injuries.length >= MAX_INJURIES}
          >
            + Add an injury
          </button>
        </div>
      </section>

      <section className="card plan-section">
        <h2>Mobility and other needs</h2>
        <ChipGroup
          legend="Mobility and access"
          hint="Pick any that apply."
          options={MOBILITY}
          selected={form.mobility}
          onChange={setField("mobility")}
        />
        <ChipGroup
          legend="Other situations that change training"
          options={SITUATIONS}
          selected={form.situations}
          onChange={setField("situations")}
        />
        <ChipGroup
          legend="Preferences"
          options={PREFERENCES}
          selected={form.preferences}
          onChange={setField("preferences")}
        />
      </section>

      <section className="card plan-section">
        <h2>Your privacy</h2>
        <ul className="small">
          <li>This info is only used to make your plans and check-ins safer.</li>
          <li>
            When your coach builds a plan or a check-in, a short summary of it is sent to our AI provider (Anthropic)
            along with your fitness profile.
          </li>
          <li>It's stored encrypted, and never shown to trainers, other users, or partners.</li>
          <li>You can change or delete it any time.</li>
        </ul>
        <p className="muted small">
          HardLight gives general fitness guidance, not medical advice or physical therapy. Always follow your doctor's
          or physical therapist's advice.
        </p>

        <label className="check-item">
          <input type="checkbox" checked={form.consent} onChange={(e) => setField("consent")(e.target.checked)} />
          <span>I agree that HardLight can store this info and use it to adapt my plan.</span>
        </label>

        {/* Shown right above the buttons, where the user is looking when they click */}
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}

        <div className="manage-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Saving..." : "Save"}
          </button>
          {firstTime && (
            <Link to="/plan" className="btn btn-outline">
              Skip for now
            </Link>
          )}
          {saved && (
            <button type="button" className="btn btn-outline btn-danger" onClick={handleDelete} disabled={busy}>
              Delete all my body and movement info
            </button>
          )}
        </div>
      </section>
    </form>
  );
}

export default function BodyProfile() {
  const location = useLocation();
  const firstTime = Boolean(location.state?.firstTime);
  const [version, setVersion] = useState(0);
  const [deleted, setDeleted] = useState(false);
  const { data, error, loading } = useApiData(fetchBody, `body-${version}`);

  function handleDeleted() {
    setDeleted(true);
    setVersion((v) => v + 1); // reload: the form starts empty again
  }

  return (
    <>
      <h1>Body and movement</h1>
      <p className="muted">
        Optional. Tell your coach about injuries, mobility or anything else that changes how you train, and your plan
        will work around it. Skip anything you'd rather not share.
      </p>
      {firstTime && (
        <p className="muted">
          Nothing to add? <Link to="/plan">Skip this step</Link>. You can add it later from your Account page.
        </p>
      )}

      {deleted && (
        <p className="alert alert-success" role="status">
          Deleted. Your body and movement info is gone. Click Regenerate on your plan to rebuild it without it.
        </p>
      )}

      {loading && <p className="page-message">Loading...</p>}
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && <BodyForm key={version} saved={data} firstTime={firstTime} onDeleted={handleDeleted} />}
    </>
  );
}