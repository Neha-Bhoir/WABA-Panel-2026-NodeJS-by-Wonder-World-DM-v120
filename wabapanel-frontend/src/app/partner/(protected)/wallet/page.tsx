'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Wallet, TrendingUp, TrendingDown, CircleArrowDown, Clock } from 'lucide-react';
import Card, { StatCard } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { partnerApi } from '@/lib/api';
import { inr, withdrawalStatusLabel, withdrawalStatusVariant } from '@/lib/affiliateLabels';
import toast from 'react-hot-toast';

interface WalletTxn {
  _id: string;
  type: 'credit' | 'debit';
  amount: number;
  balanceAfter: number;
  category: string;
  description: string;
  createdAt: string;
}

interface Payout {
  _id: string;
  amount: number;
  status: string;
  createdAt: string;
  processedAt?: string;
  reference?: string;
  adminNote?: string;
  payoutSnapshot?: { method?: string };
}

interface WalletData {
  balance: number;
  pendingClearing: number;
  totalEarned: number;
  pendingWithdrawal: number;
  totalPaidOut: number;
  minWithdrawAmount: number;
  transactions: WalletTxn[];
  payouts: Payout[];
}

const categoryLabel: Record<string, string> = {
  commission: 'Commission',
  withdrawal: 'Withdrawal',
  withdrawal_refund: 'Withdrawal refund',
  reversal: 'Commission reversed',
  adjustment: 'Adjustment',
};

export default function PartnerWalletPage() {
  const [data, setData] = useState<WalletData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    partnerApi.wallet()
      .then((res) => setData(res.data.data))
      .catch(() => toast.error('Could not load your wallet'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-sm text-gray-400 py-8 text-center">Loading…</p>;
  if (!data) return <Card>Could not load your wallet. Please refresh.</Card>;

  return (
    <div className="space-y-6">
      <div className="page-hero flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Wallet</h1>
          <p className="text-emerald-50 text-sm mt-1">Your commission balance and full transaction history</p>
        </div>
        <Link href="/partner/withdraw-request">
          <Button variant="secondary" icon={<CircleArrowDown className="w-4 h-4" />}>Request Withdrawal</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Available Balance" value={inr(data.balance)} icon={<Wallet className="w-6 h-6" />} color="emerald" />
        <StatCard title="Total Earned" value={inr(data.totalEarned)} icon={<TrendingUp className="w-6 h-6" />} color="blue" />
        <StatCard title="Total Withdrawn" value={inr(data.totalPaidOut)} icon={<TrendingDown className="w-6 h-6" />} color="purple" />
        <StatCard title="Pending Withdrawal" value={inr(data.pendingWithdrawal)} icon={<Clock className="w-6 h-6" />} color="yellow" />
      </div>

      <Card padding={false}>
        <h3 className="text-base font-semibold text-gray-900 px-5 pt-5 pb-3">Transaction History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-500 bg-gray-50/70 border-y border-gray-100">
                <th className="py-3 px-5">Description</th>
                <th className="py-3 px-5">Type</th>
                <th className="py-3 px-5">Amount</th>
                <th className="py-3 px-5">Balance After</th>
                <th className="py-3 px-5">Date</th>
              </tr>
            </thead>
            <tbody>
              {data.transactions.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-gray-500">No wallet transactions yet</td></tr>
              )}
              {data.transactions.map((t) => (
                <tr key={t._id} className="border-b border-gray-50 last:border-0">
                  <td className="py-3 px-5 text-gray-900">{t.description || categoryLabel[t.category] || t.category}</td>
                  <td className="py-3 px-5">
                    <Badge variant={t.type === 'credit' ? 'success' : 'danger'}>{t.type === 'credit' ? 'Credit' : 'Debit'}</Badge>
                  </td>
                  <td className={`py-3 px-5 font-semibold ${t.type === 'credit' ? 'text-emerald-700' : 'text-red-600'}`}>
                    {t.type === 'credit' ? '+' : '−'}{inr(t.amount)}
                  </td>
                  <td className="py-3 px-5 text-gray-700">{inr(t.balanceAfter)}</td>
                  <td className="py-3 px-5 text-gray-500">{new Date(t.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card padding={false}>
        <h3 className="text-base font-semibold text-gray-900 px-5 pt-5 pb-3">Payout History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-500 bg-gray-50/70 border-y border-gray-100">
                <th className="py-3 px-5">Requested</th>
                <th className="py-3 px-5">Amount</th>
                <th className="py-3 px-5">Method</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5">Processed</th>
                <th className="py-3 px-5">Note</th>
              </tr>
            </thead>
            <tbody>
              {data.payouts.length === 0 && (
                <tr><td colSpan={6} className="py-10 text-center text-gray-500">No payouts yet</td></tr>
              )}
              {data.payouts.map((p) => (
                <tr key={p._id} className="border-b border-gray-50 last:border-0">
                  <td className="py-3 px-5 text-gray-500">{new Date(p.createdAt).toLocaleDateString()}</td>
                  <td className="py-3 px-5 font-semibold text-gray-900">{inr(p.amount)}</td>
                  <td className="py-3 px-5 text-gray-500 uppercase">{p.payoutSnapshot?.method || '—'}</td>
                  <td className="py-3 px-5">
                    <Badge variant={withdrawalStatusVariant[p.status] || 'default'}>
                      {withdrawalStatusLabel[p.status] || p.status}
                    </Badge>
                  </td>
                  <td className="py-3 px-5 text-gray-500">{p.processedAt ? new Date(p.processedAt).toLocaleDateString() : '—'}</td>
                  <td className="py-3 px-5 text-gray-500 text-xs">{p.reference || p.adminNote || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="text-xs text-gray-400">Minimum withdrawal amount is {inr(data.minWithdrawAmount)}.</p>
    </div>
  );
}
