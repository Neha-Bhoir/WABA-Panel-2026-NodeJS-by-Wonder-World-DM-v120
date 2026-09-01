'use client';
import React, { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { Settings as SettingsIcon, Lock } from 'lucide-react';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Textarea from '@/components/ui/Textarea';
import { adminPartnersApi } from '@/lib/api';
import toast from 'react-hot-toast';

interface Form {
  enabled: boolean;
  defaultCommissionRate: string;
  recurringCommission: boolean;
  clearingDays: string;
  minWithdrawAmount: string;
  maskCustomerContact: boolean;
  signupOpen: boolean;
  terms: string;
}

const Toggle = ({ checked, onChange, label, hint, disabled }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean;
}) => (
  <label className={`flex items-start justify-between gap-4 py-3 ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
    <span>
      <span className="block text-sm font-medium text-gray-800">{label}</span>
      {hint && <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>}
    </span>
    <input type="checkbox" className="mt-1 w-4 h-4 accent-emerald-600" checked={checked} disabled={disabled}
      onChange={(e) => onChange(e.target.checked)} />
  </label>
);

export default function AffiliateSettingsPage() {
  const [licensed, setLicensed] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminPartnersApi.settings()
      .then((r) => {
        const d = r.data.data;
        setLicensed(!!d.licensed);
        setForm({
          enabled: d.enabled === true,
          defaultCommissionRate: String(d.defaultCommissionRate ?? 20),
          recurringCommission: d.recurringCommission === true,
          clearingDays: String(d.clearingDays ?? 15),
          minWithdrawAmount: String(d.minWithdrawAmount ?? 1000),
          maskCustomerContact: d.maskCustomerContact === true,
          signupOpen: d.signupOpen === true,
          terms: d.terms || '',
        });
      })
      .catch(() => toast.error('Could not load affiliate settings'));
  }, []);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      await adminPartnersApi.saveSettings({
        enabled: form.enabled,
        defaultCommissionRate: Number(form.defaultCommissionRate),
        recurringCommission: form.recurringCommission,
        clearingDays: Number(form.clearingDays),
        minWithdrawAmount: Number(form.minWithdrawAmount),
        maskCustomerContact: form.maskCustomerContact,
        signupOpen: form.signupOpen,
        terms: form.terms,
      });
      toast.success('Affiliate settings saved');
    } catch (err) {
      toast.error(isAxiosError(err) ? err.response?.data?.message || 'Could not save settings' : 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <p className="text-sm text-gray-400 py-8 text-center">Loading…</p>;

  return (
    <div className="space-y-6">
      <div className="page-hero flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><SettingsIcon className="w-6 h-6" /> Affiliate Settings</h1>
          <p className="text-emerald-50 text-sm mt-1">Configure the partner commission rate and payout rules</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={licensed ? 'success' : 'danger'} size="md">{licensed ? 'Add-on licensed' : 'Add-on not licensed'}</Badge>
          <Button onClick={save} loading={saving}>Save Settings</Button>
        </div>
      </div>

      {!licensed && (
        <Card className="border border-amber-200 bg-amber-50/60">
          <p className="text-sm text-amber-800 flex items-start gap-2">
            <Lock className="w-4 h-4 mt-0.5 shrink-0" />
            Affiliate Partners is a premium add-on. Enable it for this domain in the KKHS Media store — until then the module cannot be switched on and all partner routes stay blocked. Existing affiliate data is kept safe.
          </p>
        </Card>
      )}

      <Card>
        <h3 className="text-base font-semibold text-gray-900">Program Status</h3>
        <p className="text-sm text-gray-500 mt-1 mb-2">Turn the affiliate program on or off panel-wide.</p>
        <Toggle
          label="Affiliate Partner Module Enabled"
          hint="Turns the partner portal, registration and commission tracking on for this panel"
          checked={form.enabled}
          disabled={!licensed}
          onChange={(v) => setForm({ ...form, enabled: v })}
        />
      </Card>

      <Card>
        <h3 className="text-base font-semibold text-gray-900">Commission &amp; Payouts</h3>
        <p className="text-sm text-gray-500 mt-1 mb-2">
          Applies to every partner unless overridden individually on the Partners page.
        </p>
        <div className="divide-y divide-gray-100">
          <Toggle
            label="Commission on renewals too"
            hint="Off = commission only on a customer's first payment"
            checked={form.recurringCommission}
            onChange={(v) => setForm({ ...form, recurringCommission: v })}
          />
          <Toggle
            label="Partner signup open"
            hint="Off = only admins can create partner accounts"
            checked={form.signupOpen}
            onChange={(v) => setForm({ ...form, signupOpen: v })}
          />
          <Toggle
            label="Mask customer contact details"
            hint="Partners see masked phone/email of the customers they referred"
            checked={form.maskCustomerContact}
            onChange={(v) => setForm({ ...form, maskCustomerContact: v })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
          <Input label="Default commission rate (%)" type="number" min={0} max={100}
            value={form.defaultCommissionRate} onChange={(e) => setForm({ ...form, defaultCommissionRate: e.target.value })} />
          <Input label="Clearing period (days)" type="number" min={0} max={180}
            value={form.clearingDays} onChange={(e) => setForm({ ...form, clearingDays: e.target.value })} />
          <Input label="Minimum withdrawal (₹)" type="number" min={0}
            value={form.minWithdrawAmount} onChange={(e) => setForm({ ...form, minWithdrawAmount: e.target.value })} />
        </div>

        <div className="mt-4">
          <Textarea label="Program terms (shown to partners)" rows={6}
            value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} />
        </div>
      </Card>
    </div>
  );
}
