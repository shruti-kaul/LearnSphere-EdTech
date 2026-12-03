import { useEffect, useState } from "react";
import { apiFetch } from "../../services/api";

export default function ManageChapters() {
  const [chapters, setChapters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [name, setName] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [isFreeSample, setIsFreeSample] = useState(false);
  const [orderIndex, setOrderIndex] = useState(1);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadData() {
    try {
      const [chapterData, subjectData] = await Promise.all([
        apiFetch("/admin/chapters"),
        apiFetch("/admin/subjects"),
      ]);
      setChapters(chapterData);
      setSubjects(subjectData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      const url = editId ? `/admin/chapters/${editId}` : "/admin/chapters";
      const data = await apiFetch(url, {
        method: editId ? "PUT" : "POST",
        body: JSON.stringify({
          name,
          subjectId: Number(subjectId),
          isFreeSample,
          orderIndex: Number(orderIndex),
        }),
      });

      setMessage(data.message);
      resetForm();
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  function resetForm() {
    setName("");
    setSubjectId("");
    setIsFreeSample(false);
    setOrderIndex(1);
    setEditId(null);
  }

  async function toggleSample(chapter) {
    try {
      await apiFetch(`/admin/chapters/${chapter.id}`, {
        method: "PUT",
        body: JSON.stringify({ isFreeSample: !chapter.isFreeSample }),
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteChapter(id) {
    if (!window.confirm("Delete this chapter?")) return;
    try {
      const data = await apiFetch(`/admin/chapters/${id}`, { method: "DELETE" });
      setMessage(data.message);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="animate-fade-in">
      <h1 style={ui.title}>Manage Chapters</h1>
      <p style={ui.subtitle}>
        Organize chapters under subjects and mark Free Sample previews.
      </p>

      <form style={ui.form} onSubmit={handleSubmit}>
        <h3>{editId ? "Edit Chapter" : "Add New Chapter"}</h3>

        <select
          style={ui.input}
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          required
        >
          <option value="">Select subject</option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.classLevel?.board?.name ? `${subject.classLevel.board.name} ` : ""}
              {subject.classLevel?.name ? `${subject.classLevel.name} — ` : ""}
              {subject.name}
            </option>
          ))}
        </select>

        <input
          style={ui.input}
          placeholder="Chapter name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <input
          style={ui.input}
          type="number"
          min={0}
          placeholder="Order Index"
          value={orderIndex}
          onChange={(e) => setOrderIndex(e.target.value)}
        />

        <label style={ui.checkRow}>
          <input
            type="checkbox"
            checked={isFreeSample}
            onChange={(e) => setIsFreeSample(e.target.checked)}
          />
          <span>Mark as Free Sample Chapter (public preview without pass)</span>
        </label>

        <button style={ui.button} type="submit" disabled={!subjects.length}>
          {editId ? "Update Chapter" : "Add Chapter"}
        </button>

        {editId && (
          <button style={ui.cancel} type="button" onClick={resetForm}>
            Cancel
          </button>
        )}
      </form>

      {message && <p style={ui.success}>{message}</p>}
      {error && <p style={ui.error}>{error}</p>}

      <div style={ui.panel}>
        <h3>All Chapters ({chapters.length})</h3>

        {loading ? (
          <p>Loading chapters...</p>
        ) : chapters.length === 0 ? (
          <p>No chapters added yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th>Chapter</th>
                  <th>Subject / Class</th>
                  <th>Free Sample</th>
                  <th>Materials</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {chapters.map((chapter) => (
                  <tr key={chapter.id}>
                    <td><strong>{chapter.name}</strong></td>
                    <td>
                      {chapter.subject?.name || "—"} (
                      {chapter.subject?.classLevel?.board?.name || ""}{" "}
                      {chapter.subject?.classLevel?.name || ""})
                    </td>
                    <td>
                      <button
                        type="button"
                        style={chapter.isFreeSample ? ui.sampleOn : ui.sampleOff}
                        onClick={() => toggleSample(chapter)}
                      >
                        {chapter.isFreeSample ? "Free Sample ✓" : "Locked"}
                      </button>
                    </td>
                    <td>{chapter.studyMaterials?.length || 0}</td>
                    <td>
                      <button
                        style={ui.small}
                        onClick={() => {
                          setEditId(chapter.id);
                          setName(chapter.name);
                          setSubjectId(String(chapter.subjectId));
                          setIsFreeSample(Boolean(chapter.isFreeSample));
                          setOrderIndex(chapter.orderIndex || 0);
                        }}
                      >
                        Edit
                      </button>
                      <button style={ui.delete} onClick={() => deleteChapter(chapter.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const ui = {
  title: { color: "#281d45", fontSize: 28 },
  subtitle: { color: "#777286", marginBottom: 22 },
  form: { background: "#fff", padding: 22, borderRadius: 15, marginBottom: 22, maxWidth: 650 },
  input: { display: "block", width: "100%", boxSizing: "border-box", padding: 12, margin: "10px 0", border: "1px solid #e4e0ed", borderRadius: 9, font: "inherit" },
  checkRow: { display: "flex", alignItems: "center", gap: 9, margin: "10px 0 16px", fontSize: 14, color: "#334155" },
  button: { background: "#7653d6", color: "#fff", border: 0, padding: "11px 18px", borderRadius: 8, cursor: "pointer", fontWeight: 600 },
  cancel: { marginLeft: 10, padding: "11px 16px", border: "1px solid #ddd", borderRadius: 8, cursor: "pointer" },
  panel: { background: "#fff", padding: 22, borderRadius: 15 },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left" },
  small: { background: "#eee9fc", color: "#6845c0", border: 0, padding: "7px 11px", borderRadius: 6, cursor: "pointer", marginRight: 7 },
  delete: { background: "#fff0f0", color: "#c62828", border: 0, padding: "7px 11px", borderRadius: 6, cursor: "pointer" },
  sampleOn: { background: "#dcfce7", color: "#15803d", border: 0, padding: "5px 10px", borderRadius: 999, cursor: "pointer", fontWeight: 700, fontSize: 12 },
  sampleOff: { background: "#f1f5f9", color: "#475569", border: 0, padding: "5px 10px", borderRadius: 999, cursor: "pointer", fontSize: 12 },
  success: { color: "#21834a" },
  error: { color: "#c62828" },
};
