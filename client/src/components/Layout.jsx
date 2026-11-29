import { Link, Outlet } from "react-router-dom";
import Navbar from "./Navbar";

export default function Layout() {
  return (
    <div className="app">
      {/* Hidden until a keyboard user tabs to it */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Navbar />
      <main id="main-content" className="container" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="footer">
        <p>
          PocketCoach · General fitness guidance, not medical advice. ·{" "}
          <Link to="/accessibility">Accessibility</Link>
        </p>
      </footer>
    </div>
  );
}