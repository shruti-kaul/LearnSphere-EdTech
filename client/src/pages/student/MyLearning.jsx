import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, FileText, Clock, Sparkles, X, BookOpen } from "lucide-react";
import { apiFetch, fetchAuthorizedPdfUrl } from "../../services/api";

export default function MyLearning() {
  const [chapters, setChapters] = useState([]);
  const [entitlements, setEntitlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [activeChapter, setActiveChapter] = useState(null);
  const [pdfPreview, setPdfPreview] = useState(null);

  useEffect(() => {
    apiFetch("/learning")
      .then((data) => {
        setChapters(data.chapters || []);
        setEntitlements(data.entitlements || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const subjectNames = Array.from(
    new Set(chapters.map((c) => c.subject?.name).filter(Boolean))
  );

  const visibleChapters =
    selectedSubject === "All"
      ? chapters
      : chapters.filter((c) => c.subject?.name === selectedSubject);

  const materialCount = chapters.reduce(
    (total, chapter) => total + (chapter.studyMaterials?.length || 0),
    0
  );

  const openPdf = async (materialId) => {
    try {
      const result = await fetchAuthorizedPdfUrl(materialId);
      setPdfPreview(result);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="learning-page animate-fade-in">
      <div className="learning-header">
        <div>
          <span className="learning-eyebrow">YOUR PERSONAL SPACE</span>
          <h1>My Learning</h1>
          <p>Access your unlocked chapters, active passes, and study notes.</p>
        </div>

        <Link to="/catalogue" className="learning-browse-btn">
          <span>＋</span> Browse Courses
        </Link>
      </div>

      <div className="learning-welcome">
        <div className="learning-welcome-content">
          <span className="learning-welcome-tag">LEARN. GROW. ACHIEVE.</span>
          <h2>Your active courses & study passes.</h2>
          <p>
            Every chapter unlocked via Chapter, Subject, Monthly, or Annual
            passes appears right here with expiry tracking.
          </p>
        </div>
        <div className="learning-welcome-art" aria-hidden="true">
          <div className="learning-book-circle">📚</div>
          <span className="learning-sparkle sparkle-one">✦</span>
          <span className="learning-sparkle sparkle-two">✧</span>
        </div>
      </div>

      <div className="learning-stats">
        <div className="learning-stat-card hover-lift">
          <div className="learning-stat-icon purple">▤</div>
          <div>
            <span>Active Passes</span>
            <strong>{loading ? "—" : entitlements.length}</strong>
          </div>
        </div>

        <div className="learning-stat-card hover-lift">
          <div className="learning-stat-icon blue">▣</div>
          <div>
            <span>Unlocked Chapters</span>
            <strong>{loading ? "—" : chapters.length}</strong>
          </div>
        </div>

        <div className="learning-stat-card hover-lift">
          <div className="learning-stat-icon orange">▧</div>
          <div>
            <span>Study Materials</span>
            <strong>{loading ? "—" : materialCount}</strong>
          </div>
        </div>
      </div>

      {/* Active Passes Pill Strip */}
      {!loading && entitlements.length > 0 && (
        <div className="active-passes-strip">
          {entitlements.map((ent) => (
            <div className="active-pass-chip" key={ent.id}>
              <Sparkles size={14} />
              <strong>{ent.label}</strong>
              <span>
                <Clock size={12} /> Valid till{" "}
                {new Date(ent.endDate).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="learning-section-heading">
        <div>
          <h2>Unlocked Chapters</h2>
          <p>Filter by subject and open PDF notes directly.</p>
        </div>
        {!loading && !error && chapters.length > 0 && (
          <div className="subject-filter-pills">
            {["All", ...subjectNames].map((name) => (
              <button
                key={name}
                className={selectedSubject === name ? "active" : ""}
                onClick={() => setSelectedSubject(name)}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && (
        <div className="learning-loading">
          <div className="learning-spinner" />
          <p>Loading your learning space...</p>
        </div>
      )}

      {error && (
        <div className="learning-message learning-error">
          <span>!</span>
          <div>
            <strong>Unable to load your courses</strong>
            <p>{error}. Please sign in with a student account.</p>
          </div>
        </div>
      )}

      {!loading && !error && chapters.length === 0 && (
        <div className="learning-empty">
          <div className="learning-empty-icon">📖</div>
          <h3>Your learning space is waiting for you</h3>
          <p>
            You haven&apos;t unlocked any courses yet. Explore our catalogue or
            read free sample chapters to begin.
          </p>
          <Link to="/catalogue" className="learning-empty-btn">
            Explore Courses <span>→</span>
          </Link>
        </div>
      )}

      {!loading && !error && visibleChapters.length > 0 && (
        <div className="learning-chapter-grid">
          {visibleChapters.map((chapter) => (
            <div className="learning-chapter-card hover-lift" key={chapter.id}>
              <div className="learning-card-top">
                <div className="learning-chapter-icon">
                  <BookOpen size={20} />
                </div>
                <span className="learning-access-tag">Active Access</span>
              </div>

              <span className="learning-subject-name">
                {chapter.subject?.classLevel?.board?.name
                  ? `${chapter.subject.classLevel.board.name} • `
                  : ""}
                {chapter.subject?.name || "Course"}
              </span>

              <h3>{chapter.name}</h3>

              <div className="learning-card-footer">
                <span>
                  <FileText size={14} style={{ verticalAlign: "middle", marginRight: 5 }} />
                  {chapter.studyMaterials?.length || 0} Study Material(s)
                </span>
                <button
                  className="learning-open-notes-btn"
                  onClick={() => setActiveChapter(chapter)}
                >
                  <Eye size={14} /> Open Notes
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Chapter Materials Modal */}
      {activeChapter && (
        <div className="modal-overlay" onClick={() => setActiveChapter(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge-owned">
                  {activeChapter.subject?.name || "Chapter"}
                </span>
                <h3>{activeChapter.name}</h3>
              </div>
              <button className="modal-close" onClick={() => setActiveChapter(null)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              {(activeChapter.studyMaterials || []).length === 0 ? (
                <p>No study PDFs uploaded for this chapter yet.</p>
              ) : (
                activeChapter.studyMaterials.map((mat) => (
                  <div className="sample-material-row" key={mat.id}>
                    <div>
                      <strong>{mat.title}</strong>
                      <p>{mat.description || "Chapter study notes"}</p>
                    </div>
                    <button
                      className="primary-button"
                      onClick={() => openPdf(mat.id)}
                    >
                      <Eye size={16} /> View PDF
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Embedded PDF Viewer */}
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
