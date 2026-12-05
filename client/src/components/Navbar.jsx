import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Avatar from "./Avatar";
import useAuth from "../hooks/useAuth";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  function handleLogout() {
    logout();
    closeMenu();
    navigate("/");
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand" onClick={closeMenu}>
          PocketCoach
        </Link>

        <button
          className="menu-toggle"
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          ☰
        </button>

        <nav className={menuOpen ? "nav-links open" : "nav-links"}>
          <NavLink to="/trainers" onClick={closeMenu}>
            Trainers
          </NavLink>

          <NavLink to="/services" onClick={closeMenu}>
            Services
          </NavLink>

          {user ? (
            <>
              <NavLink to="/dashboard" onClick={closeMenu}>
                Dashboard
              </NavLink>
              <NavLink to="/bookings" onClick={closeMenu}>
                Bookings
              </NavLink>
              {user.role === "client" && (
                <>
                  <NavLink to="/plan" onClick={closeMenu}>
                    My plan
                  </NavLink>
                  <NavLink to="/log" onClick={closeMenu}>
                    Log
                  </NavLink>
                </>
              )}
              {user.role === "trainer" && (
                <>
                  <NavLink to="/trainer/services" onClick={closeMenu}>
                    My services
                  </NavLink>
                  <NavLink to="/trainer/profile" onClick={closeMenu}>
                    Trainer profile
                  </NavLink>
                </>
              )}
              <NavLink to="/account" className="nav-account" onClick={closeMenu}>
                <Avatar name={user.name} photo={user.photo} size="sm" />
                <span>Hi, {user.name.split(" ")[0]}</span>
              </NavLink>
              <button className="btn btn-outline" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={closeMenu}>
                Log in
              </NavLink>
              <Link to="/register" className="btn btn-primary" onClick={closeMenu}>
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}