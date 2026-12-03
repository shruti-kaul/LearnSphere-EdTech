import { useState } from "react";
import { Menu, BookOpen, ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import StudentSidebar from "./StudentSidebar";
import { useCart } from "../../context/CartContext";

export default function StudentLayout({ children }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { cartItems } = useCart();

  return (
    <div className={`student-layout ${collapsed ? "sidebar-collapsed" : ""}`}>
      <StudentSidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className="student-content-shell">
        <header className="student-mobile-topbar">
          <button
            className="mobile-drawer-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={22} />
          </button>
          <Link to="/dashboard" className="mobile-brand-link">
            <span className="mobile-brand-dot">
              <BookOpen size={17} />
            </span>
            <span>LearnSphere</span>
          </Link>
          <Link to="/cart" className="mobile-cart-pill" aria-label="Cart">
            <ShoppingCart size={18} />
            {cartItems.length > 0 && <span>{cartItems.length}</span>}
          </Link>
        </header>
        <main className="student-main-content">{children}</main>
      </div>
    </div>
  );
}
