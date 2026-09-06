'use client';
import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit, Copy, QrCode, Download } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import { trackedLinkApi, tagApi } from '@/lib/api';
import ShortLinksPage from '@/app/client/short-links/page';
import toast from 'react-hot-toast';

interface TrackedLink {
  _id: string;
  title: string;
  code: string;
  phone: string;
  prefillText: string;
  leadSource: string;
  tag?: { _id: string; name: string } | null;
  leads?: number;
  isActive?: boolean;
  url: string;
  messageText: string;
}

const SOURCES = [
  { value: 'qr', label: 'QR code (poster, shop, visiting card)' },
  { value: 'website', label: 'Website' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'ctwa', label: 'Click-to-WhatsApp ad' },
  { value: 'manual', label: 'Other / offline' },
];

export default function TrackedLinksPage() {
  const [tab, setTab] = useState<'qr' | 'short'>('qr');
  const [links, setLinks] = useState<TrackedLink[]>([]);
  const [tags, setTags] = useState<{ _id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editLink, setEditLink] = useState<TrackedLink | null>(null);
  const [form, setForm] = useState({ title: '', phone: '', prefillText: 'Hi', leadSource: 'qr', tag: '' });
  const [submitting, setSubmitting] = useState(false);
  const [qr, setQr] = useState<{ title: string; img: string; url: string } | null>(null);

  const fetchLinks = async () => {
    try { const res = await trackedLinkApi.list(); setLinks(res.data.data || []); } catch { /* empty */ }
    setLoading(false);
  };

  useEffect(() => {
    fetchLinks();
    tagApi.list().then(r => setTags(r.data.data || [])).catch(() => {});
  }, []);

  const handleSave = async () => {
    if (submitting) return;
    if (!form.title.trim()) { toast.error('Enter a name for this link'); return; }
    setSubmitting(true);
    try {
      if (editLink) await trackedLinkApi.update(editLink._id, form);
      else await trackedLinkApi.create(form);
      toast.success(editLink ? 'Updated' : 'Link created');
      setShowModal(false);
      fetchLinks();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toast.error(error.response?.data?.message || 'Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const showQr = async (l: TrackedLink) => {
    try {
      const r = await trackedLinkApi.qr(l._id);
      setQr({ title: l.title, img: r.data.data.qr, url: r.data.data.url });
    } catch { toast.error('Could not generate the QR code'); }
  };

  const columns = [
    { key: 'title', title: 'Link', render: (l: TrackedLink) => (
      <div>
        <p className="font-medium text-gray-900">{l.title}</p>
        <p className="text-xs text-gray-400">Message: {l.messageText}</p>
      </div>
    )},
    { key: 'url', title: 'WhatsApp link', render: (l: TrackedLink) => (
      <div className="flex items-center gap-2">
        <code className="text-xs text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded truncate max-w-[240px]">{l.url}</code>
        <button onClick={() => { navigator.clipboard.writeText(l.url); toast.success('Link copied!'); }} className="p-1 hover:bg-emerald-50 rounded">
          <Copy className="w-3 h-3 text-gray-400 hover:text-emerald-600" />
        </button>
      </div>
    )},
    { key: 'source', title: 'Lead source', render: (l: TrackedLink) => (
      <div>
        <Badge variant="info">{SOURCES.find(s => s.value === l.leadSource)?.value || l.leadSource}</Badge>
        {l.tag ? <p className="text-xs text-gray-400 mt-1">Tag: {l.tag.name}</p> : null}
      </div>
    )},
    { key: 'leads', title: 'Leads', render: (l: TrackedLink) => <span className="font-medium">{l.leads || 0}</span> },
    { key: 'status', title: 'Status', render: (l: TrackedLink) => <Badge variant={l.isActive !== false ? 'success' : 'default'}>{l.isActive !== false ? 'Active' : 'Inactive'}</Badge> },
    { key: 'actions', title: '', render: (l: TrackedLink) => (
      <div className="flex gap-1">
        <button title="QR code" onClick={() => showQr(l)} className="p-1 hover:bg-gray-100 rounded"><QrCode className="w-4 h-4 text-gray-400" /></button>
        <button title="Edit" onClick={() => { setEditLink(l); setForm({ title: l.title, phone: l.phone, prefillText: l.prefillText, leadSource: l.leadSource, tag: l.tag?._id || '' }); setShowModal(true); }} className="p-1 hover:bg-gray-100 rounded"><Edit className="w-4 h-4 text-gray-400" /></button>
        <button title="Delete" onClick={() => { if (confirm('Delete this link?')) trackedLinkApi.delete(l._id).then(() => { fetchLinks(); toast.success('Link deleted'); }).catch(() => toast.error('Delete failed')); }} className="p-1 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4 text-red-400" /></button>
      </div>
    )},
  ];

  return (
    <div className="space-y-6">
      <div className="page-hero flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lead Source Links &amp; QR</h1>
          <p className="text-gray-500 text-sm mt-1">
            Put these links or QR codes on posters, your website, ads and bio. Whoever messages you
            through them is tagged with that source in the inbox.
          </p>
        </div>
        {tab === 'qr' && (
          <Button icon={<Plus className="w-4 h-4" />} onClick={() => { setEditLink(null); setForm({ title: '', phone: '', prefillText: 'Hi', leadSource: 'qr', tag: '' }); setShowModal(true); }}>Create Link</Button>
        )}
      </div>

      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700">
        {([['qr', 'Lead Source & QR'], ['short', 'Short Links']] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 ${tab === k ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'short'
        ? <ShortLinksPage embedded />
        : <Table columns={columns} data={links} loading={loading} emptyText="No tracking links yet" />}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editLink ? 'Edit link' : 'Create tracking link'}>
        <div className="space-y-4">
          <Input label="Name (only you see this)" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Shop counter QR" />
          <Input label="WhatsApp number (leave empty to use your connected number)" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="919876543210" />
          <Input label="Prefilled message" value={form.prefillText} onChange={e => setForm({ ...form, prefillText: e.target.value })} placeholder="Hi, I want details" />
          <p className="text-xs text-gray-500">
            A short code is added at the end of this message (for example <code>[a7k2m9]</code>). That code
            tells the panel where the lead came from, so please do not remove it.
          </p>
          <Select label="Lead source" value={form.leadSource} onChange={e => setForm({ ...form, leadSource: e.target.value })} options={SOURCES} />
          <Select
            label="Tag the contact (optional)"
            value={form.tag}
            onChange={e => setForm({ ...form, tag: e.target.value })}
            options={[{ value: '', label: 'No tag' }, ...tags.map(t => ({ value: t._id, label: t.name }))]}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={submitting}>{editLink ? 'Save' : 'Create'}</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!qr} onClose={() => setQr(null)} title={qr ? `QR code — ${qr.title}` : 'QR code'}>
        {qr ? (
          <div className="space-y-4 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr.img} alt="QR code" className="mx-auto w-64 h-64" />
            <p className="text-xs text-gray-500 break-all">{qr.url}</p>
            <a href={qr.img} download={`qr-${qr.title.replace(/[^a-zA-Z0-9]+/g, '-')}.png`}>
              <Button icon={<Download className="w-4 h-4" />}>Download PNG</Button>
            </a>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
