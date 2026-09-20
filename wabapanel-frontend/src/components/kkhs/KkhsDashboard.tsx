'use client';
import React from 'react';
import Link from 'next/link';
import { sym } from '@/lib/currency';
import { MessageSquare, UserX, Send, CheckCircle2, Clock, Wallet, Megaphone, Upload, Inbox, GitBranch, FileText, Users, CreditCard } from 'lucide-react';

export interface KkhsWidgets {
  unassigned: number;
  windowClosing: number;
  channels: Array<{ key: string; label: string; enabled: boolean; ok: boolean; id: string; unread: number; error?: string }>;
  agents: Array<{ _id: string; name: string; open: number; online: boolean }>;
}

interface Props {
  userName?: string;
  widgets: KkhsWidgets | null | undefined;
  open: number;
  resolved: number;
  today: { sent: number; received: number };
  spend: number;
  responseTime?: { medianMinutes: number; avgMinutes: number; samples: number };
  hourly?: Array<{ hour: number; count: number }>;
  typeBreakdown?: Array<{ source: string; count: number }>;
  templatesRejected: number;
  dueReminders: number;
  recentCampaign?: { _id: string; name: string; status: string; stats?: { sent?: number; failed?: number } } | null;
  plan?: { name?: string; price?: number; interval?: string } | null;
  planExpiry?: string | null;
}

const QUICK = [
  { l: 'Create broadcast', h: '/client/broadcasts', I: Megaphone, c: 'k-ok' },
  { l: 'Import contacts', h: '/client/contacts', I: Upload, c: 'k-info' },
  { l: 'Open inbox', h: '/client/chat', I: Inbox, c: 'k-purple' },
  { l: 'New bot flow', h: '/client/bot-flows', I: GitBranch, c: 'k-warn' },
  { l: 'Templates', h: '/client/templates', I: FileText, c: 'k-info' },
  { l: 'Team', h: '/client/team', I: Users, c: 'k-ok' },
];

const CHC: Record<string, string> = {
  whatsapp: '#25D366', whatsapp_qr: '#128C7E', instagram: '#E1306C', facebook: '#0866FF',
  telegram: '#0088CC', telegram_personal: '#229ED9', email: '#EA4335', widget: '#6D3BE8',
};
const SRC: Record<string, string> = { manual: 'Agent replies', template: 'Templates', bot_flow: 'Bot flows', campaign: 'Broadcasts', ai_auto_reply: 'AI replies', keyword_auto_reply: 'Keyword replies', api: 'API', schedule: 'Scheduled', welcome: 'Welcome msgs', preset_campaign: 'Preset broadcasts', coexistence_echo: 'Phone app (coexistence)', ai_call: 'AI calls', 'ai-assist': 'AI assist', facebook_sync: 'Facebook', instagram_sync: 'Instagram', instagram_auto_dm: 'IG auto DM', predefined_action: 'Quick actions', drip: 'Drips', followup: 'Follow-ups' };
const CHL: Record<string, string> = {
  whatsapp: 'WhatsApp', whatsapp_qr: 'WhatsApp QR', instagram: 'Instagram', facebook: 'Facebook',
  telegram: 'Telegram', telegram_personal: 'Telegram Personal', email: 'Email', widget: 'Web widget',
};
const INBOX_HREF: Record<string, string> = {
  whatsapp: '/client/chat?channel=whatsapp', whatsapp_qr: '/client/chat?channel=whatsapp_qr', instagram: '/client/chat?channel=instagram',
  facebook: '/client/chat?channel=facebook', telegram: '/client/chat?channel=telegram', telegram_personal: '/client/chat?channel=telegram_personal',
  email: '/client/chat?channel=email',
};

const fmtDur = (min: number) => {
  if (!min || min <= 0) return '—';
  if (min < 1) return `${Math.round(min * 60)}s`;
  if (min < 60) return `${Math.floor(min)}m ${Math.round((min % 1) * 60)}s`;
  return `${Math.floor(min / 60)}h ${Math.round(min % 60)}m`;
};
const n = (v: number) => (v || 0).toLocaleString('en-IN');
const hLabel = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`;

export default function KkhsDashboard(p: Props) {
  const w = p.widgets;
  const channels = (w?.channels || []).filter(c => c.enabled || c.unread > 0);
  const agents = w?.agents || [];
  const onlineAgents = agents.filter(a => a.online).length;
  const maxOpen = Math.max(1, ...agents.map(a => a.open));
  const dateStr = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  type Att = { cls: string; text: string; sub: string; href: string; cta: string };
  const att: Att[] = [];
  if (w && w.windowClosing > 0) att.push({ cls: 'k-warn', text: `${w.windowClosing} conversation${w.windowClosing > 1 ? 's' : ''} close their 24h window in under 2 hours`, sub: 'Reply now or send a template later', href: '/client/chat', cta: 'Open' });
  if (w && w.unassigned > 0) att.push({ cls: 'k-info', text: `${w.unassigned} open conversation${w.unassigned > 1 ? 's' : ''} unassigned`, sub: 'No agent is watching these', href: '/client/chat', cta: 'Assign' });
  channels.filter(c => c.enabled && !c.ok).forEach(c => att.push({ cls: 'k-bad', text: `${c.label} is disconnected`, sub: c.error || 'Messages will not flow until reconnected', href: '/client/channels', cta: 'Reconnect' }));
  if (p.templatesRejected > 0) att.push({ cls: 'k-bad', text: `${p.templatesRejected} template${p.templatesRejected > 1 ? 's' : ''} rejected by Meta`, sub: 'Edit and resubmit', href: '/client/templates', cta: 'Review' });
  if (p.dueReminders > 0) att.push({ cls: 'k-warn', text: `${p.dueReminders} follow-up reminder${p.dueReminders > 1 ? 's' : ''} due today`, sub: 'From contact notes', href: '/client/contacts', cta: 'View' });
  if (p.recentCampaign && p.recentCampaign.status === 'completed') att.push({ cls: 'k-ok', text: `Broadcast "${p.recentCampaign.name}" finished`, sub: `${n(p.recentCampaign.stats?.sent || 0)} sent · ${n(p.recentCampaign.stats?.failed || 0)} failed`, href: `/client/broadcasts`, cta: 'Report' });

  const hourly = Array.from({ length: 24 }, (_, h) => p.hourly?.find(x => x.hour === h)?.count || 0);
  const maxH = Math.max(1, ...hourly);
  const peak = hourly.indexOf(maxH);
  const vol = [...(p.typeBreakdown || [])].sort((a, b) => b.count - a.count).slice(0, 6);
  const volTotal = vol.reduce((s, v) => s + v.count, 0) || 1;
  const exp = p.planExpiry ? new Date(p.planExpiry) : null;
  const daysLeft = exp && !isNaN(exp.getTime()) ? Math.ceil((exp.getTime() - Date.now()) / 86400000) : null;

  return (
    <div data-kkhs-dash>
      <div className="kd-ph">
        <div>
          <h1>Dashboard</h1>
          <p>{dateStr} · {onlineAgents} agent{onlineAgents === 1 ? '' : 's'} online · {channels.length} channel{channels.length === 1 ? '' : 's'} connected{p.userName ? ` · Welcome back, ${p.userName}` : ''}</p>
        </div>
        <div className="kd-acts">
          <Link href="/client/analytics" className="kd-btn">Analytics</Link>
          <Link href="/client/broadcasts" className="kd-btn kd-bp">New broadcast</Link>
        </div>
      </div>

      <div className="kd-strip">
        <div className="kd-big">
          <b>{fmtDur(p.responseTime?.medianMinutes || p.responseTime?.avgMinutes || 0)}</b>
          <span>{p.responseTime?.medianMinutes ? 'median' : 'average'} first reply time{p.responseTime?.samples ? ` · ${n(p.responseTime.samples)} replies` : ''}</span>
        </div>
        <div className="kd-kpis">
          {([
            ['Open', n(p.open), '/client/chat', MessageSquare, 'k-info'],
            ['Unassigned', n(w?.unassigned || 0), '/client/chat', UserX, 'k-warn'],
            ['Messages today', n((p.today?.sent || 0) + (p.today?.received || 0)), '/client/analytics', Send, 'k-ok'],
            ['Resolved', n(p.resolved), '/client/chat', CheckCircle2, 'k-ok'],
            ['Window closing', n(w?.windowClosing || 0), '/client/chat', Clock, 'k-bad'],
            ['Spend', `${sym()} ${n(Math.round(p.spend || 0))}`, '/client/wallet', Wallet, 'k-purple'],
          ] as const).map(([l, v, h, I, c]) => (
            <Link key={l} href={h} className="kd-kpi"><i className={`kd-chip ${c}`}><I /></i><span>{l}</span><b>{v}</b></Link>
          ))}
        </div>
      </div>

      <div className="kd-g2 kd-g2-qa">
        <section className="kd-panel">
          <header className="kd-ph2"><h3>Quick actions</h3><span className="kd-s">Most used</span></header>
          <div className="kd-qa">
            {QUICK.map(q => (
              <Link key={q.h} href={q.h} className="kd-qa-i"><i className={`kd-chip ${q.c}`}><q.I /></i><span>{q.l}</span></Link>
            ))}
          </div>
        </section>
        <section className="kd-panel kd-plan">
          <header className="kd-ph2"><h3>Your plan</h3><Link href="/client/subscription" className="kd-link">Manage</Link></header>
          <div className="kd-plan-b">
            <i className="kd-chip k-ok kd-chip-lg"><CreditCard /></i>
            <div className="kd-grow">
              <div className="kd-plan-n">{p.plan?.name || 'Free'}</div>
              <div className="kd-s">{p.plan?.price ? `${sym()} ${n(p.plan.price)} / ${p.plan.interval || 'month'}` : 'No recurring charge'}</div>
            </div>
            <div className="kd-plan-r">
              {daysLeft !== null ? (
                <><b className={`kd-mono ${daysLeft <= 7 ? 'kd-red' : ''}`}>{daysLeft > 0 ? daysLeft : 0}</b><span className="kd-s">days left</span></>
              ) : (
                <><b className="kd-mono">∞</b><span className="kd-s">no expiry</span></>
              )}
            </div>
          </div>
          {exp && <div className="kd-s kd-pad">Renews / expires on {exp.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>}
        </section>
      </div>

      <div className="kd-g2">
        <section className="kd-panel">
          <header className="kd-ph2"><h3>Needs your attention</h3><span className="kd-pill k-info">{att.length}</span></header>
          {att.length === 0 ? (
            <div className="kd-empty">All clear — nothing needs action right now.</div>
          ) : att.map((a, i) => (
            <div key={i} className="kd-row">
              <span className={`kd-dot ${a.cls}`} />
              <div className="kd-grow"><div className="kd-t">{a.text}</div><div className="kd-s">{a.sub}</div></div>
              <Link href={a.href} className="kd-btn kd-bsm">{a.cta}</Link>
            </div>
          ))}
        </section>

        <section className="kd-panel">
          <header className="kd-ph2"><h3>All {channels.length} inbox{channels.length === 1 ? '' : 'es'}</h3><Link href="/client/channels" className="kd-link">Manage</Link></header>
          {channels.length === 0 ? (
            <div className="kd-empty">No channel connected yet. <Link href="/client/channels" className="kd-link">Connect one</Link></div>
          ) : channels.map(c => (
            <Link key={c.key} href={INBOX_HREF[c.key] || '/client/chat'} className="kd-row kd-hov">
              <span className="kd-ch" style={{ background: CHC[c.key] }} />
              <div className="kd-grow"><div className="kd-t">{c.label}</div><div className="kd-s">{c.id || '—'}</div></div>
              <span className={`kd-pill ${c.ok ? 'k-ok' : c.enabled ? 'k-bad' : 'k-warn'}`}>{c.ok ? 'Connected' : c.enabled ? 'Disconnected' : 'Not set up'}</span>
              <span className="kd-unread">{c.unread || 0}</span>
            </Link>
          ))}
        </section>

        <section className="kd-panel">
          <header className="kd-ph2"><h3>Agent workload</h3><Link href="/client/team" className="kd-link">Team</Link></header>
          {agents.length === 0 ? (
            <div className="kd-empty">No agents yet. <Link href="/client/team" className="kd-link">Add an agent</Link></div>
          ) : agents.map(a => (
            <div key={a._id} className="kd-row">
              <span className={`kd-av ${a.online ? 'on' : ''}`}>{(a.name || '?').slice(0, 1).toUpperCase()}</span>
              <div className="kd-grow">
                <div className="kd-t">{a.name} <span className="kd-s">{a.online ? '· online' : '· away'}</span></div>
                <div className="kd-meter"><i style={{ width: `${Math.round((a.open / maxOpen) * 100)}%` }} /></div>
              </div>
              <span className="kd-mono">{a.open} open</span>
            </div>
          ))}
        </section>

        <section className="kd-panel">
          <header className="kd-ph2"><h3>Busiest hours &amp; volume by source</h3><span className="kd-s">last 30 days</span></header>
          <div className="kd-hours">
            {hourly.map((c, h) => (
              <i key={h} title={`${hLabel(h)} · ${c}`} className={h === peak && c > 0 ? 'pk' : ''} style={{ height: `${Math.max(4, Math.round((c / maxH) * 100))}%` }} />
            ))}
          </div>
          <div className="kd-hl"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></div>
          {maxH > 0 && <div className="kd-s kd-pad">Peak at <b className="kd-mono">{hLabel(peak)}</b> · {n(maxH)} messages</div>}
          {vol.map(v => (
            <div key={v.source} className="kd-row">
              <span className="kd-ch" style={{ background: CHC[v.source] || 'var(--k-ink-3)' }} />
              <div className="kd-grow">
                <div className="kd-t">{SRC[v.source] || CHL[v.source] || v.source}</div>
                <div className="kd-meter"><i style={{ width: `${Math.round((v.count / volTotal) * 100)}%`, background: CHC[v.source] || undefined }} /></div>
              </div>
              <span className="kd-mono">{n(v.count)}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
