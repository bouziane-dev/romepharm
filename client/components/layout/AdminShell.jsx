"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Boxes,
  Package,
  Layers,
  Users,
  Globe,
  BarChart3,
  LogOut,
  ChevronRight,
  ChevronDown,
  User,
  Check,
} from "lucide-react";
import Brand from "./Brand";
import NotificationDropdown from "@/components/notifications/NotificationDropdown";
import { useStore } from "@/components/store";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/products", label: "Produits", icon: Boxes },
  { href: "/admin/purchases", label: "Achats & stocks", icon: Layers },
  { href: "/admin/orders", label: "Commandes", icon: Package },
  { href: "/admin/clients", label: "Clients", icon: Users },
  { href: "/admin/statistics", label: "Statistiques", icon: BarChart3 },
  { href: "/admin/site", label: "Éditer le site", icon: Globe },
];

const ADMIN_MOBILE_NAV = [
  { href: "/admin", label: "Accueil", icon: LayoutDashboard, exact: true },
  { href: "/admin/products", label: "Produits", icon: Boxes },
  { href: "/admin/purchases", label: "Achats", icon: Layers },
  { href: "/admin/orders", label: "Commandes", icon: Package },
  { href: "/admin/clients", label: "Clients", icon: Users },
  { href: "/admin/statistics", label: "Stats", icon: BarChart3 },
  { href: "/admin/site", label: "Site", icon: Globe },
];

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, toast } = useStore();
  const [userOpen, setUserOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const userRef = useRef(null);

  const current =
    ADMIN_NAV.find((n) =>
      n.exact ? pathname === n.href : pathname.startsWith(n.href)
    ) || ADMIN_NAV[0];

  useEffect(() => {
    if (!userOpen) return;
    const onClickOutside = (e) => {
      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserOpen(false);
      }
    };
    document.addEventListener("pointerdown", onClickOutside);
    return () => document.removeEventListener("pointerdown", onClickOutside);
  }, [userOpen]);

  let adminName = "Admin";
  try {
    const raw = window.localStorage.getItem("romepharm-session");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.name) adminName = parsed.name;
    }
  } catch {}

  return (
    <div className="app-shell">
      <div className="app-layout">
        <aside className="sidebar">
          <Brand href="/admin" />
          <div className="sidebar-label">Administration</div>
          <nav className="nav-stack">
            {ADMIN_NAV.map((item) => {
              const active =
                item.exact ? pathname === item.href : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-link ${active ? "active" : ""}`}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="sidebar-spacer" />
          <div className="sidebar-foot">
            <div className="client-chip">
              <div className="avatar">RP</div>
              <div>
                <strong>Romepharm</strong>
                <span>Service fournisseur</span>
              </div>
            </div>
            <Link
              href="/login"
              className="nav-link"
              onClick={() => logout()}
              data-testid="link-admin-deconnexion"
            >
              <LogOut size={17} />
              <span>Déconnexion</span>
            </Link>
          </div>
        </aside>

        <div className="content">
          <header className="topbar">
            <div className="crumb">
              <Link href="/admin" className="crumb-link">Administration</Link>
              <ChevronRight size={12} />
              <strong>{current.label}</strong>
            </div>
            <div className="topbar-actions">
              <NotificationDropdown
                open={notifOpen}
                onToggle={() => setNotifOpen((v) => !v)}
                onClose={() => setNotifOpen(false)}
              />
              <div className="user-menu-anchor" ref={userRef}>
                <div
                  className="topbar-client"
                  onClick={() => setUserOpen((v) => !v)}
                  data-testid="button-admin-user-menu"
                  role="button"
                  tabIndex={0}
                >
                  <div className="avatar">RP</div>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{adminName}</span>
                  <ChevronDown size={14} color="hsl(var(--muted-foreground))" />
                </div>
                {userOpen ? (
                  <div className="user-menu-panel">
                    <Link
                      href="/admin/clients"
                      className="user-menu-link"
                      onClick={() => setUserOpen(false)}
                    >
                      <User size={15} />
                      Gestion des clients
                    </Link>
                    <div className="menu-sep" />
                    <button
                      className="danger"
                      onClick={() => {
                        setUserOpen(false);
                        logout();
                        router.push("/login");
                      }}
                    >
                      <LogOut size={15} />
                      Déconnexion
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </header>
          <main className="main">{children}</main>
        </div>
      </div>
      <nav className="mobile-menu admin-mobile-menu" aria-label="Navigation administration mobile">
        {ADMIN_MOBILE_NAV.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${active ? "active" : ""}`}
            >
              <Icon size={17} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      {toast ? (
        <div className="toast" data-testid="toast-feedback">
          <Check size={16} color="hsl(var(--accent))" />
          {toast}
        </div>
      ) : null}
    </div>
  );
}
