'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Play, Pause, Trash2, Clock, CheckCircle, AlertCircle, Layers, X, Edit, Users, Ban, MessageSquare, Hourglass, Zap, ArrowRight, ArrowLeft, GitBranch, Workflow, Rocket, Tag as TagIcon, Filter, Trash } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import { sequenceApi, presetMessageApi, segmentApi, tagApi, templateApi, teamApi, dataFieldApi } from '@/lib/api';
import type { Segment, Tag } from '@/types';
import toast from 'react-hot-toast';

interface Preset { _id: string; name: string; }
interface Agent { _id: string; name?: string; email?: string; }
interface DataField { _id: string; name: string; label: string; isActive?: boolean; }
type StepKind = 'send' | 'wait' | 'action';
type ActionType = '' | 'assign_agent' | 'add_label' | 'end';
interface SequenceStep {
  kind: StepKind;
  presetMessage: string;
  template: string;
  delayDays: number;
  delayHours: number;
  delayMinutes: number;
  checkReplied: boolean;
  actionType: ActionType;
  actionAgent: string;
  actionLabel: string;
}
interface EntryCondition { field: string; operator: 'equals' | 'contains' | 'not_equals'; value: string; }
interface EntryConfig { labelsEnabled?: boolean; labels?: string[]; conditions?: EntryCondition[]; }
interface EnrollmentCounts { active: number; completed: number; stopped_reply: number; stopped: number; }
interface Sequence {
  _id: string;
  name: string;
  status: string;
  createdAt: string;
  dripSteps?: Partial<SequenceStep>[];
  sequence?: { stopOnReply?: boolean; autoEnroll?: boolean; builderMode?: string; entry?: EntryConfig };
  stats?: { totalRecipients?: number; sent?: number; failed?: number; skipped?: number };
  enrollments?: EnrollmentCounts;
  targetType?: string;
  targetSegments?: string[];
  targetTags?: string[];
}
interface Enrollment {
  _id: string;
  step: number;
  status: string;
  nextRunAt: string;
  contact?: { _id: string; name?: string; phone?: string };
}

const emptyStep = (kind: StepKind = 'send'): SequenceStep => ({
  kind,
  presetMessage: '',
  template: '',
  delayDays: kind === 'wait' ? 1 : 0,
  delayHours: 0,
  delayMinutes: 0,
  checkReplied: false,
  actionType: kind === 'action' ? 'assign_agent' : '',
  actionAgent: '',
  actionLabel: '',
});

const STANDARD_FIELDS = [
  { value: 'name', label: 'Name' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'WhatsApp Number' },
];

const WIZARD_STEPS = ['Name & mode', 'Entry', 'Steps', 'Exit & launch'];

export default function SequenceCampaignsPage() {
  const [sequences, setSequences] = useState<Sequence[]>([]);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [waTemplates, setWaTemplates] = useState<{ _id: string; name: string }[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [fields, setFields] = useState<DataField[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [wizard, setWizard] = useState(0);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    builderMode: 'simple',
    labelsEnabled: false,
    entryLabels: [] as string[],
    conditions: [] as EntryCondition[],
    audienceType: 'all',
    segments: [] as string[],
    tags: [] as string[],
    stopOnReply: true,
    autoEnroll: false,
  });
  const [steps, setSteps] = useState<SequenceStep[]>([emptyStep('send')]);
  const [submitting, setSubmitting] = useState(false);
  const [enrollTarget, setEnrollTarget] = useState<Sequence | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [seqRes, presetRes, segRes, tagRes, tplRes, agentRes, fieldRes] = await Promise.allSettled([
      sequenceApi.list({ limit: 100 }),
      presetMessageApi.list(),
      segmentApi.list(),
      tagApi.list(),
      templateApi.list({ limit: 500 }),
      teamApi.listAgents(),
      dataFieldApi.list(),
    ]);
    if (seqRes.status === 'fulfilled') setSequences(seqRes.value.data.data || []);
    if (presetRes.status === 'fulfilled') setPresets(presetRes.value.data.data || []);
    if (segRes.status === 'fulfilled') setSegments(segRes.value.data.data || []);
    if (tagRes.status === 'fulfilled') setTags(tagRes.value.data.data || []);
    if (tplRes.status === 'fulfilled') {
      setWaTemplates(((tplRes.value.data.data || []) as { _id: string; name: string; status?: string }[])
        .filter(t => (t.status || '').toLowerCase() === 'approved'));
    }
    if (agentRes.status === 'fulfilled') setAgents(agentRes.value.data.data || []);
    if (fieldRes.status === 'fulfilled') {
      setFields(((fieldRes.value.data.data || []) as DataField[]).filter(f => f.isActive !== false));
    }
    setLoading(false);
  }, []);
  useEffect(() => { fetchData(); }, [fetchData]);

  const resetForm = () => {
    setForm({
      name: '', builderMode: 'simple', labelsEnabled: false, entryLabels: [], conditions: [],
      audienceType: 'all', segments: [], tags: [], stopOnReply: true, autoEnroll: false,
    });
    setSteps([emptyStep('send')]);
    setEditId(null);
    setWizard(0);
  };

  const buildPayload = () => ({
    name: form.name,
    dripSteps: steps.map((s, i) => ({
      order: i,
      kind: s.kind,
      presetMessage: s.kind === 'send' && s.presetMessage ? s.presetMessage : undefined,
      template: s.kind === 'send' && s.template ? s.template : undefined,
      delayDays: s.kind === 'wait' ? s.delayDays || 0 : 0,
      delayHours: s.kind === 'wait' ? s.delayHours || 0 : 0,
      delayMinutes: s.kind === 'wait' ? s.delayMinutes || 0 : 0,
      checkReplied: s.kind === 'wait' ? s.checkReplied : false,
      actionType: s.kind === 'action' ? s.actionType : '',
      actionAgent: s.kind === 'action' && s.actionType === 'assign_agent' && s.actionAgent ? s.actionAgent : undefined,
      actionLabel: s.kind === 'action' && s.actionType === 'add_label' && s.actionLabel ? s.actionLabel : undefined,
    })),
    audience: { type: form.audienceType, segments: form.segments, tags: form.tags },
    sequence: {
      stopOnReply: form.stopOnReply,
      autoEnroll: form.autoEnroll,
      builderMode: form.builderMode,
      entry: {
        labelsEnabled: form.labelsEnabled,
        labels: form.entryLabels,
        conditions: form.conditions.filter(c => c.field && c.value),
      },
    },
  });

  const validate = () => {
    if (!form.name.trim()) { toast.error('Sequence name required'); setWizard(0); return false; }
    if (!steps.length) { toast.error('Add at least one step'); setWizard(2); return false; }
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      if (s.kind === 'send' && !s.presetMessage && !s.template) {
        toast.error(`Step ${i + 1}: choose a message or template`); setWizard(2); return false;
      }
      if (s.kind === 'action' && s.actionType === 'assign_agent' && !s.actionAgent) {
        toast.error(`Step ${i + 1}: choose a team member`); setWizard(2); return false;
      }
      if (s.kind === 'action' && s.actionType === 'add_label' && !s.actionLabel) {
        toast.error(`Step ${i + 1}: choose a label`); setWizard(2); return false;
      }
    }
    return true;
  };

  const handleSave = async (launch = false) => {
    if (submitting || !validate()) return;
    setSubmitting(true);
    try {
      const payload = buildPayload();
      const res = editId ? await sequenceApi.update(editId, payload) : await sequenceApi.create(payload);
      const id = editId || res.data?.data?._id;
      if (launch && id) {
        const started = await sequenceApi.start(id);
        toast.success(started.data.message || 'Sequence launched');
      } else {
        toast.success(editId ? 'Sequence updated' : 'Sequence saved — press Start to enrol contacts');
      }
      setShowModal(false);
      resetForm();
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toast.error(error.response?.data?.message || 'Failed');
    }
    setSubmitting(false);
  };

  const handleEdit = (s: Sequence) => {
    setEditId(s._id);
    setForm({
      name: s.name,
      builderMode: s.sequence?.builderMode || 'simple',
      labelsEnabled: s.sequence?.entry?.labelsEnabled === true,
      entryLabels: (s.sequence?.entry?.labels || []).map(String),
      conditions: (s.sequence?.entry?.conditions || []).map(c => ({
        field: c.field, operator: c.operator || 'equals', value: c.value || '',
      })),
      audienceType: s.targetType || 'all',
      segments: (s.targetSegments || []).map(String),
      tags: (s.targetTags || []).map(String),
      stopOnReply: s.sequence?.stopOnReply !== false,
      autoEnroll: s.sequence?.autoEnroll === true,
    });
    setSteps((s.dripSteps && s.dripSteps.length ? s.dripSteps : [emptyStep('send')]).map(st => ({
      kind: (st.kind as StepKind) || 'send',
      presetMessage: String(st.presetMessage || ''),
      template: String(st.template || ''),
      delayDays: st.delayDays || 0,
      delayHours: st.delayHours || 0,
      delayMinutes: st.delayMinutes || 0,
      checkReplied: st.checkReplied === true,
      actionType: (st.actionType as ActionType) || '',
      actionAgent: String(st.actionAgent || ''),
      actionLabel: String(st.actionLabel || ''),
    })));
    setWizard(0);
    setShowModal(true);
  };

  const handleAction = async (id: string, action: 'start' | 'pause' | 'delete' | 'stop') => {
    try {
      if (action === 'delete') {
        if (!confirm('Delete this sequence? Enrolled contacts stop getting the remaining steps.')) return;
        await sequenceApi.delete(id);
        toast.success('Deleted');
      } else if (action === 'start') {
        const res = await sequenceApi.start(id);
        toast.success(res.data.message || 'Started');
      } else if (action === 'stop') {
        if (!confirm('Stop all contacts still in this sequence? They will not get the remaining steps.')) return;
        const res = await sequenceApi.stop(id);
        toast.success(res.data.message || 'Stopped');
      } else {
        await sequenceApi.pause(id);
        toast.success('Paused');
      }
      fetchData();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toast.error(error.response?.data?.message || 'Failed');
    }
  };

  const openEnrollments = async (s: Sequence) => {
    setEnrollTarget(s);
    setEnrollments([]);
    try {
      const res = await sequenceApi.enrollments(s._id, { limit: 50 });
      setEnrollments(res.data.data || []);
    } catch {
      toast.error('Could not load contacts');
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { variant: 'success' | 'warning' | 'danger' | 'info' | 'default'; icon: React.ReactNode }> = {
      draft: { variant: 'default', icon: <Clock className="w-3 h-3" /> },
      running: { variant: 'success', icon: <Play className="w-3 h-3" /> },
      paused: { variant: 'warning', icon: <Pause className="w-3 h-3" /> },
      completed: { variant: 'success', icon: <CheckCircle className="w-3 h-3" /> },
      failed: { variant: 'danger', icon: <AlertCircle className="w-3 h-3" /> },
    };
    const s = map[status] || map.draft;
    return <Badge variant={s.variant}>{s.icon} {status}</Badge>;
  };

  const enrollLabel = (status: string) => ({
    active: 'in sequence',
    completed: 'finished',
    stopped_reply: 'stopped (replied)',
    stopped: 'stopped',
  } as Record<string, string>)[status] || status;

  const columns = [
    { key: 'name', title: 'Sequence', render: (s: Sequence) => <span className="font-medium text-gray-900">{s.name}</span> },
    { key: 'status', title: 'Status', render: (s: Sequence) => statusBadge(s.status) },
    { key: 'steps', title: 'Steps', render: (s: Sequence) => <span className="text-sm text-gray-600">{s.dripSteps?.length || 0}</span> },
    { key: 'in', title: 'In sequence', render: (s: Sequence) => <span className="text-sm text-gray-600">{s.enrollments?.active || 0}</span> },
    { key: 'done', title: 'Finished', render: (s: Sequence) => <span className="text-sm text-gray-600">{s.enrollments?.completed || 0}</span> },
    { key: 'replied', title: 'Stopped on reply', render: (s: Sequence) => <span className="text-sm text-gray-600">{s.enrollments?.stopped_reply || 0}</span> },
    { key: 'sent', title: 'Sent', render: (s: Sequence) => s.stats?.sent || 0 },
    { key: 'skipped', title: 'Skipped', render: (s: Sequence) => s.stats?.skipped || 0 },
    { key: 'failed', title: 'Failed', render: (s: Sequence) => s.stats?.failed || 0 },
    { key: 'actions', title: '', render: (s: Sequence) => (
      <div className="flex gap-1">
        {(s.status === 'draft' || s.status === 'paused' || s.status === 'completed') && (
          <button title="Start" onClick={() => handleAction(s._id, 'start')} className="p-1 hover:bg-emerald-50 rounded"><Play className="w-4 h-4 text-emerald-500" /></button>
        )}
        {s.status === 'running' && (
          <button title="Pause" onClick={() => handleAction(s._id, 'pause')} className="p-1 hover:bg-yellow-50 rounded"><Pause className="w-4 h-4 text-yellow-500" /></button>
        )}
        {s.status !== 'running' && (
          <button title="Edit" onClick={() => handleEdit(s)} className="p-1 hover:bg-blue-50 rounded"><Edit className="w-4 h-4 text-blue-400" /></button>
        )}
        <button title="Contacts" onClick={() => openEnrollments(s)} className="p-1 hover:bg-indigo-50 rounded"><Users className="w-4 h-4 text-indigo-500" /></button>
        <button title="Stop everyone" onClick={() => handleAction(s._id, 'stop')} className="p-1 hover:bg-orange-50 rounded"><Ban className="w-4 h-4 text-orange-400" /></button>
        <button title="Delete" onClick={() => handleAction(s._id, 'delete')} className="p-1 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4 text-red-400" /></button>
      </div>
    )},
  ];

  const updateStep = (i: number, patch: Partial<SequenceStep>) =>
    setSteps(steps.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  const addStep = (kind: StepKind) => setSteps([...steps, emptyStep(kind)]);
  const removeStep = (i: number) => setSteps(steps.filter((_, idx) => idx !== i));

  const toggleId = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);

  const fieldOptions = [
    ...STANDARD_FIELDS,
    ...fields.map(f => ({ value: f.name, label: f.label || f.name })),
  ];

  const entrySummary = () => {
    const parts: string[] = [];
    if (form.labelsEnabled && form.entryLabels.length) {
      parts.push(`any of ${form.entryLabels.length} label(s)`);
    }
    const conds = form.conditions.filter(c => c.field && c.value);
    if (conds.length) parts.push(`${conds.length} field condition(s)`);
    if (!parts.length) return form.audienceType === 'all' ? 'All contacts' : `Audience: ${form.audienceType}`;
    return parts.join(' AND ');
  };

  const stepCard = (st: SequenceStep, i: number) => {
    const head = st.kind === 'send'
      ? { icon: <MessageSquare className="w-4 h-4" />, title: 'Send message', tone: 'bg-emerald-50 border-emerald-200 text-emerald-700' }
      : st.kind === 'wait'
        ? { icon: <Hourglass className="w-4 h-4" />, title: 'Wait', tone: 'bg-amber-50 border-amber-200 text-amber-700' }
        : { icon: <Zap className="w-4 h-4" />, title: 'Action', tone: 'bg-indigo-50 border-indigo-200 text-indigo-700' };
    return (
      <div key={i} className="rounded-xl border border-gray-200 bg-white p-3 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-gray-500">#{i + 1}</span>
          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold border rounded-full px-2 py-0.5 ${head.tone}`}>{head.icon} {head.title}</span>
          <div className="flex-1" />
          <button title="Remove step" onClick={() => removeStep(i)} className="p-1 hover:bg-red-50 rounded"><X className="w-4 h-4 text-red-400" /></button>
        </div>

        {st.kind === 'send' && (
          <div className="space-y-2">
            <select value={st.presetMessage} onChange={(e) => updateStep(i, { presetMessage: e.target.value })}
              className="w-full text-sm px-3 py-1.5 rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500">
              <option value="">Select message (free, inside 24h window)</option>
              {presets.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
            <select value={st.template} onChange={(e) => updateStep(i, { template: e.target.value })}
              className="w-full text-sm px-3 py-1.5 rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500">
              <option value="">Approved template (used when the 24h window is closed)</option>
              {waTemplates.map(t => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
          </div>
        )}

        {st.kind === 'wait' && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm flex-wrap">
              <input type="number" min={0} value={st.delayDays} onChange={(e) => updateStep(i, { delayDays: parseInt(e.target.value) || 0 })}
                className="w-16 text-sm px-2 py-1 rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              <span className="text-xs text-gray-500">days</span>
              <input type="number" min={0} max={23} value={st.delayHours} onChange={(e) => updateStep(i, { delayHours: parseInt(e.target.value) || 0 })}
                className="w-16 text-sm px-2 py-1 rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              <span className="text-xs text-gray-500">hrs</span>
              <input type="number" min={0} max={59} value={st.delayMinutes} onChange={(e) => updateStep(i, { delayMinutes: parseInt(e.target.value) || 0 })}
                className="w-16 text-sm px-2 py-1 rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500" />
              <span className="text-xs text-gray-500">min</span>
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-600">
              <input type="checkbox" checked={st.checkReplied} onChange={(e) => updateStep(i, { checkReplied: e.target.checked })} />
              After waiting, check if the contact replied — if yes, leave the sequence here
            </label>
          </div>
        )}

        {st.kind === 'action' && (
          <div className="space-y-2">
            <select value={st.actionType} onChange={(e) => updateStep(i, { actionType: e.target.value as ActionType })}
              className="w-full text-sm px-3 py-1.5 rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500">
              <option value="assign_agent">Assign to team member</option>
              <option value="add_label">Add label</option>
              <option value="end">End sequence</option>
            </select>
            {st.actionType === 'assign_agent' && (
              <select value={st.actionAgent} onChange={(e) => updateStep(i, { actionAgent: e.target.value })}
                className="w-full text-sm px-3 py-1.5 rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500">
                <option value="">Select team member</option>
                {agents.map(a => <option key={a._id} value={a._id}>{a.name || a.email}</option>)}
              </select>
            )}
            {st.actionType === 'add_label' && (
              <select value={st.actionLabel} onChange={(e) => updateStep(i, { actionLabel: e.target.value })}
                className="w-full text-sm px-3 py-1.5 rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500">
                <option value="">Select label</option>
                {tags.map(t => <option key={t._id} value={t._id}>{t.name}</option>)}
              </select>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="page-hero flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2"><Layers className="w-6 h-6 text-indigo-600" /> Sequence Campaigns</h1>
          <p className="text-gray-500 text-sm mt-1">Follow-up series where every contact runs on its own timeline from the day they join — and drops out the moment they reply.</p>
        </div>
        <Button icon={<Plus className="w-4 h-4" />} onClick={() => { resetForm(); setShowModal(true); }}>Create Sequence</Button>
      </div>

      <div className="flex items-center gap-2 p-4 bg-indigo-50 border border-indigo-200 rounded-xl text-sm text-indigo-800">
        <Clock className="w-4 h-4" />
        Build with three cards — Send message, Wait, Action (assign, label, end). Opted-out contacts are never messaged, and free messages only go inside the 24-hour window (add an approved template as fallback).
      </div>

      <Table columns={columns} data={sequences} loading={loading} emptyText="No sequence campaigns yet" />

      <Modal isOpen={showModal} onClose={() => { setShowModal(false); resetForm(); }} title={editId ? 'Edit Sequence' : 'Create Sequence'} size="lg">
        <div className="space-y-5">
          <div className="flex items-center gap-2 overflow-x-auto">
            {WIZARD_STEPS.map((label, idx) => (
              <button key={label} onClick={() => setWizard(idx)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap ${idx === wizard ? 'bg-indigo-600 border-indigo-600 text-white' : idx < wizard ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white border-gray-200 text-gray-500'}`}>
                <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center ${idx === wizard ? 'bg-white text-indigo-600' : 'bg-gray-100 text-gray-500'}`}>{idx + 1}</span>
                {label}
              </button>
            ))}
          </div>

          {wizard === 0 && (
            <div className="space-y-4">
              <Input label="Sequence name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. New lead follow-up" required />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Builder mode</label>
                <div className="grid gap-2 sm:grid-cols-3">
                  <button onClick={() => setForm({ ...form, builderMode: 'simple' })}
                    className={`text-left p-3 rounded-xl border ${form.builderMode === 'simple' ? 'border-indigo-400 bg-indigo-50' : 'border-gray-200 bg-white'}`}>
                    <span className="flex items-center gap-2 text-sm font-semibold text-gray-900"><Layers className="w-4 h-4 text-indigo-600" /> Simple builder</span>
                    <span className="block text-xs text-gray-500 mt-1">Straight line of steps — recommended</span>
                  </button>
                  <div className="text-left p-3 rounded-xl border border-gray-200 bg-gray-50 opacity-70">
                    <span className="flex items-center gap-2 text-sm font-semibold text-gray-600"><GitBranch className="w-4 h-4" /> Branch builder</span>
                    <span className="block text-xs text-gray-500 mt-1">Yes / no branches — <span className="font-medium">Coming soon</span></span>
                  </div>
                  <div className="text-left p-3 rounded-xl border border-gray-200 bg-gray-50 opacity-70">
                    <span className="flex items-center gap-2 text-sm font-semibold text-gray-600"><Workflow className="w-4 h-4" /> Advanced canvas</span>
                    <span className="block text-xs text-gray-500 mt-1">Drag-and-drop canvas — <span className="font-medium">Coming soon</span></span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {wizard === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500">Who enters this sequence. Labels use <span className="font-medium">OR</span> (any label), field conditions use <span className="font-medium">AND</span> (all must match).</p>

              <div className="p-3 rounded-xl border border-gray-200 space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium text-gray-800">
                  <input type="checkbox" checked={form.labelsEnabled} onChange={(e) => setForm({ ...form, labelsEnabled: e.target.checked })} />
                  <TagIcon className="w-4 h-4 text-indigo-600" /> Enter when a label is assigned
                </label>
                {form.labelsEnabled && (
                  <div className="flex flex-wrap gap-2">
                    {tags.map(t => (
                      <button key={t._id} onClick={() => setForm({ ...form, entryLabels: toggleId(form.entryLabels, t._id) })}
                        className={`px-3 py-1 text-xs rounded-full border ${form.entryLabels.includes(t._id) ? 'bg-indigo-100 border-indigo-300 text-indigo-700' : 'bg-white border-gray-200'}`}>
                        {t.name}
                      </button>
                    ))}
                    {!tags.length && <span className="text-xs text-amber-600">No label created yet.</span>}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl border border-gray-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-medium text-gray-800"><Filter className="w-4 h-4 text-indigo-600" /> Custom field conditions (AND)</span>
                  <button onClick={() => setForm({ ...form, conditions: [...form.conditions, { field: 'email', operator: 'equals', value: '' }] })}
                    className="inline-flex items-center gap-1 text-xs text-indigo-600 font-medium"><Plus className="w-3 h-3" /> Add condition</button>
                </div>
                {form.conditions.map((c, i) => (
                  <div key={i} className="flex items-center gap-2 flex-wrap">
                    <select value={c.field} onChange={(e) => setForm({ ...form, conditions: form.conditions.map((x, idx) => idx === i ? { ...x, field: e.target.value } : x) })}
                      className="text-sm px-2 py-1.5 rounded-lg border border-gray-200 bg-white">
                      {fieldOptions.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                    <select value={c.operator} onChange={(e) => setForm({ ...form, conditions: form.conditions.map((x, idx) => idx === i ? { ...x, operator: e.target.value as EntryCondition['operator'] } : x) })}
                      className="text-sm px-2 py-1.5 rounded-lg border border-gray-200 bg-white">
                      <option value="equals">Equals</option>
                      <option value="contains">Contains</option>
                      <option value="not_equals">Not equals</option>
                    </select>
                    <input value={c.value} placeholder="Value"
                      onChange={(e) => setForm({ ...form, conditions: form.conditions.map((x, idx) => idx === i ? { ...x, value: e.target.value } : x) })}
                      className="flex-1 min-w-[120px] text-sm px-2 py-1.5 rounded-lg border border-gray-200" />
                    <button onClick={() => setForm({ ...form, conditions: form.conditions.filter((_, idx) => idx !== i) })} className="p-1 hover:bg-red-50 rounded"><Trash className="w-4 h-4 text-red-400" /></button>
                  </div>
                ))}
                {!form.conditions.length && <p className="text-xs text-gray-400">No condition — every contact of the audience below can enter.</p>}
              </div>

              <div className="p-3 rounded-xl border border-gray-200 space-y-2">
                <Select label="Fallback audience (used when no entry signal is set)" value={form.audienceType}
                  onChange={(e) => setForm({ ...form, audienceType: e.target.value })}
                  options={[{ value: 'all', label: 'All Contacts' }, { value: 'segment', label: 'By Segment' }, { value: 'tag', label: 'By Tag' }, { value: 'combo', label: 'Filter — Tag + Segment (dono match ho tabhi)' }]} />
                {(form.audienceType === 'segment' || form.audienceType === 'combo') && (
                  <div className="flex flex-wrap gap-2">
                    {segments.map(s => (
                      <button key={s._id} onClick={() => setForm({ ...form, segments: toggleId(form.segments, s._id) })}
                        className={`px-3 py-1 text-xs rounded-full border ${form.segments.includes(s._id) ? 'bg-indigo-100 border-indigo-300 text-indigo-700' : 'bg-white border-gray-200'}`}>
                        {s.name}
                      </button>
                    ))}
                  </div>
                )}
                {(form.audienceType === 'tag' || form.audienceType === 'combo') && (
                  <div className="flex flex-wrap gap-2">
                    {tags.map(t => (
                      <button key={t._id} onClick={() => setForm({ ...form, tags: toggleId(form.tags, t._id) })}
                        className={`px-3 py-1 text-xs rounded-full border ${form.tags.includes(t._id) ? 'bg-indigo-100 border-indigo-300 text-indigo-700' : 'bg-white border-gray-200'}`}>
                        {t.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {wizard === 2 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-800">Steps ({steps.length})</span>
                <div className="flex gap-2">
                  <button onClick={() => addStep('send')} className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1"><MessageSquare className="w-3 h-3" /> Send</button>
                  <button onClick={() => addStep('wait')} className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1"><Hourglass className="w-3 h-3" /> Wait</button>
                  <button onClick={() => addStep('action')} className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full px-2.5 py-1"><Zap className="w-3 h-3" /> Action</button>
                </div>
              </div>
              <div className="max-h-[45vh] overflow-y-auto space-y-2 pr-1">
                {steps.map((st, i) => stepCard(st, i))}
                {!steps.length && <p className="text-sm text-gray-400">No step yet — add a Send, Wait or Action card.</p>}
              </div>
              {presets.length === 0 && <p className="text-xs text-amber-600">Create a message on the Preset Templates page first.</p>}
            </div>
          )}

          {wizard === 3 && (
            <div className="space-y-4">
              <div className="space-y-2 p-3 bg-gray-50 rounded-xl">
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={form.stopOnReply} onChange={(e) => setForm({ ...form, stopOnReply: e.target.checked })} />
                  Exit the sequence as soon as the contact replies
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={form.autoEnroll} onChange={(e) => setForm({ ...form, autoEnroll: e.target.checked })} />
                  Keep enrolling new contacts that match the entry rules
                </label>
              </div>
              <div className="p-3 rounded-xl border border-gray-200 text-sm text-gray-600 space-y-1">
                <p><span className="font-medium text-gray-900">{form.name || 'Untitled sequence'}</span> · simple builder</p>
                <p>Entry: {entrySummary()}</p>
                <p>Steps: {steps.filter(s => s.kind === 'send').length} send · {steps.filter(s => s.kind === 'wait').length} wait · {steps.filter(s => s.kind === 'action').length} action</p>
                <p>Exit on reply: {form.stopOnReply ? 'yes' : 'no'} · Auto-enrol: {form.autoEnroll ? 'yes' : 'no'}</p>
              </div>
            </div>
          )}

          <div className="flex justify-between items-center pt-2 border-t border-gray-100">
            <Button variant="secondary" icon={<ArrowLeft className="w-4 h-4" />} disabled={wizard === 0} onClick={() => setWizard(Math.max(0, wizard - 1))}>Back</Button>
            <div className="flex gap-2">
              {wizard < 3 && <Button icon={<ArrowRight className="w-4 h-4" />} onClick={() => setWizard(Math.min(3, wizard + 1))}>Next</Button>}
              {wizard === 3 && (
                <>
                  <Button variant="secondary" loading={submitting} onClick={() => handleSave(false)}>{editId ? 'Save changes' : 'Save as draft'}</Button>
                  <Button icon={<Rocket className="w-4 h-4" />} loading={submitting} onClick={() => handleSave(true)}>Launch sequence</Button>
                </>
              )}
            </div>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!enrollTarget} onClose={() => setEnrollTarget(null)} title={`Contacts — ${enrollTarget?.name || ''}`} size="lg">
        <div className="max-h-[60vh] overflow-y-auto">
          {!enrollments.length && <p className="text-sm text-gray-500">No contact is enrolled yet.</p>}
          {!!enrollments.length && (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500">
                  <th className="py-2">Contact</th><th>Next step</th><th>Status</th><th>Next send</th>
                </tr>
              </thead>
              <tbody>
                {enrollments.map(e => (
                  <tr key={e._id} className="border-t border-gray-100">
                    <td className="py-2">{e.contact?.name || e.contact?.phone || '—'}</td>
                    <td>{e.step + 1}</td>
                    <td>{enrollLabel(e.status)}</td>
                    <td>{e.status === 'active' ? new Date(e.nextRunAt).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Modal>
    </div>
  );
}
