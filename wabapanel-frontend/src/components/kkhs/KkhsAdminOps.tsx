'use client';
import React from 'react';
import Link from 'next/link';

export interface KkhsAdminOpsData {
  needsAction: {
    staleTickets: number;
    oldestTicketHours: number;
    negativeWallets: number;
    negativeWalletTotal: number;
    qrDropped: number;
    failedHour: number;
  };
  health: {
    mongo: { readyState: number; pingMs: number };
    sockets: number;
    meta: { connected: number; total: number; inboundHour: number; outboundHour: number; failedHour: number };
    qr: { enabled: number; connected: number };
    gateways: string[];
    aiWorkspaces: number;
    server: { uptimeSec: number; rssMb: number; node: string };
  };
}

interface Props {
  ops?: KkhsAdminOpsData | null;
  totalVendors: number;
  activeVendors: number;
  revenue: number;
  todayRevenue: number;
  msgToday: number;
  workspaces: number;
  walletTotal: number;
  expiringSoon: number;
  expired: number;
  pendingManual: number;
  openTickets: number;
  newInquiries: number;
}

type Sev = 'k-bad' | 'k-warn' | 'k-info' | 'k-ok';
const n = (v: number) => (v || 0).toLocaleString('en-IN');
const inr = (v: number) => `\u20B9${n(Math.round(v || 0))}`;
const dur = (s: number) => (s >= 86400 ? `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h` : s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.floor(s / 60)}m`);

export default function KkhsAdminOps(p: Props) {
  const o = p.ops;
  const na = o?.needsAction;
  const h = o?.health;
  const dateStr = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const att: { k: Sev; t: string; s: string; href: string; cta: string }[] = [];
  if (na && na.staleTickets > 0) att.push({ k: 'k-bad', t: `${na.staleTickets} support ticket${na.staleTickets === 1 ? '' : 's'} unanswered over 24h`, s: na.oldestTicketHours >= 48 ? `Oldest is ${Math.floor(na.oldestTicketHours / 24)} days old` : `Oldest is ${na.oldestTicketHours}h old`, href: '/admin/support', cta: 'Open' });
  else if (p.openTickets > 0) att.push({ k: 'k-warn', t: `${p.openTickets} open support ticket${p.openTickets === 1 ? '' : 's'}`, s: 'Awaiting a reply from admin', href: '/admin/support', cta: 'Open' });
  if (na && na.negativeWallets > 0) att.push({ k: 'k-bad', t: `${na.negativeWallets} vendor${na.negativeWallets === 1 ? '' : 's'} with negative wallet`, s: `${inr(na.negativeWalletTotal)} exposure`, href: '/admin/vendors', cta: 'View' });
  if (p.pendingManual > 0) att.push({ k: 'k-warn', t: `${p.pendingManual} manual payment${p.pendingManual === 1 ? '' : 's'} awaiting verification`, s: 'Bank transfer / UPI proofs uploaded by vendors', href: '/admin/payments', cta: 'Verify' });
  if (na && na.qrDropped > 0) att.push({ k: 'k-warn', t: `${na.qrDropped} WhatsApp QR session${na.qrDropped === 1 ? '' : 's'} disconnected`, s: 'Vendors will stop receiving messages until re-linked', href: '/admin/vendors', cta: 'View' });
  if (na && na.failedHour > 0) att.push({ k: 'k-warn', t: `${n(na.failedHour)} message${na.failedHour === 1 ? '' : 's'} failed in the last hour`, s: 'Check Meta errors / wallet balance of affected vendors', href: '/admin/vendors', cta: 'Review' });
  if (p.expiringSoon > 0) att.push({ k: 'k-info', t: `${p.expiringSoon} plan${p.expiringSoon === 1 ? '' : 's'} expiring within 7 days`, s: 'Send renewal reminders', href: '/admin/plan-reminders', cta: 'Remind' });
  if (p.newInquiries > 0) att.push({ k: 'k-info', t: `${p.newInquiries} new inquir${p.newInquiries === 1 ? 'y' : 'ies'}`, s: 'From the website contact form', href: '/admin/inquiries', cta: 'View' });

  const mongoOk = h ? h.mongo.readyState === 1 && h.mongo.pingMs >= 0 : false;
  const metaSev: Sev = !h ? 'k-info' : h.meta.total === 0 ? 'k-info' : h.meta.failedHour > 0 && h.meta.failedHour * 5 > h.meta.outboundHour ? 'k-warn' : 'k-ok';
  const qrSev: Sev = !h ? 'k-info' : h.qr.enabled === 0 ? 'k-info' : h.qr.connected < h.qr.enabled ? 'k-warn' : 'k-ok';
  const rows: { name: string; sub: string; k: Sev; status: string; m: string }[] = [
    { name: 'Meta Graph API', sub: 'Cloud API + webhooks', k: metaSev, status: !h || h.meta.total === 0 ? 'No numbers' : h.meta.failedHour > 0 && metaSev === 'k-warn' ? `${n(h.meta.failedHour)} failed / hr` : 'Operational', m: h ? `${n(h.meta.connected)}/${n(h.meta.total)} nums` : '—' },
    { name: 'WhatsApp QR sessions', sub: 'Unofficial WhatsApp', k: qrSev, status: !h || h.qr.enabled === 0 ? 'Not in use' : h.qr.connected < h.qr.enabled ? `${h.qr.enabled - h.qr.connected} dropped` : 'Operational', m: h ? `${n(h.qr.connected)}/${n(h.qr.enabled)}` : '—' },
    { name: 'MongoDB', sub: 'Primary database', k: mongoOk ? 'k-ok' : 'k-bad', status: mongoOk ? 'Operational' : 'Degraded', m: h && h.mongo.pingMs >= 0 ? `${h.mongo.pingMs} ms` : '—' },
    { name: 'Socket.io', sub: 'Realtime inbox', k: h ? 'k-ok' : 'k-info', status: 'Operational', m: h ? `${n(h.sockets)} live` : '—' },
    { name: 'Payments', sub: h && h.gateways.length ? h.gateways.join(', ') : 'No gateway enabled', k: h && h.gateways.length ? 'k-ok' : 'k-warn', status: h && h.gateways.length ? 'Operational' : 'Not configured', m: h ? `${h.gateways.length} active` : '—' },
    { name: 'AI replies', sub: 'Vendor AI agents', k: 'k-ok', status: h && h.aiWorkspaces > 0 ? 'Operational' : 'Idle', m: h ? `${n(h.aiWorkspaces)} ws` : '—' },
    { name: 'App server', sub: h ? `Node ${h.server.node}` : 'Node', k: 'k-ok', status: h ? `Up ${dur(h.server.uptimeSec)}` : '—', m: h ? `${h.server.rssMb} MB` : '—' },
  ];

  return (
    <div data-kkhs-dash>
      <div className="kd-ph">
        <div>
          <h1>Dashboard</h1>
          <p>All vendors · {dateStr}{h ? ` · ${n(h.meta.inboundHour + h.meta.outboundHour)} messages in the last hour` : ''}</p>
        </div>
        <div className="kd-acts">
          <Link href="/admin/billing" className="kd-btn">Billing</Link>
          <Link href="/admin/vendors" className="kd-btn kd-bp">Add vendor</Link>
        </div>
      </div>

      <div className="kd-strip">
        <div className="kd-big">
          <b>{inr(p.revenue)}</b>
          <span>total revenue{p.todayRevenue ? ` · ${inr(p.todayRevenue)} today` : ''}</span>
        </div>
        <div className="kd-kpis">
          {[
            ['Active vendors', `${n(p.activeVendors)} / ${n(p.totalVendors)}`, '/admin/vendors'],
            ['Messages today', n(p.msgToday), '/admin/vendors'],
            ['Workspaces', n(p.workspaces), '/admin/vendors'],
            ['Wallets total', inr(p.walletTotal), '/admin/billing'],
            ['Expiring (7d)', n(p.expiringSoon), '/admin/plan-reminders'],
            ['Expired plans', n(p.expired), '/admin/subscriptions'],
          ].map(([l, v, hr]) => (
            <Link key={l} href={hr} className="kd-kpi"><span>{l}</span><b>{v}</b></Link>
          ))}
        </div>
      </div>

      <div className="kd-g2">
        <section className="kd-panel">
          <header className="kd-ph2"><h3>Needs action</h3><span className="kd-pill k-info">{att.length}</span></header>
          {att.length === 0 ? (
            <div className="kd-empty">All clear — nothing needs action right now.</div>
          ) : att.map((a, i) => (
            <div key={i} className="kd-row">
              <span className={`kd-dot ${a.k}`} />
              <div className="kd-grow"><div className="kd-t">{a.t}</div><div className="kd-s">{a.s}</div></div>
              <Link href={a.href} className="kd-btn kd-bsm">{a.cta}</Link>
            </div>
          ))}
        </section>

        <section className="kd-panel">
          <header className="kd-ph2"><h3>Service health</h3><Link href="/admin/settings" className="kd-link">Settings</Link></header>
          {rows.map(r => (
            <div key={r.name} className="kd-row">
              <div className="kd-grow"><div className="kd-t">{r.name}</div><div className="kd-s">{r.sub}</div></div>
              <span className={`kd-pill ${r.k}`}>{r.status}</span>
              <span className="kd-mono kd-hm">{r.m}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
