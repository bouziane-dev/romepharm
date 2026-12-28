"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  User,
  Lock,
  Eye,
  EyeOff,
  ShoppingCart,
  Package,
  Clock3,
  LogIn,
} from "lucide-react";
import Link from "next/link";
import { useStore } from "@/components/store";
import BrandMark from "@/components/layout/BrandMark";

export default function LoginPage() {
  const router = useRouter();
  const { hydrated, sessionChecked, currentUser, login } = useStore();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const clickTimerRef = useRef(null);
  const brandTapsRef = useRef(0);
  const attemptingRef = useRef(false);
  const lastTouchRef = useRef(0);

  useEffect(() => {
    if (!hydrated || !sessionChecked) return;
    if (attemptingRef.current) return;
    if (currentUser) {
      router.replace(currentUser.role === "admin" ? "/admin" : "/");
    }
  }, [hydrated, sessionChecked, currentUser, router]);

  const registerBrandTap = () => {
    if (showAdmin) return;

    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }

    brandTapsRef.current += 1;
    if (brandTapsRef.current >= 3) {
      brandTapsRef.current = 0;
      setShowAdmin(true);
      return;
    }

    clearTimeout(clickTimerRef.current);
    clickTimerRef.current = setTimeout(() => {
      brandTapsRef.current = 0;
      clickTimerRef.current = null;
    }, 1500);
  };

  // Touch fires touchend followed by a synthetic click; ignore the duplicate
  // while keeping the desktop click path intact.
  const onBrandClick = (e) => {
    e.preventDefault();
    if (Date.now() - lastTouchRef.current < 800) return;
    registerBrandTap();
  };

  const onBrandTouchEnd = (e) => {
    e.preventDefault();
    lastTouchRef.current = Date.now();
    registerBrandTap();
  };

  useEffect(() => () => clearTimeout(clickTimerRef.current), []);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Veuillez saisir un nom d'utilisateur.");
      return;
    }
    if (password.length < 8) {
      setError("Votre mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    setError("");
    setLoading(true);
    attemptingRef.current = true;

    try {
      const result = await login(name.trim(), password, remember, "client");

      if (result && result.roleMismatch) {
        setError(
          "Compte administrateur détecté : aucune session n'a été ouverte. Connectez-vous via l'espace \"login\" fournisseur."
        );
        return;
      }

      if (!result) {
        setError("Nom d'utilisateur ou mot de passe incorrect.");
        return;
      }

      router.push("/");
    } finally {
      attemptingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <aside className="auth-side">
          <Link
            href="/"
            className="brand"
            onClick={onBrandClick}
            onTouchEnd={onBrandTouchEnd}
            data-testid="link-auth-logo"
          >
            <BrandMark />
            <div className="brand-copy">
              <div className="brand-name">Romepharm</div>
              <div className="brand-sub">Parapharmacie</div>
            </div>
          </Link>

          <h2>Commandez tout simplement.</h2>
          <p className="tagline">
Tout ce dont votre pharmacie a besoin, en quelques clics.
          </p>

          <div className="auth-features">
            <div className="auth-feature">
              <span>
                <ShoppingCart size={13} />
              </span>
              Catalogue 24/7 et commande en quelques clics
            </div>
            <div className="auth-feature">
              <span>
                <Package size={13} />
              </span>
              Suivi de commande et notifications en temps réel
            </div>
            <div className="auth-feature">
              <span>
                <Clock3 size={13} />
              </span>
              Livraison estimée sous 24 h dans votre officine
            </div>
          </div>

          <div className="auth-stat">
            <div>
              <b>24h/24</b>
              <span>7j/7</span>
            </div>
            <div>
              <b>100%</b>
              <span>En ligne</span>
            </div>
            <div>
              <b>Livraison</b>
              <span>Rapide</span>
            </div>
          </div>
        </aside>

        <div className="auth-main">
          <Link
            href="/"
            className="brand auth-mobile-brand"
            onClick={onBrandClick}
            onTouchEnd={onBrandTouchEnd}
            data-testid="link-auth-logo-mobile"
            aria-label="Romepharm"
          >
            <BrandMark />
            <div className="brand-copy">
              <div className="brand-name">Romepharm</div>
              <div className="brand-sub">Parapharmacie</div>
            </div>
          </Link>

          <form className="auth-form" onSubmit={submit}>
            <div className="eyebrow">Espace client</div>
            <h1 className="auth-form-title">Connexion</h1>
            <p className="auth-form-sub">
              Accédez à votre compte professionnel.
            </p>

            {error ? (
              <div
                style={{
                  color: "#b33a26",
                  background: "#f8e3dd",
                  borderRadius: 11,
                  padding: "11px 13px",
                  fontSize: 11,
                  fontWeight: 600,
                  marginBottom: 15,
                }}
                role="alert"
              >
                {error}
              </div>
            ) : null}

            <div className="auth-field">
              <label htmlFor="login-name">Nom d'utilisateur</label>
              <div className="input-wrap">
                <User size={15} />
                <input
                  id="login-name"
                  className="text-input"
                  type="text"
                  autoComplete="username"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Votre identifiant"
                  data-testid="input-login-name"
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="login-password">Mot de passe</label>
              <div className="input-wrap">
                <Lock size={15} />
                <input
                  id="login-password"
                  className="text-input has-toggle"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  data-testid="input-login-password"
                />
                <button
                  type="button"
                  className="toggle-password"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="auth-options">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Se souvenir de moi
              </label>
            </div>

            <button
              type="submit"
              className="button button-primary"
              style={{ width: "100%" }}
              disabled={loading}
              data-testid="button-login"
            >
              <LogIn size={15} />
              {loading ? "Connexion..." : "Se connecter"}
            </button>

            <div className="auth-foot">
              Vous n'avez pas de compte ?{" "}
              <a className="auth-link" href="#" onClick={(e) => e.preventDefault()}>
                Contactez nous pour créer votre compte.
              </a>
              <br />
              {showAdmin ? (
                <Link className="auth-link" href="/admin-login" data-testid="link-admin-login">
                  Espace fournisseur (admin)
                </Link>
              ) : null}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
