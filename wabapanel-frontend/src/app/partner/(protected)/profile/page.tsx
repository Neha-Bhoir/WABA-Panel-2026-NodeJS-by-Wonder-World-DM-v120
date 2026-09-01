'use client';
import React, { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { Copy } from 'lucide-react';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import { partnerApi } from '@/lib/api';
import { usePartnerAuthStore } from '@/stores/partnerAuthStore';
import { inr, kycStatusLabel, kycStatusVariant } from '@/lib/affiliateLabels';
import toast from 'react-hot-toast';

const emptyPayout = {
  method: '' as '' | 'upi' | 'bank',
  upiId: '',
  bankAccountName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  bankName: '',
};

export default function PartnerProfilePage() {
  const { profile, account, loadPartner, setProfile } = usePartnerAuthStore();
  const [form, setForm] = useState({ name: '', phone: '' });
  const [payout, setPayout] = useState(emptyPayout);
  const [saving, setSaving] = useState(false);
  const [savingPayout, setSavingPayout] = useState(false);

  useEffect(() => {
    if (profile) setForm({ name: profile.name || '', phone: profile.phone || '' });
  }, [profile]);

  useEffect(() => {
    if (account?.payoutDetails) setPayout({ ...emptyPayout, ...account.payoutDetails });
  }, [account]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await partnerApi.updateProfile(form);
      setProfile(res.data.data);
      await loadPartner();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(isAxiosError(err) ? err.response?.data?.message || 'Could not update profile' : 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  const savePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayout(true);
    try {
      await partnerApi.savePayoutDetails(payout);
      await loadPartner();
      toast.success('Payout details saved');
    } catch (err) {
      toast.error(isAxiosError(err) ? err.response?.data?.message || 'Could not save payout details' : 'Could not save payout details');
    } finally {
      setSavingPayout(false);
    }
  };

  const copyCode = () => {
    if (!account?.code) return;
    navigator.clipboard.writeText(account.code)
      .then(() => toast.success('Referral code copied'))
      .catch(() => toast.error('Could not copy code'));
  };

  const initial = (profile?.name || 'P').charAt(0).toUpperCase();

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="page-hero">
        <h1 className="text-2xl font-bold">Profile</h1>
        <p className="text-emerald-50 text-sm mt-1">Your affiliate partner account and payout details</p>
      </div>

      <Card>
        <div className="flex items-center gap-4">
          <span className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 text-2xl font-semibold flex items-center justify-center shrink-0">
            {initial}
          </span>
          <div>
            <p className="text-xl font-semibold text-gray-900">{profile?.name || '—'}</p>
            <div className="flex items-center gap-2 mt-1.5">
              <Badge variant="success">Affiliate Partner</Badge>
              <button
                onClick={copyCode}
                className="inline-flex items-center gap-1.5 rounded-md bg-violet-50 text-violet-700 text-xs font-semibold font-mono px-2 py-1 hover:bg-violet-100"
              >
                {account?.code || '—'}
                <Copy className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="h-px bg-gray-100 my-5" />

        <h3 className="text-base font-semibold text-gray-900 mb-4">Account Details</h3>
        <form onSubmit={save} className="space-y-4">
          <Input label="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Input label="Email" value={profile?.email || ''} disabled />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Button type="submit" loading={saving}>Save Changes</Button>
        </form>
      </Card>

      <Card>
        <h3 className="text-base font-semibold text-gray-900">Payout Details</h3>
        <p className="text-sm text-gray-500 mt-1 mb-4">Used as the default for new withdrawal requests.</p>
        <form onSubmit={savePayout} className="space-y-4">
          <Select
            label="Preferred Method"
            value={payout.method}
            onChange={(e) => setPayout({ ...payout, method: e.target.value as '' | 'upi' | 'bank' })}
            options={[
              { value: '', label: 'Not set' },
              { value: 'upi', label: 'UPI' },
              { value: 'bank', label: 'Bank Transfer' },
            ]}
          />
          {payout.method === 'upi' && (
            <Input label="UPI ID" placeholder="name@bank" value={payout.upiId} onChange={(e) => setPayout({ ...payout, upiId: e.target.value })} />
          )}
          {payout.method === 'bank' && (
            <>
              <Input label="Account Holder Name" value={payout.bankAccountName} onChange={(e) => setPayout({ ...payout, bankAccountName: e.target.value })} />
              <Input label="Account Number" value={payout.bankAccountNumber} onChange={(e) => setPayout({ ...payout, bankAccountNumber: e.target.value })} />
              <Input label="IFSC Code" value={payout.bankIfsc} onChange={(e) => setPayout({ ...payout, bankIfsc: e.target.value })} />
              <Input label="Bank Name" value={payout.bankName} onChange={(e) => setPayout({ ...payout, bankName: e.target.value })} />
            </>
          )}
          <Button type="submit" loading={savingPayout}>Save Payout Details</Button>
        </form>
      </Card>

      <Card>
        <h3 className="text-base font-semibold text-gray-900 mb-4">Partner Account</h3>
        <dl className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-gray-500">Account Status</dt>
            <dd><Badge variant={account?.status === 'active' ? 'success' : 'danger'}>{account?.status === 'active' ? 'Active' : 'Suspended'}</Badge></dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-gray-500">KYC</dt>
            <dd>
              <Badge variant={kycStatusVariant[account?.kycStatus || 'not_started']}>
                {kycStatusLabel[account?.kycStatus || 'not_started']}
              </Badge>
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-gray-500">Commission Rate</dt>
            <dd className="font-semibold text-gray-900">{account?.settings.commissionRate ?? 0}%</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-gray-500">Commission Type</dt>
            <dd className="text-gray-900">{account?.settings.recurringCommission ? 'First sale + renewals' : 'First sale only'}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-gray-500">Clearing Period</dt>
            <dd className="text-gray-900">{account?.settings.clearingDays ?? 0} days</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-gray-500">Minimum Withdrawal</dt>
            <dd className="text-gray-900">{inr(account?.settings.minWithdrawAmount)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-gray-500">Wallet Balance</dt>
            <dd className="font-semibold text-emerald-700">{inr(account?.walletBalance)}</dd>
          </div>
        </dl>
      </Card>

      {account?.settings.terms && (
        <Card>
          <h3 className="text-base font-semibold text-gray-900 mb-2">Program Terms</h3>
          <p className="text-sm text-gray-600 whitespace-pre-line">{account.settings.terms}</p>
        </Card>
      )}
    </div>
  );
}
