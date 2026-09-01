'use client';
import React, { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { Search, Undo2, CheckCircle2, XCircle, Info } from 'lucide-react';
import Card, { StatCard } from '@/components/ui/Card';
import Table, { type Column } from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';
import { adminPartnersApi } from '@/lib/api';
import { inr, commissionStatusLabel, commissionStatusVariant, commissionTypeLabel } from '@/lib/affiliateLabels';
import toast from 'react-hot-toast';

interface CommissionRow {
  _id: string; type: string; saleAmount: number; rate: number; amount: number; status: string;
  clearsAt: string | null; creditedAt: string | null; createdAt: string; note: string; plan: string;
  partner: { _id: string; code: string; name: string } | null;
  customer: { _id: string; name: string; email: string } | null;
}

export default function AdminCommissionsPage() {
  const [rows, setRows] = useState<CommissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [reverse, setReverse] = useState<CommissionRow | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = React.useCallback(() => {
    setLoading(true);
    adminPartnersApi.commissions({ status: status || undefined, page, limit: 25 })
      .then((r) => {
        setRows(r.data.data || []);
        setPages(r.data.pagination?.pages || 1);
        setTotal(r.data.pagination?.total || 0);
      })
      .catch(() => toast.error('Could not load commissions'))
      .finally(() => setLoading(false));
  }, [status, page]);

  useEffect(() => { load(); }, [load]);

  const doReverse = async () => {
    if (!reverse) return;
    setSaving(true);
    try {
      await adminPartnersApi.reverseCommission(reverse._id, note);
      toast.success('Commission reversed');
      setReverse(null);
      setNote('');
      load();
    } catch (e) {
      toast.error(isAxiosError(e) ? e.response?.data?.message || 'Could not reverse commission' : 'Could not reverse commission');
    } finally {
      setSaving(false);
    }
  };

  const filtered = rows.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [c.partner?.name, c.partner?.code, c.customer?.name, c.customer?.email].some((v) => (v || '').toLowerCase().includes(q));
  });

  const credited = filtered.filter((c) => c.status === 'credited').reduce((s, c) => s + c.amount, 0);
  const reversedTotal = filtered.filter((c) => c.status === 'reversed').reduce((s, c) => s + c.amount, 0);

  const columns: Column<CommissionRow>[] = [
    {
      key: 'partner', title: 'Partner',
      render: (c) => (
        <div>
          <p className="font-medium text-gray-900">{c.partner?.name || '—'}</p>
          <p className="text-xs font-mono text-gray-400">{c.partner?.code}</p>
        </div>
      ),
    },
    {
      key: 'customer', title: 'Source',
      render: (c) => (
        <div>
          <p className="text-sm text-gray-900">{c.customer?.name || '—'}</p>
          <p className="text-xs text-gray-500">{c.plan}</p>
        </div>
      ),
    },
    { key: 'type', title: 'Type', render: (c) => <Badge variant={c.type === 'renewal' ? 'info' : 'default'}>{commissionTypeLabel[c.type] || c.type}</Badge> },
    { key: 'sale', title: 'Sale Amount', render: (c) => <span className="text-sm">{inr(c.saleAmount)}</span> },
    { key: 'rate', title: 'Rate', render: (c) => <span className="text-sm">{c.rate}%</span> },
    { key: 'amount', title: 'Commission', render: (c) => <span className="text-sm font-semibold">{inr(c.amount)}</span> },
    {
      key: 'date', title: 'Date',
      render: (c) => (
        <div className="text-xs text-gray-500">
          <p>{new Date(c.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
          {c.status === 'pending' && c.clearsAt && <p>clears {new Date(c.clearsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>}
          {c.status === 'credited' && c.creditedAt && <p>credited {new Date(c.creditedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>}
        </div>
      ),
    },
    { key: 'status', title: 'Status', render: (c) => <Badge variant={commissionStatusVariant[c.status]}>{commissionStatusLabel[c.status]}</Badge> },
    {
      key: 'actions', title: '',
      render: (c) => c.status !== 'reversed' ? (
        <button className="p-1.5 text-gray-400 hover:text-red-600" title="Reverse commission" onClick={() => setReverse(c)}>
          <Undo2 className="w-4 h-4" />
        </button>
      ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="page-hero">
        <h1 className="text-2xl font-bold">Commissions</h1>
        <p className="text-emerald-50 text-sm mt-1">Every commission earned across all affiliate partners</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard title="Credited (this page)" value={inr(credited)} icon={<CheckCircle2 className="w-6 h-6" />} color="emerald" />
        <StatCard title="Reversed (this page)" value={inr(reversedTotal)} icon={<XCircle className="w-6 h-6" />} color="red" />
      </div>

      <Card className="border border-blue-100 bg-blue-50/60">
        <p className="text-sm text-blue-800 flex items-start gap-2">
          <Info className="w-4 h-4 mt-0.5 shrink-0" />
          Commissions are credited automatically once a referred customer&apos;s payment completes and the clearing period ends —
          there is no manual approval step. See the Dashboard for program-wide totals.
        </p>
      </Card>

      <Card padding={false} className="p-4">
        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-[220px]">
            <Input placeholder="Search by partner or customer..." value={search} onChange={(e) => setSearch(e.target.value)} icon={<Search className="w-4 h-4" />} />
          </div>
          <div className="w-44">
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} options={[
              { value: '', label: 'All statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'credited', label: 'Credited' },
              { value: 'reversed', label: 'Reversed' },
            ]} />
          </div>
        </div>
      </Card>

      <Table columns={columns} data={filtered} loading={loading} emptyText="No commissions yet"
        pagination={{ page, totalPages: pages, total, onPageChange: setPage }} />

      <Modal isOpen={!!reverse} onClose={() => setReverse(null)} title="Reverse commission">
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Reversing {inr(reverse?.amount)} for <strong>{reverse?.partner?.name}</strong>. If it was already credited, the amount is
            debited from the partner wallet and the referral totals are corrected.
          </p>
          <Input label="Reason (shown in the wallet ledger)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Refund / chargeback" />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReverse(null)}>Cancel</Button>
            <Button variant="danger" onClick={doReverse} loading={saving}>Reverse</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
