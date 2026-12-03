import { NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  BookOpen,
  LayoutDashboard,
  GraduationCap,
  ShoppingCart,
  Library,
  ChartNoAxesCombined,
  ReceiptText,
  UserRound,
  Settings,
  LogOut,
  Menu,
  X,
  LogIn,
} from "lucide-react";
import { useCart } from "../../context/CartContext";

const menuItems = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, end: true },
  { label: "Browse Courses", path: "/catalogue", icon: BookOpen },
  { label: "My Learning", path: "/my-learning", icon: GraduationCap },
  { label: "My Cart", path: "/cart", icon: ShoppingCart, showBadge: true },
  { label: "My Library", path: "/my-library", icon: Library },
  { label: "My Progress", path: "/progress", icon: ChartNoAxesCombined },
  { label: "My Orders", path: "/orders", icon: ReceiptText },
];

export default function StudentSidebar({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) {
  const navigate = useNavigate();
  const { cartItems } = useCart();

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const sync = () => {
      try {
        setUser(JSON.parse(localStorage.getItem("user") || "null"));
      } catch {
        setUser(null);
      }
    };
    window.addEventListener("auth-change", sync);
    return () => window.removeEventListener("auth-change", sync);
  }, []);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("auth-change"));
    setMobileOpen?.(false);
    navigate("/login");
  };

  const closeMobile = () => setMobileOpen?.(false);

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`student-sidebar ${collapsed ? "collapsed" : ""} ${
          mobileOpen ? "mobile-open" : ""
        }`}
      >
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">
            <BookOpen size={22} />
          </div>
          {!collapsed && (
            <div className="sidebar-brand-text">
              <h2>LearnSphere</h2>
              <span>Smart Learning</span>
            </div>
          )}
          <button
            className="sidebar-toggle desktop-only"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <Menu size={20} /> : <X size={20} />}
          </button>
          <button
            className="sidebar-toggle mobile-only"
            onClick={closeMobile}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-section-label">
          {!collapsed && "MAIN MENU"}
        </div>

        <nav className="sidebar-menu">
          {menuItems.map(({ label, path, icon: Icon, end, showBadge }) => (
            <NavLink
              to={path}
              end={end}
              key={path}
              onClick={closeMobile}
              title={collapsed ? label : ""}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={20} />
              {!collapsed && <span className="sidebar-link-label">{label}</span>}
              {showBadge && cartItems.length > 0 && (
                <span className="sidebar-cart-badge">{cartItems.length}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {!collapsed && <div className="sidebar-section-label">ACCOUNT</div>}

          <NavLink
            to="/profile"
            onClick={closeMobile}
            title={collapsed ? "My Profile" : ""}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <UserRound size={20} />
            {!collapsed && <span>My Profile</span>}
          </NavLink>

          <NavLink
            to="/settings"
            onClick={closeMobile}
            title={collapsed ? "Settings" : ""}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <Settings size={20} />
            {!collapsed && <span>Settings</span>}
          </NavLink>

          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {(user?.name || "G").charAt(0).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="sidebar-user-info">
                <strong>{user?.name || "Guest Learner"}</strong>
                <span>{user?.email || "Not signed in"}</span>
              </div>
            )}
          </div>

          {user ? (
            <button
              className="sidebar-logout"
              onClick={logout}
              title={collapsed ? "Logout" : ""}
            >
              <LogOut size={19} />
              {!collapsed && <span>Logout</span>}
            </button>
          ) : (
            <NavLink
              to="/login"
              onClick={closeMobile}
              className="sidebar-link"
              title={collapsed ? "Login" : ""}
            >
              <LogIn size={19} />
              {!collapsed && <span>Login</span>}
            </NavLink>
          )}
        </div>
      </aside>
    </>
  );
}
