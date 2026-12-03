import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import heroImage from "../../assets/hero.png";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Trophy,
  PlayCircle,
  CheckCircle2,
  Star,
  Clock,
  Users,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import Navbar from "../../components/layout/Navbar";
import { API_BASE_URL } from "../../services/api";

const fallbackSubjects = [
  { name: "Mathematics", icon: "∑", color: "blue", lessons: "Calculus & Algebra" },
  { name: "Physics", icon: "⚛", color: "purple", lessons: "Optics & Mechanics" },
  { name: "Chemistry", icon: "⚗", color: "orange", lessons: "Organic & Physical" },
  { name: "Computer Science", icon: "⌘", color: "green", lessons: "Python & SQL" },
];

const benefits = [
  "Board → Class → Subject structured curriculum",
  "Free sample chapters before you buy",
  "Smart upgrade credit when upgrading to Subject Packs",
  "Instant GST invoice & secure Razorpay checkout",
];

export default function Home() {
  const [liveSubjects, setLiveSubjects] = useState([]);

  useEffect(() => {
    fetch(`${API_BASE_URL}/subjects`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setLiveSubjects(data.slice(0, 4));
        }
      })
      .catch(() => {});
  }, []);

  const colors = ["blue", "purple", "orange", "green"];

  return (
    <>
      <Navbar />

      <main className="animate-fade-in">
        <section className="hero-section">
          <div className="container hero-grid">
            <div className="hero-content">
              <div className="hero-tag">
                <Star size={15} fill="currentColor" />
                Your journey to better board scores starts here
              </div>

              <h1>
                Learn Smarter.
                <br />
                Achieve <span>More.</span>
              </h1>

              <p>
                Explore CBSE, ICSE, and State Board study materials with flexible
                Chapter, Subject, Monthly, and Annual passes — plus free sample notes.
              </p>

              <div className="hero-buttons">
                <Link to="/catalogue" className="primary-button">
                  Explore Courses <ArrowRight size={18} />
                </Link>
                <a href="#features" className="secondary-button">
                  <PlayCircle size={19} /> Why LearnSphere
                </a>
              </div>

              <div className="hero-trust">
                <div className="trust-icon">
                  <Users size={19} />
                </div>
                <div>
                  <strong>Flexible Study Passes</strong>
                  <span>Pay only for the chapters or classes you need</span>
                </div>
              </div>
            </div>

            <div className="hero-visual">
              <div className="hero-image-wrap">
                <img src={heroImage} alt="Student learning online with LearnSphere" />
              </div>
              <div className="floating-card floating-top float-anim-slow">
                <span className="float-icon">
                  <GraduationCap size={22} />
                </span>
                <div>
                  <strong>Free Sample Notes</strong>
                  <small>Preview chapters before buying</small>
                </div>
              </div>
              <div className="floating-card floating-bottom float-anim-fast">
                <span className="float-icon green-icon">
                  <CheckCircle2 size={22} />
                </span>
                <div>
                  <strong>Smart Upgrade Credit</strong>
                  <small>Chapter fees credited to Subject Packs</small>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="stats-section">
          <div className="container stats-grid">
            <div>
              <BookOpen />
              <strong>Board & Class</strong>
              <span>CBSE • ICSE • MP Board</span>
            </div>
            <div>
              <GraduationCap />
              <strong>4 Pass Tiers</strong>
              <span>Chapter, Subject, Monthly, Annual</span>
            </div>
            <div>
              <Trophy />
              <strong>Protected PDFs</strong>
              <span>Entitled Student Access Only</span>
            </div>
            <div>
              <Clock />
              <strong>Instant Access</strong>
              <span>GST Invoice & Auto-Extension</span>
            </div>
          </div>
        </section>

        <section className="courses-section" id="courses">
          <div className="container">
            <div className="section-heading">
              <div>
                <span className="eyebrow">EXPLORE & LEARN</span>
                <h2>Explore Popular Subjects</h2>
                <p>Find structured study materials tailored to your board and class.</p>
              </div>
              <Link to="/catalogue" className="view-all">
                View all subjects <ArrowRight size={17} />
              </Link>
            </div>

            <div className="subject-grid">
              {liveSubjects.length > 0
                ? liveSubjects.map((subject, idx) => (
                    <article className="subject-card hover-lift" key={subject.id}>
                      <div className={`subject-icon ${colors[idx % colors.length]}`}>
                        <BookOpen size={24} />
                      </div>
                      <span className="subject-category">
                        {subject.classLevel?.board?.name || "Board"} •{" "}
                        {subject.classLevel?.name || "All Classes"}
                      </span>
                      <h3>{subject.name}</h3>
                      <p>
                        {subject.chapters?.length || 0} Chapters available
                      </p>
                      <Link to={`/subject/${subject.id}`}>
                        Explore subject <ChevronRight size={17} />
                      </Link>
                    </article>
                  ))
                : fallbackSubjects.map((subject) => (
                    <article className="subject-card hover-lift" key={subject.name}>
                      <div className={`subject-icon ${subject.color}`}>
                        {subject.icon}
                      </div>
                      <h3>{subject.name}</h3>
                      <p>{subject.lessons}</p>
                      <Link to="/catalogue">
                        Explore subject <ChevronRight size={17} />
                      </Link>
                    </article>
                  ))}
            </div>
          </div>
        </section>

        <section className="features-section" id="features">
          <div className="container features-grid">
            <div>
              <span className="eyebrow">WHY LEARNSPHERE</span>
              <h2>A smarter way to learn, built around you.</h2>
              <p className="feature-description">
                Unlock individual chapters, complete subject packs, or full-class
                passes with transparent 18% GST billing and secure PDF notes.
              </p>
              <div className="benefit-list">
                {benefits.map((benefit) => (
                  <div key={benefit}>
                    <CheckCircle2 size={19} /> {benefit}
                  </div>
                ))}
              </div>
              <Link to="/catalogue" className="primary-button">
                Start Learning <ArrowRight size={18} />
              </Link>
            </div>

            <div className="feature-visual">
              <div className="feature-photo-wrap">
                <img
                  src="https://images.unsplash.com/photo-1513258496099-48168024aec0?w=900&auto=format&fit=crop&q=80"
                  alt="Focused student studying notes on laptop"
                />
              </div>
              <div className="feature-visual-body">
                <h3>
                  <Sparkles size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />
                  Your goals. Your pace.
                </h3>
                <p>
                  Preview free sample chapters first, track your completed notes,
                  and extend passes without losing remaining validity.
                </p>
                <div className="feature-bottom">
                  <span>
                    <Star size={16} fill="currentColor" /> Verified Notes
                  </span>
                  <span>
                    <BookOpen size={16} /> Instant Unlock
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="cta-section">
          <div className="container cta-content">
            <div>
              <span>YOUR NEXT CHAPTER STARTS HERE</span>
              <h2>Ready to boost your exam preparation?</h2>
              <p>Create your account, read free sample chapters, and unlock your pass.</p>
            </div>
            <Link to="/signup" className="cta-button">
              Join LearnSphere <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <div className="brand">
            <span className="brand-icon">
              <BookOpen size={21} />
            </span>
            <span>
              Learn<span className="brand-blue">Sphere</span>
            </span>
          </div>
          <p>Making quality learning accessible to everyone.</p>
          <span>© 2026 LearnSphere. All rights reserved.</span>
        </div>
      </footer>
    </>
  );
}
