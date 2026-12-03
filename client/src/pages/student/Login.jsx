import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authRequest } from "../../services/api";
import {
  BookOpen,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  GraduationCap,
  PlayCircle,
  Sparkles,
} from "lucide-react";

export default function Login() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    setLoading(true);

    try {
      const data = await authRequest("login", {
        email,
        password,
      });

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      window.dispatchEvent(new Event("auth-change"));

      if (data.user.role === "ADMIN") {
        navigate("/admin");
      } else {
        navigate("/my-learning");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-visual">
        <Link to="/" className="login-logo">
          <span className="logo-icon">
            <BookOpen size={24} />
          </span>
          LearnSphere
        </Link>

        <div className="visual-content">
          <span className="visual-tag">
            <Sparkles size={15} /> LEARN WITHOUT LIMITS
          </span>

          <h1>
            Your Learning Journey
            <span> Starts Here.</span>
          </h1>

          <p>
            Explore board-aligned study materials, track your progress, and
            unlock flexible study passes in seconds.
          </p>

          <div className="visual-image">
            <img
              src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1000&auto=format&fit=crop&q=85"
              alt="Students learning together"
            />

            <div className="floating-card float-anim-slow">
              <div className="floating-icon">
                <GraduationCap size={23} />
              </div>
              <div>
                <strong>Keep Growing!</strong>
                <small>Your future starts today.</small>
              </div>
            </div>

            <div className="floating-play">
              <PlayCircle size={30} />
            </div>
          </div>
        </div>

        <div className="visual-footer">
          <span>Learn something new every day.</span>
          <span>© 2026 LearnSphere</span>
        </div>
      </section>

      <section className="login-form-section">
        <div className="login-form-container animate-fade-in">
          <Link to="/" className="mobile-login-logo" style={{ textDecoration: "none" }}>
            <BookOpen size={25} /> LearnSphere
          </Link>

          <div className="login-heading">
            <span className="welcome-label">WELCOME BACK</span>
            <h2>Sign in to your account</h2>
            <p>Enter your details to continue learning.</p>
          </div>

          <form onSubmit={handleLogin}>
            <label htmlFor="email">Email Address</label>
            <div className="login-input">
              <Mail size={19} />
              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <label htmlFor="password">Password</label>
            <div className="login-input">
              <Lock size={19} />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            {error && <p className="auth-error-banner">{error}</p>}
            {infoMsg && <p className="auth-info-banner">{infoMsg}</p>}

            <div className="login-options">
              <label className="remember-option">
                <input type="checkbox" defaultChecked />
                Remember me
              </label>
              <button
                type="button"
                className="text-link-btn"
                onClick={() =>
                  setInfoMsg(
                    "Once signed in, you can change your password anytime from Settings."
                  )
                }
              >
                Forgot password?
              </button>
            </div>

            <button type="submit" className="login-button" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
              {!loading && <ArrowRight size={19} />}
            </button>
          </form>

          <div className="demo-creds-box">
            <strong>Quick Demo Accounts:</strong>
            <div className="demo-creds-btns">
              <button
                type="button"
                onClick={() => {
                  setEmail("student@edtech.com");
                  setPassword("student123");
                }}
              >
                Fill Student
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail("admin@edtech.com");
                  setPassword("admin123");
                }}
              >
                Fill Admin
              </button>
            </div>
          </div>

          <p className="signup-text">
            Don&apos;t have an account?
            <Link to="/signup"> Create account</Link>
          </p>

          <p className="login-security">
            Your learning space is safe and JWT-protected.
          </p>
        </div>
      </section>
    </div>
  );
}
