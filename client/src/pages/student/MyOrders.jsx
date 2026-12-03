import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ReceiptText,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  Printer,
} from "lucide-react";
import { apiFetch } from "../../services/api";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryingId, setRetryingId] = useState(null);
  const [invoice, setInvoice] = useState(null);

  const refreshOrders = () => {
    setLoading(true);
    apiFetch("/orders")
      .then((data) => setOrders(data.orders || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    apiFetch("/orders")
      .then((data) => {
        if (active) setOrders(data.orders || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRetryPayment = async (order) => {
    setRetryingId(order.id);
    try {
      const ok = await loadRazorpayScript();
      if (!ok) throw new Error("Unable to load Razorpay");

      const paymentData = await apiFetch("/payments/create-order", {
        method: "POST",
        body: JSON.stringify({ orderId: order.id }),
      });

      if (paymentData.freeOrder) {
        refreshOrders();
        setRetryingId(null);
        return;
      }

      const user = JSON.parse(localStorage.getItem("user") || "{}");

      const rzp = new window.Razorpay({
        key: paymentData.key,
        amount: paymentData.amount,
        currency: paymentData.currency,
        name: "LearnSphere",
        description: `Retry Order #${order.id}`,
        order_id: paymentData.razorpayOrderId,
        prefill: { name: user.name || "", email: user.email || "" },
        theme: { color: "#4f46e5" },
        handler: async (response) => {
          try {
            await apiFetch("/payments/verify", {
              method: "POST",
              body: JSON.stringify({
                orderId: paymentData.orderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            refreshOrders();
          } catch (err) {
            alert(err.message);
          } finally {
            setRetryingId(null);
          }
        },
        modal: { ondismiss: () => setRetryingId(null) },
      });

      rzp.on("payment.failed", async (resp) => {
        const reason = resp.error?.description || "Retry failed";
        try {
          await apiFetch("/payments/mark-failed", {
            method: "POST",
            body: JSON.stringify({ orderId: order.id, reason }),
          });
        } catch {
          // Non-blocking audit log
        }
        refreshOrders();
        setRetryingId(null);
      });

      rzp.open();
    } catch (err) {
      alert(err.message);
      setRetryingId(null);
    }
  };

  const viewInvoice = async (orderId) => {
    try {
      const data = await apiFetch(`/orders/${orderId}/invoice`);
      setInvoice(data.invoice);
    } catch (err) {
      alert(err.message);
    }
  };

  const downloadInvoiceHtml = (inv) => {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${inv.invoiceNumber}</title>
    <style>body{font-family:Arial,sans-serif;padding:40px;color:#1e293b}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{border:1px solid #e2e8f0;padding:10px;text-align:left}.right{text-align:right}</style>
    </head><body>
    <h1>Tax Invoice — ${inv.invoiceNumber}</h1>
    <p><strong>${inv.seller.name}</strong> | GSTIN: ${inv.seller.gstin}<br>${inv.seller.address}</p>
    <hr/>
    <p><strong>Billed To:</strong> ${inv.customer.name} (${inv.customer.email})<br>
    <strong>Order ID:</strong> #${inv.orderId} | <strong>Date:</strong> ${new Date(inv.issuedAt).toLocaleString()}<br>
    <strong>Payment ID:</strong> ${inv.payment.razorpayPaymentId || "N/A"}</p>
    <table><thead><tr><th>Item</th><th>Type</th><th>Validity</th><th class="right">Amount (₹)</th></tr></thead>
    <tbody>${inv.items.map((i) => `<tr><td>${i.name}</td><td>${i.type}</td><td>${i.validityDays} days</td><td class="right">₹${i.amount.toFixed(2)}</td></tr>`).join("")}</tbody></table>
    <p class="right">Subtotal: ₹${inv.summary.subtotal.toFixed(2)}<br>
    Upgrade Credit: -₹${inv.summary.upgradeCredit.toFixed(2)}<br>
    Discount${inv.summary.couponCode ? ` (${inv.summary.couponCode})` : ""}: -₹${inv.summary.discount.toFixed(2)}<br>
    Taxable Amount: ₹${inv.summary.taxableAmount.toFixed(2)}<br>
    CGST (9%): ₹${inv.summary.cgst.toFixed(2)}<br>
    SGST (9%): ₹${inv.summary.sgst.toFixed(2)}<br>
    <strong>Total Paid: ₹${inv.summary.finalAmount.toFixed(2)}</strong></p>
    </body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${inv.invoiceNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="learning-page animate-fade-in">
      <div className="learning-header">
        <div>
          <span className="learning-eyebrow">BILLING & INVOICES</span>
          <h1>My Orders</h1>
          <p>View your order history, retry pending payments, and download GST invoices.</p>
        </div>
        <Link to="/catalogue" className="learning-browse-btn">
          Browse Passes
        </Link>
      </div>

      {loading && (
        <div className="learning-loading">
          <div className="learning-spinner" />
          <p>Loading your orders...</p>
        </div>
      )}

      {error && (
        <div className="learning-message learning-error">
          <span>!</span>
          <div>
            <strong>Unable to load orders</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="learning-empty">
          <div className="learning-empty-icon">🧾</div>
          <h3>No orders placed yet</h3>
          <p>Once you purchase a Chapter, Subject, or Class pass, your orders and GST invoices appear here.</p>
          <Link to="/catalogue" className="learning-empty-btn">
            Explore Catalogue →
          </Link>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="orders-list-stack">
          {orders.map((order) => {
            const status = order.status;
            const payStatus = order.payment?.status || "PENDING";
            const canRetry = status === "PENDING";

            return (
              <div className="order-history-card hover-lift" key={order.id}>
                <div className="order-card-top">
                  <div>
                    <span className="order-id-label">
                      Order #{order.id}
                      {order.invoiceNumber ? ` • ${order.invoiceNumber}` : ""}
                    </span>
                    <small className="order-date-text">
                      {new Date(order.createdAt).toLocaleString()}
                    </small>
                  </div>

                  <div className="order-badges">
                    <span className={`status-pill ${status.toLowerCase()}`}>
                      {status === "CONFIRMED" ? (
                        <CheckCircle2 size={13} />
                      ) : (
                        <Clock size={13} />
                      )}
                      {status}
                    </span>
                    <span className={`status-pill ${payStatus.toLowerCase()}`}>
                      {payStatus === "FAILED" && <AlertCircle size={13} />}
                      Payment: {payStatus}
                    </span>
                  </div>
                </div>

                <div className="order-items-mini">
                  {(order.items || []).map((item) => (
                    <div key={item.id} className="order-item-chip">
                      <span>{item.pass?.name || "Pass"}</span>
                      <strong>₹{Number(item.price).toFixed(2)}</strong>
                    </div>
                  ))}
                </div>

                <div className="order-card-footer">
                  <div className="order-amounts-mini">
                    <span>Subtotal: ₹{Number(order.totalAmount).toFixed(2)}</span>
                    {Number(order.upgradeCredit) > 0 && (
                      <span>Upgrade Credit: -₹{Number(order.upgradeCredit).toFixed(2)}</span>
                    )}
                    {Number(order.discount) > 0 && (
                      <span>Discount: -₹{Number(order.discount).toFixed(2)}</span>
                    )}
                    <span>GST (18%): ₹{Number(order.taxAmount).toFixed(2)}</span>
                    <strong>Total: ₹{Number(order.finalAmount).toFixed(2)}</strong>
                  </div>

                  <div className="order-action-btns">
                    {status === "CONFIRMED" && (
                      <button
                        className="invoice-btn"
                        onClick={() => viewInvoice(order.id)}
                      >
                        <ReceiptText size={15} /> View GST Invoice
                      </button>
                    )}

                    {canRetry && (
                      <button
                        className="retry-pay-btn"
                        disabled={retryingId === order.id}
                        onClick={() => handleRetryPayment(order)}
                      >
                        <RefreshCw size={15} />
                        {retryingId === order.id ? "Opening Razorpay..." : "Retry / Complete Payment"}
                      </button>
                    )}
                  </div>
                </div>

                {order.payment?.failureReason && status === "PENDING" && (
                  <p className="payment-failure-note">
                    Last attempt failed: {order.payment.failureReason}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* GST Invoice Modal */}
      {invoice && (
        <div className="modal-overlay" onClick={() => setInvoice(null)}>
          <div className="modal-card invoice-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge-owned">GST TAX INVOICE</span>
                <h3>{invoice.invoiceNumber}</h3>
              </div>
              <button className="modal-close" onClick={() => setInvoice(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="invoice-body">
              <div className="invoice-parties">
                <div>
                  <strong>Seller</strong>
                  <p>{invoice.seller.name}</p>
                  <small>GSTIN: {invoice.seller.gstin}</small>
                  <small>{invoice.seller.address}</small>
                </div>
                <div>
                  <strong>Billed To</strong>
                  <p>{invoice.customer.name}</p>
                  <small>{invoice.customer.email}</small>
                  <small>
                    Issued: {new Date(invoice.issuedAt).toLocaleString()}
                  </small>
                </div>
              </div>

              <table className="invoice-table">
                <thead>
                  <tr>
                    <th>Pass / Description</th>
                    <th>Type</th>
                    <th>Validity</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((it, idx) => (
                    <tr key={idx}>
                      <td>{it.name}</td>
                      <td>{it.type}</td>
                      <td>{it.validityDays} days</td>
                      <td>₹{it.amount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="invoice-totals">
                <div><span>Subtotal</span><strong>₹{invoice.summary.subtotal.toFixed(2)}</strong></div>
                {invoice.summary.upgradeCredit > 0 && (
                  <div><span>Upgrade Credit</span><strong>- ₹{invoice.summary.upgradeCredit.toFixed(2)}</strong></div>
                )}
                {invoice.summary.discount > 0 && (
                  <div>
                    <span>Coupon ({invoice.summary.couponCode})</span>
                    <strong>- ₹{invoice.summary.discount.toFixed(2)}</strong>
                  </div>
                )}
                <div><span>Taxable Value</span><strong>₹{invoice.summary.taxableAmount.toFixed(2)}</strong></div>
                <div><span>CGST (9%)</span><strong>₹{invoice.summary.cgst.toFixed(2)}</strong></div>
                <div><span>SGST (9%)</span><strong>₹{invoice.summary.sgst.toFixed(2)}</strong></div>
                <div className="invoice-grand-total">
                  <span>Grand Total Paid</span>
                  <strong>₹{invoice.summary.finalAmount.toFixed(2)}</strong>
                </div>
              </div>

              <p className="invoice-payment-ref">
                Razorpay Payment ID: {invoice.payment.razorpayPaymentId || "N/A"}
              </p>

              <div className="invoice-modal-actions">
                <button
                  className="secondary-button"
                  onClick={() => window.print()}
                >
                  <Printer size={16} /> Print / Save PDF
                </button>
                <button
                  className="primary-button"
                  onClick={() => downloadInvoiceHtml(invoice)}
                >
                  <Download size={16} /> Download Invoice
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
