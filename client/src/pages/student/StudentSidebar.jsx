
import { NavLink, useNavigate } from "react-router-dom";
import {
  BookOpen, LayoutDashboard, GraduationCap, ShoppingCart,
  Library, ChartNoAxesCombined, UserRound, Settings, LogOut
} from "lucide-react";

const menuItems = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Browse Courses", path: "/catalogue", icon: BookOpen },
  { label: "My Learning", path: "/my-learning", icon: GraduationCap },
  { label: "My Cart", path: "/cart", icon: ShoppingCart },
  { label: "My Library", path: "/my-library", icon: Library },
  { label: "My Progress", path: "/progress", icon: ChartNoAxesCombined },
];

export default function StudentSidebar() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("auth-change"));
    navigate("/login");
  };

  return (
    <aside className="student-sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">
          <BookOpen size={24} />
        </div>
        <div>
          <h2>LearnSphere</h2>
          <span>Learning Platform</span>
        </div>
      </div>

      <div className="sidebar-section-label">MAIN MENU</div>

      <nav className="sidebar-menu">
        {menuItems.map(({ label, path, icon: Icon }) => (
          <NavLink
            to={path}
            key={path}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <Icon size={19} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-section-label">ACCOUNT</div>

        <NavLink to="/profile" className="sidebar-link">
          <UserRound size={19} />
          <span>My Profile</span>
        </NavLink>

        <NavLink to="/settings" className="sidebar-link">
          <Settings size={19} />
          <span>Settings</span>
        </NavLink>

        <div className="sidebar-user">
          <div className="sidebar-avatar">
            {(user.name || "S").charAt(0).toUpperCase()}
          </div>
          <div className="sidebar-user-info">
            <strong>{user.name || "Student"}</strong>
            <span>Student Account</span>
          </div>
        </div>

        <button className="sidebar-logout" onClick={logout}>
          <LogOut size={19} />
          Logout
        </button>
      </div>
    </aside>
  );
}
