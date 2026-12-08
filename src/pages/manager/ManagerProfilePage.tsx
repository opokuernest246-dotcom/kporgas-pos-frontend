import { useState, type FormEvent } from "react";
import { useToast } from "../../components/Toast";
import { Field, PageHeader, btnPrimary, inputCls } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { api, errorMessage } from "../../services/api";
import type { AuthUser } from "../../types";

export function ManagerProfilePage() {
  const { user } = useAuth();
  const toast = useToast();
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch<{ user: AuthUser }>("/auth/profile", { phone });
      setPhone(data.user.phone ?? "");
      toast("Manager profile saved");
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Manager profile" />
      <p className="mt-1 text-sm text-ink-soft">Set a phone number for low-stock SMS alerts.</p>
      <form className="mt-5 max-w-md" onSubmit={save}>
        <Field label="SMS phone number">
          <input type="tel" autoComplete="tel" className={inputCls} value={phone} maxLength={20}
            onChange={event => setPhone(event.target.value)} placeholder="+233 24 123 4567" />
        </Field>
        <p className="mt-2 text-xs text-ink-soft">Active Managers with a saved number receive alerts when a product reaches its low-stock threshold at a branch.</p>
        <button className={`${btnPrimary} mt-5`} disabled={saving}>{saving ? "Saving…" : "Save phone number"}</button>
      </form>
    </div>
  );
}
