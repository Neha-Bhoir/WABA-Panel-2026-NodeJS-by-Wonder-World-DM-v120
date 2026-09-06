'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { PhoneIncoming, PhoneOutgoing, PhoneMissed, Search, Download, Play, Save, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import { callLogApi } from '@/lib/api';
import toast from 'react-hot-toast';

const FILE_BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/api$/, '');

interface CallLog {
  _id: string;
  callId: string;
  phone: string;
  contactId: string | null;
  conversationId?: string | null;
  name: string;
  direction: 'inbound' | 'outbound';
  outcome: 'answered' | 'missed' | 'other';
  status: string;
  duration: number;
  agentName: string;
  userName: string;
  recordingUrl: string;
  disposition: string;
  note: string;
  startedAt: string;
  endedAt: string | null;
}

interface CallStats {
  total: number;
  inbound: number;
  outbound: number;
  answered: number;
  missed: number;
  talkTime: number;
  avgDuration: number;
}

const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
};

export default function CallLogsPage() {
  const [logs, setLogs] = useState<CallLog[]>([]);
  const [stats, setStats] = useState<CallStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [direction, setDirection] = useState('all');
  const [outcome, setOutcome] = useState('all');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [editing, setEditing] = useState<CallLog | null>(null);
  const [disposition, setDisposition] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const params = useCallback(() => ({
    direction: direction === 'all' ? undefined : direction,
    outcome: outcome === 'all' ? undefined : outcome,
    search: search.trim() || undefined,
    from: from || undefined,
    to: to || undefined,
  }), [direction, outcome, search, from, to]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const [list, st] = await Promise.all([
        callLogApi.list({ ...params(), page, limit: 25 }),
        callLogApi.stats(params()),
      ]);
      setLogs(list.data.data || []);
      setPages(list.data.pagination?.pages || 1);
      setTotal(list.data.pagination?.total || 0);
      setStats(st.data.data);
    } catch {
      toast.error('Could not load call logs');
    }
    setLoading(false);
  }, [params, page]);

  useEffect(() => {
    const t = setTimeout(fetchLogs, 300);
    return () => clearTimeout(t);
  }, [fetchLogs]);

  const saveNote = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const res = await callLogApi.update(editing._id, { disposition, note });
      setLogs((list) => list.map((l) => (l._id === editing._id ? res.data.data : l)));
      toast.success('Saved');
      setEditing(null);
    } catch {
      toast.error('Could not save');
    }
    setSaving(false);
  };

  const exportCsv = async () => {
    try {
      const res = await callLogApi.exportCsv(params());
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'call-logs.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Export failed');
    }
  };

  const cards: { label: string; value: string }[] = stats ? [
    { label: 'Total calls', value: String(stats.total) },
    { label: 'Incoming', value: String(stats.inbound) },
    { label: 'Outgoing', value: String(stats.outbound) },
    { label: 'Answered', value: String(stats.answered) },
    { label: 'Missed', value: String(stats.missed) },
    { label: 'Talk time', value: clock(stats.talkTime) },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="page-hero flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Call Logs</h1>
          <p className="text-gray-500 text-sm mt-1">Every WhatsApp call — incoming, outgoing and missed</p>
        </div>
        <Button variant="outline" icon={<Download className="w-4 h-4" />} onClick={exportCsv}>Export CSV</Button>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          {cards.map((c) => (
            <Card key={c.label}>
              <p className="text-xs text-gray-500">{c.label}</p>
              <p className="text-xl font-bold text-gray-900 mt-1">{c.value}</p>
            </Card>
          ))}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input type="text" placeholder="Search name or number..." value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        </div>
        <select value={direction} onChange={(e) => { setDirection(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm rounded-lg bg-white border border-gray-200 text-gray-700">
          <option value="all">All calls</option>
          <option value="inbound">Incoming</option>
          <option value="outbound">Outgoing</option>
        </select>
        <select value={outcome} onChange={(e) => { setOutcome(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm rounded-lg bg-white border border-gray-200 text-gray-700">
          <option value="all">Any result</option>
          <option value="answered">Answered</option>
          <option value="missed">Missed / not connected</option>
        </select>
        <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm rounded-lg bg-white border border-gray-200 text-gray-700" />
        <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm rounded-lg bg-white border border-gray-200 text-gray-700" />
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-100">
                <th className="py-2 pr-3 font-medium">Call</th>
                <th className="py-2 pr-3 font-medium">Contact</th>
                <th className="py-2 pr-3 font-medium">When</th>
                <th className="py-2 pr-3 font-medium">Duration</th>
                <th className="py-2 pr-3 font-medium">Handled by</th>
                <th className="py-2 pr-3 font-medium">Result / note</th>
                <th className="py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="py-8 text-center text-gray-400">Loading…</td></tr>}
              {!loading && !logs.length && <tr><td colSpan={7} className="py-8 text-center text-gray-400">No calls yet.</td></tr>}
              {!loading && logs.map((l) => (
                <tr key={l._id} className="border-b border-gray-50">
                  <td className="py-2 pr-3">
                    <span className="inline-flex items-center gap-1.5">
                      {l.outcome === 'missed'
                        ? <PhoneMissed className="w-4 h-4 text-red-500" />
                        : l.direction === 'inbound'
                          ? <PhoneIncoming className="w-4 h-4 text-emerald-600" />
                          : <PhoneOutgoing className="w-4 h-4 text-blue-600" />}
                      <span className="text-gray-700">{l.direction === 'inbound' ? 'Incoming' : 'Outgoing'}</span>
                    </span>
                  </td>
                  <td className="py-2 pr-3">
                    <p className="text-gray-900">{l.name || l.phone}</p>
                    {l.name && <p className="text-xs text-gray-400">{l.phone}</p>}
                  </td>
                  <td className="py-2 pr-3 text-gray-600">{new Date(l.startedAt).toLocaleString()}</td>
                  <td className="py-2 pr-3 text-gray-600">{l.outcome === 'missed' ? '—' : clock(l.duration)}</td>
                  <td className="py-2 pr-3 text-gray-600">{l.agentName || l.userName || '—'}</td>
                  <td className="py-2 pr-3">
                    <Badge variant={l.outcome === 'answered' ? 'success' : l.outcome === 'missed' ? 'danger' : 'default'}>
                      {l.outcome === 'answered' ? 'Answered' : l.outcome === 'missed' ? 'Missed' : l.status}
                    </Badge>
                    {l.disposition && <p className="text-xs text-gray-600 mt-1">{l.disposition}</p>}
                    {l.note && <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{l.note}</p>}
                  </td>
                  <td className="py-2">
                    <div className="flex items-center gap-2 justify-end">
                      {l.recordingUrl && (
                        <>
                          <audio controls preload="none" className="h-8 max-w-[200px]" src={FILE_BASE + l.recordingUrl} />
                          <a href={FILE_BASE + l.recordingUrl} download title="Download recording"
                            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"><Play className="w-4 h-4" /></a>
                        </>
                      )}
                      {(l.conversationId || l.contactId) && (
                        <Link href={l.conversationId ? `/client/chat?conv=${l.conversationId}` : `/client/chat?contact=${l.contactId}`} title="Open chat"
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"><MessageCircle className="w-4 h-4" /></Link>
                      )}
                      <button title="Add result / note" onClick={() => { setEditing(l); setDisposition(l.disposition); setNote(l.note); }}
                        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"><Save className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {total > 0 && (
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>{total} calls</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 disabled:opacity-40">Previous</button>
            <span className="px-2 py-1.5">Page {page} / {pages}</span>
            <button onClick={() => setPage((p) => (p < pages ? p + 1 : p))} disabled={page >= pages}
              className="px-3 py-1.5 rounded-lg bg-white border border-gray-200 disabled:opacity-40">Next</button>
          </div>
        </div>
      )}

      <Modal isOpen={!!editing} onClose={() => setEditing(null)} title="Call result" size="md">
        <div className="space-y-4">
          <Input label="Result (interested, callback, not reachable...)" value={disposition} onChange={(e) => setDisposition(e.target.value)} />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Note</label>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveNote} loading={saving}>Save</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
