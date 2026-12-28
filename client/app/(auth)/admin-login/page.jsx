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
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import Link from "next/link";
import { useStore } from "@/components/store";
import BrandMark from "@/components/layout/BrandMark";

export default function AdminLoginPage() {
  const router = useRouter();
  const { hydrated, sessionChecked, currentUser, login } = useStore();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const attemptingRef = useRef(false);

  useEffect(() => {
    if (!hydrated || !sessionChecked) return;
    if (attemptingRef.current) return;
    if (currentUser) {
      router.replace(currentUser.role === "admin" ? "/admin" : "/");
    }
  }, [hydrated, sessionChecked, currentUser, router]);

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
      const result = await login(name.trim(), password, false, "admin");

      if (result && result.roleMismatch) {
        setError(
          "Compte client détecté : aucune session n'a été ouverte. Ce compte n'a pas les droits administrateur."
        );
        return;
      }

      if (!result) {
        setError("Identifiants fournisseur incorrects.");
        return;
      }

      router.push("/admin");
    } finally {
      attemptingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card admin-auth">
        <div className="auth-main">
          <Link
            href="/login"
            className="brand auth-mobile-brand"
            aria-label="Romepharm — espace fournisseur"
            data-testid="link-admin-logo-mobile"
          >
            <BrandMark />
            <div className="brand-copy">
              <div className="brand-name">Romepharm</div>
              <div className="brand-sub">Parapharmacie</div>
            </div>
          </Link>

          <form className="auth-form" onSubmit={submit}>
            <Link className="auth-back" href="/login" data-testid="link-back-client-login">
              <ArrowLeft size={13} />
              Retour à l&apos;espace client
            </Link>

            <div className="admin-auth-head">
              <div className="admin-auth-icon">
                <ShieldCheck size={18} />
              </div>
              <div>
                <div className="eyebrow">Espace fournisseur</div>
                <h1 className="auth-form-title">Connexion admin</h1>
                <p className="auth-form-sub">
                  Accédez au portail de gestion Romepharm.
                </p>
              </div>
            </div>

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
              <label htmlFor="admin-name">Nom d'utilisateur</label>
              <div className="input-wrap">
                <User size={15} />
                <input
                  id="admin-name"
                  className="text-input"
                  type="text"
                  autoComplete="username"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Identifiant fournisseur"
                  data-testid="input-admin-name"
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="admin-password">Mot de passe</label>
              <div className="input-wrap">
                <Lock size={15} />
                <input
                  id="admin-password"
                  className="text-input has-toggle"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  data-testid="input-admin-password"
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

            <button
              type="submit"
              className="button button-primary"
              style={{ width: "100%" }}
              disabled={loading}
              data-testid="button-admin-login"
            >
              <LogIn size={15} />
              {loading ? "Connexion..." : "Se connecter"}
            </button>
          </form>
        </div>

        <aside className="auth-side admin-side">
          <div className="brand">
            <BrandMark />
            <div className="brand-copy">
              <div className="brand-name">Romepharm</div>
              <div className="brand-sub">Parapharmacie</div>
            </div>
          </div>

          <h2>Gérez vos stocks, sans détour.</h2>
          <p className="tagline">
            Portail réservé au fournisseur : produits, commandes, clients et
            statistiques en temps réel.
          </p>

          <div className="auth-features">
            <div className="auth-feature">
              <span>
                <ShoppingCart size={13} />
              </span>
              Gestion des commandes et livraisons
            </div>
            <div className="auth-feature">
              <span>
                <Package size={13} />
              </span>
              Catalogue, prix et disponibilités
            </div>
            <div className="auth-feature">
              <span>
                <Clock3 size={13} />
              </span>
              Tableau de bord et statistiques
            </div>
          </div>

          <div className="auth-stat">
            <div>
              <b>24/7</b>
              <span>Disponible</span>
            </div>
            <div>
              <b>100%</b>
              <span>En ligne</span>
            </div>
            <div>
              <b>Sécurisé</b>
              <span>Accès privé</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
