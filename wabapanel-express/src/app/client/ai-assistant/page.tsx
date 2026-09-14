'use client';
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Bot, Plus, Trash2, Edit, RefreshCw, Play, Puzzle, Shield, History, ChevronDown, ChevronRight, Server, Globe } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Textarea from '@/components/ui/Textarea';
import Modal from '@/components/ui/Modal';
import Select from '@/components/ui/Select';
import Badge from '@/components/ui/Badge';
import api from '@/lib/api';
import toast from 'react-hot-toast';

type Level = 'read' | 'write' | 'danger';
interface ToolDef { name: string; description?: string; level: Level; audience?: 'all' | 'owner' }
interface Policy { enabled: boolean; read: boolean; write: boolean; danger: boolean; confirmWrite: boolean; dailyLimit: number; tools: Record<string, boolean> }
interface App { type: string; label: string; tools: ToolDef[]; connected: boolean; account: string; policy: Policy }
interface Param { name: string; type: 'string' | 'number' | 'boolean'; description: string; required: boolean; in: 'query' | 'body' | 'path' }
interface CustomTool { name: string; description: string; level: Level; enabled: boolean; method?: string; path?: string; params?: Param[] }
interface Custom {
  id?: string; name: string; kind: 'rest' | 'mcp'; url: string;
  authType: 'none' | 'bearer' | 'header' | 'basic'; headerName?: string; authValue?: string; hasAuth?: boolean;
  enabled: boolean; read: boolean; write: boolean; danger: boolean; confirmWrite: boolean; dailyLimit: number;
  tools: CustomTool[]; lastDiscoveredAt?: string;
}
interface LogRow { _id: string; app: string; tool: string; level: string; phone?: string; args?: string; status: string; detail?: string; ms?: number; createdAt: string }
interface BotTool { name: string; description: string }

const LEVEL_BADGE: Record<Level, 'success' | 'warning' | 'danger'> = { read: 'success', write: 'warning', danger: 'danger' };
const LEVEL_HELP: Record<Level, string> = {
  read: 'Look up data only (order status, stock, events, rows)',
  write: 'Create / change data (book event, add row, payment link)',
  danger: 'Cancel / refund / delete — customer confirmation always required',
};
const APP_HELP: Record<string, string> = {
  'google-sheets': 'Bot can search rows and add leads/orders to your sheet.',
  'google-calendar': 'Bot can check, book and cancel appointments on your calendar.',
  shopify: 'Order status, product search and (optional) order cancel — verified by customer phone.',
  woocommerce: 'Order status, product search and (optional) order cancel — verified by customer phone.',
  razorpay: 'Payment-link status and creating payment links for customers.',
};

const blankCustom = (): Custom => ({
  name: '', kind: 'rest', url: '', authType: 'none', headerName: '', authValue: '',
  enabled: true, read: true, write: false, danger: false, confirmWrite: false, dailyLimit: 200, tools: [],
});
const blankTool = (): CustomTool => ({ name: '', description: '', level: 'read', enabled: true, method: 'GET', path: '', params: [] });

function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-gray-300'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
      <span className={`inline-block h-4 w-4 mt-0.5 rounded-full bg-white shadow transform transition-transform ${checked ? 'translate-x-4' : 'translate-x-0.5'}`} />
    </button>
  );
}

function LevelRows({ p, tools, onChange }: { p: Pick<Policy, 'read' | 'write' | 'danger' | 'confirmWrite' | 'dailyLimit'>; tools: { name: string; level: Level }[]; onChange: (patch: Partial<Policy>) => void }) {
  const count = (lv: Level) => tools.filter(t => t.level === lv).length;
  return (
    <div className="space-y-2">
      {(['read', 'write', 'danger'] as Level[]).map(lv => (
        <div key={lv} className="flex items-start justify-between gap-3 rounded-lg border border-gray-100 px-3 py-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Badge variant={LEVEL_BADGE[lv]}>{lv.toUpperCase()}</Badge>
              <span className="text-sm font-medium text-gray-800">{count(lv)} tool{count(lv) === 1 ? '' : 's'}</span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">{LEVEL_HELP[lv]}</p>
          </div>
          <Toggle checked={p[lv]} onChange={v => onChange({ [lv]: v } as Partial<Policy>)} />
        </div>
      ))}
      <div className="grid sm:grid-cols-2 gap-3 pt-1">
        <label className="flex items-center justify-between gap-2 text-sm text-gray-700 rounded-lg border border-gray-100 px-3 py-2">
          <span>Confirm before every Write action</span>
          <Toggle checked={p.confirmWrite} onChange={v => onChange({ confirmWrite: v })} />
        </label>
        <Input label="" type="number" min={0} value={p.dailyLimit} onChange={e => onChange({ dailyLimit: Number(e.target.value) })}
          placeholder="Daily call limit" className="text-sm" />
      </div>
      <p className="text-xs text-gray-400">Daily limit = max tool calls per day for this app (0 = no limit).</p>
    </div>
  );
}

export default function AIAssistantPage() {
  const [apps, setApps] = useState<App[]>([]);
  const [custom, setCustom] = useState<Custom[]>([]);
  const [botTools, setBotTools] = useState<BotTool[]>([]);
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState('');
  const [tab, setTab] = useState<'apps' | 'custom' | 'activity'>('apps');

  const [editing, setEditing] = useState<Custom | null>(null);
  const [editTool, setEditTool] = useState<{ idx: number; tool: CustomTool } | null>(null);
  const [testing, setTesting] = useState<{ tool: string; args: string; result?: string; running?: boolean } | null>(null);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);

  const [ownerPhones, setOwnerPhones] = useState('');
  const [savingOwners, setSavingOwners] = useState(false);
  const apply = (d: { apps: App[]; custom: Custom[]; ownerPhones?: string[] }) => { setApps(d.apps || []); setCustom(d.custom || []); setOwnerPhones((d.ownerPhones || []).join(', ')); };
  const saveOwners = async () => {
    setSavingOwners(true);
    try {
      const r = await api.put('/ai-tools/owners', { phones: ownerPhones.split(/[,\n;]+/).map(x => x.trim()).filter(Boolean) });
      apply(r.data.data); toast.success('Owner / staff numbers saved');
    } catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Failed to save'); }
    finally { setSavingOwners(false); }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r, t] = await Promise.all([api.get('/ai-tools'), api.get('/ai-tools/tools')]);
      apply(r.data.data); setBotTools(t.data.data || []); setBlocked('');
    } catch (e: unknown) {
      const err = e as { response?: { status?: number; data?: { message?: string } } };
      setBlocked(err.response?.data?.message || 'AI Assistant is not available');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const refreshBot = async () => { try { const t = await api.get('/ai-tools/tools'); setBotTools(t.data.data || []); } catch { /* ignore */ } };
  const loadLogs = async () => { try { const r = await api.get('/ai-tools/logs', { params: { limit: 50 } }); setLogs(r.data.data || []); setLogsTotal(r.data.total || 0); } catch { /* ignore */ } };
  useEffect(() => { if (tab === 'activity') loadLogs(); }, [tab]);

  const saveApp = async (type: string, patch: Partial<Policy>) => {
    setSaving(type);
    try { const r = await api.put(`/ai-tools/apps/${type}`, patch); apply(r.data.data); refreshBot(); }
    catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Save failed'); }
    finally { setSaving(''); }
  };

  const saveCustom = async () => {
    if (!editing) return;
    if (!editing.name.trim()) return toast.error('Name required');
    if (!/^https?:\/\//i.test(editing.url)) return toast.error('Valid http(s) URL required');
    if (editing.kind === 'rest' && editing.tools.length === 0) return toast.error('Add at least one tool (endpoint)');
    setSaving('custom');
    try {
      const body = { ...editing }; if (!body.authValue) delete body.authValue;
      const r = editing.id ? await api.put(`/ai-tools/custom/${editing.id}`, body) : await api.post('/ai-tools/custom', body);
      apply(r.data.data); setEditing(null); refreshBot(); toast.success('Saved');
    } catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Save failed'); }
    finally { setSaving(''); }
  };
  const patchCustom = async (c: Custom, patch: Partial<Custom>) => {
    setSaving(c.id || '');
    try { const r = await api.put(`/ai-tools/custom/${c.id}`, patch); apply(r.data.data); refreshBot(); }
    catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Save failed'); }
    finally { setSaving(''); }
  };
  const discover = async (c: Custom) => {
    setSaving(c.id || '');
    try { const r = await api.post(`/ai-tools/custom/${c.id}/discover`); apply(r.data.data); toast.success('Tools refreshed'); }
    catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'Discovery failed'); }
    finally { setSaving(''); }
  };
  const removeCustom = async (c: Custom) => {
    if (!confirm(`Remove "${c.name}"? The bot will no longer be able to use its tools.`)) return;
    try { const r = await api.delete(`/ai-tools/custom/${c.id}`); apply(r.data.data); refreshBot(); toast.success('Removed'); }
    catch { toast.error('Delete failed'); }
  };
  const runTest = async () => {
    if (!testing) return;
    let args: Record<string, unknown> = {};
    try { args = testing.args.trim() ? JSON.parse(testing.args) : {}; } catch { return toast.error('Arguments must be valid JSON'); }
    setTesting({ ...testing, running: true, result: undefined });
    try { const r = await api.post('/ai-tools/test', { tool: testing.tool, args }); setTesting(t => t && { ...t, running: false, result: JSON.stringify(r.data.data, null, 2) }); }
    catch (e: unknown) { setTesting(t => t && { ...t, running: false, result: 'Error: ' + ((e as { response?: { data?: { message?: string } } }).response?.data?.message || 'failed') }); }
  };

  const statusBadge = (s: string) => s === 'ok' ? <Badge variant="success">ok</Badge> : s === 'denied' ? <Badge variant="warning">denied</Badge> : s === 'confirm' ? <Badge variant="info">confirm</Badge> : <Badge variant="danger">error</Badge>;

  if (loading) return <div className="p-8 text-gray-500">Loading…</div>;
  if (blocked) return (
    <div className="p-6">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 flex gap-4">
        <Shield className="w-8 h-8 text-amber-600 shrink-0" />
        <div>
          <h2 className="font-semibold text-amber-900">AI Assistant add-on is not active</h2>
          <p className="text-sm text-amber-800 mt-1">{blocked}. Contact your panel admin to enable the AI Assistant add-on for your account.</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><Bot className="w-6 h-6 text-emerald-600" /> AI Assistant — Tools &amp; Apps</h1>
          <p className="text-sm text-gray-500 mt-1">Let your AI chatbot do real work for customers: look up orders, book appointments, add leads to Sheets, create payment links — with permissions you control per app.</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm">
          <span className="text-gray-500">Bot can currently use</span> <span className="font-semibold text-gray-900">{botTools.length}</span> <span className="text-gray-500">tool{botTools.length === 1 ? '' : 's'}</span>
        </div>
      </div>

      <div className="flex gap-1 border-b border-gray-200">
        {([['apps', 'Apps', <Puzzle key="a" className="w-4 h-4" />], ['custom', 'Custom API / MCP', <Server key="c" className="w-4 h-4" />], ['activity', 'Activity', <History key="h" className="w-4 h-4" />]] as [typeof tab, string, React.ReactNode][]).map(([k, label, icon]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === k ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{icon}{label}</button>
        ))}
      </div>

      {tab === 'apps' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
          <div className="flex items-center gap-2"><Shield className="w-4 h-4 text-amber-600" /><h3 className="font-semibold text-gray-900 text-sm">Access level: Owner / Staff numbers</h3></div>
          <p className="text-xs text-gray-600">Customers only see data linked to their own WhatsApp number. Numbers listed here are treated as <b>owner/staff</b>: the bot can show them everything (all orders, all payments, lists, totals) and unlocks the <Badge variant="warning">owner</Badge> tools below. Comma-separated, with country code.</p>
          <div className="flex gap-2">
            <Input value={ownerPhones} onChange={e => setOwnerPhones(e.target.value)} placeholder="+919876543210, +919812345678" className="flex-1" />
            <Button size="sm" onClick={saveOwners} disabled={savingOwners}>{savingOwners ? 'Saving…' : 'Save'}</Button>
          </div>
        </div>
      )}
      {tab === 'apps' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {apps.map(a => {
            const p = a.policy; const isOpen = !!open[a.type];
            return (
              <div key={a.type} className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-gray-900">{a.label}</h3>
                      {a.connected ? <Badge variant="success">Connected</Badge> : <Badge>Not connected</Badge>}
                      {a.connected && p.enabled && <Badge variant="info">Bot ON</Badge>}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{APP_HELP[a.type]}</p>
                    {a.account && <p className="text-xs text-gray-400 mt-0.5 truncate">Account: {a.account}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-gray-500">Bot use</span>
                    <Toggle checked={p.enabled} disabled={!a.connected || saving === a.type} onChange={v => saveApp(a.type, { enabled: v })} />
                  </div>
                </div>
                {!a.connected && (
                  <div className="rounded-lg bg-gray-50 border border-dashed border-gray-200 p-3 text-sm text-gray-600 flex items-center justify-between gap-2">
                    <span>Connect {a.label} first in Integrations.</span>
                    <Link href="/client/integrations"><Button size="sm" variant="outline">Connect</Button></Link>
                  </div>
                )}
                {a.connected && (
                  <>
                    <LevelRows p={p} tools={a.tools} onChange={patch => saveApp(a.type, patch)} />
                    <button onClick={() => setOpen(o => ({ ...o, [a.type]: !isOpen }))} className="flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900">
                      {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />} Advanced: tool-by-tool
                    </button>
                    {isOpen && (
                      <div className="space-y-1.5">
                        {a.tools.map(t => {
                          const on = p.tools?.[t.name] !== false; const levelOn = p[t.level];
                          return (
                            <div key={t.name} className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 ${levelOn ? 'bg-gray-50' : 'bg-gray-50/50 opacity-60'}`}>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2"><code className="text-xs font-semibold text-gray-800">{t.name}</code><Badge variant={LEVEL_BADGE[t.level]}>{t.level}</Badge>{t.audience === 'owner' && <Badge variant="warning">owner</Badge>}</div>
                                <p className="text-xs text-gray-500 truncate">{t.description}</p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {levelOn && on && p.enabled && <button title="Test this tool" onClick={() => setTesting({ tool: `${a.type.replace(/[^a-zA-Z0-9_]/g, '_')}__${t.name}`, args: '{}' })} className="text-gray-400 hover:text-emerald-600"><Play className="w-4 h-4" /></button>}
                                <Toggle checked={on} disabled={!levelOn} onChange={v => saveApp(a.type, { tools: { ...(p.tools || {}), [t.name]: v } })} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'custom' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-gray-500">Connect your own system (ERP, CRM, booking software) via a REST API or an MCP server. Max 10.</p>
            <Button icon={<Plus className="w-4 h-4" />} onClick={() => setEditing(blankCustom())} disabled={custom.length >= 10}>Add Custom API / MCP</Button>
          </div>
          {custom.length === 0 && (
            <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center text-gray-500">
              <Server className="w-10 h-10 mx-auto text-gray-300 mb-2" />
              No custom apps yet. Add a REST API (you define the endpoints) or an MCP server (tools are discovered automatically).
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            {custom.map(c => {
              const isOpen = !!open[c.id || ''];
              return (
                <div key={c.id} className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-gray-900">{c.name}</h3>
                        <Badge variant="info">{c.kind.toUpperCase()}</Badge>
                        {c.hasAuth && <Badge>auth set</Badge>}
                        {c.enabled && <Badge variant="success">Bot ON</Badge>}
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5 truncate flex items-center gap-1"><Globe className="w-3 h-3" />{c.url}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Toggle checked={c.enabled} disabled={saving === c.id} onChange={v => patchCustom(c, { enabled: v })} />
                      {c.kind === 'mcp' && <button title="Re-discover tools" onClick={() => discover(c)} className="p-1.5 text-gray-400 hover:text-emerald-600"><RefreshCw className={`w-4 h-4 ${saving === c.id ? 'animate-spin' : ''}`} /></button>}
                      <button title="Edit" onClick={() => setEditing({ ...c, authValue: '' })} className="p-1.5 text-gray-400 hover:text-blue-600"><Edit className="w-4 h-4" /></button>
                      <button title="Remove" onClick={() => removeCustom(c)} className="p-1.5 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <LevelRows p={c} tools={c.tools} onChange={patch => patchCustom(c, patch as Partial<Custom>)} />
                  <button onClick={() => setOpen(o => ({ ...o, [c.id || '']: !isOpen }))} className="flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900">
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />} Tools ({c.tools.length})
                  </button>
                  {isOpen && (
                    <div className="space-y-1.5">
                      {c.tools.length === 0 && <p className="text-xs text-gray-400">No tools. {c.kind === 'mcp' ? 'Click refresh to discover.' : 'Edit to add endpoints.'}</p>}
                      {c.tools.map((t, i) => {
                        const levelOn = c[t.level];
                        return (
                          <div key={t.name} className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 bg-gray-50 ${levelOn ? '' : 'opacity-60'}`}>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2"><code className="text-xs font-semibold text-gray-800">{t.name}</code>
                                <select value={t.level} onChange={e => patchCustom(c, { tools: c.tools.map((x, j) => j === i ? { ...x, level: e.target.value as Level } : x) })}
                                  className={`text-[11px] rounded-full px-2 py-0.5 border-0 font-medium ${t.level === 'read' ? 'bg-emerald-50 text-emerald-700' : t.level === 'write' ? 'bg-yellow-50 text-yellow-700' : 'bg-red-50 text-red-700'}`}>
                                  <option value="read">read</option><option value="write">write</option><option value="danger">danger</option>
                                </select>
                                {t.method && c.kind === 'rest' && <span className="text-[11px] text-gray-400">{t.method} {t.path}</span>}
                              </div>
                              <p className="text-xs text-gray-500 truncate">{t.description}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {levelOn && t.enabled && c.enabled && <button title="Test" onClick={() => setTesting({ tool: `custom_${c.id}__${t.name}`, args: '{}' })} className="text-gray-400 hover:text-emerald-600"><Play className="w-4 h-4" /></button>}
                              <Toggle checked={t.enabled} disabled={!levelOn} onChange={v => patchCustom(c, { tools: c.tools.map((x, j) => j === i ? { ...x, enabled: v } : x) })} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <p className="text-sm text-gray-600">Last {logs.length} of {logsTotal} tool calls (kept 90 days; secrets never stored)</p>
            <Button size="sm" variant="outline" icon={<RefreshCw className="w-4 h-4" />} onClick={loadLogs}>Refresh</Button>
          </div>
          {logs.length === 0 ? <p className="p-8 text-center text-gray-400 text-sm">No activity yet. Once the bot uses a tool in a chat it shows up here.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase"><tr><th className="px-4 py-2 text-left">Time</th><th className="px-4 py-2 text-left">App / Tool</th><th className="px-4 py-2 text-left">Level</th><th className="px-4 py-2 text-left">Customer</th><th className="px-4 py-2 text-left">Status</th><th className="px-4 py-2 text-left">Detail</th><th className="px-4 py-2 text-right">ms</th></tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {logs.map(l => (
                    <tr key={l._id}>
                      <td className="px-4 py-2 whitespace-nowrap text-gray-500">{new Date(l.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-2"><div className="font-medium text-gray-800">{l.app}</div><code className="text-xs text-gray-500">{l.tool}</code></td>
                      <td className="px-4 py-2"><Badge variant={LEVEL_BADGE[(l.level as Level) || 'read'] || 'default'}>{l.level}</Badge></td>
                      <td className="px-4 py-2 text-gray-600">{l.phone || '—'}</td>
                      <td className="px-4 py-2">{statusBadge(l.status)}</td>
                      <td className="px-4 py-2 text-xs text-gray-500 max-w-xs truncate" title={`${l.args || ''}\n${l.detail || ''}`}>{l.detail || l.args || ''}</td>
                      <td className="px-4 py-2 text-right text-gray-400">{l.ms || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Custom app editor */}
      <Modal isOpen={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Custom App' : 'Add Custom API / MCP'} size="lg">
        {editing && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <Input label="Name" value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} placeholder="My ERP" />
              <Select label="Type" value={editing.kind} disabled={!!editing.id} onChange={e => setEditing({ ...editing, kind: e.target.value as 'rest' | 'mcp', tools: [] })}
                options={[{ value: 'rest', label: 'REST API (I define endpoints)' }, { value: 'mcp', label: 'MCP server (tools auto-discovered)' }]} />
            </div>
            <Input label={editing.kind === 'mcp' ? 'MCP server URL' : 'Base URL'} value={editing.url} onChange={e => setEditing({ ...editing, url: e.target.value })} placeholder={editing.kind === 'mcp' ? 'https://mcp.example.com/mcp' : 'https://api.example.com/v1'} />
            <div className="grid sm:grid-cols-3 gap-3">
              <Select label="Auth" value={editing.authType} onChange={e => setEditing({ ...editing, authType: e.target.value as Custom['authType'] })}
                options={[{ value: 'none', label: 'None' }, { value: 'bearer', label: 'Bearer token' }, { value: 'header', label: 'Custom header' }, { value: 'basic', label: 'Basic (user:pass)' }]} />
              {editing.authType === 'header' && <Input label="Header name" value={editing.headerName || ''} onChange={e => setEditing({ ...editing, headerName: e.target.value })} placeholder="X-API-Key" />}
              {editing.authType !== 'none' && <Input label={editing.authType === 'basic' ? 'user:password' : 'Token / value'} type="password" value={editing.authValue || ''} onChange={e => setEditing({ ...editing, authValue: e.target.value })} placeholder={editing.hasAuth ? '•••••• (unchanged)' : ''} />}
            </div>
            <p className="text-xs text-gray-400">Credentials are encrypted at rest and never shown again or sent to the AI model.</p>
            {editing.kind === 'rest' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between"><h4 className="text-sm font-semibold text-gray-800">Tools (endpoints)</h4><Button size="sm" variant="outline" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setEditTool({ idx: -1, tool: blankTool() })}>Add tool</Button></div>
                {editing.tools.length === 0 && <p className="text-xs text-gray-400">Each tool = one endpoint the bot may call, e.g. <code>GET /orders/{'{order_id}'}</code>.</p>}
                {editing.tools.map((t, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2">
                    <div className="min-w-0"><code className="text-xs font-semibold">{t.name}</code> <Badge variant={LEVEL_BADGE[t.level]}>{t.level}</Badge><p className="text-xs text-gray-500 truncate">{t.method} {t.path} — {t.description}</p></div>
                    <div className="flex gap-1 shrink-0"><button onClick={() => setEditTool({ idx: i, tool: { ...t, params: t.params || [] } })} className="p-1 text-gray-400 hover:text-blue-600"><Edit className="w-4 h-4" /></button><button onClick={() => setEditing({ ...editing, tools: editing.tools.filter((_, j) => j !== i) })} className="p-1 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button></div>
                  </div>
                ))}
              </div>
            )}
            {editing.kind === 'mcp' && <p className="text-xs text-gray-500 rounded-lg bg-blue-50 border border-blue-100 p-3">On save we call <code>tools/list</code> on your MCP server and classify tools (names containing delete/cancel/refund/pay → Danger; create/update/add/send → Write; rest → Read). You can change each tool&apos;s level afterwards.</p>}
            <div className="flex justify-end gap-2 pt-2"><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button loading={saving === 'custom'} onClick={saveCustom}>{editing.id ? 'Save' : 'Add'}</Button></div>
          </div>
        )}
      </Modal>

      {/* REST tool editor */}
      <Modal isOpen={!!editTool} onClose={() => setEditTool(null)} title={editTool && editTool.idx >= 0 ? 'Edit tool' : 'Add tool'} size="lg">
        {editTool && editing && (
          <div className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <Input label="Tool name (a-z, 0-9, _)" value={editTool.tool.name} onChange={e => setEditTool({ ...editTool, tool: { ...editTool.tool, name: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '_') } })} placeholder="get_order" />
              <Select label="Permission level" value={editTool.tool.level} onChange={e => setEditTool({ ...editTool, tool: { ...editTool.tool, level: e.target.value as Level } })} options={[{ value: 'read', label: 'Read' }, { value: 'write', label: 'Write' }, { value: 'danger', label: 'Danger' }]} />
            </div>
            <Textarea label="Description (tells the AI when to use it)" rows={2} value={editTool.tool.description} onChange={e => setEditTool({ ...editTool, tool: { ...editTool.tool, description: e.target.value } })} placeholder="Get order status by order id" />
            <div className="grid sm:grid-cols-4 gap-3">
              <Select label="Method" value={editTool.tool.method || 'GET'} onChange={e => setEditTool({ ...editTool, tool: { ...editTool.tool, method: e.target.value } })} options={['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(m => ({ value: m, label: m }))} />
              <div className="sm:col-span-3"><Input label="Path (use {param} for path params)" value={editTool.tool.path || ''} onChange={e => setEditTool({ ...editTool, tool: { ...editTool.tool, path: e.target.value } })} placeholder="/orders/{order_id}" /></div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between"><h4 className="text-sm font-semibold text-gray-800">Parameters</h4><Button size="sm" variant="outline" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setEditTool({ ...editTool, tool: { ...editTool.tool, params: [...(editTool.tool.params || []), { name: '', type: 'string', description: '', required: true, in: 'query' }] } })}>Add param</Button></div>
              {(editTool.tool.params || []).map((p, i) => {
                const set = (patch: Partial<Param>) => setEditTool({ ...editTool, tool: { ...editTool.tool, params: (editTool.tool.params || []).map((x, j) => j === i ? { ...x, ...patch } : x) } });
                return (
                  <div key={i} className="grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-3"><Input label="" value={p.name} onChange={e => set({ name: e.target.value })} placeholder="order_id" /></div>
                    <div className="col-span-2"><Select label="" value={p.type} onChange={e => set({ type: e.target.value as Param['type'] })} options={[{ value: 'string', label: 'string' }, { value: 'number', label: 'number' }, { value: 'boolean', label: 'boolean' }]} /></div>
                    <div className="col-span-2"><Select label="" value={p.in} onChange={e => set({ in: e.target.value as Param['in'] })} options={[{ value: 'query', label: 'query' }, { value: 'path', label: 'path' }, { value: 'body', label: 'body' }]} /></div>
                    <div className="col-span-3"><Input label="" value={p.description} onChange={e => set({ description: e.target.value })} placeholder="description" /></div>
                    <label className="col-span-1 flex items-center gap-1 text-xs text-gray-600 pb-2"><input type="checkbox" checked={p.required} onChange={e => set({ required: e.target.checked })} />req</label>
                    <button onClick={() => setEditTool({ ...editTool, tool: { ...editTool.tool, params: (editTool.tool.params || []).filter((_, j) => j !== i) } })} className="col-span-1 p-1 text-gray-400 hover:text-red-600 pb-2"><Trash2 className="w-4 h-4" /></button>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="ghost" onClick={() => setEditTool(null)}>Cancel</Button>
              <Button onClick={() => {
                if (!editTool.tool.name) return toast.error('Tool name required');
                const tools = editTool.idx >= 0 ? editing.tools.map((t, j) => j === editTool.idx ? editTool.tool : t) : [...editing.tools, editTool.tool];
                setEditing({ ...editing, tools }); setEditTool(null);
              }}>Done</Button></div>
          </div>
        )}
      </Modal>

      {/* Tool test */}
      <Modal isOpen={!!testing} onClose={() => setTesting(null)} title="Test tool" size="lg">
        {testing && (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">Runs <code className="font-semibold">{testing.tool}</code> now as you (your account phone is used for customer-verified tools; confirmation is auto-accepted). Write/Danger tools will really execute.</p>
            <Textarea label="Arguments (JSON)" rows={4} value={testing.args} onChange={e => setTesting({ ...testing, args: e.target.value })} placeholder='{"order_id": "1001"}' />
            {testing.result !== undefined && <pre className="text-xs bg-gray-900 text-gray-100 rounded-lg p-3 max-h-64 overflow-auto whitespace-pre-wrap">{testing.result}</pre>}
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setTesting(null)}>Close</Button><Button loading={!!testing.running} icon={<Play className="w-4 h-4" />} onClick={runTest}>Run</Button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
