import { useEffect, useState } from "react";
import { apiFetch } from "../../services/api";

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [analyticsRes, ordersRes] = await Promise.all([
          apiFetch("/admin/analytics"),
          apiFetch("/admin/orders"),
        ]);
        setAnalytics(analyticsRes);
        setRecentOrders((ordersRes.orders || []).slice(0, 6));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const m = analytics?.metrics || {};
  const topProducts = analytics?.topSellingProducts || [];
  const revenueByDay = analytics?.revenueByDay || [];
  const maxDayRev = Math.max(1, ...revenueByDay.map((d) => d.revenue));

  const cards = [
    ["Total Revenue", `₹${Number(m.totalRevenue || 0).toFixed(2)}`, "💰"],
    ["GST Collected (18%)", `₹${Number(m.totalGstCollected || 0).toFixed(2)}`, "🧾"],
    ["Confirmed Orders", m.confirmedOrders ?? 0, "✅"],
    ["Pending Orders", m.pendingOrders ?? 0, "⏳"],
    ["Active Entitlements", m.activeEntitlements ?? 0, "🔓"],
    ["Students", m.totalStudents ?? 0, "🎓"],
  ];

  return (
    <div className="animate-fade-in">
      <div style={styles.heading}>
        <div>
          <p style={styles.eyebrow}>REVENUE & PLATFORM ANALYTICS</p>
          <h1 style={styles.title}>Admin Dashboard</h1>
          <p style={styles.subtitle}>
            Track revenue, GST collected, top-selling passes, and recent orders.
          </p>
        </div>
      </div>

      {error && <p style={styles.error}>{error}</p>}

      {loading ? (
        <p>Loading dashboard...</p>
      ) : (
        <>
          <div style={styles.grid}>
            {cards.map(([label, value, icon]) => (
              <div style={styles.card} className="hover-lift" key={label}>
                <div style={styles.cardIcon}>{icon}</div>
                <p style={styles.cardLabel}>{label}</p>
                <h2 style={styles.cardValue}>{value}</h2>
              </div>
            ))}
          </div>

          <div style={styles.splitGrid}>
            {/* Top Selling Products */}
            <div style={styles.panel}>
              <h2 style={styles.panelTitle}>Top-Selling Passes</h2>
              {topProducts.length === 0 ? (
                <p style={styles.muted}>No confirmed sales yet.</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th>Pass Name</th>
                        <th>Type</th>
                        <th>Sold</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topProducts.map((item) => (
                        <tr key={item.passId}>
                          <td>{item.name}</td>
                          <td>
                            <span style={styles.badge}>{item.type}</span>
                          </td>
                          <td>{item.unitsSold}</td>
                          <td>₹{Number(item.revenue).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Daily Revenue Bars */}
            <div style={styles.panel}>
              <h2 style={styles.panelTitle}>Daily Revenue Trend</h2>
              {revenueByDay.length === 0 ? (
                <p style={styles.muted}>No confirmed revenue data yet.</p>
              ) : (
                <div style={styles.chartList}>
                  {revenueByDay.map((d) => (
                    <div key={d.date} style={styles.chartRow}>
                      <small style={{ width: 88, color: "#64748b" }}>{d.date}</small>
                      <div style={styles.barTrack}>
                        <div
                          style={{
                            ...styles.barFill,
                            width: `${Math.max(6, Math.round((d.revenue / maxDayRev) * 100))}%`,
                          }}
                        />
                      </div>
                      <strong style={{ width: 84, textAlign: "right", fontSize: 13 }}>
                        ₹{d.revenue.toFixed(0)}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div style={styles.panel}>
            <h2 style={styles.panelTitle}>Recent Orders</h2>

            {recentOrders.length === 0 ? (
              <p style={styles.muted}>No orders found yet.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Invoice</th>
                      <th>Student</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((order) => (
                      <tr key={order.id}>
                        <td>#{order.id}</td>
                        <td>{order.invoiceNumber || "—"}</td>
                        <td>{order.user?.name || "Student"}</td>
                        <td>₹{Number(order.finalAmount).toFixed(2)}</td>
                        <td>
                          <span style={styles.badge}>{order.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

const styles = {
  heading: { marginBottom: 24 },
  eyebrow: { color: "#7653d6", fontWeight: 700, letterSpacing: 1.5, fontSize: 12 },
  title: { fontSize: 28, color: "#211b35", margin: "6px 0" },
  subtitle: { color: "#777286", margin: 0 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(175px,1fr))", gap: 16 },
  card: { background: "#fff", padding: 20, borderRadius: 14, boxShadow: "0 5px 20px #24154a0c" },
  cardIcon: { fontSize: 24 },
  cardLabel: { color: "#777286", margin: "8px 0 6px", fontSize: 13 },
  cardValue: { fontSize: 24, margin: 0, color: "#281d45" },
  splitGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 20, marginTop: 22 },
  panel: { background: "#fff", padding: 22, borderRadius: 16, marginTop: 22, boxShadow: "0 5px 20px #24154a08" },
  panelTitle: { color: "#281d45", marginTop: 0, fontSize: 18, marginBottom: 14 },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 14 },
  badge: { background: "#eee9fc", color: "#6845c0", padding: "3px 9px", borderRadius: 999, fontSize: 11, fontWeight: 700 },
  chartList: { display: "grid", gap: 10 },
  chartRow: { display: "flex", alignItems: "center", gap: 10 },
  barTrack: { flex: 1, height: 10, background: "#f1eef9", borderRadius: 999, overflow: "hidden" },
  barFill: { height: "100%", background: "linear-gradient(90deg,#6845c0,#4f46e5)", borderRadius: 999 },
  muted: { color: "#888" },
  error: { color: "#c62828", background: "#fff0f0", padding: 12, borderRadius: 8 },
};
