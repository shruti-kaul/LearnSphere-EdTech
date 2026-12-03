import { useEffect, useState } from "react";
import { apiFetch } from "../../services/api";

export default function ManageEntitlements() {
  const [entitlements, setEntitlements] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);

  const [form, setForm] = useState({
    userId: "",
    scope: "SUBJECT",
    classId: "",
    subjectId: "",
    chapterId: "",
    validityDays: "30",
    reason: "",
  });

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function loadAll() {
    try {
      const [entRes, logRes, userRes, clRes, subRes, chRes] = await Promise.all([
        apiFetch("/admin/entitlements"),
        apiFetch("/admin/audit-logs"),
        apiFetch("/admin/users"),
        apiFetch("/admin/classes"),
        apiFetch("/admin/subjects"),
        apiFetch("/admin/chapters"),
      ]);
      setEntitlements(entRes.entitlements || []);
      setAuditLogs(logRes.logs || []);
      setUsers((userRes.users || []).filter((u) => u.role === "STUDENT"));
      setClasses(clRes || []);
      setSubjects(subRes || []);
      setChapters(chRes || []);
    } catch (e) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleGrant(e) {
    e.preventDefault();
    setMsg("");
    setErr("");
    try {
      const payload = {
        userId: Number(form.userId),
        validityDays: Number(form.validityDays),
        reason: form.reason,
        classId: form.scope === "CLASS" && form.classId ? Number(form.classId) : null,
        subjectId: form.scope === "SUBJECT" ? Number(form.subjectId) : null,
        chapterId: form.scope === "CHAPTER" ? Number(form.chapterId) : null,
      };
      const data = await apiFetch("/admin/entitlements/grant", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setMsg(data.message);
      setForm({
        userId: "",
        scope: "SUBJECT",
        classId: "",
        subjectId: "",
        chapterId: "",
        validityDays: "30",
        reason: "",
      });
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function handleRevoke(entId) {
    const reason = window.prompt("Enter reason for revoking this entitlement:");
    if (!reason || !reason.trim()) return;
    setMsg("");
    setErr("");
    try {
      const data = await apiFetch(`/admin/entitlements/${entId}/revoke`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setMsg(data.message);
      await loadAll();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <div className="animate-fade-in">
      <h1 style={ui.title}>Entitlements & Audit Logs</h1>
      <p style={ui.subtitle}>
        Manually grant or revoke student access with mandatory reasons and full audit tracking.
      </p>

      {msg && <p style={ui.success}>{msg}</p>}
      {err && <p style={ui.error}>{err}</p>}

      <form style={ui.form} onSubmit={handleGrant}>
        <h3>Manual Entitlement Grant</h3>

        <select
          style={ui.input}
          value={form.userId}
          onChange={(e) => setForm({ ...form, userId: e.target.value })}
          required
        >
          <option value="">Select Student</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.email})
            </option>
          ))}
        </select>

        <select
          style={ui.input}
          value={form.scope}
          onChange={(e) => setForm({ ...form, scope: e.target.value })}
        >
          <option value="CHAPTER">Single Chapter</option>
          <option value="SUBJECT">Full Subject</option>
          <option value="CLASS">Full Class (or Global)</option>
        </select>

        {form.scope === "CHAPTER" && (
          <select
            style={ui.input}
            value={form.chapterId}
            onChange={(e) => setForm({ ...form, chapterId: e.target.value })}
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

        {form.scope === "SUBJECT" && (
          <select
            style={ui.input}
            value={form.subjectId}
            onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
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

        {form.scope === "CLASS" && (
          <select
            style={ui.input}
            value={form.classId}
            onChange={(e) => setForm({ ...form, classId: e.target.value })}
          >
            <option value="">Global All-Access</option>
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
          min="1"
          placeholder="Validity Days"
          value={form.validityDays}
          onChange={(e) => setForm({ ...form, validityDays: e.target.value })}
          required
        />

        <input
          style={ui.input}
          placeholder="Reason for manual grant (required for audit log)"
          value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })}
          required
        />

        <button style={ui.button} type="submit">
          Grant / Extend Access
        </button>
      </form>

      <div style={ui.panel}>
        <h3>All Entitlements ({entitlements.length})</h3>
        <div style={{ overflowX: "auto" }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th>Student</th>
                <th>Scope</th>
                <th>Source</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {entitlements.map((e) => (
                <tr key={e.id}>
                  <td>
                    <strong>{e.user?.name}</strong>
                    <br />
                    <small>{e.user?.email}</small>
                  </td>
                  <td>
                    {e.chapter
                      ? `Chapter: ${e.chapter.name}`
                      : e.subject
                      ? `Subject: ${e.subject.name}`
                      : e.classLevel
                      ? `Class: ${e.classLevel.board?.name} ${e.classLevel.name}`
                      : "All-Access"}
                  </td>
                  <td>
                    {e.source}
                    {e.grantReason && (
                      <>
                        <br />
                        <small>{e.grantReason}</small>
                      </>
                    )}
                  </td>
                  <td>{new Date(e.endDate).toLocaleDateString()}</td>
                  <td>
                    <span style={e.isActive ? ui.activeBadge : ui.revokedBadge}>
                      {e.isActive ? "Active" : "Revoked"}
                    </span>
                    {e.revokeReason && (
                      <>
                        <br />
                        <small>{e.revokeReason}</small>
                      </>
                    )}
                  </td>
                  <td>
                    {e.isActive ? (
                      <button style={ui.delete} onClick={() => handleRevoke(e.id)}>
                        Revoke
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
      </div>

      <div style={{ ...ui.panel, marginTop: 22 }}>
        <h3>Audit Logs ({auditLogs.length})</h3>
        <div style={{ overflowX: "auto" }}>
          <table style={ui.table}>
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>Reason / Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.createdAt).toLocaleString()}</td>
                  <td><span style={ui.badge}>{log.action}</span></td>
                  <td>{log.actor ? `${log.actor.name} (${log.actor.role})` : "System / Webhook"}</td>
                  <td>{log.targetType} #{log.targetId ?? "—"}</td>
                  <td>{log.reason || (log.metadata ? JSON.stringify(log.metadata) : "—")}</td>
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
  form: { background: "#fff", padding: 22, borderRadius: 15, marginBottom: 22, maxWidth: 650 },
  input: { display: "block", width: "100%", boxSizing: "border-box", padding: 11, margin: "8px 0", border: "1px solid #e4e0ed", borderRadius: 9, font: "inherit" },
  button: { background: "#7653d6", color: "#fff", border: 0, padding: "11px 18px", borderRadius: 8, cursor: "pointer", fontWeight: 600, marginTop: 6 },
  panel: { background: "#fff", padding: 22, borderRadius: 15 },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: 13 },
  badge: { background: "#eee9fc", color: "#6845c0", padding: "3px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700 },
  activeBadge: { background: "#dcfce7", color: "#15803d", padding: "3px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700 },
  revokedBadge: { background: "#fee2e2", color: "#b91c1c", padding: "3px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700 },
  delete: { background: "#fff0f0", color: "#c62828", border: 0, padding: "6px 11px", borderRadius: 6, cursor: "pointer" },
  success: { color: "#21834a", background: "#eefaf2", padding: 10, borderRadius: 8 },
  error: { color: "#c62828", background: "#fff0f0", padding: 10, borderRadius: 8 },
};
