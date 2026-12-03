import { useCart } from "../../context/CartContext";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Trash2,
  Tag,
  ShieldCheck,
  ArrowRight,
  ChevronLeft,
  FileText,
  AlertCircle,
} from "lucide-react";
import { apiFetch, getAuthToken } from "../../services/api";

export default function Cart() {
  const {
    cartItems,
    removeFromCart,
    subtotal,
    appliedCoupon,
    setAppliedCoupon,
  } = useCart();

  const [couponInput, setCouponInput] = useState(appliedCoupon || "");
  const [preview, setPreview] = useState(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [couponError, setCouponError] = useState("");
  const [overlapError, setOverlapError] = useState("");
  const navigate = useNavigate();

  const passIds = cartItems.map((item) => Number(item.passId || item.id));
  const passIdsKey = passIds.join(",");

  const fetchPreview = async (codeToApply = appliedCoupon) => {
    const token = getAuthToken();
    if (!token || passIds.length === 0) {
      setPreview(null);
      setOverlapError("");
      return;
    }

    try {
      setOverlapError("");
      setCouponError("");
      const data = await apiFetch("/orders/preview", {
        method: "POST",
        body: JSON.stringify({
          passIds,
          couponCode: codeToApply || undefined,
        }),
      });
      setPreview(data.pricing);
      if (codeToApply && data.pricing?.appliedCouponCode) {
        setCouponMessage(
          `Coupon ${data.pricing.appliedCouponCode} applied (-₹${data.pricing.discount.toFixed(2)})`
        );
      }
    } catch (err) {
      if (codeToApply) {
        setCouponError(err.message);
        setCouponMessage("");
        setAppliedCoupon("");
        try {
          const fallback = await apiFetch("/orders/preview", {
            method: "POST",
            body: JSON.stringify({ passIds }),
          });
          setPreview(fallback.pricing);
        } catch (innerErr) {
          setOverlapError(innerErr.message);
          setPreview(null);
        }
      } else {
        setOverlapError(err.message);
        setPreview(null);
      }
    }
  };

  useEffect(() => {
    let active = true;
    const token = getAuthToken();
    const ids = passIdsKey ? passIdsKey.split(",").map(Number) : [];
    if (!token || ids.length === 0) return;

    apiFetch("/orders/preview", {
      method: "POST",
      body: JSON.stringify({
        passIds: ids,
        couponCode: appliedCoupon || undefined,
      }),
    })
      .then((data) => {
        if (!active) return;
        setPreview(data.pricing);
        setOverlapError("");
      })
      .catch((err) => {
        if (!active) return;
        setOverlapError(err.message);
        setPreview(null);
      });

    return () => {
      active = false;
    };
  }, [passIdsKey, appliedCoupon]);

  const removeItem = (id) => {
    removeFromCart(id);
    setCouponMessage("");
    setCouponError("");
    setOverlapError("");
  };

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon("");
      setCouponMessage("");
      setCouponError("");
      fetchPreview("");
      return;
    }
    if (!getAuthToken()) {
      setCouponError("Please login to validate and apply coupons.");
      return;
    }
    setAppliedCoupon(code);
    fetchPreview(code);
  };

  const removeCoupon = () => {
    setCouponInput("");
    setAppliedCoupon("");
    setCouponMessage("");
    setCouponError("");
    fetchPreview("");
  };

  // Fallback calculation when user is guest (consistent with backend: base + 18% GST)
  const fallbackTaxable = subtotal;
  const fallbackGst = Number((fallbackTaxable * 0.18).toFixed(2));
  const fallbackFinal = Number((fallbackTaxable + fallbackGst).toFixed(2));

  const displaySubtotal = preview ? preview.totalAmount : subtotal;
  const displayUpgradeCredit = preview ? preview.upgradeCredit : 0;
  const displayDiscount = preview ? preview.discount : 0;
  const displayTaxable = preview
    ? Number((preview.taxablePaise / 100).toFixed(2))
    : fallbackTaxable;
  const displayGst = preview ? preview.taxAmount : fallbackGst;
  const displayTotal = preview ? preview.finalAmount : fallbackFinal;

  return (
    <div className="cart-page animate-fade-in">
      <main className="cart-container">
        <div className="cart-breadcrumb">
          <Link to="/catalogue">
            <ChevronLeft size={16} /> Continue Shopping
          </Link>
        </div>

        <div className="cart-heading">
          <div>
            <span className="cart-eyebrow">YOUR LEARNING COLLECTION</span>
            <h1>Shopping Cart</h1>
            <p>Review your selected study passes before secure checkout.</p>
          </div>
          <div className="cart-count">
            <ShoppingCart size={19} /> {cartItems.length} Items
          </div>
        </div>

        {cartItems.length === 0 ? (
          <div className="empty-cart">
            <ShoppingCart size={45} />
            <h2>Your cart is empty</h2>
            <p>Explore our study passes and add something to your cart.</p>
            <Link to="/catalogue">
              Explore Catalogue <ArrowRight size={17} />
            </Link>
          </div>
        ) : (
          <div className="cart-layout">
            <section className="cart-items-section">
              <div className="cart-list-heading">
                <h2>Selected Study Passes</h2>
                <span>{cartItems.length} items</span>
              </div>

              {overlapError && (
                <div className="cart-overlap-alert">
                  <AlertCircle size={18} />
                  <span>{overlapError}</span>
                </div>
              )}

              {cartItems.map((item) => (
                <article className="cart-item hover-lift" key={item.id}>
                  <div className="cart-item-icon">
                    <FileText size={25} />
                  </div>

                  <div className="cart-item-info">
                    <span>{item.type}</span>
                    <h3>{item.name}</h3>
                    <p>{item.subject}</p>
                  </div>

                  <strong className="cart-item-price">₹{Number(item.price).toFixed(2)}</strong>

                  <button
                    className="cart-remove"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 size={18} />
                  </button>
                </article>
              ))}

              <div className="cart-secure-note">
                <ShieldCheck size={20} />
                <div>
                  <strong>Smart Pricing & Instant Unlock</strong>
                  <p>
                    Upgrade credits, coupon validation, and 18% GST are verified
                    by the server in paise before payment.
                  </p>
                </div>
              </div>
            </section>

            <aside className="cart-summary">
              <h2>Order Summary</h2>

              <div className="coupon-box">
                <label>Have a coupon code? (Try LEARN10 or FLAT50)</label>
                <div className="coupon-input">
                  <Tag size={18} />
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter coupon code"
                  />
                  {appliedCoupon ? (
                    <button type="button" onClick={removeCoupon}>
                      Remove
                    </button>
                  ) : (
                    <button type="button" onClick={applyCoupon}>
                      Apply
                    </button>
                  )}
                </div>
                {couponMessage && <p className="coupon-success">{couponMessage}</p>}
                {couponError && <p className="coupon-error">{couponError}</p>}
              </div>

              <div className="summary-line">
                <span>Subtotal (Base Price)</span>
                <strong>₹{displaySubtotal.toFixed(2)}</strong>
              </div>

              {displayUpgradeCredit > 0 && (
                <div className="summary-line discount-line">
                  <span>Upgrade Credit (Owned Chapters)</span>
                  <strong>- ₹{displayUpgradeCredit.toFixed(2)}</strong>
                </div>
              )}

              {displayDiscount > 0 && (
                <div className="summary-line discount-line">
                  <span>Coupon Discount</span>
                  <strong>- ₹{displayDiscount.toFixed(2)}</strong>
                </div>
              )}

              <div className="summary-line">
                <span>Taxable Value</span>
                <strong>₹{displayTaxable.toFixed(2)}</strong>
              </div>

              <div className="summary-line">
                <span>GST (18% = 9% CGST + 9% SGST)</span>
                <strong>₹{displayGst.toFixed(2)}</strong>
              </div>

              <div className="summary-total">
                <span>Total Payable</span>
                <strong>₹{displayTotal.toFixed(2)}</strong>
              </div>

              <button
                className="checkout-button"
                disabled={Boolean(overlapError)}
                onClick={() => navigate("/checkout")}
              >
                Proceed to Checkout <ArrowRight size={18} />
              </button>

              <p className="cart-payment-note">
                <ShieldCheck size={15} /> Secure payment powered by Razorpay
              </p>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
