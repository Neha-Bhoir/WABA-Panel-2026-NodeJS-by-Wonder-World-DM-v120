'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import api, { contactApi, noteApi, appointmentApi, orderApi } from '@/lib/api';

type Btn = (e: React.MouseEvent<HTMLButtonElement>) => void;

export interface KkhsInboxContextProps {
  contactId: string;
  name: string;
  subtitle: string;
  channel: string;
  avatar: React.ReactNode;
  tags: { _id: string; name: string; color?: string }[];
  stages: { _id: string; name: string; color?: string }[];
  agentName: string;
  onAssign: Btn;
  onLabels: Btn;
  onStage: Btn;
  onNotes: () => void;
  onAppointment: () => void;
  onQuotation: () => void;
  onPayLink: () => void;
  onAiCall: () => void;
  aiCalling: boolean;
  onClose?: () => void;
}

interface Note { _id: string; text: string; remindAt?: string; contacted?: boolean; createdAt: string; }
interface Appt { _id: string; title: string; date: string; startTime: string; status: string; }
interface Order { _id: string; orderNumber: string; total: number; status: string; paymentStatus?: string; createdAt: string; }
interface Ticket { _id: string; subject?: string; title?: string; status: string; createdAt: string; }
interface ContactDetail { name?: string; email?: string; source?: string; sourceDetail?: string; language?: string; optInStatus?: boolean; createdAt?: string; lastMessageAt?: string; leadScore?: string; customFields?: Record<string, unknown>; crmValue?: number | null; }

const TABS = ['Info', 'Notes', 'Orders', 'Appointments', 'Tickets'] as const;
type Tab = typeof TABS[number];

const fmtD = (iso?: string) => iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const fmtDT = (iso?: string) => iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const SOURCE_LABEL: Record<string, string> = {
  manual: 'Manual', import: 'Import', whatsapp: 'WhatsApp', whatsapp_qr: 'WhatsApp QR', form: 'Form', facebook_lead: 'FB Lead form',
  api: 'API', facebook: 'Facebook', instagram: 'Instagram', telegram: 'Telegram', email: 'Email', catalog: 'Catalog', ctwa: 'CTWA ad',
  ctwa_facebook: 'CTWA (Facebook)', ctwa_instagram: 'CTWA (Instagram)', website: 'Website', qr: 'QR code',
};

const I = {
  phone: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg>,
  cal: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>,
  receipt: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z" /><path d="M9 8h6M9 12h6" /></svg>,
  card: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>,
  note: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16v12l-4 4H4z" /><path d="M20 16h-4v4M8 9h8M8 13h5" /></svg>,
  user: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" /></svg>,
};

export default function KkhsInboxContext(p: KkhsInboxContextProps) {
  const [tab, setTab] = useState<Tab>('Info');
  const [detail, setDetail] = useState<ContactDetail | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [appts, setAppts] = useState<Appt[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [noteText, setNoteText] = useState('');
  const [saving, setSaving] = useState(false);

  const cid = p.contactId;

  const loadNotes = React.useCallback(() => {
    if (!cid) return;
    noteApi.list(cid).then(r => setNotes(r.data.data || [])).catch(() => setNotes([]));
  }, [cid]);

  useEffect(() => {
    setTab('Info'); setDetail(null); setNotes([]); setAppts([]); setOrders([]); setTickets([]); setNoteText('');
    if (!cid) return;
    let alive = true;
    contactApi.get(cid).then(r => { if (alive) setDetail(r.data.data || null); }).catch(() => {});
    noteApi.list(cid).then(r => { if (alive) setNotes(r.data.data || []); }).catch(() => {});
    appointmentApi.list({ contact: cid, limit: 5 }).then(r => { if (alive) setAppts(r.data.data || []); }).catch(() => {});
    orderApi.getOrders({ contact: cid, limit: 5 }).then(r => { if (alive) setOrders(r.data.data || []); }).catch(() => {});
    api.get('/tickets', { params: { contact: cid } }).then(r => { if (alive) setTickets(r.data.data || []); }).catch(() => {});
    return () => { alive = false; };
  }, [cid]);

  const saveNote = async () => {
    if (!cid || !noteText.trim() || saving) return;
    setSaving(true);
    try {
      await noteApi.create({ contact: cid, text: noteText.trim() });
      setNoteText('');
      loadNotes();
    } catch { /* toast handled by api layer */ }
    setSaving(false);
  };

  const reminders = notes.filter(n => n.remindAt && !n.contacted);
  const nextAppt = appts.find(a => a.status !== 'cancelled') || appts[0];
  const stage = p.stages[0];

  return (
    <aside className="kx" data-kkhs-ctx>
      <div className="kx-tabs">
        {TABS.map(t => (
          <button key={t} type="button" className={`kx-tab${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>
            {t}{t === 'Notes' && notes.length ? ` ${notes.length}` : ''}{t === 'Orders' && orders.length ? ` ${orders.length}` : ''}{t === 'Tickets' && tickets.length ? ` ${tickets.length}` : ''}
          </button>
        ))}
        {p.onClose && <button type="button" className="kx-tab kx-close" onClick={p.onClose} title="Hide panel">×</button>}
      </div>

      <div className="kx-prof">
        <div className="kx-av">{p.avatar}<span className={`k-ch k-ch--${p.channel}`} /></div>
        <b>{p.name}</b>
        <span className="kx-num">{p.subtitle}</span>
      </div>

      {tab === 'Info' && (
        <>
          <section className="kx-s">
            <p>Quick actions</p>
            <div className="kx-quick">
              <button type="button" onClick={p.onAiCall} disabled={p.aiCalling}>{I.phone}AI call</button>
              <button type="button" onClick={p.onAppointment}>{I.cal}Book slot</button>
              <button type="button" onClick={p.onQuotation}>{I.receipt}Quotation</button>
              <button type="button" onClick={p.onPayLink}>{I.card}Payment link</button>
              <button type="button" onClick={p.onNotes}>{I.note}Notes</button>
              <button type="button" onClick={p.onAssign}>{I.user}{p.agentName ? 'Reassign' : 'Assign'}</button>
            </div>
          </section>

          <section className="kx-s">
            <p>Stage <button type="button" onClick={p.onStage}>Change</button></p>
            <div className="kx-kv"><span>Current</span><b>{stage ? stage.name : 'No stage'}</b></div>
            <div className="kx-kv"><span>Owner</span><b>{p.agentName || 'Unassigned'}</b></div>
            {detail?.crmValue != null && <div className="kx-kv"><span>Deal value</span><b className="m">{detail.crmValue.toLocaleString('en-IN')}</b></div>}
            {detail?.leadScore && <div className="kx-kv"><span>Lead</span><b style={{ textTransform: 'capitalize' }}>{detail.leadScore}</b></div>}
          </section>

          <section className="kx-s">
            <p>Reminders <button type="button" onClick={p.onNotes}>+ Add</button></p>
            {reminders.length === 0 && <span className="kx-empty">No pending reminders</span>}
            {reminders.slice(0, 2).map(r => (
              <div key={r._id} className="kx-rem">{r.text}<span className="kx-when">Due {fmtDT(r.remindAt)}</span></div>
            ))}
          </section>

          <section className="kx-s">
            <p>Labels <button type="button" onClick={p.onLabels}>+ Add</button></p>
            <div className="kx-tags">
              {p.tags.length === 0 && <span className="kx-empty">No labels</span>}
              {p.tags.map(t => (
                <span key={t._id} className="kx-pill" style={{ background: (t.color || '#10b981') + '22', color: t.color || '#047857' }}>{t.name}</span>
              ))}
            </div>
          </section>

          <section className="kx-s">
            <p>Appointments <button type="button" onClick={p.onAppointment}>+ Book</button></p>
            {!nextAppt && <span className="kx-empty">No appointments</span>}
            {nextAppt && (
              <div className="kx-appt">
                <div className="kx-date"><div className="m">{new Date(nextAppt.date).getDate()}</div><div>{new Date(nextAppt.date).toLocaleDateString('en-IN', { month: 'short' }).toUpperCase()}</div></div>
                <div style={{ flex: 1, minWidth: 0 }}><b>{nextAppt.title}</b><span className="m">{nextAppt.startTime}</span></div>
                <span className={`kx-pill kx-st-${nextAppt.status}`}>{nextAppt.status}</span>
              </div>
            )}
          </section>

          <section className="kx-s">
            <p>Details</p>
            <div className="kx-kv"><span>First seen</span><b>{fmtD(detail?.createdAt)}</b></div>
            <div className="kx-kv"><span>Source</span><b>{detail?.source ? (SOURCE_LABEL[detail.source] || detail.source) : '—'}</b></div>
            {detail?.language && <div className="kx-kv"><span>Language</span><b>{detail.language}</b></div>}
            {detail?.email && <div className="kx-kv"><span>Email</span><b className="trunc">{detail.email}</b></div>}
            <div className="kx-kv"><span>Opted in</span><b>{detail ? (detail.optInStatus === false ? 'No' : 'Yes') : '—'}</b></div>
            <div className="kx-kv"><span>Last message</span><b>{fmtDT(detail?.lastMessageAt) || '—'}</b></div>
            {cid && <Link href={`/client/contacts?search=${encodeURIComponent(p.subtitle || p.name)}`} className="kx-link">Open in Contacts →</Link>}
          </section>

          <section className="kx-s last">
            <p>Internal note</p>
            <textarea className="kx-inp" rows={2} value={noteText} onChange={e => setNoteText(e.target.value)} placeholder="Only your team sees this" />
            <button type="button" className="kx-btn" onClick={saveNote} disabled={!noteText.trim() || saving}>{saving ? 'Saving…' : 'Save note'}</button>
          </section>
        </>
      )}

      {tab === 'Notes' && (
        <section className="kx-s last">
          <p>Notes & reminders <button type="button" onClick={p.onNotes}>Manage</button></p>
          {notes.length === 0 && <span className="kx-empty">No notes yet</span>}
          {notes.map(n => (
            <div key={n._id} className="kx-rem">{n.text}<span className="kx-when">{fmtDT(n.createdAt)}{n.remindAt ? ` · ⏰ ${fmtDT(n.remindAt)}${n.contacted ? ' (done)' : ''}` : ''}</span></div>
          ))}
        </section>
      )}

      {tab === 'Orders' && (
        <section className="kx-s last">
          <p>Orders <Link href="/client/orders">All →</Link></p>
          {orders.length === 0 && <span className="kx-empty">No orders</span>}
          {orders.map(o => (
            <div key={o._id} className="kx-row">
              <div><b className="m">#{o.orderNumber}</b><span>{fmtD(o.createdAt)}</span></div>
              <div style={{ textAlign: 'right' }}><b className="m">{Number(o.total || 0).toLocaleString('en-IN')}</b><span>{o.paymentStatus || o.status}</span></div>
            </div>
          ))}
        </section>
      )}

      {tab === 'Appointments' && (
        <section className="kx-s last">
          <p>Appointments <button type="button" onClick={p.onAppointment}>+ Book</button></p>
          {appts.length === 0 && <span className="kx-empty">No appointments</span>}
          {appts.map(a => (
            <div key={a._id} className="kx-appt">
              <div className="kx-date"><div className="m">{new Date(a.date).getDate()}</div><div>{new Date(a.date).toLocaleDateString('en-IN', { month: 'short' }).toUpperCase()}</div></div>
              <div style={{ flex: 1, minWidth: 0 }}><b>{a.title}</b><span className="m">{a.startTime}</span></div>
              <span className={`kx-pill kx-st-${a.status}`}>{a.status}</span>
            </div>
          ))}
        </section>
      )}

      {tab === 'Tickets' && (
        <section className="kx-s last">
          <p>Tickets <Link href="/client/tickets">All →</Link></p>
          {tickets.length === 0 && <span className="kx-empty">No tickets</span>}
          {tickets.map(t => (
            <div key={t._id} className="kx-row">
              <div><b>{t.subject || t.title || 'Ticket'}</b><span>{fmtD(t.createdAt)}</span></div>
              <span className={`kx-pill kx-st-${t.status}`}>{t.status}</span>
            </div>
          ))}
        </section>
      )}
    </aside>
  );
}
