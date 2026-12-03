import { useEffect, useState } from "react";
import { useCart } from "../../context/CartContext";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  Smartphone,
  Wallet,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ReceiptText,
} from "lucide-react";
import { apiFetch, getAuthToken } from "../../services/api";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Checkout() {
  const navigate = useNavigate();
  const { cartItems, subtotal, clearCart, appliedCoupon } = useCart();

  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [loading, setLoading] = useState(false);
  const [pricing, setPricing] = useState(null);
  const [pendingOrder, setPendingOrder] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmedOrderId, setConfirmedOrderId] = useState(null);

  const passIdsKey = cartItems
    .map((item) => Number(item.passId || item.id))
    .join(",");

  useEffect(() => {
    if (!getAuthToken()) {
      navigate("/login");
      return;
    }

    const ids = passIdsKey ? passIdsKey.split(",").map(Number) : [];
    if (ids.length === 0) return;

    apiFetch("/orders/preview", {
      method: "POST",
      body: JSON.stringify({
        passIds: ids,
        couponCode: appliedCoupon || undefined,
      }),
    })
      .then((res) => setPricing(res.pricing))
      .catch((err) => setErrorMsg(err.message));
  }, [passIdsKey, appliedCoupon, navigate]);

  const launchRazorpayForOrder = async (order) => {
    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded) {
      throw new Error("Unable to load Razorpay Checkout. Check your connection.");
    }

    const paymentData = await apiFetch("/payments/create-order", {
      method: "POST",
      body: JSON.stringify({ orderId: order.id }),
    });

    if (paymentData.freeOrder) {
      clearCart();
      setConfirmedOrderId(order.id);
      setLoading(false);
      return;
    }

    const user = JSON.parse(localStorage.getItem("user") || "{}");

    const options = {
      key: paymentData.key,
      amount: paymentData.amount,
      currency: paymentData.currency,
      name: "LearnSphere",
      description: `Order #${order.id} — Study Passes`,
      order_id: paymentData.razorpayOrderId,
      prefill: {
        name: user.name || "",
        email: user.email || "",
      },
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

          clearCart();
          setConfirmedOrderId(order.id);
          setLoading(false);
        } catch (err) {
          setErrorMsg(err.message || "Payment verification failed.");
          setLoading(false);
        }
      },
      modal: {
        ondismiss: () => setLoading(false),
      },
    };

    const razorpay = new window.Razorpay(options);

    razorpay.on("payment.failed", async (response) => {
      const reason =
        response.error?.description || "Payment failed at Razorpay gateway.";
      setErrorMsg(reason);
      try {
        await apiFetch("/payments/mark-failed", {
          method: "POST",
          body: JSON.stringify({ orderId: order.id, reason }),
        });
      } catch {
        // Non-blocking audit call on failure
      }
      setLoading(false);
    });

    razorpay.open();
  };

  const handlePayment = async () => {
    if (loading) return;
    setErrorMsg("");

    if (!getAuthToken()) {
      navigate("/login");
      return;
    }

    if (!pendingOrder && !cartItems.length) {
      navigate("/cart");
      return;
    }

    setLoading(true);
    try {
      let order = pendingOrder;
      if (!order) {
        const orderData = await apiFetch("/orders", {
          method: "POST",
          body: JSON.stringify({
            passIds: cartItems.map((item) => Number(item.passId || item.id)),
            couponCode: appliedCoupon || undefined,
          }),
        });
        order = orderData.order;
        setPendingOrder(order);
      }

      await launchRazorpayForOrder(order);
    } catch (err) {
      setErrorMsg(err.message || "Unable to process payment.");
      setLoading(false);
    }
  };

  const fallbackGst = Number((subtotal * 0.18).toFixed(2));
  const summary = pricing
    ? {
        subtotal: pricing.totalAmount,
        upgradeCredit: pricing.upgradeCredit,
        discount: pricing.discount,
        gst: pricing.taxAmount,
        total: pricing.finalAmount,
      }
    : {
        subtotal,
        upgradeCredit: 0,
        discount: 0,
        gst: fallbackGst,
        total: Number((subtotal + fallbackGst).toFixed(2)),
      };

  if (confirmedOrderId) {
    return (
      <div className="checkout-page animate-fade-in">
        <div className="checkout-success-card">
          <div className="success-badge-circle">
            <CheckCircle2 size={40} />
          </div>
          <h1>Payment Confirmed!</h1>
          <p>
            Order #{confirmedOrderId} is confirmed and your study passes have been
            unlocked in My Learning & My Library.
          </p>
          <div className="checkout-success-actions">
            <Link to="/my-learning" className="primary-button">
              Go to My Learning
            </Link>
            <Link to="/orders" className="secondary-button">
              <ReceiptText size={17} /> View GST Invoice
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page animate-fade-in">
      <header className="checkout-header">
        <Link to="/dashboard" className="checkout-logo">
          LearnSphere
        </Link>
        <span>
          <ShieldCheck size={17} /> Secure Checkout
        </span>
      </header>

      <main className="checkout-container">
        <Link to="/cart" className="checkout-back">
          <ArrowLeft size={17} /> Back to Cart
        </Link>

        <h1>Checkout</h1>
        <p className="checkout-subtitle">
          Complete your purchase securely with Razorpay.
        </p>

        {errorMsg && (
          <div className="checkout-error-banner">
            <AlertTriangle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="checkout-grid">
          <section className="checkout-card">
            <h2>Payment Method</h2>

            <label
              className={`payment-option ${paymentMethod === "upi" ? "selected" : ""}`}
            >
              <input
                type="radio"
                checked={paymentMethod === "upi"}
                onChange={() => setPaymentMethod("upi")}
              />
              <Smartphone size={22} />
              <span>
                <strong>UPI</strong>
                <small>Google Pay, PhonePe, Paytm</small>
              </span>
            </label>

            <label
              className={`payment-option ${paymentMethod === "card" ? "selected" : ""}`}
            >
              <input
                type="radio"
                checked={paymentMethod === "card"}
                onChange={() => setPaymentMethod("card")}
              />
              <CreditCard size={22} />
              <span>
                <strong>Credit / Debit Card</strong>
                <small>Visa, Mastercard, RuPay</small>
              </span>
            </label>

            <label
              className={`payment-option ${
                paymentMethod === "netbanking" ? "selected" : ""
              }`}
            >
              <input
                type="radio"
                checked={paymentMethod === "netbanking"}
                onChange={() => setPaymentMethod("netbanking")}
              />
              <Wallet size={22} />
              <span>
                <strong>Net Banking</strong>
                <small>All major banks supported</small>
              </span>
            </label>

            <button
              className="checkout-pay-button"
              onClick={handlePayment}
              disabled={loading || (!pendingOrder && cartItems.length === 0)}
            >
              {loading ? (
                "Processing..."
              ) : pendingOrder ? (
                <>
                  <RefreshCw size={17} /> Retry Payment — ₹{summary.total.toFixed(2)}
                </>
              ) : (
                `Pay ₹${summary.total.toFixed(2)}`
              )}
            </button>

            <p className="checkout-secure">
              <ShieldCheck size={15} /> Server-verified paise total & HMAC signature check
            </p>
          </section>

          <aside className="checkout-card">
            <h2>Order Summary</h2>

            {cartItems.map((item) => (
              <div className="checkout-item" key={item.id}>
                <span>{item.name}</span>
                <strong>₹{Number(item.price).toFixed(2)}</strong>
              </div>
            ))}

            <div className="checkout-divider" />

            <div className="checkout-row">
              <span>Subtotal</span>
              <span>₹{summary.subtotal.toFixed(2)}</span>
            </div>

            {summary.upgradeCredit > 0 && (
              <div className="checkout-row discount">
                <span>Upgrade Credit</span>
                <span>- ₹{summary.upgradeCredit.toFixed(2)}</span>
              </div>
            )}

            {summary.discount > 0 && (
              <div className="checkout-row discount">
                <span>Coupon ({appliedCoupon})</span>
                <span>- ₹{summary.discount.toFixed(2)}</span>
              </div>
            )}

            <div className="checkout-row">
              <span>GST (18%)</span>
              <span>₹{summary.gst.toFixed(2)}</span>
            </div>

            <div className="checkout-divider" />

            <div className="checkout-total">
              <strong>Total Payable</strong>
              <strong>₹{summary.total.toFixed(2)}</strong>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
