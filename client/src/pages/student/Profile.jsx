import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../../services/api";

export default function Profile() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const [nameInput, setNameInput] = useState(user?.name || "");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    apiFetch("/auth/me")
      .then((data) => {
        const profile = data.user || data;
        setUser(profile);
        setNameInput(profile.name || "");
        localStorage.setItem("user", JSON.stringify(profile));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSaveName = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const data = await apiFetch("/auth/profile", {
        method: "PUT",
        body: JSON.stringify({ name: nameInput }),
      });
      setUser(data.user);
      localStorage.setItem("user", JSON.stringify(data.user));
      window.dispatchEvent(new Event("auth-change"));
      setSuccess("Profile name updated successfully!");
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const name = user?.name || "Student";
  const email = user?.email || "Not available";
  const role = user?.role || "STUDENT";
  const initial = name.charAt(0).toUpperCase();

  return (
    <div className="profile-page animate-fade-in">
      <div className="profile-header">
        <div>
          <span className="profile-eyebrow">YOUR ACCOUNT</span>
          <h1>My Profile</h1>
          <p>View and update your personal LearnSphere account details.</p>
        </div>
        <div className="profile-header-icon">👤</div>
      </div>

      <div className="profile-hero">
        <div className="profile-avatar">{initial}</div>
        <div className="profile-hero-info">
          <span className="profile-member-label">LEARNSPHERE MEMBER</span>
          <h2>{loading ? "Loading profile..." : name}</h2>
          <p>{email}</p>
          <span className="profile-role-badge">{role}</span>
        </div>
        <div className="profile-hero-actions">
          <button
            className="profile-edit-btn"
            onClick={() => setEditing((prev) => !prev)}
          >
            {editing ? "Cancel" : "Edit Name"}
          </button>
          <Link to="/orders" className="profile-orders-btn">
            My Orders & Invoices
          </Link>
        </div>
      </div>

      {success && <div className="profile-success">{success}</div>}
      {error && (
        <div className="profile-error">
          {error}. Please login again if your session has expired.
        </div>
      )}

      {editing && (
        <form className="profile-edit-form" onSubmit={handleSaveName}>
          <label htmlFor="profile-name">Update Full Name</label>
          <div className="profile-edit-row">
            <input
              id="profile-name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              minLength={2}
              required
            />
            <button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}

      <div className="profile-section-title">
        <h2>Personal Information</h2>
        <p>Your registered account details.</p>
      </div>

      <div className="profile-details-card">
        <div className="profile-detail-row">
          <div className="profile-detail-icon">👤</div>
          <div>
            <span>Full Name</span>
            <strong>{loading ? "Loading..." : name}</strong>
          </div>
        </div>

        <div className="profile-detail-row">
          <div className="profile-detail-icon">✉</div>
          <div>
            <span>Email Address</span>
            <strong>{loading ? "Loading..." : email}</strong>
          </div>
        </div>

        <div className="profile-detail-row">
          <div className="profile-detail-icon">🛡</div>
          <div>
            <span>Account Role</span>
            <strong>{loading ? "Loading..." : role}</strong>
          </div>
        </div>

        <div className="profile-detail-row">
          <div className="profile-detail-icon">✓</div>
          <div>
            <span>Account Status</span>
            <strong className="profile-active-status">Verified & Active</strong>
          </div>
        </div>
      </div>

      <div className="profile-note">
        <span>🔒</span>
        <div>
          <strong>Your account, your learning journey.</strong>
          <p>
            Need to update your password or preferences? Visit Settings from the
            sidebar anytime.
          </p>
        </div>
      </div>
    </div>
  );
}
