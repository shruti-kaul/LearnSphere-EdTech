import "./App.css";
import { useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
  Outlet,
  useNavigate,
} from "react-router-dom";

import MyLearning from "./pages/student/MyLearning";
import MyLibrary from "./pages/student/MyLibrary";
import Progress from "./pages/student/Progress";
import Profile from "./pages/student/Profile";
import Settings from "./pages/student/Settings";
import MyOrders from "./pages/student/MyOrders";

import Home from "./pages/student/Home";
import Login from "./pages/student/Login";
import Signup from "./pages/student/Signup";
import Catalogue from "./pages/student/Catalogue";
import SubjectDetails from "./pages/student/SubjectDetails";
import Cart from "./pages/student/Cart";
import Checkout from "./pages/student/Checkout";

import StudentLayout from "./components/student/StudentLayout";

import AdminDashboard from "./pages/admin/AdminDashboard";
import ManageSubjects from "./pages/admin/ManageSubjects";
import ManageChapters from "./pages/admin/ManageChapters";
import ManageMaterials from "./pages/admin/ManageMaterials";
import ManageOrders from "./pages/admin/ManageOrders";
import ManagePassesCoupons from "./pages/admin/ManagePassesCoupons";
import ManageEntitlements from "./pages/admin/ManageEntitlements";

function StudentPage({ children }) {
  return <StudentLayout>{children}</StudentLayout>;
}

function RequireStudentAuth({ children }) {
  const token = localStorage.getItem("token");
  let user;
  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    user = null;
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === "ADMIN") {
    return <Navigate to="/admin" replace />;
  }

  return children;
}

function AdminLayout() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  let user;
  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    user = null;
  }

  const token = localStorage.getItem("token");

  if (!token || user?.role !== "ADMIN") {
    return <Navigate to="/login" replace />;
  }

  const links = [
    { to: "/admin", label: "Dashboard", icon: "📊", end: true },
    { to: "/admin/subjects", label: "Hierarchy & Subjects", icon: "📚" },
    { to: "/admin/chapters", label: "Manage Chapters", icon: "📖" },
    { to: "/admin/materials", label: "Study Materials", icon: "📄" },
    { to: "/admin/passes-coupons", label: "Passes & Coupons", icon: "🏷️" },
    { to: "/admin/orders", label: "Manage Orders", icon: "🛒" },
    { to: "/admin/entitlements", label: "Entitlements & Logs", icon: "🔐" },
  ];

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("auth-change"));
    navigate("/login");
  }

  return (
    <div className="admin-layout" style={adminStyles.layout}>
      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`admin-sidebar ${mobileMenuOpen ? "admin-mobile-open" : ""}`}
        style={adminStyles.sidebar}
      >
        <div className="admin-brand" style={adminStyles.brand}>
          <span>✦</span> LearnSphere
          <small style={{ display: "block", fontSize: 11, color: "#a498c7" }}>
            ADMIN PANEL
          </small>
        </div>

        <p style={adminStyles.menuLabel}>MAIN MENU</p>

        <nav style={adminStyles.nav}>
          {links.map((link) => (
            <NavLink
              className="admin-nav-link"
              key={link.to}
              to={link.to}
              end={link.end}
              onClick={() => setMobileMenuOpen(false)}
              style={({ isActive }) => ({
                ...adminStyles.link,
                background: isActive ? "#eeeafd" : "transparent",
                color: isActive ? "#684fd0" : "#cbd5e1",
              })}
            >
              <span>{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div style={adminStyles.sidebarBottom}>
          <div style={adminStyles.adminInfo}>
            <div style={adminStyles.avatar}>A</div>
            <div>
              <strong>{user.name || "Administrator"}</strong>
              <small style={{ display: "block", color: "#9c91b8" }}>
                Administrator
              </small>
            </div>
          </div>

          <button className="admin-logout" style={adminStyles.logout} onClick={logout}>
            ↪ Logout
          </button>
        </div>
      </aside>

      <main className="admin-main" style={adminStyles.main}>
        <header className="admin-topbar" style={adminStyles.topbar}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              className="admin-mobile-toggle"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle admin menu"
            >
              ☰
            </button>
            <div>
              <strong>LearnSphere Administration</strong>
              <p style={{ margin: 0, fontSize: 13, color: "#777286" }}>
                Manage hierarchy, passes, orders, entitlements & audit logs
              </p>
            </div>
          </div>
          <span style={adminStyles.role}>ADMIN</span>
        </header>

        <section className="admin-content" style={adminStyles.content}>
          <Outlet />
        </section>
      </main>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Redirect root URL to Login first */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Student Dashboard */}
        <Route
          path="/dashboard"
          element={
            <RequireStudentAuth>
              <StudentPage><Home /></StudentPage>
            </RequireStudentAuth>
          }
        />

        {/* Public + Student Routes */}
        <Route path="/catalogue" element={<StudentPage><Catalogue /></StudentPage>} />
        <Route path="/subject/:id" element={<StudentPage><SubjectDetails /></StudentPage>} />
        <Route path="/cart" element={<StudentPage><Cart /></StudentPage>} />

        {/* Protected Student Routes */}
        <Route
          path="/checkout"
          element={
            <RequireStudentAuth>
              <StudentPage><Checkout /></StudentPage>
            </RequireStudentAuth>
          }
        />
        <Route
          path="/my-learning"
          element={
            <RequireStudentAuth>
              <StudentPage><MyLearning /></StudentPage>
            </RequireStudentAuth>
          }
        />
        <Route
          path="/my-library"
          element={
            <RequireStudentAuth>
              <StudentPage><MyLibrary /></StudentPage>
            </RequireStudentAuth>
          }
        />
        <Route
          path="/progress"
          element={
            <RequireStudentAuth>
              <StudentPage><Progress /></StudentPage>
            </RequireStudentAuth>
          }
        />
        <Route
          path="/orders"
          element={
            <RequireStudentAuth>
              <StudentPage><MyOrders /></StudentPage>
            </RequireStudentAuth>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireStudentAuth>
              <StudentPage><Profile /></StudentPage>
            </RequireStudentAuth>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireStudentAuth>
              <StudentPage><Settings /></StudentPage>
            </RequireStudentAuth>
          }
        />

        {/* Admin Routes */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="subjects" element={<ManageSubjects />} />
          <Route path="chapters" element={<ManageChapters />} />
          <Route path="materials" element={<ManageMaterials />} />
          <Route path="passes-coupons" element={<ManagePassesCoupons />} />
          <Route path="orders" element={<ManageOrders />} />
          <Route path="entitlements" element={<ManageEntitlements />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

const adminStyles = {
  layout: {
    minHeight: "100vh",
    display: "flex",
    background: "#f6f4fb",
    fontFamily: "DM Sans, Arial, sans-serif",
  },
  sidebar: {
    width: 255,
    minWidth: 255,
    background: "#211936",
    color: "#fff",
    padding: "25px 16px",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
  },
  brand: {
    fontSize: 22,
    fontWeight: 800,
    padding: "8px 10px 24px",
  },
  menuLabel: {
    fontSize: 11,
    letterSpacing: 1.5,
    color: "#9388ae",
    paddingLeft: 10,
  },
  nav: {
    display: "grid",
    gap: 6,
    marginTop: 10,
  },
  link: {
    display: "flex",
    alignItems: "center",
    gap: 11,
    textDecoration: "none",
    padding: "11px 12px",
    borderRadius: 9,
    fontSize: 14,
  },
  sidebarBottom: {
    marginTop: "auto",
    paddingTop: 24,
  },
  adminInfo: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "12px 5px",
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: "50%",
    background: "#7653d6",
    display: "grid",
    placeItems: "center",
    fontWeight: 700,
  },
  logout: {
    width: "100%",
    padding: 11,
    border: "1px solid #51456b",
    borderRadius: 8,
    background: "transparent",
    color: "#fff",
    cursor: "pointer",
    marginTop: 10,
  },
  main: {
    flex: 1,
    minWidth: 0,
  },
  topbar: {
    minHeight: 74,
    background: "#fff",
    borderBottom: "1px solid #eeeaf5",
    padding: "14px 28px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    boxSizing: "border-box",
  },
  content: {
    padding: 28,
  },
  role: {
    background: "#eee9fc",
    color: "#6845c0",
    padding: "7px 14px",
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 700,
  },
};

export default App;
