import { useEffect, useState } from "react";
import { apiFetch, fetchAuthorizedPdfUrl } from "../../services/api";

export default function ManageMaterials() {
  const [materials, setMaterials] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [form, setForm] = useState({
    title: "",
    description: "",
    pdfUrl: "",
    chapterId: "",
  });
  const [pdfFile, setPdfFile] = useState(null);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadData() {
    try {
      const [materialData, chapterData] = await Promise.all([
        apiFetch("/admin/materials"),
        apiFetch("/admin/chapters"),
      ]);
      setMaterials(materialData);
      setChapters(chapterData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateField(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function resetForm() {
    setForm({ title: "", description: "", pdfUrl: "", chapterId: "" });
    setPdfFile(null);
    setEditId(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      const url = editId ? `/admin/materials/${editId}` : "/admin/materials";
      const method = editId ? "PUT" : "POST";

      let body;
      if (pdfFile) {
        const fd = new FormData();
        fd.append("title", form.title);
        fd.append("description", form.description);
        fd.append("chapterId", form.chapterId);
        fd.append("pdfFile", pdfFile);
        body = fd;
      } else {
        body = JSON.stringify({
          ...form,
          chapterId: Number(form.chapterId),
        });
      }

      const data = await apiFetch(url, { method, body });
      setMessage(data.message);
      resetForm();
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteMaterial(id) {
    if (!window.confirm("Delete this study material?")) return;
    try {
      const data = await apiFetch(`/admin/materials/${id}`, { method: "DELETE" });
      setMessage(data.message);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function previewPdf(id) {
    try {
      const res = await fetchAuthorizedPdfUrl(id);
      window.open(res.url, "_blank", "noopener");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="animate-fade-in">
      <h1 style={ui.title}>Manage Study Materials</h1>
      <p style={ui.subtitle}>
        Upload protected PDF files directly or attach a PDF URL to any chapter.
      </p>

      <form style={ui.form} onSubmit={handleSubmit}>
        <h3>{editId ? "Edit Material" : "Add New Material"}</h3>

        <input
          style={ui.input}
          name="title"
          placeholder="Material title"
          value={form.title}
          onChange={updateField}
          required
        />

        <textarea
          style={ui.input}
          name="description"
          placeholder="Description"
          rows={3}
          value={form.description}
          onChange={updateField}
        />

        <label style={{ fontSize: 13, fontWeight: 600, color: "#475569" }}>
          Upload Protected PDF File (stored securely on server)
        </label>
        <input
          style={ui.input}
          type="file"
          accept=".pdf,application/pdf"
          onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
        />

        <label style={{ fontSize: 13, fontWeight: 600, color: "#475569" }}>
          Or External PDF URL (optional if file uploaded)
        </label>
        <input
          style={ui.input}
          name="pdfUrl"
          type="url"
          placeholder="https://example.com/notes.pdf"
          value={form.pdfUrl}
          onChange={updateField}
          required={!pdfFile && !editId}
        />

        <select
          style={ui.input}
          name="chapterId"
          value={form.chapterId}
          onChange={updateField}
          required
        >
          <option value="">Select chapter</option>
          {chapters.map((chapter) => (
            <option key={chapter.id} value={chapter.id}>
              {chapter.subject?.name} — {chapter.name}
            </option>
          ))}
        </select>

        <button style={ui.button} type="submit" disabled={!chapters.length}>
          {editId ? "Update Material" : "Add Material"}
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
        <h3>All Materials ({materials.length})</h3>

        {loading ? (
          <p>Loading materials...</p>
        ) : materials.length === 0 ? (
          <p>No study materials added yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Subject / Chapter</th>
                  <th>Storage</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {materials.map((material) => (
                  <tr key={material.id}>
                    <td><strong>{material.title}</strong></td>
                    <td>
                      {material.chapter?.subject?.name || "—"} /{" "}
                      {material.chapter?.name || "—"}
                    </td>
                    <td>
                      <button
                        type="button"
                        style={ui.small}
                        onClick={() => previewPdf(material.id)}
                      >
                        {material.filePath ? "Protected Local PDF" : "Open PDF"}
                      </button>
                    </td>
                    <td>
                      <button
                        style={ui.small}
                        onClick={() => {
                          setEditId(material.id);
                          setForm({
                            title: material.title,
                            description: material.description || "",
                            pdfUrl: material.filePath ? "" : material.pdfUrl,
                            chapterId: String(material.chapterId),
                          });
                        }}
                      >
                        Edit
                      </button>
                      <button style={ui.delete} onClick={() => deleteMaterial(material.id)}>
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
  input: { display: "block", width: "100%", boxSizing: "border-box", padding: 12, margin: "8px 0 14px", border: "1px solid #e4e0ed", borderRadius: 9, font: "inherit" },
  button: { background: "#7653d6", color: "#fff", border: 0, padding: "11px 18px", borderRadius: 8, cursor: "pointer", fontWeight: 600 },
  cancel: { marginLeft: 10, padding: "11px 16px", border: "1px solid #ddd", borderRadius: 8, cursor: "pointer" },
  panel: { background: "#fff", padding: 22, borderRadius: 15 },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left" },
  small: { background: "#eee9fc", color: "#6845c0", border: 0, padding: "7px 11px", borderRadius: 6, cursor: "pointer", marginRight: 7 },
  delete: { background: "#fff0f0", color: "#c62828", border: 0, padding: "7px 11px", borderRadius: 6, cursor: "pointer" },
  success: { color: "#21834a" },
  error: { color: "#c62828" },
};
