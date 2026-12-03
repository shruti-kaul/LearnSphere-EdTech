import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import {
  BookOpen,
  Search,
  Menu,
  X,
  ShoppingCart,
  UserRound,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useCart } from "../../context/CartContext";

export default function Navbar() {
  const navigate = useNavigate();
  const { cartItems } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const updateUser = () => {
      try {
        setUser(JSON.parse(localStorage.getItem("user") || "null"));
      } catch {
        setUser(null);
      }
    };

    window.addEventListener("auth-change", updateUser);
    return () => window.removeEventListener("auth-change", updateUser);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("auth-change"));
    setUser(null);
    setMobileOpen(false);
    navigate("/");
  };

  return (
    <header className="navbar">
      <div className="container nav-inner">
        <Link to="/dashboard" className="brand">
          <span className="brand-icon">
            <BookOpen size={22} />
          </span>
          <span>
            Learn<span className="brand-blue">Sphere</span>
          </span>
        </Link>

        <nav className={`nav-links ${mobileOpen ? "open" : ""}`}>
          <Link to="/dashboard" onClick={() => setMobileOpen(false)}>Home</Link>
          <Link to="/catalogue" onClick={() => setMobileOpen(false)}>Catalogue</Link>
          <a href="#features" onClick={() => setMobileOpen(false)}>Why LearnSphere</a>
          {user && user.role === "STUDENT" && (
            <Link to="/my-learning" onClick={() => setMobileOpen(false)}>My Learning</Link>
          )}
          {user && user.role === "ADMIN" && (
            <Link to="/admin" onClick={() => setMobileOpen(false)}>
              <ShieldCheck size={15} style={{ verticalAlign: "text-bottom", marginRight: 4 }} />
              Admin Panel
            </Link>
          )}
        </nav>

        <div className="nav-actions">
          <button
            className="icon-button"
            aria-label="Search Catalogue"
            onClick={() => navigate("/catalogue")}
            title="Search courses"
          >
            <Search size={19} />
          </button>

          <Link to="/cart" className="icon-button cart-badge-btn" aria-label="Cart">
            <ShoppingCart size={19} />
            {cartItems.length > 0 && (
              <span className="nav-cart-badge">{cartItems.length}</span>
            )}
          </Link>

          {user ? (
            <div className="nav-user-actions">
              <Link to="/profile" className="nav-user-pill">
                <span className="nav-user-dot">
                  {(user.name || "U").charAt(0).toUpperCase()}
                </span>
                <span>{user.name?.split(" ")[0] || "Account"}</span>
              </Link>
              <button className="signup-button" onClick={handleLogout}>
                <LogOut size={16} /> Logout
              </button>
            </div>
          ) : (
            <div className="nav-user-actions">
              <Link to="/login" className="login-button">
                <UserRound size={17} /> Login
              </Link>
              <Link to="/signup" className="signup-button">
                Get Started
              </Link>
            </div>
          )}

          <button
            className="mobile-menu"
            aria-label="Toggle Menu"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-nav-dropdown">
          <Link to="/dashboard" onClick={() => setMobileOpen(false)}>Home</Link>
          <Link to="/catalogue" onClick={() => setMobileOpen(false)}>Catalogue</Link>
          <Link to="/cart" onClick={() => setMobileOpen(false)}>My Cart ({cartItems.length})</Link>
          {user ? (
            <>
              <Link to="/my-learning" onClick={() => setMobileOpen(false)}>My Learning</Link>
              <Link to="/orders" onClick={() => setMobileOpen(false)}>My Orders</Link>
              <Link to="/profile" onClick={() => setMobileOpen(false)}>My Profile</Link>
              <button className="mobile-logout-btn" onClick={handleLogout}>
                <LogOut size={16} /> Logout
              </button>
            </>
          ) : (
            <div className="mobile-auth-row">
              <Link to="/login" className="login-button" onClick={() => setMobileOpen(false)}>
                Login
              </Link>
              <Link to="/signup" className="signup-button" onClick={() => setMobileOpen(false)}>
                Get Started
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
