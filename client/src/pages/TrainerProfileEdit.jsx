import { useState } from "react";
import { Link } from "react-router-dom";
import useApiData from "../hooks/useApiData";
import { fetchMyTrainerProfile, saveMyTrainerProfile } from "../api/trainerApi";
import { getErrorMessage } from "../api/client";
import { DAY_NAMES, GOALS, GOAL_LABELS } from "../utils/format";

// Shown Monday first, but stored as 0 = Sunday ... 6 = Saturday like the rest of the app
const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 0];

function formFromProfile(profile) {
  return {
    bio: profile?.bio || "",
    specialties: profile?.specialties || [],
    yearsExperience: String(profile?.yearsExperience ?? 0),
    location: profile?.location || "",
    availability: (profile?.availability || []).map((block) => ({
      day: block.day,
      start: block.start,
      end: block.end,
    })),
  };
}

export default function TrainerProfileEdit() {
  const { data: profile, error, loading } = useApiData(fetchMyTrainerProfile, "trainer-profile");

  if (loading) return <p className="page-message">Loading...</p>;
  if (error)
    return (
      <p className="alert alert-error" role="alert">
        {error}
      </p>
    );

  // The form only appears once the saved profile has loaded, so it starts filled in
  return <TrainerProfileForm profile={profile} />;
}

function TrainerProfileForm({ profile }) {
  const [saved, setSaved] = useState(profile); // null until the first save
  const [form, setForm] = useState(() => formFromProfile(profile));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function toggleSpecialty(goal) {
    const specialties = form.specialties.includes(goal)
      ? form.specialties.filter((g) => g !== goal)
      : [...form.specialties, goal];
    setForm({ ...form, specialties });
  }

  // Change one field of one time block
  function updateBlock(index, field, value) {
    const availability = form.availability.map((block, i) => (i === index ? { ...block, [field]: value } : block));
    setForm({ ...form, availability });
  }

  // A new block copies the last one's times onto the next day, since most trainers repeat their hours
  function addBlock() {
    const last = form.availability[form.availability.length - 1];
    const block = last
      ? { day: DAY_OPTIONS[(DAY_OPTIONS.indexOf(last.day) + 1) % 7], start: last.start, end: last.end }
      : { day: 1, start: "09:00", end: "17:00" };
    setForm({ ...form, availability: [...form.availability, block] });
  }

  function removeBlock(index) {
    setForm({ ...form, availability: form.availability.filter((_, i) => i !== index) });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const result = await saveMyTrainerProfile({
        ...form,
        yearsExperience: Number(form.yearsExperience) || 0,
        availability: form.availability.map((block) => ({ ...block, day: Number(block.day) })),
      });
      setSaved(result);
      setForm(formFromProfile(result)); // the server sorts the weekly hours
      setMessage("Profile saved.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h1>Trainer profile</h1>
      <p className="muted">This is what clients see on the Trainers page.</p>

      <section className="card plan-section">
        <h2>Listing status</h2>
        {!saved && <p>New profile. Save it below to send it for approval.</p>}
        {saved && saved.approved && (
          <p>
            <span className="status status-confirmed">Approved</span> Clients can find you on the Trainers page.
          </p>
        )}
        {saved && !saved.approved && (
          <p>
            <span className="status status-pending">Waiting for approval</span> An admin needs to approve your profile
            before clients can see it.
          </p>
        )}
      </section>

      <form className="card trainer-form" onSubmit={handleSubmit}>
        <h2>About you</h2>
        <label>
          Bio
          <textarea name="bio" maxLength={1000} value={form.bio} onChange={handleChange} />
        </label>

        <div className="form-row">
          <label>
            Years of experience
            <input
              type="number"
              name="yearsExperience"
              min="0"
              max="60"
              value={form.yearsExperience}
              onChange={handleChange}
            />
          </label>
          <label>
            Location
            <input
              name="location"
              value={form.location}
              onChange={handleChange}
              placeholder="e.g. Downtown gym"
              autoComplete="off"
            />
          </label>
        </div>

        <fieldset>
          <legend>Specialties</legend>
          <div className="chip-row">
            {GOALS.map((goal) => {
              const on = form.specialties.includes(goal);
              return (
                <button
                  key={goal}
                  type="button"
                  className={on ? "chip active" : "chip"}
                  aria-pressed={on}
                  onClick={() => toggleSpecialty(goal)}
                >
                  {GOAL_LABELS[goal]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend>Weekly hours</legend>
          <p className="muted small">Clients can book sessions that fit inside these times.</p>
          {form.availability.length === 0 && <p className="muted">No hours yet, so clients can't book you.</p>}
          <ul className="hours-list">
            {form.availability.map((block, index) => (
              <li key={index} className="hours-row">
                <label>
                  Day
                  <select
                    name={`day-${index}`}
                    value={block.day}
                    onChange={(e) => updateBlock(index, "day", Number(e.target.value))}
                  >
                    {DAY_OPTIONS.map((day) => (
                      <option key={day} value={day}>
                        {DAY_NAMES[day]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Starts
                  <input
                    type="time"
                    name={`start-${index}`}
                    value={block.start}
                    onChange={(e) => updateBlock(index, "start", e.target.value)}
                    required
                  />
                </label>
                <label>
                  Ends
                  <input
                    type="time"
                    name={`end-${index}`}
                    value={block.end}
                    onChange={(e) => updateBlock(index, "end", e.target.value)}
                    required
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  onClick={() => removeBlock(index)}
                  aria-label={`Remove ${DAY_NAMES[block.day]} ${block.start} to ${block.end}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-outline" onClick={addBlock}>
            Add time block
          </button>
        </fieldset>

        {/* Messages sit right above the button, where the trainer is looking */}
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="alert alert-success" role="status">
            {message}
          </p>
        )}

        <button className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>

      <p>
        <Link to="/trainer/services">Manage your services</Link>
      </p>
    </>
  );
}