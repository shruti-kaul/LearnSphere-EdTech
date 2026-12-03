import { useEffect, useState } from "react";
import { apiFetch } from "../../services/api";

export default function ManageOrders() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [invoice, setInvoice] = useState(null);

  async function loadOrders() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      if (search.trim()) params.set("search", search.trim());

      const data = await apiFetch(`/admin/orders?${params.toString()}`);
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, [statusFilter, fromDate, toDate]);

  async function openInvoice(orderId) {
    try {
      const data = await apiFetch(`/orders/${orderId}/invoice`);
      setInvoice(data.invoice);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="animate-fade-in">
      <h1 style={ui.title}>Manage Orders</h1>
      <p style={ui.subtitle}>
        Filter student orders by status, date range, or invoice/email.
      </p>

      <div style={ui.filterBar}>
        <select
          style={ui.filterInput}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Statuses</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="PENDING">PENDING</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="REFUNDED">REFUNDED</option>
        </select>

        <input
          style={ui.filterInput}
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          title="From date"
        />

        <input
          style={ui.filterInput}
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          title="To date"
        />

        <input
          style={{ ...ui.filterInput, flex: 1, minWidth: 180 }}
          placeholder="Search student, email, #order or INV..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button style={ui.button} onClick={loadOrders}>
          Apply
        </button>
      </div>

      {error && <p style={ui.error}>{error}</p>}

      <div style={ui.panel}>
        {loading ? (
          <p>Loading orders...</p>
        ) : orders.length === 0 ? (
          <p>No matching orders found.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th>Order / Invoice</th>
                  <th>Student</th>
                  <th>Items</th>
                  <th>GST</th>
                  <th>Final Paid</th>
                  <th>Order / Payment</th>
                  <th>Date</th>
                  <th>Invoice</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>#{order.id}</strong>
                      <br />
                      <small>{order.invoiceNumber || "—"}</small>
                    </td>
                    <td>
                      <strong>{order.user?.name || "Student"}</strong>
                      <br />
                      <small>{order.user?.email || "—"}</small>
                    </td>
                    <td>
                      {order.items
                        ?.map((item) => item.pass?.name)
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </td>
                    <td>₹{Number(order.taxAmount).toFixed(2)}</td>
                    <td><strong>₹{Number(order.finalAmount).toFixed(2)}</strong></td>
                    <td>
                      <span style={ui.badge}>{order.status}</span>
                      <br />
                      <small>Pay: {order.payment?.status || "PENDING"}</small>
                    </td>
                    <td>
                      {order.createdAt
                        ? new Date(order.createdAt).toLocaleDateString()
                        : "—"}
                    </td>
                    <td>
                      {order.status === "CONFIRMED" ? (
                        <button
                          style={ui.small}
                          onClick={() => openInvoice(order.id)}
                        >
                          Invoice
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {invoice && (
        <div className="modal-overlay" onClick={() => setInvoice(null)}>
          <div className="modal-card invoice-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge-owned">GST INVOICE</span>
                <h3>{invoice.invoiceNumber}</h3>
              </div>
              <button className="modal-close" onClick={() => setInvoice(null)}>
                ✕
              </button>
            </div>
            <div className="invoice-body">
              <p>
                <strong>Customer:</strong> {invoice.customer.name} ({invoice.customer.email})
              </p>
              <div className="invoice-totals">
                <div><span>Subtotal</span><strong>₹{invoice.summary.subtotal.toFixed(2)}</strong></div>
                <div><span>Upgrade Credit</span><strong>-₹{invoice.summary.upgradeCredit.toFixed(2)}</strong></div>
                <div><span>Discount</span><strong>-₹{invoice.summary.discount.toFixed(2)}</strong></div>
                <div><span>CGST (9%)</span><strong>₹{invoice.summary.cgst.toFixed(2)}</strong></div>
                <div><span>SGST (9%)</span><strong>₹{invoice.summary.sgst.toFixed(2)}</strong></div>
                <div className="invoice-grand-total">
                  <span>Final Paid</span>
                  <strong>₹{invoice.summary.finalAmount.toFixed(2)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const ui = {
  title: { color: "#281d45", fontSize: 28 },
  subtitle: { color: "#777286", marginBottom: 22 },
  filterBar: { display: "flex", flexWrap: "wrap", gap: 10, background: "#fff", padding: 16, borderRadius: 14, marginBottom: 20, alignItems: "center" },
  filterInput: { padding: "10px 12px", border: "1px solid #e4e0ed", borderRadius: 8, font: "inherit", fontSize: 13 },
  button: { background: "#7653d6", color: "#fff", border: 0, padding: "10px 18px", borderRadius: 8, cursor: "pointer", fontWeight: 600 },
  panel: { background: "#fff", padding: 22, borderRadius: 15 },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 14 },
  badge: { background: "#eee9fc", color: "#6845c0", padding: "3px 9px", borderRadius: 999, fontSize: 11, fontWeight: 700 },
  small: { background: "#eee9fc", color: "#6845c0", border: 0, padding: "6px 11px", borderRadius: 6, cursor: "pointer", fontWeight: 600 },
  error: { color: "#c62828" },
};
