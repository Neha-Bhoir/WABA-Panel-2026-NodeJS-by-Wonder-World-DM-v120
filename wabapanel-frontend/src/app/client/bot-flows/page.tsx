'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Edit, Trash2, Workflow, BarChart3, Sparkles, LayoutTemplate, Download, Upload, FileBarChart, Copy } from 'lucide-react';
import FlowMarketplace from '@/components/FlowMarketplace';
import BotFlowReport from '@/components/BotFlowReport';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Select from '@/components/ui/Select';
import { botFlowApi, tagApi, crmApi, formApi, trackedLinkApi } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import PlanLimitBadge from '@/components/ui/PlanLimitBadge';
import { usePlanAllowance } from '@/lib/usePlanAllowance';
import useKkhsTheme from '@/lib/useKkhsTheme';
import toast from 'react-hot-toast';

interface FlowNode { id: string; name?: string; type?: string; text?: string }
interface BotFlow {
  _id: string; name: string; triggerKeywords: string[]; matchType: string;
  isActive: boolean; nodes: FlowNode[]; updatedAt: string; runs?: number;
  nodeHits?: Record<string, number>; startNode?: string; eventTrigger?: string;
  eventValue?: string; dateOffsetDays?: number; scheduleMode?: string; scheduleAt?: string;
  scheduleTime?: string; scheduleWeekday?: number; scheduleDay?: number; audienceTag?: string;
}

// Events that can auto-start a flow (keyword triggers keep working alongside these)
const EVENT_OPTIONS = [
  { value: '', label: 'None (keyword only)' },
  { value: 'new_lead', label: 'New lead created' },
  { value: 'tag_added', label: 'Tag added to contact' },
  { value: 'stage_changed', label: 'CRM stage changed' },
  { value: 'lead_assigned', label: 'Chat assigned to an agent' },
  { value: 'deal_won', label: 'Lead closed as WON' },
  { value: 'deal_lost', label: 'Lead closed as LOST / not interested' },
  { value: 'form_submitted', label: 'Form submitted' },
  { value: 'link_qr', label: 'Came from a tracking link / QR code' },
  { value: 'followup_due', label: 'Follow-up reminder due' },
  { value: 'session_end', label: '24-hour chat window ended (use a template card)' },
  { value: 'contact_date', label: 'Contact date (birthday / anniversary / custom)' },
  { value: 'scheduled', label: 'On a schedule (once / daily / weekly / monthly)' },
  { value: 'dnp', label: 'Call marked Did-Not-Pick / no answer' },
  { value: 'order_placed', label: 'Order / cart sent from the catalog' },
  { value: 'webhook', label: 'External webhook (call a URL from any app / Zapier)' },
  { value: 'google_sheet', label: 'Google Sheet — new row added (fees / leads sheet)' },
];

const appsScript = (url: string) => `// WabaPanel: nayi row aane par flow start karo (Extensions → Apps Script → paste → Save → Run setup once)
const WEBHOOK_URL = '${url}';
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onSheetChange').forSpreadsheet(SpreadsheetApp.getActive()).onChange().create();
  PropertiesService.getScriptProperties().setProperty('lastRow', String(SpreadsheetApp.getActive().getSheets()[0].getLastRow()));
}
function onSheetChange(e) {
  const sheet = SpreadsheetApp.getActive().getSheets()[0]; // first tab
  const props = PropertiesService.getScriptProperties();
  const last = Number(props.getProperty('lastRow') || 1);
  const now = sheet.getLastRow();
  if (now <= last) { props.setProperty('lastRow', String(now)); return; }
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const rows = sheet.getRange(last + 1, 1, now - last, sheet.getLastColumn()).getDisplayValues();
  rows.forEach((row, i) => {
    const body = { row: last + 1 + i };
    header.forEach((h, c) => { if (h) body[h] = row[c]; });
    if (!row.join('').trim()) return;
    UrlFetchApp.fetch(WEBHOOK_URL, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true });
  });
  props.setProperty('lastRow', String(now));
}`;

const emptyForm = {
  name: '', keywords: '', matchType: 'exact', eventTrigger: '', eventValue: '',
  dateOffsetDays: 0, scheduleMode: 'once', scheduleAt: '', scheduleTime: '10:00',
  scheduleWeekday: 1, scheduleDay: 1, audienceTag: '',
};

export default function BotFlowsPage() {
  const router = useRouter();
  const { currentWorkspace } = useAuthStore();
  const [flows, setFlows] = useState<BotFlow[]>([]);
  const [loading, setLoading] = useState(true);
  const allowance = usePlanAllowance('botFlows');
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [tags, setTags] = useState<{ _id: string; name: string }[]>([]);
  const [stages, setStages] = useState<{ _id: string; name: string }[]>([]);
  const [forms, setForms] = useState<{ _id: string; title?: string; name?: string }[]>([]);
  const [trackedLinks, setTrackedLinks] = useState<{ _id: string; title: string }[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [statsFlow, setStatsFlow] = useState<BotFlow | null>(null);
  const [showPreset, setShowPreset] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiForm, setAiForm] = useState({ name: '', business: '', goal: '' });
  const [generating, setGenerating] = useState(false);
  // White-label: the example text shows this panel's own domain, never a fixed brand.
  const [siteHost, setSiteHost] = useState('yourdomain.com');
  useEffect(() => { setSiteHost(window.location.hostname.replace(/^www\./, '')); }, []);
  const webhookUrl = (flowId: string) =>
    `${(process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '')}/ext/webhook/${currentWorkspace?._id || ''}/${flowId}`;
  // SEC-15: a flow's trigger URL carries its key (?key=...). The server returns it only once
  // (create / import / "Generate key"), so hand it to the builder and show it here once.
  const [keyUrl, setKeyUrl] = useState<{ id: string; url: string } | null>(null);
  const [genKey, setGenKey] = useState(false);
  const triggerUrlFor = (flowId: string) => (keyUrl && keyUrl.id === flowId ? keyUrl.url : webhookUrl(flowId));
  const rememberTriggerUrl = (res: { data: { data: { _id: string }; webhookTriggerUrl?: string } }) => {
    try { if (res.data.webhookTriggerUrl) sessionStorage.setItem(`bfTriggerUrl:${res.data.data._id}`, res.data.webhookTriggerUrl); } catch { /* ignore */ }
  };
  const generateModalKey = async (flowId: string) => {
    if (!confirm('Generate a new key for this flow? Any old trigger URL / Apps Script stops working immediately.')) return;
    setGenKey(true);
    try {
      const r = await botFlowApi.update(flowId, { generateWebhookKey: true });
      if (r.data.webhookTriggerUrl) setKeyUrl({ id: flowId, url: r.data.webhookTriggerUrl });
      toast.success('New key generated — copy the URL / script now');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Could not generate a key');
    }
    setGenKey(false);
  };
  const keyNote = (flowId: string) => (
    <div className="flex flex-wrap items-center gap-2 mt-2">
      <p className="flex-1 min-w-0 text-xs text-gray-600">
        {keyUrl && keyUrl.id === flowId
          ? 'This URL includes the flow key — copy it now, it is shown only once.'
          : 'New flows are secured with a key: callers must add ?key=... to this URL. The full URL is shown once (after you create the flow or generate a new key). Older flows without a key keep working until you generate one.'}
      </p>
      <Button type="button" size="sm" variant="outline" loading={genKey} onClick={() => generateModalKey(flowId)}>Generate key</Button>
    </div>
  );

  const load = () => {
    botFlowApi.list().then(r => setFlows(r.data.data || [])).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    tagApi.list().then(r => setTags(r.data.data || [])).catch(() => {});
    crmApi.stages().then(r => setStages(r.data.data || [])).catch(() => {});
    formApi.list().then(r => setForms(r.data.data || [])).catch(() => {});
    trackedLinkApi.list().then(r => setTrackedLinks(r.data.data || [])).catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!form.name) { toast.error('Name is required'); return; }
    const payload = {
      name: form.name,
      triggerKeywords: form.keywords.split(',').map(k => k.trim()).filter(Boolean),
      matchType: form.matchType,
      eventTrigger: form.eventTrigger,
      eventValue: form.eventValue,
      dateOffsetDays: Number(form.dateOffsetDays) || 0,
      scheduleMode: form.scheduleMode,
      scheduleAt: form.scheduleAt || null,
      scheduleTime: form.scheduleTime,
      scheduleWeekday: Number(form.scheduleWeekday) || 0,
      scheduleDay: Number(form.scheduleDay) || 1,
      audienceTag: form.audienceTag,
    };
    try {
      if (editId) {
        await botFlowApi.update(editId, payload);
        toast.success('Flow updated');
      } else {
        const res = await botFlowApi.create(payload);
        toast.success('Flow created — opening builder');
        rememberTriggerUrl(res);
        router.push(`/client/bot-flows/${res.data.data._id}`);
        return;
      }
      setShowModal(false); load();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Failed');
    }
  };

  const toggleActive = async (f: BotFlow) => {
    try {
      await botFlowApi.update(f._id, { isActive: !f.isActive });
      setFlows(prev => prev.map(x => x._id === f._id ? { ...x, isActive: !f.isActive } : x));
    } catch { toast.error('Failed'); }
  };

  const handleGenerate = async () => {
    if (!aiForm.business.trim() || !aiForm.goal.trim()) { toast.error('Business details and flow goal are required'); return; }
    setGenerating(true);
    try {
      const res = await botFlowApi.generate(aiForm);
      toast.success('Flow generated — opening builder');
      rememberTriggerUrl(res);
      router.push(`/client/bot-flows/${res.data.data._id}`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'AI generation failed');
    }
    setGenerating(false);
  };

  const exportFlow = async (f: BotFlow) => {
    try {
      const res = await botFlowApi.export(f._id);
      const blob = new Blob([JSON.stringify(res.data.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${f.name.replace(/[^a-zA-Z0-9-_]+/g, '_')}-flow.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { toast.error('Export failed'); }
  };

  const importFile = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      const res = await botFlowApi.import(parsed);
      toast.success('Flow imported as Inactive \u2014 review it, then turn it Active');
      rememberTriggerUrl(res);
      router.push(`/client/bot-flows/${res.data.data._id}`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Invalid flow file');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this bot flow?')) return;
    try { await botFlowApi.delete(id); toast.success('Deleted'); load(); } catch { toast.error('Failed'); }
  };

  const kkhs = useKkhsTheme();
  const columns = [
    { key: 'name', title: 'Title', render: (f: BotFlow) => (
      <span className="font-medium text-sm">{f.name}{!allowance.isAllowed(f._id) && <PlanLimitBadge />}</span>
    ) },
    { key: 'trigger', title: 'Start Trigger Keywords', render: (f: BotFlow) => (
      <div className="flex flex-wrap gap-1">
        {(f.triggerKeywords || []).length ? f.triggerKeywords.map((k, i) => <Badge key={i} variant="info">{k}</Badge>) : <span className="text-xs text-gray-400">—</span>}
      </div>
    )},
    { key: 'steps', title: 'Replies', render: (f: BotFlow) => (f.nodes || []).length },
    { key: 'runs', title: 'Runs', render: (f: BotFlow) => <span className="text-sm font-semibold text-indigo-600">{f.runs || 0}</span> },
    { key: 'status', title: 'Status', render: (f: BotFlow) => (
      <button onClick={() => toggleActive(f)}>
        <Badge variant={f.isActive ? 'success' : 'default'}>{f.isActive ? 'Active' : 'Inactive'}</Badge>
      </button>
    )},
    { key: 'actions', title: 'Action', render: (f: BotFlow) => (
      <div className="flex gap-1">
        <Button size="sm" onClick={() => router.push(`/client/bot-flows/${f._id}`)} icon={<Workflow className="w-3.5 h-3.5" />}>Flow Builder</Button>
        <button onClick={() => setStatsFlow(f)} className="p-1.5 hover:bg-indigo-50 rounded" title="Analytics — see where customers drop off"><BarChart3 className="w-4 h-4 text-indigo-500" /></button>
        <button onClick={() => {
          setEditId(f._id);
          setForm({
            ...emptyForm,
            name: f.name,
            keywords: (f.triggerKeywords || []).join(', '),
            matchType: f.matchType || 'exact',
            eventTrigger: f.eventTrigger || '',
            eventValue: f.eventValue || '',
            dateOffsetDays: f.dateOffsetDays || 0,
            scheduleMode: f.scheduleMode || 'once',
            scheduleAt: f.scheduleAt ? String(f.scheduleAt).slice(0, 10) : '',
            scheduleTime: f.scheduleTime || '10:00',
            scheduleWeekday: f.scheduleWeekday ?? 1,
            scheduleDay: f.scheduleDay ?? 1,
            audienceTag: f.audienceTag || '',
          });
          setShowModal(true);
        }}
          className="p-1.5 hover:bg-gray-100 rounded" title="Edit"><Edit className="w-4 h-4 text-gray-400" /></button>
        <button onClick={() => exportFlow(f)} className="p-1.5 hover:bg-gray-100 rounded" title="Export flow as JSON"><Download className="w-4 h-4 text-gray-400" /></button>
        <button onClick={() => handleDelete(f._id)} className="p-1.5 hover:bg-red-50 rounded" title="Delete"><Trash2 className="w-4 h-4 text-red-400" /></button>
      </div>
    )},
  ];

  return (
    <div className="space-y-6">
      <div className="page-hero flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bot Flows</h1>
          <p className="text-sm text-gray-500 mt-1">Build multi-step chatbot conversations triggered by keywords — with buttons, lists, media and templates</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={<FileBarChart className="w-4 h-4" />} onClick={() => setShowReport(true)}>Reports</Button>
          <Button variant="secondary" icon={<LayoutTemplate className="w-4 h-4" />} onClick={() => setShowPreset(true)}>Ready-made Marketplace</Button>
          <Button icon={<Sparkles className="w-4 h-4" />} onClick={() => setShowAiModal(true)}>Generate with AI</Button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importFile(f); }} />
          <Button variant="secondary" icon={<Upload className="w-4 h-4" />} onClick={() => fileRef.current?.click()}>Import Flow</Button>
          <Button icon={<Plus className="w-4 h-4" />} onClick={() => { setEditId(null); setForm({ ...emptyForm }); setShowModal(true); }}>Add New Bot Flow</Button>
        </div>
      </div>

      {kkhs && !loading && flows.length > 0 ? (
        <div className="kf-grid">
          {flows.map((f) => (
            <div key={f._id} className="kf-card" data-active={f.isActive ? '1' : '0'}>
              <div className="kf-top">
                <span className="kf-ch">WhatsApp</span>
                <span className="kf-dot" title={f.isActive ? 'Active' : 'Inactive'} />
                {columns[4].render(f)}
              </div>
              <h4>{columns[0].render(f)}</h4>
              {columns[1].render(f)}
              <div className="kf-meta"><span>{(f.nodes || []).length} replies</span><span>{f.runs || 0} runs</span></div>
              <div className="kf-acts">{columns[5].render(f)}</div>
            </div>
          ))}
        </div>
      ) : (
      <Table columns={columns} data={flows} loading={loading} emptyText="No bot flows yet — create one to get started" onBulkDelete={async (ids) => { await Promise.all(ids.map((id) => botFlowApi.delete(id).catch(() => null))); load(); }} />
      )}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editId ? 'Edit Bot Flow' : 'Add New Bot Flow'}>
        <div className="space-y-4">
          <Input label="Title" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Welcome flow" required />
          <Input label="Start Trigger Keywords (comma separated)" value={form.keywords} onChange={e => setForm({ ...form, keywords: e.target.value })} placeholder="hello, hi, menu" />
          <Select label="Keyword Match" value={form.matchType} onChange={e => setForm({ ...form, matchType: e.target.value })}
            options={[{ value: 'exact', label: 'Exact match' }, { value: 'contains', label: 'Partial match (message contains keyword)' }, { value: 'starts_with', label: 'Starts with keyword' }, { value: 'any', label: 'All messages (no keyword needed)' }]} />
          <Select label="Auto-start on event (optional)" value={form.eventTrigger} onChange={e => setForm({ ...form, eventTrigger: e.target.value, eventValue: '' })}
            options={EVENT_OPTIONS} />

          {form.eventTrigger === 'tag_added' && (
            <Select label="Which tag? (blank = any tag)" value={form.eventValue} onChange={e => setForm({ ...form, eventValue: e.target.value })}
              options={[{ value: '', label: 'Any tag' }, ...tags.map(t => ({ value: t.name, label: t.name }))]} />
          )}
          {form.eventTrigger === 'stage_changed' && (
            <Select label="Which stage? (blank = any stage)" value={form.eventValue} onChange={e => setForm({ ...form, eventValue: e.target.value })}
              options={[{ value: '', label: 'Any stage' }, ...stages.map(s => ({ value: s._id, label: s.name }))]} />
          )}
          {form.eventTrigger === 'form_submitted' && (
            <Select label="Which form? (blank = any form)" value={form.eventValue} onChange={e => setForm({ ...form, eventValue: e.target.value })}
              options={[{ value: '', label: 'Any form' }, ...forms.map(f => ({ value: f._id, label: f.title || f.name || 'Form' }))]} />
          )}
          {form.eventTrigger === 'link_qr' && (
            <Select label="Which link / QR? (blank = any tracking link)" value={form.eventValue} onChange={e => setForm({ ...form, eventValue: e.target.value })}
              options={[{ value: '', label: 'Any tracking link' }, ...trackedLinks.map(l => ({ value: l._id, label: l.title }))]} />
          )}
          {form.eventTrigger === 'contact_date' && (
            <div className="grid grid-cols-3 gap-3">
              <Select label="Date field" value={form.eventValue || 'birthday'} onChange={e => setForm({ ...form, eventValue: e.target.value })}
                options={[{ value: 'birthday', label: 'Birthday' }, { value: 'anniversary', label: 'Anniversary' }]} />
              <Input label="Days before" type="number" value={String(form.dateOffsetDays)} onChange={e => setForm({ ...form, dateOffsetDays: Number(e.target.value) })} />
              <Input label="Send at (IST)" type="time" value={form.scheduleTime} onChange={e => setForm({ ...form, scheduleTime: e.target.value })} />
            </div>
          )}
          {form.eventTrigger === 'scheduled' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Select label="Repeat" value={form.scheduleMode} onChange={e => setForm({ ...form, scheduleMode: e.target.value })}
                  options={[{ value: 'once', label: 'Once (on a date)' }, { value: 'daily', label: 'Every day' }, { value: 'weekly', label: 'Every week' }, { value: 'monthly', label: 'Every month' }]} />
                <Input label="Time (IST)" type="time" value={form.scheduleTime} onChange={e => setForm({ ...form, scheduleTime: e.target.value })} />
              </div>
              {form.scheduleMode === 'once' && (
                <Input label="Date" type="date" value={form.scheduleAt} onChange={e => setForm({ ...form, scheduleAt: e.target.value })} />
              )}
              {form.scheduleMode === 'weekly' && (
                <Select label="Day of week" value={String(form.scheduleWeekday)} onChange={e => setForm({ ...form, scheduleWeekday: Number(e.target.value) })}
                  options={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => ({ value: String(i), label: d }))} />
              )}
              {form.scheduleMode === 'monthly' && (
                <Input label="Day of month (1-28)" type="number" value={String(form.scheduleDay)} onChange={e => setForm({ ...form, scheduleDay: Number(e.target.value) })} />
              )}
              <Select label="Send to" value={form.audienceTag} onChange={e => setForm({ ...form, audienceTag: e.target.value })}
                options={[{ value: '', label: 'All active contacts' }, ...tags.map(t => ({ value: t.name, label: `Only contacts tagged "${t.name}"` }))]} />
              <p className="text-xs text-amber-600">Scheduled and date-based flows reach customers outside the 24-hour window only through an approved template card.</p>
            </div>
          )}
          {form.eventTrigger === 'google_sheet' && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-3 space-y-2">
              <p className="text-xs font-medium text-green-700">Google Sheet setup {editId ? '' : '(save the flow first, then open it again)'}</p>
              {editId ? (
                <>
                  <ol className="text-xs text-gray-600 list-decimal pl-4 space-y-0.5">
                    <li>Sheet ki first row headers rakho — ek column <strong>Phone</strong> zaroor (baaki jaise Student Name, Fee Amount, Due Date, Status).</li>
                    <li>Sheet me <strong>Extensions &rarr; Apps Script</strong> kholo, sab hata kar neeche ka code paste karo, Save.</li>
                    <li>Upar function me <strong>setup</strong> chun kar &#9654; Run karo — permission allow karo (ek baar).</li>
                    <li>Bas — ab har nayi row par ye flow us Phone par start hoga. Template card me {'{{1}}'}..{'{{4}}'} = {'{student_name}'} {'{fee_amount}'} {'{due_date}'} {'{status}'} (column name lowercase, space &rarr; _).</li>
                  </ol>
                  <div className="flex items-center gap-2">
                    <textarea readOnly rows={6} value={appsScript(triggerUrlFor(editId))} className="flex-1 px-3 py-2 border rounded-lg text-[11px] bg-white text-gray-700 font-mono" />
                    <button type="button" onClick={() => { navigator.clipboard.writeText(appsScript(triggerUrlFor(editId))); toast.success('Script copied!'); }}
                      className="px-3 py-2 rounded-lg bg-green-100 text-green-700 hover:bg-green-200"><Copy className="w-4 h-4" /></button>
                  </div>
                  {keyNote(editId)}
                </>
              ) : (
                <p className="text-xs text-gray-600">Save the flow, open it again and the ready Apps Script (with your webhook URL) will appear here.</p>
              )}
            </div>
          )}
          {form.eventTrigger === 'webhook' && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
              <p className="text-xs font-medium text-blue-700 mb-1">Webhook URL {editId ? '' : '(available after you save the flow)'}</p>
              {editId ? (
                <>
                  <div className="flex items-center gap-2">
                    <input readOnly value={triggerUrlFor(editId)} className="flex-1 px-3 py-2 border rounded-lg text-xs bg-white text-gray-700 font-mono" />
                    <button type="button" onClick={() => { navigator.clipboard.writeText(triggerUrlFor(editId)); toast.success('Copied!'); }}
                      className="px-3 py-2 rounded-lg bg-blue-100 text-blue-600 hover:bg-blue-200"><Copy className="w-4 h-4" /></button>
                  </div>
                  <p className="text-xs text-gray-500 mt-2 font-mono break-all">POST body: {'{ "phone": "919876543210", "data": { "name": "Ramesh" } }'}</p>
                  {keyNote(editId)}
                </>
              ) : (
                <p className="text-xs text-gray-600">Save the flow, open it again and the URL to call from Zapier / Make / your own app will appear here.</p>
              )}
            </div>
          )}
          <p className="text-xs text-gray-500">When a customer sends a matching message, the flow starts automatically (skipped when Chat AI is ON for that conversation). An event trigger also starts it automatically — e.g. after a call is logged as &quot;Did Not Pick&quot;. Choose <strong>All messages (no keyword needed)</strong> to start on any incoming message, <strong>New lead created</strong> for every new contact, or <strong>External webhook</strong> to start it from another app.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={handleSave}>{editId ? 'Save' : 'Create & Open Builder'}</Button>
          </div>
        </div>
      </Modal>

      <BotFlowReport isOpen={showReport} onClose={() => setShowReport(false)}
        flows={flows.map((f) => ({ _id: f._id, name: f.name }))} />

      <FlowMarketplace isOpen={showPreset} onClose={() => setShowPreset(false)}
        onInstalled={(id) => router.push(`/client/bot-flows/${id}`)} />

      <Modal isOpen={showAiModal} onClose={() => !generating && setShowAiModal(false)} title="Generate Bot Flow with AI" size="lg">
        <div className="space-y-4">
          <p className="text-sm text-gray-600">Describe your business and what the flow should do — AI (using your API key from AI Settings) will build the complete flow with menus, buttons and messages. You can edit everything in the builder afterwards.</p>
          <Input label="Flow name (optional)" value={aiForm.name} onChange={e => setAiForm({ ...aiForm, name: e.target.value })} placeholder="e.g. Customer support flow" />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Your business details <span className="text-red-500">*</span></label>
            <textarea
              value={aiForm.business}
              onChange={e => setAiForm({ ...aiForm, business: e.target.value })}
              rows={5}
              placeholder={`e.g. Your business — what you sell or which services you offer, your working hours and city. Website: ${siteHost}. Add anything customers usually ask about...`}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">What should the flow do? <span className="text-red-500">*</span></label>
            <textarea
              value={aiForm.goal}
              onChange={e => setAiForm({ ...aiForm, goal: e.target.value })}
              rows={3}
              placeholder="e.g. Greet the customer, show a menu (pricing / demo / talk to human), answer questions and collect their name & email"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowAiModal(false)} disabled={generating}>Cancel</Button>
            <Button onClick={handleGenerate} disabled={generating} icon={<Sparkles className="w-4 h-4" />}>{generating ? 'Generating…' : 'Generate Flow'}</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!statsFlow} onClose={() => setStatsFlow(null)} title={`Flow Analytics — ${statsFlow?.name || ''}`} size="lg">
        {statsFlow && (() => {
          const hits = statsFlow.nodeHits || {};
          const runs = statsFlow.runs || 0;
          const nodes = statsFlow.nodes || [];
          return (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">This flow started <b>{runs}</b> {runs === 1 ? 'time' : 'times'}. The bars below show how many customers reached each step — a big drop between steps means customers are abandoning the flow there.</p>
              {nodes.length === 0 ? (
                <p className="text-sm text-gray-400">This flow has no steps yet.</p>
              ) : (
                <div className="space-y-2">
                  {nodes.map((n, i) => {
                    const count = hits[n.id] || 0;
                    const pct = runs > 0 ? Math.round((count / runs) * 100) : 0;
                    const prevCount = i === 0 ? runs : (hits[nodes[i - 1].id] || 0);
                    const dropOff = prevCount > 0 ? Math.max(0, Math.round(((prevCount - count) / prevCount) * 100)) : 0;
                    return (
                      <div key={n.id} className="border border-gray-100 rounded-lg p-3">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="font-medium text-gray-800">Step {i + 1}: {n.name || n.text?.slice(0, 40) || n.type || n.id}</span>
                          <span className="text-gray-500">{count} reached ({pct}%)</span>
                        </div>
                        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${Math.min(100, pct)}%` }} />
                        </div>
                        {i > 0 && dropOff > 0 && <p className="text-xs text-red-500 mt-1">{dropOff}% dropped off before this step</p>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
