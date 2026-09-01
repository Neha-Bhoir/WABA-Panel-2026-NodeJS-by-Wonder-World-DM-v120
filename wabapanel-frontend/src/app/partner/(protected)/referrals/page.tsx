'use client';
import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import ReferralTable, { PartnerReferral } from '@/components/partner/ReferralTable';
import { partnerApi } from '@/lib/api';
import toast from 'react-hot-toast';

export default function PartnerReferralsPage() {
  const [rows, setRows] = useState<PartnerReferral[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setLoading(true);
    partnerApi.customers(status ? { status } : undefined)
      .then((res) => setRows(res.data.data || []))
      .catch(() => toast.error('Could not load your referrals'))
      .finally(() => setLoading(false));
  }, [status]);

  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [r.customer.name, r.customer.email, r.customer.phone].some((v) => (v || '').toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <div className="page-hero">
        <h1 className="text-2xl font-bold">My Referrals</h1>
        <p className="text-emerald-50 text-sm mt-1">Every customer you have referred, with the revenue and commission they generated</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <Input
            placeholder="Search by customer name or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </div>
        <div className="sm:w-56">
          <Select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'signed_up', label: 'Signed Up' },
              { value: 'converted', label: 'Converted' },
            ]}
          />
        </div>
      </div>

      <ReferralTable rows={filtered} loading={loading} />
    </div>
  );
}
