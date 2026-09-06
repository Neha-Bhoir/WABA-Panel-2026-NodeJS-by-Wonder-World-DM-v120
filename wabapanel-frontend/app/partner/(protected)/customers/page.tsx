'use client';
import React, { useEffect, useState } from 'react';
import ReferralTable, { PartnerReferral } from '@/components/partner/ReferralTable';
import { partnerApi } from '@/lib/api';
import toast from 'react-hot-toast';

export default function PartnerCustomersPage() {
  const [rows, setRows] = useState<PartnerReferral[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    partnerApi.customers()
      .then((res) => setRows(res.data.data || []))
      .catch(() => toast.error('Could not load your customers'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="page-hero">
        <h1 className="text-2xl font-bold">Customers</h1>
        <p className="text-emerald-50 text-sm mt-1">Customers who signed up using your referral link</p>
      </div>

      <ReferralTable rows={rows} loading={loading} />
    </div>
  );
}
