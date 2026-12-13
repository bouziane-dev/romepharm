"use client";

import { useState } from "react";
import { Globe } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import { useStore } from "@/components/store";

export default function AdminSite() {
  const { siteSettings, updateSiteSettings, showToast } = useStore();
  const [form, setForm] = useState({ ...siteSettings });

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = () => {
    updateSiteSettings(form);
    showToast("Paramètres du site mis à jour");
  };

  return (
    <>
      <PageHeader
        eyebrow="Configuration"
        title="Éditer le site"
        description="Modifiez les informations affichées sur le site vitrine (page contact, coordonnées, horaires)."
        action={
          <Button onClick={save} data-testid="button-save-site">
            <Globe size={15} />
            Enregistrer
          </Button>
        }
      />

      <div className="surface" style={{ padding: 25, maxWidth: 640 }}>
        <h2 className="order-card-title" style={{ marginBottom: 20 }}>Page Contact</h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="site-phone">Téléphone</label>
            <input id="site-phone" className="text-input" value={form.phone} onChange={update("phone")} data-testid="input-site-phone" />
          </div>
          <div className="field">
            <label htmlFor="site-email">E-mail</label>
            <input id="site-email" className="text-input" type="email" value={form.email} onChange={update("email")} data-testid="input-site-email" />
          </div>
          <div className="field">
            <label htmlFor="site-address">Adresse du dépôt</label>
            <input id="site-address" className="text-input" value={form.address} onChange={update("address")} data-testid="input-site-address" />
          </div>
          <div className="field">
            <label htmlFor="site-hours">Horaires d'ouverture</label>
            <input id="site-hours" className="text-input" value={form.hours} onChange={update("hours")} data-testid="input-site-hours" />
          </div>
          <div className="field">
            <label htmlFor="site-support">Délai de réponse</label>
            <input id="site-support" className="text-input" value={form.supportHours} onChange={update("supportHours")} data-testid="input-site-support" />
          </div>
        </div>
      </div>
    </>
  );
}
