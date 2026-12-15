import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import BookingCard from "../components/BookingCard";
import useAuth from "../hooks/useAuth";
import useApiData from "../hooks/useApiData";
import { cancelBooking, clearPastBookings, fetchMyBookings, updateBookingStatus } from "../api/bookingApi";
import { getErrorMessage } from "../api/client";
import { ACTIVE_STATUSES, todayString } from "../utils/format";

export default function MyBookings() {
  const { user } = useAuth();
  const location = useLocation();
  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState("upcoming");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: bookings, error, loading } = useApiData(fetchMyBookings, `bookings-${version}`);

  // Run a change, then reload the list (or show the error)
  async function runAction(action) {
    setActionError("");
    setBusy(true);
    try {
      await action();
      setVersion((v) => v + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function handleCancel(id) {
    if (!window.confirm("Cancel this booking?")) return;
    runAction(() => cancelBooking(id));
  }

  function handleStatusChange(id, status) {
    runAction(() => updateBookingStatus(id, status));
  }

  // Tidies this list only. The bookings are kept, and the other person still sees them.
  function handleClear() {
    const other = user.role === "trainer" ? "Your clients" : "Your trainers";
    if (!window.confirm(`Clear ${past.length} past and cancelled bookings from your list? ${other} still see them.`)) {
      return;
    }
    runAction(clearPastBookings);
  }

  const today = todayString();
  const isUpcoming = (b) => ACTIVE_STATUSES.includes(b.status) && b.date >= today;
  const upcoming = (bookings || []).filter(isUpcoming);
  const past = (bookings || []).filter((b) => !isUpcoming(b)).reverse(); // newest first
  const shown = tab === "upcoming" ? upcoming : past;

  return (
    <>
      <h1>{user.role === "trainer" ? "Client bookings" : "My bookings"}</h1>

      {location.state?.message && <p className="alert alert-success" role="status">{location.state.message}</p>}
      {actionError && <p className="alert alert-error" role="alert">{actionError}</p>}

      <div className="chip-row" role="group" aria-label="Show bookings">
        <button
          type="button"
          className={tab === "upcoming" ? "chip active" : "chip"}
          aria-pressed={tab === "upcoming"}
          onClick={() => setTab("upcoming")}
        >
          Upcoming ({upcoming.length})
        </button>
        <button
          type="button"
          className={tab === "past" ? "chip active" : "chip"}
          aria-pressed={tab === "past"}
          onClick={() => setTab("past")}
        >
          Past and cancelled ({past.length})
        </button>
      </div>

      <h2 className="visually-hidden">
        {tab === "upcoming" ? "Upcoming bookings" : "Past and cancelled bookings"}
      </h2>

      {loading && <p className="page-message">Loading bookings...</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}

      {!loading && !error && shown.length === 0 && (
        <p className="page-message">
          Nothing here yet.{" "}
          {user.role === "client" && <Link to="/trainers">Find a trainer to book</Link>}
        </p>
      )}

      {!loading && !error && shown.length > 0 && (
        <div className="stack">
          {shown.map((booking) => (
            <BookingCard
              key={booking._id}
              booking={booking}
              role={user.role}
              busy={busy}
              onCancel={handleCancel}
              onStatusChange={handleStatusChange}
            />
          ))}
        </div>
      )}

      {!loading && !error && tab === "past" && past.length > 0 && (
        <div className="clear-bookings">
          <button type="button" className="btn btn-outline btn-danger" onClick={handleClear} disabled={busy}>
            Clear past and cancelled
          </button>
          <p className="muted small">Removes them from your list only. Upcoming bookings are never cleared.</p>
        </div>
      )}
    </>
  );
}