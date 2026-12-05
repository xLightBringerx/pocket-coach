import { useState } from "react";
import { Link } from "react-router-dom";
import useApiData from "../hooks/useApiData";
import {
  createService,
  deleteService,
  fetchMyServices,
  fetchMyTrainerProfile,
  hideService,
  updateService,
} from "../api/trainerApi";
import { fetchCategories } from "../api/catalogApi";
import { getErrorMessage } from "../api/client";
import { GOALS, GOAL_LABELS, formatDuration, formatPrice } from "../utils/format";

const EMPTY_SERVICE = { title: "", description: "", category: "", durationMin: "60", price: "", goals: [] };

// Everything the page needs. Services need a trainer profile first.
async function loadPage() {
  const profile = await fetchMyTrainerProfile();
  if (!profile) return { profile: null, services: [], categories: [] };
  const [services, categories] = await Promise.all([fetchMyServices(), fetchCategories()]);
  return { profile, services, categories };
}

function formFromService(service) {
  if (!service) return EMPTY_SERVICE;
  return {
    title: service.title,
    description: service.description,
    category: service.category?._id || "",
    durationMin: String(service.durationMin),
    price: String(service.price),
    goals: service.goals || [],
  };
}

export default function TrainerServices() {
  const [version, setVersion] = useState(0);
  const { data, error, loading } = useApiData(loadPage, `services-${version}`);
  const [editing, setEditing] = useState(null); // null, "new", or the service being edited
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState({ id: null, text: "" }); // shown under the service it's about
  const [busy, setBusy] = useState(false);

  if (loading) return <p className="page-message">Loading...</p>;
  if (error)
    return (
      <p className="alert alert-error" role="alert">
        {error}
      </p>
    );

  if (!data.profile) {
    return (
      <div className="card page-message">
        <h1>Set up your trainer profile first</h1>
        <p>Add your bio and weekly hours, then come back to add services.</p>
        <Link to="/trainer/profile" className="btn btn-primary">
          Set up my profile
        </Link>
      </div>
    );
  }

  const reload = () => setVersion((v) => v + 1);

  function startEditing(service) {
    setMessage("");
    setActionError({ id: null, text: "" });
    setEditing(service);
  }

  function handleSaved(text) {
    setEditing(null);
    setMessage(text);
    reload();
  }

  // Hide or show a service on the public pages
  async function setVisible(service, visible) {
    if (!visible && !window.confirm(`Hide "${service.title}"? Clients won't see it, but existing bookings stay.`)) {
      return;
    }
    setMessage("");
    setActionError({ id: null, text: "" });
    setBusy(true);
    try {
      if (visible) await updateService(service._id, { isActive: true });
      else await hideService(service._id);
      setMessage(visible ? `"${service.title}" is visible again.` : `"${service.title}" is hidden.`);
      reload();
    } catch (err) {
      setActionError({ id: service._id, text: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  // Remove a service for good, after the trainer confirms
  async function handleDelete(service) {
    const sure = window.confirm(
      `Delete "${service.title}" for good? This can't be undone. Clients who booked it before will still see it in their booking history.`
    );
    if (!sure) return;
    setMessage("");
    setActionError({ id: null, text: "" });
    setBusy(true);
    try {
      await deleteService(service._id);
      setMessage(`"${service.title}" was deleted.`);
      reload();
    } catch (err) {
      setActionError({ id: service._id, text: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="plan-header">
        <div>
          <h1>My services</h1>
          <p className="muted">The sessions clients can book with you.</p>
        </div>
        {!editing && (
          <button className="btn btn-primary" onClick={() => startEditing("new")}>
            Add a service
          </button>
        )}
      </div>

      {message && (
        <p className="alert alert-success" role="status">
          {message}
        </p>
      )}
      {!data.profile.approved && (
        <p className="alert alert-warning">
          Your profile is waiting for approval, so clients can't see your services yet.
        </p>
      )}

      {editing && (
        <ServiceForm
          service={editing === "new" ? null : editing}
          categories={data.categories}
          onCancel={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}

      {data.services.length === 0 ? (
        <p className="muted">No services yet. Add one so clients can book you.</p>
      ) : (
        <ul className="manage-list">
          {data.services.map((service) => (
            <li key={service._id} className={service.isActive ? "card manage-item" : "card manage-item hidden-service"}>
              <div>
                <h2 className="card-title">
                  {service.title} {!service.isActive && <span className="status status-cancelled">Hidden</span>}
                </h2>
                <p className="muted small">
                  {service.category?.name} · {formatDuration(service.durationMin)} · {formatPrice(service.price)}
                </p>
                {service.goals.length > 0 && (
                  <div className="badge-row">
                    {service.goals.map((goal) => (
                      <span key={goal} className="badge">
                        {GOAL_LABELS[goal]}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="manage-actions">
                <button
                  className="btn btn-outline btn-small"
                  disabled={busy}
                  onClick={() => startEditing(service)}
                  aria-label={`Edit ${service.title}`}
                >
                  Edit
                </button>
                <button
                  className="btn btn-outline btn-small"
                  disabled={busy}
                  onClick={() => setVisible(service, !service.isActive)}
                  aria-label={service.isActive ? `Hide ${service.title}` : `Show ${service.title} again`}
                >
                  {service.isActive ? "Hide" : "Show again"}
                </button>
                <button
                  className="btn btn-danger btn-small"
                  disabled={busy}
                  onClick={() => handleDelete(service)}
                  aria-label={`Delete ${service.title}`}
                >
                  Delete
                </button>
              </div>
              {actionError.id === service._id && (
                <p className="alert alert-error manage-error" role="alert">
                  {actionError.text}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ServiceForm({ service, categories, onCancel, onSaved }) {
  const [form, setForm] = useState(() => formFromService(service));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function toggleGoal(goal) {
    const goals = form.goals.includes(goal) ? form.goals.filter((g) => g !== goal) : [...form.goals, goal];
    setForm({ ...form, goals });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const data = { ...form, durationMin: Number(form.durationMin), price: Number(form.price) };
    try {
      if (service) {
        await updateService(service._id, data);
        onSaved(`"${form.title}" updated.`);
      } else {
        await createService(data);
        onSaved(`"${form.title}" added.`);
      }
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <form className="card trainer-form plan-section" onSubmit={handleSubmit}>
      <h2>{service ? `Edit "${service.title}"` : "New service"}</h2>
      <label>
        Title
        <input name="title" maxLength={100} value={form.title} onChange={handleChange} required autoComplete="off" />
      </label>
      <label>
        Description
        <textarea name="description" maxLength={2000} value={form.description} onChange={handleChange} required />
      </label>
      <label>
        Category
        <select name="category" value={form.category} onChange={handleChange} required>
          <option value="">Choose one</option>
          {categories.map((category) => (
            <option key={category._id} value={category._id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <div className="form-row">
        <label>
          Length (minutes)
          <input
            type="number"
            name="durationMin"
            min="15"
            max="240"
            step="5"
            value={form.durationMin}
            onChange={handleChange}
            required
          />
        </label>
        <label>
          Price (USD)
          <input type="number" name="price" min="0" step="1" value={form.price} onChange={handleChange} required />
        </label>
      </div>

      <fieldset>
        <legend>Good for these goals</legend>
        <div className="chip-row">
          {GOALS.map((goal) => {
            const on = form.goals.includes(goal);
            return (
              <button
                key={goal}
                type="button"
                className={on ? "chip active" : "chip"}
                aria-pressed={on}
                onClick={() => toggleGoal(goal)}
              >
                {GOAL_LABELS[goal]}
              </button>
            );
          })}
        </div>
      </fieldset>

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <div className="manage-actions">
        <button className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : service ? "Save changes" : "Add service"}
        </button>
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}