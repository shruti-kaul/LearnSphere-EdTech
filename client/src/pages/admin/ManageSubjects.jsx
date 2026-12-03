import { useEffect, useState } from "react";
import { apiFetch } from "../../services/api";

export default function ManageSubjects() {
  const [boards, setBoards] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [boardName, setBoardName] = useState("");
  const [className, setClassName] = useState("");
  const [classBoardId, setClassBoardId] = useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Science");
  const [classId, setClassId] = useState("");
  const [editId, setEditId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadAll() {
    try {
      const [bData, cData, sData] = await Promise.all([
        apiFetch("/admin/boards"),
        apiFetch("/admin/classes"),
        apiFetch("/admin/subjects"),
      ]);
      setBoards(bData);
      setClasses(cData);
      setSubjects(sData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function createBoard(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const data = await apiFetch("/admin/boards", {
        method: "POST",
        body: JSON.stringify({ name: boardName }),
      });
      setMessage(data.message);
      setBoardName("");
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createClass(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const data = await apiFetch("/admin/classes", {
        method: "POST",
        body: JSON.stringify({ name: className, boardId: Number(classBoardId) }),
      });
      setMessage(data.message);
      setClassName("");
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSubjectSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const url = editId ? `/admin/subjects/${editId}` : "/admin/subjects";
      const data = await apiFetch(url, {
        method: editId ? "PUT" : "POST",
        body: JSON.stringify({
          name,
          description,
          category,
          classId: classId ? Number(classId) : null,
        }),
      });
      setMessage(data.message);
      setName("");
      setDescription("");
      setCategory("Science");
      setClassId("");
      setEditId(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(subject) {
    setEditId(subject.id);
    setName(subject.name);
    setDescription(subject.description || "");
    setCategory(subject.category || "Science");
    setClassId(subject.classId ? String(subject.classId) : "");
    setMessage("");
    setError("");
  }

  async function deleteSubject(id) {
    if (!window.confirm("Delete this subject and its chapters?")) return;
    try {
      const data = await apiFetch(`/admin/subjects/${id}`, { method: "DELETE" });
      setMessage(data.message);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="animate-fade-in">
      <h1 style={ui.title}>Manage Hierarchy & Subjects</h1>
      <p style={ui.subtitle}>Configure Boards → Classes → Subjects.</p>

      {message && <p style={ui.success}>{message}</p>}
      {error && <p style={ui.error}>{error}</p>}

      <div style={ui.twoCol}>
        <form onSubmit={createBoard} style={ui.form}>
          <h3>Add Board (e.g. CBSE, ICSE)</h3>
          <input
            style={ui.input}
            placeholder="Board name"
            value={boardName}
            onChange={(e) => setBoardName(e.target.value)}
            required
          />
          <button style={ui.button} type="submit">Add Board</button>
        </form>

        <form onSubmit={createClass} style={ui.form}>
          <h3>Add Class (e.g. Class 12)</h3>
          <select
            style={ui.input}
            value={classBoardId}
            onChange={(e) => setClassBoardId(e.target.value)}
            required
          >
            <option value="">Select Board</option>
            {boards.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <input
            style={ui.input}
            placeholder="Class name (e.g. Class 12)"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            required
          />
          <button style={ui.button} type="submit">Add Class</button>
        </form>
      </div>

      <form onSubmit={handleSubjectSubmit} style={ui.form}>
        <h3>{editId ? "Edit Subject" : "Add New Subject"}</h3>

        <select
          style={ui.input}
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
          required
        >
          <option value="">Select Board & Class</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.board?.name} — {c.name}
            </option>
          ))}
        </select>

        <input
          style={ui.input}
          placeholder="Subject name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <select
          style={ui.input}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="Science">Science</option>
          <option value="Technology">Technology</option>
          <option value="Humanities">Humanities</option>
          <option value="General">General</option>
        </select>

        <textarea
          style={ui.input}
          placeholder="Subject description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />

        <button style={ui.button} type="submit">
          {editId ? "Update Subject" : "Add Subject"}
        </button>

        {editId && (
          <button
            style={ui.cancel}
            type="button"
            onClick={() => {
              setEditId(null);
              setName("");
              setDescription("");
              setClassId("");
            }}
          >
            Cancel
          </button>
        )}
      </form>

      <div style={ui.panel}>
        <h3>All Subjects ({subjects.length})</h3>

        {loading ? (
          <p>Loading subjects...</p>
        ) : subjects.length === 0 ? (
          <p>No subjects added yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={ui.table}>
              <thead>
                <tr>
                  <th>Board / Class</th>
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Chapters</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((subject) => (
                  <tr key={subject.id}>
                    <td>
                      {subject.classLevel?.board?.name || "—"} /{" "}
                      {subject.classLevel?.name || "—"}
                    </td>
                    <td><strong>{subject.name}</strong></td>
                    <td>{subject.category || "Science"}</td>
                    <td>{subject.chapters?.length || 0}</td>
                    <td>
                      <button style={ui.small} onClick={() => startEdit(subject)}>
                        Edit
                      </button>
                      <button style={ui.delete} onClick={() => deleteSubject(subject.id)}>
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
  twoCol: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 18 },
  form: { background: "#fff", padding: 22, borderRadius: 15, marginBottom: 22 },
  input: { display: "block", width: "100%", boxSizing: "border-box", padding: 12, margin: "10px 0", border: "1px solid #e4e0ed", borderRadius: 9, font: "inherit" },
  button: { background: "#7653d6", color: "#fff", border: 0, padding: "11px 18px", borderRadius: 8, cursor: "pointer", fontWeight: 600 },
  cancel: { marginLeft: 10, padding: "11px 16px", border: "1px solid #ddd", borderRadius: 8, cursor: "pointer" },
  panel: { background: "#fff", padding: 22, borderRadius: 15 },
  table: { width: "100%", borderCollapse: "collapse", textAlign: "left" },
  small: { background: "#eee9fc", color: "#6845c0", border: 0, padding: "7px 11px", borderRadius: 6, cursor: "pointer", marginRight: 7 },
  delete: { background: "#fff0f0", color: "#c62828", border: 0, padding: "7px 11px", borderRadius: 6, cursor: "pointer" },
  success: { color: "#21834a", background: "#eefaf2", padding: 10, borderRadius: 8 },
  error: { color: "#c62828", background: "#fff0f0", padding: 10, borderRadius: 8 },
};
