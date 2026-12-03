import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock } from "lucide-react";
import { apiFetch } from "../../services/api";

export default function Progress() {
  const [chapters, setChapters] = useState([]);
  const [entitlements, setEntitlements] = useState([]);
  const [completedIds, setCompletedIds] = useState(new Set());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/learning")
      .then((data) => {
        setChapters(data.chapters || []);
        setEntitlements(data.entitlements || []);
        setCompletedIds(new Set(data.completedMaterialIds || []));
        setNowMs(Date.now());
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const subjectMap = new Map();
  chapters.forEach((chapter) => {
    const sName = chapter.subject?.name || "Course";
    const entry = subjectMap.get(sName) || { name: sName, total: 0, done: 0 };
    (chapter.studyMaterials || []).forEach((mat) => {
      entry.total += 1;
      if (completedIds.has(mat.id)) entry.done += 1;
    });
    subjectMap.set(sName, entry);
  });

  const subjectStats = Array.from(subjectMap.values());
  const totalMaterials = chapters.reduce(
    (sum, c) => sum + (c.studyMaterials?.length || 0),
    0
  );
  const completedCount = chapters.reduce(
    (sum, c) =>
      sum +
      (c.studyMaterials || []).filter((m) => completedIds.has(m.id)).length,
    0
  );
  const completionPct =
    totalMaterials > 0 ? Math.round((completedCount / totalMaterials) * 100) : 0;

  return (
    <div className="progress-page animate-fade-in">
      <div className="progress-header">
        <div>
          <span className="progress-eyebrow">YOUR LEARNING JOURNEY</span>
          <h1>My Progress</h1>
          <p>
            Track completed study materials, subject mastery, and pass expiry.
          </p>
        </div>
        <div className="progress-header-icon">📈</div>
      </div>

      <div className="progress-hero">
        <div>
          <span className="progress-hero-tag">KEEP MOVING FORWARD</span>
          <h2>
            {completionPct > 0
              ? `${completionPct}% of your unlocked notes completed!`
              : "Every step takes you closer to your goals."}
          </h2>
          <p>
            Mark notes as completed inside My Library to build your study streak
            and monitor subject-wise readiness.
          </p>
          <div className="hero-progress-bar-wrap">
            <div
              className="hero-progress-bar-fill"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
        <div className="progress-hero-art">🎯</div>
      </div>

      <div className="progress-stats">
        <div className="progress-stat-card hover-lift">
          <div className="progress-stat-icon purple">▤</div>
          <div>
            <span>Enrolled Subjects</span>
            <strong>{loading ? "—" : subjectStats.length}</strong>
          </div>
        </div>

        <div className="progress-stat-card hover-lift">
          <div className="progress-stat-icon blue">▣</div>
          <div>
            <span>Unlocked Chapters</span>
            <strong>{loading ? "—" : chapters.length}</strong>
          </div>
        </div>

        <div className="progress-stat-card hover-lift">
          <div className="progress-stat-icon orange">✓</div>
          <div>
            <span>Materials Completed</span>
            <strong>
              {loading ? "—" : `${completedCount} / ${totalMaterials}`}
            </strong>
          </div>
        </div>
      </div>

      <div className="progress-main-grid">
        <div className="progress-overview-card">
          <div className="progress-card-heading">
            <div>
              <h2>Subject-Wise Progress</h2>
              <p>Breakdown of completed materials across unlocked subjects.</p>
            </div>
            <span className="progress-heading-icon">✦</span>
          </div>

          {loading ? (
            <div className="progress-card-message">Loading your overview...</div>
          ) : error ? (
            <div className="progress-card-message progress-error">{error}</div>
          ) : subjectStats.length === 0 ? (
            <div className="progress-card-message">
              No active courses yet. Purchase a pass to track progress.
            </div>
          ) : (
            <div className="progress-overview-content">
              {subjectStats.map((sub) => {
                const pct = sub.total > 0 ? Math.round((sub.done / sub.total) * 100) : 0;
                return (
                  <div className="subject-progress-item" key={sub.name}>
                    <div className="subject-progress-label">
                      <strong>{sub.name}</strong>
                      <span>
                        {sub.done}/{sub.total} ({pct}%)
                      </span>
                    </div>
                    <div className="subject-progress-track">
                      <div
                        className="subject-progress-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="progress-status">
                <CheckCircle2 size={16} color="#16a34a" />
                <span>
                  {completedCount} of {totalMaterials} study notes completed
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="progress-tips-card">
          <div className="progress-tips-icon">⏳</div>
          <span className="progress-tips-label">ACTIVE PASS VALIDITY</span>
          <h2>Your Access Timeline</h2>

          {entitlements.length === 0 ? (
            <p>You have no active passes right now. Browse courses to start!</p>
          ) : (
            <div className="expiry-list">
              {entitlements.map((e) => {
                const daysLeft = Math.max(
                  0,
                  Math.ceil((new Date(e.endDate).getTime() - nowMs) / 86400000)
                );
                return (
                  <div className="expiry-row" key={e.id}>
                    <div>
                      <strong>{e.label}</strong>
                      <small>
                        <Clock size={12} /> Expires{" "}
                        {new Date(e.endDate).toLocaleDateString()}
                      </small>
                    </div>
                    <span className="days-left-badge">{daysLeft}d left</span>
                  </div>
                );
              })}
            </div>
          )}

          <Link to="/my-library" className="progress-text-link">
            Open My Library <span>→</span>
          </Link>
        </div>
      </div>

      {!loading && !error && (
        <div className="progress-bottom-card">
          <div className="progress-bottom-icon">📚</div>
          <div>
            <h3>
              {chapters.length > 0
                ? "Keep up the great momentum!"
                : "Your journey starts here!"}
            </h3>
            <p>
              {chapters.length > 0
                ? "Visit My Library to read PDFs and mark chapters completed."
                : "Browse available courses and purchase a pass to unlock content."}
            </p>
          </div>
          <Link to={chapters.length > 0 ? "/my-library" : "/catalogue"}>
            {chapters.length > 0 ? "Go to Library" : "Explore Courses"} →
          </Link>
        </div>
      )}
    </div>
  );
}
