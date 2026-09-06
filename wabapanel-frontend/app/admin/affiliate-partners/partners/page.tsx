'use client';
import React, { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Plus, Search, Wallet, Pencil, Info, LogIn } from 'lucide-react';
import Card from '@/components/ui/Card';
import Table, { type Column } from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';
import { adminPartnersApi } from '@/lib/api';
import { inr, kycStatusLabel, kycStatusVariant } from '@/lib/affiliateLabels';
import toast from 'react-hot-toast';

interface PartnerDetail extends Omit<PartnerRow, 'referrals'> {
  referrals?: number | unknown[];
  withdrawals?: unknown[];
}

interface PartnerRow {
  _id: string; code: string; status: string; commissionRate: number | null;
  walletBalance: number; totalPaidOut: number; kycStatus: string; createdAt: string;
  user: { _id: string; name: string; email: string; phone?: string } | null;
  referrals: number; conversions: number; commission: number;
}

const err = (e: unknown, fallback: string) =>
  isAxiosError(e) ? e.response?.data?.message || fallback : fallback;

export default function AdminPartnersPage() {
  const pathname = usePathname();
  const [rows, setRows] = useState<PartnerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [saving, setSaving] = useState(false);

  const [edit, setEdit] = useState<PartnerRow | null>(null);
  const [editForm, setEditForm] = useState({ status: 'active', commissionRate: '' });

  const [adjust, setAdjust] = useState<PartnerRow | null>(null);
  const [adjustForm, setAdjustForm] = useState({ amount: '', description: '' });

  const [details, setDetails] = useState<PartnerDetail | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const load = React.useCallback(() => {
    setLoading(true);
    adminPartnersApi.list(status || undefined)
      .then((r) => setRows(r.data.data || []))
      .catch(() => toast.error('Could not load partners'))
      .finally(() => setLoading(false));
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const filtered = rows.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [p.code, p.user?.name, p.user?.email, p.user?.phone].some((v) => (v || '').toLowerCase().includes(q));
  });

  const createPartner = async () => {
    setSaving(true);
    try {
      await adminPartnersApi.create(createForm);
      toast.success('Partner created');
      setCreateOpen(false);
      setCreateForm({ name: '', email: '', phone: '', password: '' });
      load();
    } catch (e) {
      toast.error(err(e, 'Could not create partner'));
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async () => {
    if (!edit) return;
    setSaving(true);
    try {
      await adminPartnersApi.update(edit._id, {
        status: editForm.status,
        commissionRate: editForm.commissionRate === '' ? null : Number(editForm.commissionRate),
      });
      toast.success('Partner updated');
      setEdit(null);
      load();
    } catch (e) {
      toast.error(err(e, 'Could not update partner'));
    } finally {
      setSaving(false);
    }
  };

  const saveAdjust = async () => {
    if (!adjust) return;
    setSaving(true);
    try {
      await adminPartnersApi.walletAdjust(adjust._id, {
        amount: Number(adjustForm.amount),
        description: adjustForm.description,
      });
      toast.success('Wallet adjusted');
      setAdjust(null);
      setAdjustForm({ amount: '', description: '' });
      load();
    } catch (e) {
      toast.error(err(e, 'Could not adjust wallet'));
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (p: PartnerRow) => {
    setDetails(p);
    setDetailsLoading(true);
    try {
      const r = await adminPartnersApi.get(p._id);
      setDetails(r.data.data);
    } catch (e) {
      toast.error(err(e, 'Could not load partner details'));
    } finally {
      setDetailsLoading(false);
    }
  };

  const loginAsPartner = async (p: { _id: string; user: PartnerRow['user'] }) => {
    // opened up-front so the browser does not block it as a popup after the request
    const tab = window.open('', '_blank');
    try {
      const r = await adminPartnersApi.loginAsPartner(p._id);
      const { token } = r.data.data;
      const url = `/partner/login?token=${token}`;
      if (tab) tab.location.href = url;
      else window.location.href = url;
      toast.success(`Opening portal as ${p.user?.name || 'partner'}`);
    } catch (e) {
      tab?.close();
      toast.error(err(e, 'Could not login as partner'));
    }
  };

  const columns: Column<PartnerRow>[] = [
    {
      key: 'partner', title: 'Partner',
      render: (p) => (
        <div>
          <p className="font-medium text-gray-900">{p.user?.name || '—'}</p>
          <p className="text-xs text-gray-500">{p.user?.email}</p>
          {p.user?.phone && <p className="text-xs text-gray-400">{p.user.phone}</p>}
        </div>
      ),
    },
    { key: 'code', title: 'Code', render: (p) => <span className="font-mono text-sm">{p.code}</span> },
    {
      key: 'referrals', title: 'Customers',
      render: (p) => <span className="text-sm">{p.referrals} <span className="text-gray-400">/ {p.conversions} converted</span></span>,
    },
    { key: 'paid', title: 'Total Paid Out', render: (p) => <span className="text-sm">{inr(p.totalPaidOut)}</span> },
    {
      key: 'rate', title: 'Commission Rate',
      render: (p) => <span className="text-sm">{p.commissionRate === null || p.commissionRate === undefined ? 'Default' : `${p.commissionRate}%`}</span>,
    },
    { key: 'kyc', title: 'KYC', render: (p) => <Badge variant={kycStatusVariant[p.kycStatus]}>{kycStatusLabel[p.kycStatus]}</Badge> },
    {
      key: 'status', title: 'Status',
      render: (p) => <Badge variant={p.status === 'active' ? 'success' : 'danger'}>{p.status === 'active' ? 'Active' : 'Suspended'}</Badge>,
    },
    {
      key: 'actions', title: '',
      render: (p) => (
        <div className="flex items-center gap-1">
          <button className="p-1.5 text-gray-400 hover:text-gray-700" title="View details" onClick={() => openDetails(p)}>
            <Info className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-emerald-600" title="Login as Partner" onClick={() => loginAsPartner(p)}>
            <LogIn className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-700" title="Edit"
            onClick={() => { setEdit(p); setEditForm({ status: p.status, commissionRate: p.commissionRate === null || p.commissionRate === undefined ? '' : String(p.commissionRate) }); }}>
            <Pencil className="w-4 h-4" />
          </button>
          <button className="p-1.5 text-gray-400 hover:text-gray-700" title="Adjust wallet" onClick={() => setAdjust(p)}>
            <Wallet className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="page-hero flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Affiliate Partners</h1>
          <p className="text-emerald-50 text-sm mt-1">Manage partners, commission rates and account status</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}><Plus className="w-4 h-4 mr-1" /> Add Partner</Button>
      </div>

      {pathname !== '/admin/partners' && (
        <p className="text-sm text-gray-500">
          Looking for the classic single-page view (Partners, Withdrawals &amp; Settings)?{' '}
          <Link href="/admin/partners" className="text-emerald-600 hover:underline">Open it here</Link>
        </p>
      )}

      <Card padding={false} className="p-4">
        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-[220px]">
            <Input placeholder="Search by name, email or partner code..." value={search}
              onChange={(e) => setSearch(e.target.value)} icon={<Search className="w-4 h-4" />} />
          </div>
          <div className="w-44">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} options={[
              { value: '', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'suspended', label: 'Suspended' },
            ]} />
          </div>
        </div>
      </Card>

      <Table columns={columns} data={filtered} loading={loading} emptyText="No partners yet" />

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Add Partner">
        <div className="space-y-4">
          <Input label="Name" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} />
          <Input label="Email" type="email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} />
          <Input label="Phone" value={createForm.phone} onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })} />
          <Input label="Password" type="password" value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={createPartner} loading={saving}>Create</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!edit} onClose={() => setEdit(null)} title={`Edit ${edit?.user?.name || 'Partner'}`}>
        <div className="space-y-4">
          <Select label="Status" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} options={[
            { value: 'active', label: 'Active' },
            { value: 'suspended', label: 'Suspended' },
          ]} />
          <Input label="Commission rate (%) — blank uses the program default" type="number" min={0} max={100}
            value={editForm.commissionRate} onChange={(e) => setEditForm({ ...editForm, commissionRate: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button>
            <Button onClick={saveEdit} loading={saving}>Save</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!details} onClose={() => setDetails(null)} title="Partner Details">
        {details && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-semibold">
                {(details.user?.name || '?').charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-gray-900">{details.user?.name || '—'}</p>
                <p className="text-sm text-gray-500">{details.user?.email}</p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-gray-500">Phone</dt><dd className="text-gray-900">{details.user?.phone || '—'}</dd></div>
              <div><dt className="text-gray-500">Partner Code</dt><dd><Badge variant="info">{details.code}</Badge></dd></div>
              <div><dt className="text-gray-500">Status</dt>
                <dd><Badge variant={details.status === 'active' ? 'success' : 'danger'}>{details.status === 'active' ? 'Active' : 'Suspended'}</Badge></dd>
              </div>
              <div><dt className="text-gray-500">Commission Rate</dt>
                <dd className="text-gray-900">{details.commissionRate === null || details.commissionRate === undefined ? 'Default' : `${details.commissionRate}%`}</dd>
              </div>
              <div><dt className="text-gray-500">Wallet Balance</dt><dd className="text-gray-900">{inr(details.walletBalance)}</dd></div>
              <div><dt className="text-gray-500">Joined</dt>
                <dd className="text-gray-900">{details.createdAt ? new Date(details.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</dd>
              </div>
            </dl>

            <div className="grid grid-cols-3 gap-3 border-t border-gray-100 pt-4 text-center">
              <div>
                <p className="text-lg font-semibold text-gray-900">{Array.isArray(details.referrals) ? details.referrals.length : (details.referrals ?? 0)}</p>
                <p className="text-xs text-gray-500">Customers</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-gray-900">{inr(details.commission)}</p>
                <p className="text-xs text-gray-500">Commissions (recent)</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-gray-900">{detailsLoading ? '—' : (details.withdrawals?.length || 0)}</p>
                <p className="text-xs text-gray-500">Withdraw Requests</p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDetails(null)}>Close</Button>
              <Button onClick={() => loginAsPartner(details)}><LogIn className="w-4 h-4 mr-1" /> Login as Partner</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={!!adjust} onClose={() => setAdjust(null)} title={`Adjust wallet — ${adjust?.user?.name || ''}`}>
        <div className="space-y-4">
          <p className="text-sm text-gray-500">Current balance: <strong>{inr(adjust?.walletBalance)}</strong></p>
          <Input label="Amount (negative to deduct)" type="number" value={adjustForm.amount}
            onChange={(e) => setAdjustForm({ ...adjustForm, amount: e.target.value })} />
          <Input label="Reason" value={adjustForm.description}
            onChange={(e) => setAdjustForm({ ...adjustForm, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAdjust(null)}>Cancel</Button>
            <Button onClick={saveAdjust} loading={saving}>Apply</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
