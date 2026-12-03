import { useState, useEffect } from "react";
import { useCart } from "../../context/CartContext";
import { useParams, Link } from "react-router-dom";
import {
  BookOpen,
  ChevronRight,
  Clock,
  FileText,
  Lock,
  CheckCircle,
  ShoppingCart,
  Sparkles,
  Eye,
  X,
} from "lucide-react";
import {
  API_BASE_URL,
  fetchAuthorizedPdfUrl,
  getAuthToken,
} from "../../services/api";

export default function SubjectDetails() {
  const { addToCart, cartItems } = useCart();
  const { id } = useParams();

  const [subject, setSubject] = useState(null);
  const [passes, setPasses] = useState([]);
  const [access, setAccess] = useState({
    hasGlobalAccess: false,
    ownedClassIds: [],
    ownedSubjectIds: [],
    ownedChapterIds: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [sampleModal, setSampleModal] = useState(null);
  const [pdfPreview, setPdfPreview] = useState(null);

  useEffect(() => {
    const fetchSubjectDetails = async () => {
      try {
        setLoading(true);
        setError("");

        const token = getAuthToken();
        const requests = [
          fetch(`${API_BASE_URL}/subjects/${id}`),
          fetch(`${API_BASE_URL}/passes`),
        ];
        if (token) {
          requests.push(
            fetch(`${API_BASE_URL}/access/my-access`, {
              headers: { Authorization: `Bearer ${token}` },
            })
          );
        }

        const [subjectRes, passRes, accessRes] = await Promise.all(requests);

        if (!subjectRes.ok || !passRes.ok) {
          throw new Error("Failed to load subject details.");
        }

        const subjectData = await subjectRes.json();
        const passData = await passRes.json();

        setSubject(subjectData);
        setPasses(passData.passes || []);

        if (accessRes && accessRes.ok) {
          const accessData = await accessRes.json();
          setAccess({
            hasGlobalAccess: Boolean(accessData.hasGlobalAccess),
            ownedClassIds: accessData.ownedClassIds || [],
            ownedSubjectIds: accessData.ownedSubjectIds || [],
            ownedChapterIds: accessData.ownedChapterIds || [],
          });
        }
      } catch (err) {
        setError(err.message || "Unable to load subject.");
      } finally {
        setLoading(false);
      }
    };

    fetchSubjectDetails();
  }, [id]);

  if (loading) {
    return <div className="catalogue-empty">Loading subject details...</div>;
  }

  if (error || !subject) {
    return (
      <div className="catalogue-empty">
        {error || "Subject not found."}
        <p>
          <Link to="/catalogue">Back to Catalogue</Link>
        </p>
      </div>
    );
  }

  const chapters = subject.chapters || [];

  const subjectPass = passes.find(
    (pass) => pass.subjectId === subject.id && pass.type === "SUBJECT"
  );

  const getChapterPass = (chapterId) =>
    passes.find(
      (pass) => pass.chapterId === chapterId && pass.type === "CHAPTER"
    );

  const ownsFullClass =
    access.hasGlobalAccess ||
    (subject.classId && access.ownedClassIds.includes(subject.classId));
  const ownsSubjectPack =
    ownsFullClass || access.ownedSubjectIds.includes(subject.id);

  // Calculate Subject Upgrade Credit from owned chapters in this subject
  const ownedChaptersInSubject = chapters.filter((ch) =>
    access.ownedChapterIds.includes(ch.id)
  );
  const upgradeCredit = !ownsSubjectPack && subjectPass
    ? Math.min(
        Number(subjectPass.price),
        ownedChaptersInSubject.reduce((sum, ch) => {
          const cp = getChapterPass(ch.id);
          return sum + (cp ? Number(cp.price) : 0);
        }, 0)
      )
    : 0;

  const subjectUpgradePrice = subjectPass
    ? Math.max(0, Number(subjectPass.price) - upgradeCredit)
    : 0;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  };

  const addChapterToCart = (chapter, pass) => {
    if (!pass) return;
    if (ownsSubjectPack) {
      showToast("You already own the Subject or Class Pass covering this chapter.");
      return;
    }

    addToCart({
      id: pass.id,
      passId: pass.id,
      name: chapter.name,
      subject: subject.name,
      type: "Chapter Pass",
      price: Number(pass.price),
    });
    showToast(`Added "${chapter.name}" to your cart`);
  };

  const addSubjectToCart = () => {
    if (!subjectPass) return;

    addToCart({
      id: subjectPass.id,
      passId: subjectPass.id,
      name: `${subject.name} Complete Subject Pack`,
      subject: subject.name,
      type: upgradeCredit > 0 ? "Subject Upgrade Pack" : "Subject Pack",
      price: Number(subjectPass.price),
      upgradeCredit,
    });
    showToast(`Added "${subject.name} Complete Subject Pack" to cart`);
  };

  const openFreeSample = async (chapter) => {
    try {
      const res = await fetch(`${API_BASE_URL}/access/sample/${chapter.id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Unable to open sample");
      setSampleModal({
        chapter,
        materials: data.materials || [],
      });
    } catch (err) {
      showToast(err.message);
    }
  };

  const openProtectedMaterial = async (materialId) => {
    try {
      const result = await fetchAuthorizedPdfUrl(materialId);
      setPdfPreview(result);
    } catch (err) {
      showToast(err.message);
    }
  };

  return (
    <div className="subject-details-page animate-fade-in">
      {toast && <div className="inline-toast">{toast}</div>}

      <section className="subject-detail-hero">
        <div className="subject-detail-inner">
          <div className="subject-detail-breadcrumb">
            <Link to="/catalogue">Catalogue</Link>
            <ChevronRight size={15} />
            <span>{subject.name}</span>
          </div>

          <span className="subject-detail-tag">
            {subject.classLevel?.board?.name || "BOARD"} •{" "}
            {subject.classLevel?.name || "ALL CLASSES"}
          </span>
          <h1>{subject.name}</h1>
          <p>{subject.description || "Explore this subject and start learning."}</p>

          <div className="subject-detail-stats">
            <span>
              <BookOpen size={17} /> {chapters.length} Chapters
            </span>
            <span>
              <FileText size={17} /> Protected PDF Notes
            </span>
            <span>
              <Clock size={17} /> Self-paced Learning
            </span>
          </div>
        </div>
      </section>

      <main className="subject-detail-content">
        <div className="subject-chapter-section">
          <div className="chapter-heading">
            <div>
              <h2>Chapter-wise Study Materials</h2>
              <p>
                Read free sample chapters instantly or unlock individual chapters.
              </p>
            </div>
          </div>

          <div className="chapter-list">
            {chapters.map((chapter, index) => {
              const chapterPass = getChapterPass(chapter.id);
              const ownsChapter =
                ownsSubjectPack || access.ownedChapterIds.includes(chapter.id);
              const inCart =
                chapterPass &&
                cartItems.some(
                  (item) => Number(item.passId || item.id) === chapterPass.id
                );

              return (
                <div className="chapter-row hover-lift" key={chapter.id}>
                  <div className="chapter-number">
                    {String(index + 1).padStart(2, "0")}
                  </div>

                  <div className="chapter-info">
                    <div className="chapter-title-row">
                      <h3>{chapter.name}</h3>
                      {chapter.isFreeSample && (
                        <span className="badge-free-sample">
                          <Sparkles size={12} /> Free Sample
                        </span>
                      )}
                      {ownsChapter && (
                        <span className="badge-owned">Unlocked</span>
                      )}
                    </div>
                    <p>
                      <FileText size={14} />{" "}
                      {chapter.studyMaterials?.length || 0} PDF Resource(s)
                    </p>
                  </div>

                  {chapter.isFreeSample && (
                    <button
                      type="button"
                      className="chapter-sample-btn"
                      onClick={() => openFreeSample(chapter)}
                    >
                      <Eye size={15} /> Read Sample
                    </button>
                  )}

                  {!ownsChapter && (
                    <span className="chapter-price">
                      {chapterPass ? `₹${Number(chapterPass.price)}` : "N/A"}
                    </span>
                  )}

                  {ownsChapter ? (
                    <Link
                      to="/my-learning"
                      className="chapter-open-btn"
                      title="Open in My Learning"
                    >
                      Open Notes
                    </Link>
                  ) : (
                    <button
                      className="chapter-action"
                      aria-label={`Add ${chapter.name} to cart`}
                      disabled={!chapterPass || inCart}
                      onClick={() => addChapterToCart(chapter, chapterPass)}
                      title={inCart ? "Already in cart" : "Add to cart"}
                    >
                      {chapterPass ? <ShoppingCart size={18} /> : <Lock size={18} />}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {chapters.length === 0 && (
            <div className="catalogue-empty">
              No chapters available for this subject.
            </div>
          )}
        </div>

        <aside className="subject-pack-card">
          <span className="pack-label">
            {upgradeCredit > 0 ? "SMART UPGRADE OFFER" : "BEST VALUE"}
          </span>
          <div className="pack-icon">
            <BookOpen size={28} />
          </div>
          <h2>Complete Subject Pack</h2>
          <p>
            Unlock all {chapters.length} chapters in {subject.name} with one pack.
          </p>

          {upgradeCredit > 0 && (
            <div className="upgrade-credit-box">
              <strong>
                Upgrade Credit Applied: -₹{upgradeCredit.toFixed(0)}
              </strong>
              <small>
                You already own {ownedChaptersInSubject.length} chapter(s) in this subject!
              </small>
            </div>
          )}

          <div className="pack-price">
            {subjectPass ? (
              <>
                {upgradeCredit > 0 && (
                  <span className="price-strike">
                    ₹{Number(subjectPass.price)}
                  </span>
                )}
                ₹{subjectUpgradePrice.toFixed(0)}
                <span> / {subjectPass.validityDays} days</span>
              </>
            ) : (
              "Unavailable"
            )}
          </div>

          <ul>
            <li>
              <CheckCircle size={17} /> All {chapters.length} chapters unlocked
            </li>
            <li>
              <CheckCircle size={17} /> Protected PDF notes & revision sheets
            </li>
            <li>
              <CheckCircle size={17} /> Repurchasing extends existing expiry
            </li>
          </ul>

          <button
            className="pack-buy-button"
            disabled={!subjectPass}
            onClick={addSubjectToCart}
          >
            {ownsSubjectPack
              ? "Extend Subject Pack"
              : upgradeCredit > 0
              ? `Upgrade for ₹${subjectUpgradePrice.toFixed(0)}`
              : subjectPass
              ? "Get Subject Pack"
              : "Currently Unavailable"}
            <ChevronRight size={18} />
          </button>

          <div className="pack-secure">
            <Lock size={14} /> 18% GST calculated at checkout • Razorpay secured
          </div>
        </aside>
      </main>

      {/* Free Sample Modal */}
      {sampleModal && (
        <div className="modal-overlay" onClick={() => setSampleModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge-free-sample">Free Sample Preview</span>
                <h3>{sampleModal.chapter.name}</h3>
              </div>
              <button className="modal-close" onClick={() => setSampleModal(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              {sampleModal.materials.length === 0 ? (
                <p>No PDF materials attached to this sample chapter yet.</p>
              ) : (
                sampleModal.materials.map((mat) => (
                  <div className="sample-material-row" key={mat.id}>
                    <div>
                      <strong>{mat.title}</strong>
                      <p>{mat.description || "Free sample PDF study notes"}</p>
                    </div>
                    <button
                      className="primary-button"
                      onClick={() => openProtectedMaterial(mat.id)}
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

      {/* Embedded PDF Viewer Modal */}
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
