"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, UserPlus, Eye, Trash2 } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useStore } from "@/components/store";
import { formatDA, formatShortDate } from "@/lib/format";

export default function AdminClients() {
  const { users, addUser, removeUser, orders, showToast } = useStore();
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [role, setRole] = useState("client");
  const [form, setForm] = useState({
    name: "",
    password: "",
    phone: "",
    address: "",
  });

  const at = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const lastOrderBy = useMemo(() => {
    const map = {};
    for (const o of orders) {
      const buyer = o.clientName || o.clientId || o.userName;
      const date = o.date || o.updatedAt;
      const ts = date ? new Date(date).getTime() : 0;
      if (!map[buyer] || ts > map[buyer].ts) {
        map[buyer] = { ts, date };
      }
    }
    return map;
  }, [orders]);

  const lastOrderFor = (u) => {
    const key =
      u.pharmacyName || u.name || u.username || (u.clientName ? u.clientName : "");
    const entry = lastOrderBy[key];
    return entry ? formatShortDate(entry.date) : "—";
  };

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    let arr = users.filter((u) => u.role === "client");
    if (q) {
      arr = arr.filter((u) =>
        `${u.name || ""} ${u.username || ""} ${u.phone || ""} ${u.address || ""}`
          .toLowerCase()
          .includes(q)
      );
    }
    return [...arr].sort((a, b) => {
      const na = (a.name || "").toLowerCase();
      const nb = (b.name || "").toLowerCase();
      return na.localeCompare(nb);
    });
  }, [users, query]);

  const displayName = (u) => u.name || u.username || "Client";
  const username = (u) => u.name || u.username || "";

  const handleAdd = async () => {
    const trimmed = form.name.trim();
    const password = form.password.trim();
    if (!trimmed || !password) {
      showToast("Nom d'utilisateur et mot de passe requis");
      return;
    }
    if (password.length < 8) {
      showToast("Le mot de passe doit contenir au moins 8 caractères");
      return;
    }
    if (password.length > 72) {
      showToast("Le mot de passe est trop long (72 caractères maximum)");
      return;
    }
    if (users.some((u) => (u.name || u.username) === trimmed)) {
      showToast("Ce nom d'utilisateur existe déjà");
      return;
    }
    try {
      await addUser({
        name: trimmed,
        password,
        phone: form.phone.trim(),
        address: form.address.trim(),
        role,
      });
      setForm({ name: "", password: "", phone: "", address: "" });
      setModalOpen(false);
      showToast(`Compte "${trimmed}" créé`);
    } catch (error) {
      showToast(error?.message || "Impossible de créer le compte. Réessayez.");
    }
  };

  const handleRemove = (id, userName) => {
    removeUser(id);
    showToast(`Compte "${userName}" supprimé`);
  };

  return (
    <>
      <PageHeader
        eyebrow="Portefeuille pharmacies"
        title="Clients"
        description="Vos pharmacies partenaires : comptes de connexion et coordonnées."
        action={
          <Button variant="primary" onClick={() => setModalOpen(true)} data-testid="button-add-client">
            <UserPlus size={15} />
            Nouveau client
          </Button>
        }
      />

      <div className="toolbar">
        <div className="search-wrap">
          <Search size={16} />
          <input
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, téléphone, adresse..."
          />
        </div>
      </div>

      <div className="surface table-surface">
        <table className="data-table">
          <thead>
            <tr>
              <th>Client</th>
              <th>Téléphone</th>
              <th>Encours</th>
              <th>Dernière commande</th>
              <th style={{ width: 90 }}></th>
            </tr>
          </thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td data-label="Client">
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div className="avatar">
                      {(displayName(u).match(/[A-Za-z0-9]/g) || ["?"])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </div>
                    <div>
                      <strong>{displayName(u)}</strong>
                      <span style={{ display: "block", fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
                        @{username(u)}
                      </span>
                    </div>
                  </div>
                </td>
                <td data-label="Téléphone">{u.phone || "—"}</td>
                <td data-label="Encours">
                  <strong className="mono" style={{ color: "#b45309", fontSize: 12 }}>
                    {formatDA(u.encours || 0)}
                  </strong>
                </td>
                <td data-label="Dernière commande">{lastOrderFor(u)}</td>
                <td data-label="Action">
                  <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                    <Link
                      href={`/admin/clients/${u.id}`}
                      className="button button-ghost"
                      style={{ minHeight: 30, padding: "4px 8px" }}
                      title="Voir le profil"
                      data-testid={`link-client-${username(u)}`}
                    >
                      <Eye size={14} />
                    </Link>
                    <button
                      className="button button-ghost"
                      style={{ minHeight: 30, padding: "4px 8px", color: "hsl(var(--destructive))" }}
                      onClick={() => handleRemove(u.id, username(u))}
                      title="Supprimer"
                      data-testid={`button-remove-client-${username(u)}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {list.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: 24, color: "hsl(var(--muted-foreground))", fontSize: 13 }}>
                  Aucun client trouvé
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nouveau client">
        <p style={{ margin: "0 0 12px", fontSize: 12, color: "hsl(var(--muted-foreground))" }}>
          Saisissez d'abord les identifiants de connexion.
        </p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="c-name">Nom d'utilisateur</label>
            <input
              id="c-name"
              className="text-input"
              value={form.name}
              onChange={(e) => at("name", e.target.value)}
              placeholder="ex: nadjet"
              data-testid="input-client-name"
              autoFocus
            />
          </div>
          <div className="field">
            <label htmlFor="c-pass">Mot de passe</label>
            <input
              id="c-pass"
              className="text-input"
              type="password"
              value={form.password}
              onChange={(e) => at("password", e.target.value)}
              placeholder="Mot de passe"
              data-testid="input-client-password"
            />
          </div>
        </div>
        <p style={{ margin: "14px 0 12px", fontSize: 12, color: "hsl(var(--muted-foreground))" }}>
          Puis les coordonnées de la pharmacie.
        </p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="c-phone">Téléphone</label>
            <input
              id="c-phone"
              className="text-input"
              value={form.phone}
              inputMode="numeric"
              onChange={(e) => at("phone", e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="ex: 021634819"
              data-testid="input-client-phone"
            />
          </div>
          <div className="field">
            <label htmlFor="c-address">Adresse</label>
            <input
              id="c-address"
              className="text-input"
              value={form.address}
              onChange={(e) => at("address", e.target.value)}
              placeholder="rue, ville"
              data-testid="input-client-address"
            />
          </div>
          <div className="field">
            <label htmlFor="c-role">Rôle</label>
            <select
              id="c-role"
              className="text-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              data-testid="input-client-role"
            >
              <option value="client">Client</option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 18, flexWrap: "wrap" }}>
          <Button variant="secondary" onClick={() => setModalOpen(false)}>
            Annuler
          </Button>
          <Button onClick={handleAdd} data-testid="button-confirm-add-client">
            Créer le compte
          </Button>
        </div>
      </Modal>
    </>
  );
}
