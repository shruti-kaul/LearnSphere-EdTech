import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authRequest } from "../../services/api";
import {
  BookOpen,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  GraduationCap,
  Sparkles,
} from "lucide-react";

export default function Signup() {
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      const data = await authRequest("signup", {
        name: form.name,
        email: form.email,
        password: form.password,
      });

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      window.dispatchEvent(new Event("auth-change"));

      navigate("/catalogue");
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
            <Sparkles size={15} /> START YOUR JOURNEY
          </span>

          <h1>
            Learn Today.
            <span> Grow Tomorrow.</span>
          </h1>

          <p>
            Create your student account to preview free sample chapters,
            purchase flexible study passes, and track your exam readiness.
          </p>

          <div className="visual-image">
            <img
              src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1000&auto=format&fit=crop&q=85"
              alt="Students collaborating"
            />

            <div className="floating-card float-anim-slow">
              <div className="floating-icon">
                <GraduationCap size={23} />
              </div>
              <div>
                <strong>Start Learning!</strong>
                <small>Free sample chapters included.</small>
              </div>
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
            <span className="welcome-label">GET STARTED</span>
            <h2>Create your account</h2>
            <p>Join LearnSphere and begin your learning journey.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <label htmlFor="name">Full Name</label>
            <div className="login-input">
              <User size={19} />
              <input
                id="name"
                name="name"
                type="text"
                placeholder="Enter your full name"
                value={form.name}
                onChange={handleChange}
                required
              />
            </div>

            <label htmlFor="email">Email Address</label>
            <div className="login-input">
              <Mail size={19} />
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange}
                required
              />
            </div>

            <label htmlFor="password">Password</label>
            <div className="login-input">
              <Lock size={19} />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Create a password (min 6 chars)"
                value={form.password}
                onChange={handleChange}
                minLength={6}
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

            <label htmlFor="confirmPassword">Confirm Password</label>
            <div className="login-input">
              <Lock size={19} />
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirm ? "text" : "password"}
                placeholder="Confirm your password"
                value={form.confirmPassword}
                onChange={handleChange}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowConfirm(!showConfirm)}
                aria-label="Toggle confirm password visibility"
              >
                {showConfirm ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            {error && <p className="auth-error-banner">{error}</p>}

            <button
              type="submit"
              className="login-button signup-button"
              disabled={loading}
            >
              {loading ? "Creating Account..." : "Create Account"}
              {!loading && <ArrowRight size={19} />}
            </button>
          </form>

          <p className="signup-text">
            Already have an account?
            <Link to="/login"> Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
