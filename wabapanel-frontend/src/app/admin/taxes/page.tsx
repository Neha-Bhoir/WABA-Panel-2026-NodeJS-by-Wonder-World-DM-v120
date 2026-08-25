'use client';
import React, { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Select from '@/components/ui/Select';
import { adminApi } from '@/lib/api';
import toast from 'react-hot-toast';

interface Tax { _id: string; name: string; rate: number; type: string; isActive: boolean; isDefault?: boolean; parts?: { name: string; rate: number }[]; }

const currencySymbol = (cur: string) => cur === 'USD' ? '$' : cur === 'EUR' ? '€' : cur === 'GBP' ? '£' : cur === 'AED' ? 'AED ' : cur === 'INR' ? '₹' : (cur ? cur + ' ' : '');

export default function TaxesPage() {
  const [taxes, setTaxes] = useState<Tax[]>([]);
  const [currency, setCurrency] = useState('INR');
  const [taxMode, setTaxMode] = useState('inclusive');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', rate: '', type: 'percentage', isActive: true });
  const [split, setSplit] = useState(false);
  const [parts, setParts] = useState({ cgst: '', sgst: '' });

  const fetch = () => adminApi.getTaxes().then(r => { setTaxes(r.data.data || []); if (r.data.currency) setCurrency(r.data.currency); if (r.data.taxMode) setTaxMode(r.data.taxMode); }).catch(() => {}).finally(() => setLoading(false));

  const saveMode = async (mode: string) => {
    setTaxMode(mode);
    try { await adminApi.updateTaxMode(mode); toast.success('Tax mode saved'); }
    catch { toast.error('Failed'); fetch(); }
  };
  useEffect(() => { fetch(); }, []);

  const sym = currencySymbol(currency);

  const handleSave = async () => {
    const taxParts = split
      ? [{ name: 'CGST', rate: Number(parts.cgst) || 0 }, { name: 'SGST', rate: Number(parts.sgst) || 0 }].filter(p => p.rate > 0)
      : [];
    const rate = taxParts.length ? taxParts.reduce((s, p) => s + p.rate, 0) : Number(form.rate);
    try {
      await adminApi.createTax({ ...form, rate, parts: taxParts });
      toast.success('Added'); setShowModal(false); setSplit(false); setParts({ cgst: '', sgst: '' }); fetch();
    } catch { toast.error('Failed'); }
  };

  const columns = [
    { key: 'name', title: 'Tax Name', render: (t: Tax) => <span className="font-medium">{t.name}</span> },
    { key: 'rate', title: 'Rate', render: (t: Tax) => (
      <span>
        {t.type === 'fixed' ? `${sym}${t.rate}` : `${t.rate}%`}
        {(t.parts || []).length > 0 && (
          <span className="block text-[10px] text-gray-400">{(t.parts || []).map(p => `${p.name} ${p.rate}%`).join(' + ')}</span>
        )}
      </span>
    ) },
    { key: 'type', title: 'Type', render: (t: Tax) => <Badge variant={t.type === 'fixed' ? 'default' : 'info'}>{t.type === 'fixed' ? 'Fixed' : 'Percentage'}</Badge> },
    { key: 'status', title: 'Status', render: (t: Tax) => <Badge variant={t.isActive ? 'success' : 'warning'}>{t.isActive ? 'Active' : 'Inactive'}</Badge> },
    { key: 'default', title: 'Used on invoices', render: (t: Tax) => t.isDefault
      ? <Badge variant="success">Default</Badge>
      : <button onClick={() => adminApi.updateTax(t._id, { isDefault: true }).then(() => { toast.success('Default tax set'); fetch(); }).catch(() => toast.error('Failed'))} className="text-xs text-emerald-600 hover:underline">Make default</button> },
    { key: 'actions', title: '', render: (t: Tax) => (
      <button onClick={() => { if (confirm('Delete?')) adminApi.deleteTax(t._id).then(fetch); }} className="p-1 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4 text-red-400" /></button>
    )},
  ];

  return (
    <div className="space-y-6">
      <div className="page-hero flex items-center justify-between">
        <div>
        <h1 className="text-2xl font-bold text-gray-900">Tax Configuration</h1>
        <p className="text-sm mt-1">Tax rates applied to invoices and plan charges · Currency: <b>{currency}</b> ({sym.trim()})</p>
        </div>
        <Button icon={<Plus className="w-4 h-4" />} onClick={() => setShowModal(true)}>Add Tax</Button>
      </div>
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <Select label="How the default tax is charged on plans" value={taxMode} onChange={e => saveMode(e.target.value)}
          options={[
            { value: 'inclusive', label: 'Included in price — plan price already contains the tax (invoice shows the split)' },
            { value: 'exclusive', label: 'Added on top — customer is charged plan price + tax' },
          ]} />
      </div>
      <Table columns={columns} data={taxes} loading={loading} />
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Tax">
        <div className="space-y-4">
          <Input label="Tax Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="GST" required />
          {form.type === 'percentage' && (
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name="tsplit" checked={!split} onChange={() => setSplit(false)} /> Single rate</label>
              <label className="flex items-center gap-2"><input type="radio" name="tsplit" checked={split} onChange={() => setSplit(true)} /> Split (CGST + SGST)</label>
            </div>
          )}
          {split && form.type === 'percentage' ? (
            <div className="grid grid-cols-2 gap-3">
              <Input label="CGST %" type="number" value={parts.cgst} onChange={e => setParts({ ...parts, cgst: e.target.value })} placeholder="9" />
              <Input label="SGST %" type="number" value={parts.sgst} onChange={e => setParts({ ...parts, sgst: e.target.value })} placeholder="9" />
            </div>
          ) : (
            <Input label={form.type === 'fixed' ? `Amount (${sym.trim() || currency})` : 'Rate (%)'} type="number" value={form.rate} onChange={e => setForm({ ...form, rate: e.target.value })} placeholder={form.type === 'fixed' ? '100' : '18'} required />
          )}
          {split && form.type === 'percentage' && (
            <p className="text-xs text-gray-400 -mt-2">Charged total: {(Number(parts.cgst) || 0) + (Number(parts.sgst) || 0)}% — invoice shows CGST and SGST separately.</p>
          )}
          <Select label="Type" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} options={[{ value: 'percentage', label: 'Percentage (%)' }, { value: 'fixed', label: `Fixed Amount (${sym.trim() || currency})` }]} />
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button><Button onClick={handleSave}>Add</Button></div>
        </div>
      </Modal>
    </div>
  );
}
