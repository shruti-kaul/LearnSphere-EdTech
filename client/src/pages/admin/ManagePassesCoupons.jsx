import { useEffect, useState } from "react";
import { apiFetch } from "../../services/api";

export default function ManagePassesCoupons() {
  const [passes, setPasses] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);

  const [passForm, setPassForm] = useState({
    name: "",
    type: "CHAPTER",
    price: "",
    validityDays: "30",
    classId: "",
    subjectId: "",
    chapterId: "",
  });

  const [couponForm, setCouponForm] = useState({
    code: "",
    discountType: "PERCENTAGE",
    discountValue: "",
    maxDiscount: "",
    minOrderAmount: "",
    validDays: "30",
    usageLimit: "100",
  });

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function loadAll() {
    try {
      const [pData, cData, clData, sData, chData] = await Promise.all([
        apiFetch("/passes"),
        apiFetch("/admin/coupons"),
        apiFetch("/admin/classes"),
        apiFetch("/admin/subjects"),
        apiFetch("/admin/chapters"),
      ]);
      setPasses(pData.passes || []);
      setCoupons(cData || []);
      setClasses(clData || []);
      setSubjects(sData || []);
      setChapters(chData || []);
    } catch (e) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreatePass(e) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const payload = {
        name: passForm.name,
        type: passForm.type,
        price: Number(passForm.price),
        validityDays: Number(passForm.validityDays),
        classId:
          (passForm.type === "MONTHLY" || passForm.type === "ANNUAL") && passForm.classId
            ? Number(passForm.classId)
            : null,
        subjectId: passForm.type === "SUBJECT" ? Number(passForm.subjectId) : null,
        chapterId: passForm.type === "CHAPTER" ? Number(passForm.chapterId) : null,
      };
      const data = await apiFetch("/passes", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setMsg(data.message);
      setPassForm({
        name: "",
        type: "CHAPTER",
        price: "",
        validityDays: "30",
        classId: "",
        subjectId: "",
        chapterId: "",
      });
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function deletePass(id) {
    if (!window.confirm("Delete this pass?")) return;
    try {
      const data = await apiFetch(`/passes/${id}`, { method: "DELETE" });
      setMsg(data.message);
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function handleCreateCoupon(e) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const now = Date.now();
      const validFrom = new Date(now - 60000).toISOString();
      const validUntil = new Date(
        now + Number(couponForm.validDays || 30) * 86400000
      ).toISOString();

      const data = await apiFetch("/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: couponForm.code,
          discountType: couponForm.discountType,
          discountValue: Number(couponForm.discountValue),
          maxDiscount: couponForm.maxDiscount ? Number(couponForm.maxDiscount) : null,
          minOrderAmount: couponForm.minOrderAmount
            ? Number(couponForm.minOrderAmount)
            : null,
          validFrom,
          validUntil,
          usageLimit: couponForm.usageLimit ? Number(couponForm.usageLimit) : null,
        }),
      });
      setMsg(data.message);
      setCouponForm({
        code: "",
        discountType: "PERCENTAGE",
        discountValue: "",
        maxDiscount: "",
        minOrderAmount: "",
        validDays: "30",
        usageLimit: "100",
      });
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function toggleCoupon(c) {
    try {
      await apiFetch(`/admin/coupons/${c.id}`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !c.isActive }),
      });
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function deleteCoupon(id) {
    if (!window.confirm("Delete this coupon?")) return;
    try {
      await apiFetch(`/admin/coupons/${id}`, { method: "DELETE" });
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <div className="animate-fade-in">
      <h1 style={ui.title}>Manage Passes & Coupons</h1>
      <p style={ui.subtitle}>
        Create Chapter, Subject, Monthly, and Annual passes plus Percentage or Flat coupons.
      </p>

      {msg && <p style={ui.success}>{msg}</p>}
      {err && <p style={ui.error}>{err}</p>}

      <div style={ui.twoCol}>
        {/* Create Pass */}
        <form style={ui.form} onSubmit={handleCreatePass}>
          <h3>Create Study Pass</h3>

          <input
            style={ui.input}
            placeholder="Pass name (e.g. Class 12 Annual Pass)"
            value={passForm.name}
            onChange={(e) => setPassForm({ ...passForm, name: e.target.value })}
            required
          />

          <select
            style={ui.input}
            value={passForm.type}
            onChange={(e) => setPassForm({ ...passForm, type: e.target.value })}
          >
            <option value="CHAPTER">CHAPTER</option>
            <option value="SUBJECT">SUBJECT</option>
            <option value="MONTHLY">MONTHLY (Full Class)</option>
            <option value="ANNUAL">ANNUAL (Full Class)</option>
          </select>

          {passForm.type === "CHAPTER" && (
            <select
              style={ui.input}
              value={passForm.chapterId}
              onChange={(e) => setPassForm({ ...passForm, chapterId: e.target.value })}
              required
            >
              <option value="">Select Chapter</option>
              {chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.subject?.name} — {ch.name}
                </option>
              ))}
            </select>
          )}

          {passForm.type === "SUBJECT" && (
            <select
              style={ui.input}
              value={passForm.subjectId}
              onChange={(e) => setPassForm({ ...passForm, subjectId: e.target.value })}
              required
            >
              <option value="">Select Subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.classLevel?.board?.name} {s.classLevel?.name} — {s.name}
                </option>
              ))}
            </select>
          )}

          {(passForm.type === "MONTHLY" || passForm.type === "ANNUAL") && (
            <select
              style={ui.input}
              value={passForm.classId}
              onChange={(e) => setPassForm({ ...passForm, classId: e.target.value })}
            >
              <option value="">Global (All Classes)</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.board?.name} — {c.name}
                </option>
              ))}
            </select>
          )}

          <input
            style={ui.input}
            type="number"
            min="0"
            step="0.01"
            placeholder="Base Price (₹ before 18% GST)"
            value={passForm.price}
            onChange={(e) => setPassForm({ ...passForm, price: e.target.value })}
            required
          />

          <input
            style={ui.input}
            type="number"
            min="1"
            placeholder="Validity Days"
            value={passForm.validityDays}
            onChange={(e) => setPassForm({ ...passForm, validityDays: e.target.value })}
            required
          />

          <button style={ui.button} type="submit">Create Pass</button>
        </form>

        {/* Create Coupon */}
        <form style={ui.form} onSubmit={handleCreateCoupon}>
          <h3>Create Discount Coupon</h3>

          <input
            style={ui.input}
            placeholder="Coupon code (e.g. DIWALI20)"
            value={couponForm.code}
            onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
            required
          />

          <select
            style={ui.input}
            value={couponForm.discountType}
            onChange={(e) =>
              setCouponForm({ ...couponForm, discountType: e.target.value })
            }
          >
            <option value="PERCENTAGE">PERCENTAGE (%)</option>
            <option value="FLAT">FLAT (₹ off)</option>
          </select>

          <input
            style={ui.input}
            type="number"
            min="1"
            step="0.01"
            placeholder={
              couponForm.discountType === "PERCENTAGE"
                ? "Discount Percentage (1-100)"
                : "Flat Discount (₹)"
            }
            value={couponForm.discountValue}
            onChange={(e) =>
              setCouponForm({ ...couponForm, discountValue: e.target.value })
            }
            required
          />

          <input
            style={ui.input}
            type="number"
            min="0"
            placeholder="Max Discount Cap in ₹ (optional)"
            value={couponForm.maxDiscount}
            onChange={(e) =>
              setCouponForm({ ...couponForm, maxDiscount: e.target.value })
            }
          />

          <input
            style={ui.input}
            type="number"
            min="0"
            placeholder="Min Order Amount in ₹ (optional)"
            value={couponForm.minOrderAmount}
            onChange={(e) =>
              setCouponForm({ ...couponForm, minOrderAmount: e.target.value })
            }
          />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <input
              style={ui.input}
              type="number"
              min="1"
              placeholder="Valid Days"
              value={couponForm.validDays}
              onChange={(e) =>
                setCouponForm({ ...couponForm, validDays: e.target.value })
              }
            />
            <input
              style={ui.input}
              type="number"
              min="1"
              placeholder="Usage Limit"
              value={couponForm.usageLimit}
              onChange={(e) =>
                setCouponForm({ ...couponForm, usageLimit: e.target.value })
              }
            />
          </div>

          <button style={ui.button} type="submit">Create Coupon</button>
        </form>
      </div>

      {/* Passes Table */}
      <div style={ui.panel}>
        <h3>Active Passes ({passes.length})</h3>
        <div style={{ overflowX: "auto" }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Target</th>
                <th>Price (excl. GST)</th>
                <th>Validity</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {passes.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong></td>
                  <td><span style={ui.badge}>{p.type}</span></td>
                  <td>
                    {p.chapter?.name ||
                      p.subject?.name ||
                      (p.classLevel ? `${p.classLevel.board?.name} ${p.classLevel.name}` : "All Classes")}
                  </td>
                  <td>₹{Number(p.price).toFixed(2)}</td>
                  <td>{p.validityDays} days</td>
                  <td>
                    <button style={ui.delete} onClick={() => deletePass(p.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Coupons Table */}
      <div style={{ ...ui.panel, marginTop: 22 }}>
        <h3>All Coupons ({coupons.length})</h3>
        <div style={{ overflowX: "auto" }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Type</th>
                <th>Value</th>
                <th>Used / Limit</th>
                <th>Valid Until</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.code}</strong></td>
                  <td>{c.discountType}</td>
                  <td>
                    {c.discountType === "FLAT"
                      ? `₹${Number(c.discountValue)}`
                      : `${Number(c.discountValue)}%`}
                  </td>
                  <td>
                    {c.usedCount} / {c.usageLimit ?? "∞"}
                  </td>
                  <td>{new Date(c.validUntil).toLocaleDateString()}</td>
                  <td>
                    <button
                      style={c.isActive ? ui.small : ui.delete}
                      onClick={() => toggleCoupon(c)}
                    >
                      {c.isActive ? "Active" : "Inactive"}
                    </button>
                  </td>
                  <td>
                    <button style={ui.delete} onClick={() => deleteCoupon(c.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const ui = {
  title: { color: "#281d45", fontSize: 28 },
  subtitle: { color: "#777286", marginBottom: 22 },
  twoCol: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 18 },
  form: { background: "#fff", padding: 22, borderRadius: 15, marginBottom: 22 },
  input: { display: "block", width: "100%", boxSizing: "border-box", padding: 11, margin: "8px 0", border: "1px solid #e4e0ed", borderRadius: 9, font: "inherit" },
  button: { background: "#7653d6", color: "#fff", border: 0, padding: "11px 18px", borderRadius: 8, cursor: "pointer", fontWeight: 600, marginTop: 6 },
  panel: { background: "#fff", padding: 22, borderRadius: 15 },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 14 },
  badge: { background: "#eee9fc", color: "#6845c0", padding: "3px 9px", borderRadius: 999, fontSize: 11, fontWeight: 700 },
  small: { background: "#dcfce7", color: "#15803d", border: 0, padding: "6px 11px", borderRadius: 6, cursor: "pointer" },
  delete: { background: "#fff0f0", color: "#c62828", border: 0, padding: "6px 11px", borderRadius: 6, cursor: "pointer" },
  success: { color: "#21834a", background: "#eefaf2", padding: 10, borderRadius: 8 },
  error: { color: "#c62828", background: "#fff0f0", padding: 10, borderRadius: 8 },
};
