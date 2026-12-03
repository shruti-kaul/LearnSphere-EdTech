import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, Eye, X, Search } from "lucide-react";
import { apiFetch, fetchAuthorizedPdfUrl } from "../../services/api";

export default function MyLibrary() {
  const [materials, setMaterials] = useState([]);
  const [completedIds, setCompletedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [pdfPreview, setPdfPreview] = useState(null);

  useEffect(() => {
    apiFetch("/learning")
      .then((data) => {
        const all = (data.chapters || []).flatMap((chapter) =>
          (chapter.studyMaterials || []).map((material) => ({
            ...material,
            chapterName: chapter.name,
            subjectName: chapter.subject?.name || "Course",
          }))
        );
        setMaterials(all);
        setCompletedIds(new Set(data.completedMaterialIds || []));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const subjectNames = useMemo(
    () => Array.from(new Set(materials.map((m) => m.subjectName))),
    [materials]
  );

  const filteredMaterials = useMemo(() => {
    const query = search.trim().toLowerCase();
    return materials.filter((item) => {
      if (subjectFilter !== "All" && item.subjectName !== subjectFilter) {
        return false;
      }
      if (!query) return true;
      return [
        item.title,
        item.description,
        item.chapterName,
        item.subjectName,
      ].some((value) => value?.toLowerCase().includes(query));
    });
  }, [materials, search, subjectFilter]);

  const handleOpenPdf = async (material) => {
    try {
      const result = await fetchAuthorizedPdfUrl(material.id);
      setPdfPreview(result);
    } catch (err) {
      alert(err.message);
    }
  };

  const toggleCompleted = async (materialId) => {
    try {
      const nextState = !completedIds.has(materialId);
      await apiFetch(`/learning/progress/${materialId}`, {
        method: "POST",
        body: JSON.stringify({ completed: nextState }),
      });
      setCompletedIds((prev) => {
        const copy = new Set(prev);
        if (nextState) copy.add(materialId);
        else copy.delete(materialId);
        return copy;
      });
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="library-page animate-fade-in">
      <div className="library-header">
        <div>
          <span className="library-eyebrow">YOUR KNOWLEDGE HUB</span>
          <h1>My Library</h1>
          <p>
            Protected PDF study notes unlocked by your active learning passes.
          </p>
        </div>

        <div className="library-header-icon">📚</div>
      </div>

      <div className="library-banner">
        <div>
          <span className="library-banner-tag">SECURE DIGITAL LIBRARY</span>
          <h2>Everything you need to keep learning.</h2>
          <p>
            View entitled PDFs securely in your browser and mark chapters as
            completed to track your progress.
          </p>
        </div>
        <div className="library-banner-art">📖</div>
      </div>

      <div className="library-overview">
        <div className="library-overview-card hover-lift">
          <div className="library-overview-icon">▤</div>
          <div>
            <span>Total Study Materials</span>
            <strong>{loading ? "—" : materials.length}</strong>
          </div>
        </div>

        <div className="library-overview-card hover-lift">
          <div className="library-overview-icon blue">✓</div>
          <div>
            <span>Completed Notes</span>
            <strong>{loading ? "—" : completedIds.size}</strong>
          </div>
        </div>
      </div>

      <div className="library-content-heading">
        <div>
          <h2>Your Resources</h2>
          <p>Search or filter your authorized PDF materials.</p>
        </div>
        {!loading && !error && (
          <span className="library-result-count">
            {filteredMaterials.length} Materials
          </span>
        )}
      </div>

      {!loading && !error && materials.length > 0 && (
        <>
          <div className="library-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search by title, subject or chapter..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button onClick={() => setSearch("")}>Clear</button>
            )}
          </div>

          <div className="subject-filter-pills" style={{ marginBottom: 20 }}>
            {["All", ...subjectNames].map((name) => (
              <button
                key={name}
                className={subjectFilter === name ? "active" : ""}
                onClick={() => setSubjectFilter(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </>
      )}

      {loading && (
        <div className="library-loading">
          <div className="learning-spinner" />
          <p>Loading your digital library...</p>
        </div>
      )}

      {error && (
        <div className="learning-message learning-error">
          <span>!</span>
          <div>
            <strong>Unable to load your library</strong>
            <p>{error}. Please login again with a student account.</p>
          </div>
        </div>
      )}

      {!loading && !error && materials.length === 0 && (
        <div className="library-empty">
          <div className="library-empty-icon">📚</div>
          <h3>Your library is waiting to be filled</h3>
          <p>
            Study materials from your purchased passes will appear here.
            Explore our courses to get started.
          </p>
          <Link to="/catalogue" className="learning-empty-btn">
            Explore Courses <span>→</span>
          </Link>
        </div>
      )}

      {!loading && !error && materials.length > 0 && filteredMaterials.length === 0 && (
        <div className="library-no-results">
          <span>⌕</span>
          <h3>No matching materials found</h3>
          <p>Try searching with another title, subject or chapter name.</p>
        </div>
      )}

      {!loading && !error && filteredMaterials.length > 0 && (
        <div className="library-material-grid">
          {filteredMaterials.map((item) => {
            const isDone = completedIds.has(item.id);
            return (
              <div className="library-material-card hover-lift" key={item.id}>
                <div className="library-material-top">
                  <div className="library-pdf-icon">PDF</div>
                  <button
                    className={`progress-toggle-pill ${isDone ? "done" : ""}`}
                    onClick={() => toggleCompleted(item.id)}
                  >
                    {isDone ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                    {isDone ? "Completed" : "Mark Done"}
                  </button>
                </div>

                <span className="library-subject-label">{item.subjectName}</span>
                <h3>{item.title}</h3>
                <p className="library-material-description">
                  {item.description || "Study material for this chapter."}
                </p>

                <div className="library-chapter-detail">
                  <span>Chapter</span>
                  <strong>{item.chapterName}</strong>
                </div>

                <div className="library-material-footer">
                  <button
                    type="button"
                    className="library-open-btn"
                    onClick={() => handleOpenPdf(item)}
                  >
                    <Eye size={15} /> View Protected PDF
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pdfPreview && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (pdfPreview.isBlob) URL.revokeObjectURL(pdfPreview.url);
            setPdfPreview(null);
          }}
        >
          <div className="modal-card pdf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{pdfPreview.title}</h3>
              <button
                className="modal-close"
                onClick={() => {
                  if (pdfPreview.isBlob) URL.revokeObjectURL(pdfPreview.url);
                  setPdfPreview(null);
                }}
              >
                <X size={20} />
              </button>
            </div>
            <iframe
              src={pdfPreview.url}
              title={pdfPreview.title}
              className="pdf-iframe"
            />
          </div>
        </div>
      )}
    </div>
  );
}
