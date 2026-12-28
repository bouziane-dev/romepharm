"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { useStore } from "@/components/store";
import PageHeader from "@/components/ui/PageHeader";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { formatDA } from "@/lib/format";

export default function ProfilePage() {
  const { showToast, orders, currentUser, updateProfile } = useStore();
  const [editOpen, setEditOpen] = useState(false);

  const initials = (currentUser && (currentUser.shortName || currentUser.name || "")[0]) || "P";
  const profileName =
    (currentUser && (currentUser.shortName || currentUser.name)) || "";

  const [form, setForm] = useState(() => ({
    name: (currentUser && currentUser.name) || "",
    shortName: (currentUser && currentUser.shortName) || "",
    email: (currentUser && currentUser.email) || "",
    phone: (currentUser && currentUser.phone) || "",
    address: (currentUser && currentUser.address) || "",
  }));

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async () => {
    const trimmed = {
      name: form.name.trim(),
      shortName: form.shortName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
    };
    await updateProfile(trimmed);
    setEditOpen(false);
    showToast("Informations mises à jour");
  };

  const allTimeTotal = orders.reduce((sum, o) => sum + o.total, 0);

  return (
    <>
      <PageHeader
        eyebrow="Votre compte professionnel"
        title="Mon profil"
        description="Les informations de votre pharmacie utilisées pour vos commandes et vos factures."
        action={
          <Button variant="secondary" onClick={() => setEditOpen(true)} data-testid="button-edit-profile">
            <Pencil size={15} />
            Modifier les informations
          </Button>
        }
      />

      <div className="profile-grid">
        <section className="surface profile-card profile-hero">
          <div className="profile-avatar">{initials}</div>
          <h2>{profileName}</h2>
        </section>

        <section className="surface profile-card">
          <h2 className="profile-section-title">Compte client</h2>
          <div className="info-grid">
            <div>
              <div className="info-label">Identifiant</div>
              <div className="info-value mono">
                {(currentUser && currentUser.name) || "—"}
              </div>
            </div>
            <div>
              <div className="info-label">Statut</div>
              <div className="info-value">
                <span className="status status-green">
                  <i className="stock-dot" />
                  Compte actif
                </span>
              </div>
            </div>
            <div>
              <div className="info-label">Dernière commande</div>
              <div className="info-value">{orders.length ? orders[0]?.date : "—"}</div>
            </div>
          </div>
        </section>

        <section className="surface profile-card">
          <h2 className="profile-section-title">Coordonnées de livraison</h2>
          <div className="info-grid">
            <div>
              <div className="info-label">Adresse</div>
              <div className="info-value">
                {(form.address || "—").split(", ")[0]}
                <br />
                {(form.address || "—").split(", ").slice(1).join(", ")}
              </div>
            </div>
            <div>
              <div className="info-label">Téléphone</div>
              <div className="info-value">{form.phone || "—"}</div>
            </div>
            <div>
              <div className="info-label">E-mail</div>
              <div className="info-value">{form.email || "—"}</div>
            </div>
          </div>
        </section>

        <section className="surface profile-card" style={{ gridColumn: "1 / -1" }}>
          <h2 className="profile-section-title">Historique des commandes</h2>
          <div className="surface table-surface" style={{ marginTop: 14, border: "none", boxShadow: "none" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>N° commande</th>
                  <th>Date</th>
                  <th>Références</th>
                  <th>Statut</th>
                  <th style={{ textAlign: "right" }}>Total TTC</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td data-label="N° commande">
                      <Link href={`/orders/${encodeURIComponent(o.id)}`} className="mono" style={{ color: "hsl(var(--primary))", fontWeight: 700, textDecoration: "none" }}>
                        {o.id}
                      </Link>
                    </td>
                    <td data-label="Date">{o.date}</td>
                    <td data-label="Références">{o.lines.length}</td>
                    <td data-label="Statut">
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td data-label="Total TTC" style={{ textAlign: "right" }}>
                      <strong className="mono">{formatDA(o.total)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} style={{ textAlign: "right", fontWeight: 700, fontSize: 12 }}>Total toutes commandes</td>
                  <td style={{ textAlign: "right" }}>
                    <strong className="mono" style={{ color: "hsl(var(--primary))", fontSize: 13 }}>{formatDA(allTimeTotal)}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Modifier les informations">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="pf-name">Raison sociale</label>
            <input id="pf-name" className="text-input" value={form.name} onChange={update("name")} />
          </div>
          <div className="field">
            <label htmlFor="pf-short">Nom du contact</label>
            <input id="pf-short" className="text-input" value={form.shortName} onChange={update("shortName")} />
          </div>
          <div className="field">
            <label htmlFor="pf-email">E-mail</label>
            <input id="pf-email" className="text-input" type="email" value={form.email} onChange={update("email")} />
          </div>
          <div className="field">
            <label htmlFor="pf-phone">Téléphone</label>
            <input id="pf-phone" className="text-input" value={form.phone} onChange={update("phone")} />
          </div>
          <div className="field full">
            <label htmlFor="pf-address">Adresse</label>
            <input id="pf-address" className="text-input" value={form.address} onChange={update("address")} />
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 18, flexWrap: "wrap" }}>
          <Button variant="secondary" onClick={() => setEditOpen(false)}>
            Annuler
          </Button>
          <Button onClick={save}>Enregistrer</Button>
        </div>
      </Modal>
    </>
  );
}
