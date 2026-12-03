import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../../services/api";

export default function Settings() {
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdError, setPwdError] = useState("");

  const [emailAlerts, setEmailAlerts] = useState(
    () => localStorage.getItem("ls-email-alerts") !== "false"
  );

  const toggleAlerts = () => {
    const next = !emailAlerts;
    setEmailAlerts(next);
    localStorage.setItem("ls-email-alerts", String(next));
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdMsg("");
    setPwdError("");

    if (newPassword !== confirmPassword) {
      setPwdError("New passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const data = await apiFetch("/auth/password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPwdMsg(data.message || "Password updated!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPwdError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("learnsphere-cart");
    window.dispatchEvent(new Event("auth-change"));
    navigate("/login");
  };

  return (
    <div className="settings-page animate-fade-in">
      <div className="settings-header">
        <div>
          <span className="settings-eyebrow">PREFERENCES & SECURITY</span>
          <h1>Settings</h1>
          <p>Update your password, study preferences, and account access.</p>
        </div>
        <div className="settings-header-icon">⚙</div>
      </div>

      <div className="settings-hero">
        <div>
          <span className="settings-hero-tag">ACCOUNT MANAGEMENT</span>
          <h2>Your account, your control.</h2>
          <p>
            Manage your LearnSphere security credentials and notification
            preferences in one place.
          </p>
        </div>
        <div className="settings-hero-art">⚙️</div>
      </div>

      <div className="settings-section-title">
        <h2>Change Password</h2>
        <p>Keep your account secure with a strong password.</p>
      </div>

      <form className="settings-password-card" onSubmit={handlePasswordChange}>
        <div className="settings-pwd-grid">
          <div>
            <label>Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <label>New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>
          <div>
            <label>Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>
        </div>
        {pwdMsg && <p className="profile-success">{pwdMsg}</p>}
        {pwdError && <p className="profile-error">{pwdError}</p>}
        <button type="submit" className="settings-save-pwd-btn" disabled={saving}>
          {saving ? "Updating..." : "Update Password"}
        </button>
      </form>

      <div className="settings-section-title">
        <h2>Account Shortcuts & Preferences</h2>
        <p>Quick access to your profile, orders, and study reminders.</p>
      </div>

      <div className="settings-card">
        <div className="settings-item">
          <div className="settings-item-icon purple">👤</div>
          <div className="settings-item-content">
            <strong>Profile Information</strong>
            <p>View or update your registered name and account details.</p>
          </div>
          <button
            className="settings-action-btn"
            onClick={() => navigate("/profile")}
          >
            View Profile →
          </button>
        </div>

        <div className="settings-item">
          <div className="settings-item-icon blue">🔔</div>
          <div className="settings-item-content">
            <strong>Pass Expiry & Study Reminders</strong>
            <p>Show expiry countdown reminders in your dashboard.</p>
          </div>
          <button
            type="button"
            className={`settings-toggle-pill ${emailAlerts ? "on" : ""}`}
            onClick={toggleAlerts}
          >
            {emailAlerts ? "Enabled ✓" : "Disabled"}
          </button>
        </div>

        <div className="settings-item">
          <div className="settings-item-icon orange">🧾</div>
          <div className="settings-item-content">
            <strong>Orders & GST Invoices</strong>
            <p>View past purchases and download tax invoices.</p>
          </div>
          <button
            className="settings-action-btn"
            onClick={() => navigate("/orders")}
          >
            My Orders →
          </button>
        </div>
      </div>

      <div className="settings-logout-card">
        <div className="settings-logout-icon">↪</div>
        <div className="settings-logout-content">
          <h3>Sign out of LearnSphere</h3>
          <p>
            You will be logged out of your current account on this device.
          </p>
        </div>
        <button className="settings-logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </div>
  );
}
