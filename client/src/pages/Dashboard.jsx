import { Link } from "react-router-dom";
import UpcomingBookings from "../components/UpcomingBookings";
import useAuth from "../hooks/useAuth";

export default function Dashboard() {
  const { user } = useAuth();
  const firstName = user.name.split(" ")[0];
  const isClient = user.role === "client";

  return (
    <>
      <h1 className="dashboard-title">Welcome, {firstName}</h1>
      <p className="muted">
        Signed in as {user.email} ({user.role})
      </p>

      <div className="card-grid">
        {isClient && !user.onboardingComplete && (
          <div className="card">
            <h2 className="card-title">Set up your profile</h2>
            <p className="muted">Answer a few questions so your AI coach can build your plan.</p>
            <Link to="/onboarding" className="btn btn-primary">
              Get started
            </Link>
          </div>
        )}

        <UpcomingBookings />

        {user.role === "trainer" && (
          <>
            <div className="card">
              <h2 className="card-title">Trainer profile</h2>
              <p className="muted">Your bio, specialties and the weekly hours clients can book.</p>
              <Link to="/trainer/profile" className="btn btn-outline">
                Edit profile and hours
              </Link>
            </div>
            <div className="card">
              <h2 className="card-title">My services</h2>
              <p className="muted">Add, edit or hide the sessions clients can book with you.</p>
              <Link to="/trainer/services" className="btn btn-primary">
                Manage services
              </Link>
            </div>
          </>
        )}

        {isClient && user.onboardingComplete && (
          <>
            <div className="card">
              <h2 className="card-title">This week's plan</h2>
              <p className="muted">Your AI workout and nutrition plan, plus your weekly check-in.</p>
              <Link to="/plan" className="btn btn-outline">
                View my plan
              </Link>
            </div>
            <div className="card">
              <h2 className="card-title">Today's log</h2>
              <p className="muted">Tick off today's exercises and log what you ate.</p>
              <Link to="/log" className="btn btn-primary">
                Log today
              </Link>
            </div>
          </>
        )}
      </div>
    </>
  );
}