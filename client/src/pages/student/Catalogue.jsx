import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  BookOpen,
  ChevronRight,
  GraduationCap,
  Atom,
  Calculator,
  Code,
  FlaskConical,
  Globe,
  ArrowRight,
  Filter,
  Sparkles,
  ShoppingCart,
  CheckCircle2,
  Crown,
} from "lucide-react";
import { API_BASE_URL, getAuthToken } from "../../services/api";
import { useCart } from "../../context/CartContext";

const getSubjectStyle = (name, category) => {
  const value = name.toLowerCase();

  if (value.includes("math")) return { icon: Calculator, color: "blue", category: category || "Science" };
  if (value.includes("physics")) return { icon: Atom, color: "purple", category: category || "Science" };
  if (value.includes("chemistry")) return { icon: FlaskConical, color: "green", category: category || "Science" };
  if (value.includes("computer") || value.includes("program"))
    return { icon: Code, color: "orange", category: category || "Technology" };
  if (value.includes("biology")) return { icon: GraduationCap, color: "pink", category: category || "Science" };
  if (
    value.includes("social") ||
    value.includes("history") ||
    value.includes("geography") ||
    value.includes("economics")
  ) {
    return { icon: Globe, color: "teal", category: category || "Humanities" };
  }

  return { icon: BookOpen, color: "blue", category: category || "General" };
};

export default function Catalogue() {
  const { addToCart, cartItems } = useCart();

  const [boards, setBoards] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [passes, setPasses] = useState([]);
  const [access, setAccess] = useState({
    hasGlobalAccess: false,
    ownedClassIds: [],
    ownedSubjectIds: [],
  });

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [boardId, setBoardId] = useState("");
  const [classId, setClassId] = useState("");
  const [freeSampleOnly, setFreeSampleOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    const fetchCatalogue = async () => {
      try {
        setLoading(true);
        setError("");

        const token = getAuthToken();
        const requests = [
          fetch(`${API_BASE_URL}/subjects/boards`),
          fetch(`${API_BASE_URL}/subjects`),
          fetch(`${API_BASE_URL}/passes`),
        ];
        if (token) {
          requests.push(
            fetch(`${API_BASE_URL}/access/my-access`, {
              headers: { Authorization: `Bearer ${token}` },
            })
          );
        }

        const [boardRes, subjectRes, passRes, accessRes] = await Promise.all(requests);

        if (!boardRes.ok || !subjectRes.ok || !passRes.ok) {
          throw new Error("Failed to load catalogue data.");
        }

        const boardData = await boardRes.json();
        const subjectData = await subjectRes.json();
        const passData = await passRes.json();

        const loadedBoards = boardData.boards || [];
        setBoards(loadedBoards);
        setSubjects(Array.isArray(subjectData) ? subjectData : []);
        setPasses(passData.passes || []);

        if (accessRes && accessRes.ok) {
          const accessData = await accessRes.json();
          setAccess({
            hasGlobalAccess: Boolean(accessData.hasGlobalAccess),
            ownedClassIds: accessData.ownedClassIds || [],
            ownedSubjectIds: accessData.ownedSubjectIds || [],
          });
        }
      } catch (err) {
        setError(err.message || "Unable to load subjects.");
      } finally {
        setLoading(false);
      }
    };

    fetchCatalogue();
  }, []);

  const selectedBoard = boards.find((b) => String(b.id) === String(boardId));
  const availableClasses = useMemo(() => {
    if (selectedBoard) return selectedBoard.classes || [];
    return boards.flatMap((b) =>
      (b.classes || []).map((c) => ({ ...c, boardName: b.name }))
    );
  }, [boards, selectedBoard]);

  const handleBoardChange = (newBoardId) => {
    setBoardId(newBoardId);
    setClassId("");
  };

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjects.filter((subject) => {
      const style = getSubjectStyle(subject.name, subject.category);
      const subBoardId = subject.classLevel?.boardId;
      const subClassId = subject.classId;

      if (boardId && String(subBoardId) !== String(boardId)) return false;
      if (classId && String(subClassId) !== String(classId)) return false;
      if (category !== "All" && style.category !== category) return false;
      if (freeSampleOnly && !(subject.chapters || []).some((ch) => ch.isFreeSample)) {
        return false;
      }

      if (q) {
        const matchSubject =
          subject.name.toLowerCase().includes(q) ||
          (subject.description || "").toLowerCase().includes(q);
        const matchChapter = (subject.chapters || []).some((ch) =>
          ch.name.toLowerCase().includes(q)
        );
        if (!matchSubject && !matchChapter) return false;
      }

      return true;
    });
  }, [subjects, boardId, classId, category, freeSampleOnly, search]);

  // Full Class Passes (MONTHLY & ANNUAL) relevant to current class filter (or all)
  const fullClassPasses = useMemo(() => {
    return passes.filter((p) => {
      if (p.type !== "MONTHLY" && p.type !== "ANNUAL") return false;
      if (classId && String(p.classId) !== String(classId)) return false;
      if (boardId && p.classLevel && String(p.classLevel.boardId) !== String(boardId)) {
        return false;
      }
      return true;
    });
  }, [passes, classId, boardId]);

  const handleAddPass = (p) => {
    addToCart({
      id: p.id,
      passId: p.id,
      name: p.name,
      subject: p.classLevel
        ? `${p.classLevel.board?.name || ""} ${p.classLevel.name}`.trim()
        : "Full Access",
      type: p.type === "ANNUAL" ? "Annual Class Pass" : "Monthly Class Pass",
      price: Number(p.price),
    });
    setToast(`Added "${p.name}" to cart`);
    setTimeout(() => setToast(""), 2800);
  };

  return (
    <div className="catalogue-page animate-fade-in">
      <section className="catalogue-hero">
        <div className="catalogue-hero-content">
          <span className="catalogue-eyebrow">BOARD → CLASS → SUBJECT → CHAPTER</span>
          <h1>
            Discover Your Next <span>Learning Adventure.</span>
          </h1>
          <p>
            Browse by Board & Class, preview free sample chapters, or unlock an
            entire class with Monthly & Annual passes.
          </p>

          <div className="catalogue-search">
            <Search size={21} />
            <input
              placeholder="Search subjects, chapters (e.g. Calculus, Optics, SQL)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearch("")}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </section>

      <main className="catalogue-content">
        {toast && <div className="inline-toast">{toast}</div>}

        <div className="catalogue-breadcrumb">
          <Link to="/dashboard">Home</Link>
          <ChevronRight size={15} />
          <span>Catalogue</span>
          {selectedBoard && (
            <>
              <ChevronRight size={15} />
              <span>{selectedBoard.name}</span>
            </>
          )}
        </div>

        <div className="catalogue-heading">
          <div>
            <h2>Browse Study Materials</h2>
            <p>Filter by Board, Class, Category, or Free Sample availability.</p>
          </div>
          <span className="catalogue-count">
            {filteredSubjects.length} Subjects
          </span>
        </div>

        <div className="catalogue-selectors">
          <div>
            <label>SELECT BOARD</label>
            <select value={boardId} onChange={(e) => handleBoardChange(e.target.value)}>
              <option value="">All Boards</option>
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label>SELECT CLASS</label>
            <select value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">All Classes</option>
              {availableClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.boardName ? `${c.boardName} — ${c.name}` : c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sample-toggle-wrap">
            <label>FREE PREVIEWS</label>
            <button
              type="button"
              className={`sample-filter-btn ${freeSampleOnly ? "selected" : ""}`}
              onClick={() => setFreeSampleOnly((prev) => !prev)}
            >
              <Sparkles size={15} />
              {freeSampleOnly ? "Free Samples Only ✓" : "Has Free Sample"}
            </button>
          </div>
        </div>

        <div className="catalogue-filters">
          <div className="filter-title">
            <Filter size={17} /> Categories
          </div>

          {["All", "Science", "Technology", "Humanities"].map((item) => (
            <button
              key={item}
              className={category === item ? "selected" : ""}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>

        {/* Full Class Passes (MONTHLY & ANNUAL) */}
        {!loading && fullClassPasses.length > 0 && (
          <section className="class-passes-banner">
            <div className="class-passes-header">
              <div>
                <span className="eyebrow">
                  <Crown size={14} style={{ verticalAlign: "middle", marginRight: 5 }} />
                  FULL CLASS PASSES
                </span>
                <h3>Unlock Every Subject & Chapter in Your Class</h3>
              </div>
            </div>

            <div className="class-passes-grid">
              {fullClassPasses.map((p) => {
                const isOwned =
                  access.hasGlobalAccess ||
                  (p.classId && access.ownedClassIds.includes(p.classId));
                const inCart = cartItems.some(
                  (item) => Number(item.passId || item.id) === p.id
                );

                return (
                  <div className="class-pass-card hover-lift" key={p.id}>
                    <div className="class-pass-top">
                      <span className={`pass-tier-pill ${p.type.toLowerCase()}`}>
                        {p.type}
                      </span>
                      <span className="pass-validity">{p.validityDays} Days</span>
                    </div>
                    <h4>{p.name}</h4>
                    <p>
                      Full access to all subjects, chapters, and PDFs in{" "}
                      {p.classLevel
                        ? `${p.classLevel.board?.name || ""} ${p.classLevel.name}`
                        : "all classes"}
                      .
                    </p>
                    <div className="class-pass-footer">
                      <strong>₹{Number(p.price).toFixed(0)}</strong>
                      {isOwned ? (
                        <button
                          className="pass-extend-btn"
                          onClick={() => handleAddPass(p)}
                          title="Repurchasing extends your expiry date"
                        >
                          <CheckCircle2 size={15} /> Extend Pass
                        </button>
                      ) : (
                        <button
                          className="pass-add-btn"
                          disabled={inCart}
                          onClick={() => handleAddPass(p)}
                        >
                          <ShoppingCart size={15} />
                          {inCart ? "In Cart" : "Add to Cart"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {loading ? (
          <div className="catalogue-empty">Loading subjects...</div>
        ) : error ? (
          <div className="catalogue-empty">{error}</div>
        ) : (
          <div className="subject-grid">
            {filteredSubjects.map((subject) => {
              const style = getSubjectStyle(subject.name, subject.category);
              const Icon = style.icon;

              const subjectPasses = passes.filter(
                (pass) => pass.subjectId === subject.id && pass.type === "SUBJECT"
              );

              const price = subjectPasses.length
                ? Math.min(...subjectPasses.map((pass) => Number(pass.price)))
                : null;

              const freeChaptersCount = (subject.chapters || []).filter(
                (ch) => ch.isFreeSample
              ).length;

              const isSubjectOwned =
                access.hasGlobalAccess ||
                access.ownedSubjectIds.includes(subject.id) ||
                (subject.classId && access.ownedClassIds.includes(subject.classId));

              return (
                <article className="subject-card hover-lift" key={subject.id}>
                  <div className="subject-card-top">
                    <div className={`subject-icon ${style.color}`}>
                      <Icon size={26} />
                    </div>
                    <div className="subject-badges">
                      {freeChaptersCount > 0 && (
                        <span className="badge-free-sample">
                          {freeChaptersCount} Free Sample
                        </span>
                      )}
                      {isSubjectOwned && (
                        <span className="badge-owned">Owned</span>
                      )}
                    </div>
                  </div>

                  <span className="subject-category">
                    {subject.classLevel?.board?.name || "Board"} •{" "}
                    {subject.classLevel?.name || "Class"} • {style.category}
                  </span>
                  <h3>{subject.name}</h3>
                  <p>
                    {subject.description ||
                      "Explore chapters, free sample notes, and passes."}
                  </p>

                  <div className="subject-meta">
                    <span>
                      <BookOpen size={15} /> {subject.chapters?.length || 0} Chapters
                    </span>
                    <strong>
                      {price !== null ? `₹${price} Pack` : "Chapter Passes"}
                    </strong>
                  </div>

                  <Link to={`/subject/${subject.id}`} className="subject-link">
                    Explore Subject <ArrowRight size={17} />
                  </Link>
                </article>
              );
            })}
          </div>
        )}

        {!loading && !error && filteredSubjects.length === 0 && (
          <div className="catalogue-empty">
            No subjects matched your filters. Try clearing your search or board filter.
          </div>
        )}
      </main>
    </div>
  );
}
