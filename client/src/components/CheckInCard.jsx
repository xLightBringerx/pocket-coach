import { useState } from "react";
import useAuth from "../hooks/useAuth";
import { runCheckIn } from "../api/planApi";
import { getErrorMessage } from "../api/client";
import { formatWater } from "../utils/format";

const KG_PER_LB = 0.45359237;

export default function CheckInCard({ plan, onUpdated }) {
  const { user, updateUser } = useAuth();
  const isMetric = user.profile?.units === "metric";
  const [weight, setWeight] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const checkIn = plan.checkIn;

  async function handleCheckIn(e) {
    e.preventDefault();
    setError("");
    setRunning(true);
    try {
      // Both fields are optional: blank ones are simply left out
      const bodyStats = {};
      if (weight !== "") bodyStats[isMetric ? "weightKg" : "weightLbs"] = weight;
      if (bodyFat !== "") bodyStats.bodyFatPct = bodyFat;

      const result = await runCheckIn(bodyStats);
      updateUser(result.user); // a new weight also updates the profile
      setWeight("");
      setBodyFat("");
      onUpdated(); // reload the plan so the new check-in shows
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRunning(false);
    }
  }

  // 79.8 kg -> "176 lbs" or "79.8 kg"
  const showWeight = (kg) => (isMetric ? `${kg} kg` : `${Math.round(kg / KG_PER_LB)} lbs`);

  return (
    <section className="card plan-section">
      <h2>Weekly check-in</h2>

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      <form className="checkin-form" onSubmit={handleCheckIn}>
        <p className="muted small">
          Optional: add your current weight and body fat. Skip them if you don't know or would rather not.
        </p>
        <div className="form-row">
          <label>
            Weight ({isMetric ? "kg" : "lbs"})
            <input
              type="number"
              name="weight"
              min={isMetric ? 30 : 66}
              max={isMetric ? 300 : 660}
              step={isMetric ? "0.1" : "1"}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </label>
          <label>
            Body fat (%)
            <input
              type="number"
              name="bodyFat"
              min="3"
              max="70"
              step="0.1"
              value={bodyFat}
              onChange={(e) => setBodyFat(e.target.value)}
            />
          </label>
        </div>
        <button className="btn btn-primary" disabled={running}>
          {running ? "Checking in..." : checkIn ? "Run it again" : "Run my check-in"}
        </button>
      </form>

      {running && (
        <p className="muted" role="status">
          Your AI coach is reviewing your week. This takes 10 to 30 seconds.
        </p>
      )}

      {!checkIn ? (
        <p className="muted">
          Log your workouts, meals, water, and sleep during the week, then run a check-in. Your coach reviews how it went and
          suggests changes for next week's plan.
        </p>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat">
              <span className="stat-value">
                {checkIn.workoutsDone}/{checkIn.workoutsPlanned}
              </span>
              <span className="muted small">Workout days</span>
            </div>
            <div className="stat">
              <span className="stat-value">
                {checkIn.exercisesDone}/{checkIn.exercisesPlanned}
              </span>
              <span className="muted small">Exercises</span>
            </div>
            <div className="stat">
              <span className="stat-value">{checkIn.mealDaysLogged}/7</span>
              <span className="muted small">Days with meals</span>
            </div>
            <div className="stat">
              <span className="stat-value">{checkIn.avgCalories || "-"}</span>
              <span className="muted small">Avg kcal per day</span>
            </div>
            {checkIn.waterTargetMl > 0 && (
              <div className="stat">
                <span className="stat-value">
                  {checkIn.avgWaterMl ? formatWater(checkIn.avgWaterMl, user.profile?.units) : "-"}
                </span>
                <span className="muted small">
                  Avg water a day (goal {formatWater(checkIn.waterTargetMl, user.profile?.units)})
                </span>
              </div>
            )}
            {checkIn.sleepGoalHours > 0 && (
              <div className="stat">
                <span className="stat-value">{checkIn.sleepNightsLogged ? `${checkIn.totalSleepHours} h` : "-"}</span>
                <span className="muted small">
                  Sleep this week (goal {checkIn.sleepGoalHours} h
                  {checkIn.sleepNightsLogged ? `, avg ${checkIn.avgSleepHours} h a night` : ""})
                </span>
              </div>
            )}
            {checkIn.weightKg && (
              <div className="stat">
                <span className="stat-value">{showWeight(checkIn.weightKg)}</span>
                <span className="muted small">Weight</span>
              </div>
            )}
            {checkIn.bodyFatPct && (
              <div className="stat">
                <span className="stat-value">{checkIn.bodyFatPct}%</span>
                <span className="muted small">Body fat</span>
              </div>
            )}
          </div>

          <p>{checkIn.summary}</p>

          <h3>Changes for next week</h3>
          <ul>
            {checkIn.adjustments.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <p className="muted small">Your next plan will include these adjustments automatically.</p>
        </>
      )}
    </section>
  );
}