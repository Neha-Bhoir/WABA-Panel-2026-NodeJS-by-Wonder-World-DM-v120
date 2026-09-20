'use client';
import React, { useState, useEffect, useRef, useLayoutEffect, useCallback } from 'react';
import { useCurrency, sym } from '@/lib/currency';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Save, Edit, Trash2, ChevronDown, ChevronRight, EllipsisVertical, ZoomIn, ZoomOut, Maximize, LayoutGrid, Copy, Check, MessageSquare, Image as ImageIcon, MousePointerClick, FileCode, Upload, Zap, ShoppingBag, Globe, HelpCircle, Clock, GitBranch, Mail, MapPin, Sparkles, Repeat, Table, Search, Tag, UserCheck, Megaphone, StickyNote, Layers, CreditCard, Calendar, Bot, ClipboardList, Video, FileText, AlertTriangle, UserPlus } from 'lucide-react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Select from '@/components/ui/Select';
import Textarea from '@/components/ui/Textarea';
import { botFlowApi, templateApi, uploadApi, tagApi, teamApi, catalogApi, campaignApi, crmApi, formApi, presetMessageApi, integrationApi } from '@/lib/api';
import toast from 'react-hot-toast';

interface FlowButton { title: string; next: string }
// A `next` value can hold multiple node ids joined by '.' (node ids never contain dots)
const splitNext = (v: string) => (v || '').split('.').filter(Boolean);
const joinNext = (ids: string[]) => ids.join('.');
const addNext = (v: string, targetId: string) => {
  const ids = splitNext(v);
  return joinNext(ids.includes(targetId) ? ids : [...ids, targetId]);
};
const dropNext = (v: string, targetId: string) => joinNext(splitNext(v).filter(x => x !== targetId));
interface FlowRow { title: string; description: string; next: string }
interface FlowNode {
  id: string; name: string; type: 'text' | 'media' | 'interactive' | 'template' | 'preset' | 'action' | 'products' | 'webhook' | 'api_call' | 'question' | 'wait_input' | 'delay' | 'condition' | 'email' | 'location' | 'ai_reply' | 'subflow' | 'sheets' | 'gmeet' | 'gdocs' | 'gforms' | 'gcontacts' | 'form' | 'set_variable' | 'wait_until' | 'biz_hours' | 'goto' | 'ab_split' | 'end';
  gwTitle: string; gwStart: string; gwDuration: number; gwTimezone: string;
  gwTemplateId: string; gwReplacements: string; gwFormId: string; gwMessage: string; gwSendLink: boolean; gwLabel: string;
  varName: string; varValue: string; waitDate: string; waitTime: string; waitForOpen: boolean;
  gotoNode: string; splitPercent: number; actionTeam: string; convStatus: string;
  followupText: string; followupInHours: number; priority: string; closeReason: string; dealValue: number;
  emailTo: string; emailSubject: string; emailBody: string;
  locLat: string; locLng: string; locName: string; locAddress: string;
  subflowId: string; aiPrompt: string; aiMaxWords: number;
  formId: string; formMode: 'flow' | 'link'; formCta: string;
  fieldName: string; fieldValue: string; campaignId: string; stageId: string; noteText: string;
  webhookUrl: string; webhookMethod: string; webhookBody: string; webhookHeaders: { key: string; value: string }[];
  apiSaveVars: { path: string; varName: string }[];
  answerVar: string; waitTimeoutHours: number; nextTimeout: string; delaySeconds: number; delayUnit: string;
  condField: string; condVarName: string; condOp: string; condValue: string; nextTrue: string; nextFalse: string;
  productIds: string[];
  actionType: string; actionTag: string; actionAgent: string; apptTitle: string; apptDaysAhead: number; apptDate: string; apptTime: string;
  apptDuration: number; apptDayEnd: string; apptMode: string;
  payAmount: number; payDesc: string; payMethod: string; payUpiId: string;
  text: string; mediaType: string; mediaUrl: string; caption: string;
  header: string; headerType: string; headerMediaUrl: string; footer: string; mode: 'buttons' | 'list' | 'cta';
  ctaText: string; ctaUrl: string; ctas: { text: string; url: string }[];
  buttons: FlowButton[]; listButtonText: string; rows: FlowRow[];
  templateName: string; templateLanguage: string; templateVars?: string[]; presetId: string; next: string; x: number; y: number;
}
interface Flow { _id: string; name: string; triggerKeywords: string[]; isActive: boolean; startNode: string; startX: number; startY: number; nodes: FlowNode[] }
interface PortPos { x: number; y: number }
type ConnectFrom = { kind: 'start' } | { kind: 'next' | 'condT' | 'condF'; nodeId: string } | { kind: 'btn' | 'row'; nodeId: string; idx: number };

// Payment card gateways — each needs its Integration connected on the panel.
const PAY_METHODS = [
  { value: 'razorpay', label: 'Razorpay link' },
  { value: 'upi', label: 'UPI (direct)' },
  { value: 'cashfree', label: 'Cashfree' },
  { value: 'phonepe', label: 'PhonePe' },
  { value: 'paytm', label: 'Paytm' },
  { value: 'payu', label: 'PayU' },
  { value: 'stripe', label: 'Stripe (card)' },
  { value: 'paypal', label: 'PayPal' },
  { value: 'paystack', label: 'Paystack' },
  { value: 'mercadopago', label: 'Mercado Pago' },
];

const NODE_TYPES = [
  { type: 'text', label: 'Simple Bot Reply', icon: <MessageSquare className="w-4 h-4" /> },
  { type: 'media', label: 'Media Bot Reply', icon: <ImageIcon className="w-4 h-4" /> },
  { type: 'interactive', label: 'Interactive Bot Reply', icon: <MousePointerClick className="w-4 h-4" /> },
  { type: 'template', label: 'Template Bot Reply', icon: <FileCode className="w-4 h-4" /> },
  { type: 'preset', label: 'Preset Message (saved reply)', icon: <FileCode className="w-4 h-4" /> },
  { type: 'action', label: 'Action (Booking / Tag / Assign / AI)', icon: <Zap className="w-4 h-4" /> },
  { type: 'products', label: 'Products / Catalog', icon: <ShoppingBag className="w-4 h-4" /> },
  { type: 'webhook', label: 'Webhook (HTTP Request)', icon: <Globe className="w-4 h-4" /> },
  { type: 'api_call', label: 'API Call (save response in variables)', icon: <Globe className="w-4 h-4" /> },
  { type: 'question', label: 'Question (free-text reply)', icon: <HelpCircle className="w-4 h-4" /> },
  { type: 'wait_input', label: 'Wait for user input', icon: <HelpCircle className="w-4 h-4" /> },
  { type: 'delay', label: 'Delay (wait then continue)', icon: <Clock className="w-4 h-4" /> },
  { type: 'condition', label: 'Condition (if / else branch)', icon: <GitBranch className="w-4 h-4" /> },
  { type: 'email', label: 'Send Email', icon: <Mail className="w-4 h-4" /> },
  { type: 'location', label: 'Send Location', icon: <MapPin className="w-4 h-4" /> },
  { type: 'ai_reply', label: 'AI Reply (auto-written)', icon: <Sparkles className="w-4 h-4" /> },
  { type: 'subflow', label: 'Run another flow (sub-flow)', icon: <Repeat className="w-4 h-4" /> },
  { type: 'sheets', label: 'Google Sheets (add row)', icon: <Table className="w-4 h-4" /> },
  { type: 'gcontacts', label: 'Save to Google Contacts', icon: <UserPlus className="w-4 h-4" /> },
  { type: 'form', label: 'Send Form (WhatsApp form / link)', icon: <ClipboardList className="w-4 h-4" /> },
  { type: 'set_variable', label: 'Set Variable', icon: <Edit className="w-4 h-4" /> },
  { type: 'wait_until', label: 'Wait Until (date & time)', icon: <Clock className="w-4 h-4" /> },
  { type: 'biz_hours', label: 'Business Hours (branch / wait)', icon: <Clock className="w-4 h-4" /> },
  { type: 'goto', label: 'Go To (jump to another card)', icon: <Repeat className="w-4 h-4" /> },
  { type: 'ab_split', label: 'A / B Split', icon: <GitBranch className="w-4 h-4" /> },
  { type: 'end', label: 'End (stop this flow)', icon: <Zap className="w-4 h-4" /> },
] as const;

// Left-panel blocks: drag onto the canvas (or click) to add a card. An `actionType`
// pre-selects the action so common actions are one drag away.
type PaletteItem = { type: FlowNode['type']; label: string; actionType?: string; icon: React.ReactNode };
const PALETTE: { group: string; items: PaletteItem[] }[] = [
  {
    group: 'SEND', items: [
      { type: 'text', label: 'Send WhatsApp', icon: <MessageSquare className="w-3.5 h-3.5" /> },
      { type: 'template', label: 'Send Template', icon: <FileCode className="w-3.5 h-3.5" /> },
      { type: 'preset', label: 'Send Preset', icon: <FileCode className="w-3.5 h-3.5" /> },
      { type: 'media', label: 'Send Media', icon: <ImageIcon className="w-3.5 h-3.5" /> },
      { type: 'interactive', label: 'Quick Replies / List', icon: <MousePointerClick className="w-3.5 h-3.5" /> },
      { type: 'location', label: 'Send Location', icon: <MapPin className="w-3.5 h-3.5" /> },
      { type: 'email', label: 'Send Email', icon: <Mail className="w-3.5 h-3.5" /> },
      { type: 'form', label: 'Send Form', icon: <ClipboardList className="w-3.5 h-3.5" /> },
    ],
  },
  {
    group: 'LISTEN', items: [
      { type: 'question', label: 'Ask Question', icon: <HelpCircle className="w-3.5 h-3.5" /> },
      { type: 'wait_input', label: 'Wait for User Input', icon: <HelpCircle className="w-3.5 h-3.5" /> },
    ],
  },
  {
    group: 'LOGIC', items: [
      { type: 'condition', label: 'Condition (If / Else)', icon: <GitBranch className="w-3.5 h-3.5" /> },
      { type: 'delay', label: 'Wait / Delay', icon: <Clock className="w-3.5 h-3.5" /> },
      { type: 'wait_until', label: 'Wait Until (date & time)', icon: <Clock className="w-3.5 h-3.5" /> },
      { type: 'biz_hours', label: 'Business Hours', icon: <Clock className="w-3.5 h-3.5" /> },
      { type: 'set_variable', label: 'Set Variable', icon: <Edit className="w-3.5 h-3.5" /> },
      { type: 'goto', label: 'Go To', icon: <Repeat className="w-3.5 h-3.5" /> },
      { type: 'ab_split', label: 'A / B Split', icon: <GitBranch className="w-3.5 h-3.5" /> },
      { type: 'webhook', label: 'Call Webhook', icon: <Globe className="w-3.5 h-3.5" /> },
      { type: 'api_call', label: 'API Call', icon: <Globe className="w-3.5 h-3.5" /> },
      { type: 'subflow', label: 'Run Sub-flow', icon: <Repeat className="w-3.5 h-3.5" /> },
      { type: 'end', label: 'End Flow', icon: <Zap className="w-3.5 h-3.5" /> },
    ],
  },
  {
    group: 'AI', items: [
      { type: 'ai_reply', label: 'AI Reply', icon: <Sparkles className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'ai_on', label: 'AI Chatbot ON', icon: <Bot className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'ai_off', label: 'AI Chatbot OFF', icon: <Bot className="w-3.5 h-3.5" /> },
    ],
  },
  {
    group: 'CONTACT', items: [
      { type: 'action', actionType: 'add_tag', label: 'Add Tag', icon: <Tag className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'remove_tag', label: 'Remove Tag', icon: <Tag className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'update_contact', label: 'Update Contact', icon: <Edit className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'assign_agent', label: 'Assign Agent', icon: <UserCheck className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'unassign_agent', label: 'Unassign Agent', icon: <UserCheck className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'add_to_campaign', label: 'Add to Campaign', icon: <Megaphone className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'move_stage', label: 'Move CRM Stage', icon: <Layers className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'add_note', label: 'Add Note', icon: <StickyNote className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'assign_team', label: 'Assign Team', icon: <UserCheck className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'conv_status', label: 'Chat Status', icon: <Layers className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'set_priority', label: 'Set Priority', icon: <Layers className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'create_followup', label: 'Create Follow-up', icon: <Calendar className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'mark_won', label: 'Mark Lead Won', icon: <UserCheck className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'mark_lost', label: 'Mark Lead Lost', icon: <UserCheck className="w-3.5 h-3.5" /> },
    ],
  },
  {
    group: 'ENGAGE', items: [
      { type: 'action', actionType: 'book_appointment', label: 'Book Meeting', icon: <Calendar className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'book_appointment_form', label: 'Book Appointment (form link)', icon: <ClipboardList className="w-3.5 h-3.5" /> },
      { type: 'action', actionType: 'send_payment', label: 'Payment Link', icon: <CreditCard className="w-3.5 h-3.5" /> },
    ],
  },
  { group: 'COMMERCE', items: [{ type: 'products', label: 'Products / Catalog', icon: <ShoppingBag className="w-3.5 h-3.5" /> }] },
  {
    group: 'INTEGRATIONS', items: [
      { type: 'sheets', label: 'Google Sheets Row', icon: <Table className="w-3.5 h-3.5" /> },
      { type: 'gmeet', label: 'Google Meet', icon: <Video className="w-3.5 h-3.5" /> },
      { type: 'gdocs', label: 'Google Docs', icon: <FileText className="w-3.5 h-3.5" /> },
      { type: 'gforms', label: 'Google Forms', icon: <ClipboardList className="w-3.5 h-3.5" /> },
      { type: 'gcontacts', label: 'Google Contacts', icon: <UserPlus className="w-3.5 h-3.5" /> },
    ],
  },
];

// Each palette group has its own colour family so a card's category is readable at a glance.
const GROUP_STYLE: Record<string, { tile: string; icon: string; head: string; chip: string }> = {
  SEND: { tile: 'hover:border-sky-300 hover:bg-sky-50', icon: 'bg-sky-100 text-sky-600', head: 'bg-sky-50 border-sky-100', chip: 'bg-sky-100 text-sky-700' },
  LISTEN: { tile: 'hover:border-teal-300 hover:bg-teal-50', icon: 'bg-teal-100 text-teal-600', head: 'bg-teal-50 border-teal-100', chip: 'bg-teal-100 text-teal-700' },
  LOGIC: { tile: 'hover:border-amber-300 hover:bg-amber-50', icon: 'bg-amber-100 text-amber-600', head: 'bg-amber-50 border-amber-100', chip: 'bg-amber-100 text-amber-700' },
  AI: { tile: 'hover:border-violet-300 hover:bg-violet-50', icon: 'bg-violet-100 text-violet-600', head: 'bg-violet-50 border-violet-100', chip: 'bg-violet-100 text-violet-700' },
  CONTACT: { tile: 'hover:border-indigo-300 hover:bg-indigo-50', icon: 'bg-indigo-100 text-indigo-600', head: 'bg-indigo-50 border-indigo-100', chip: 'bg-indigo-100 text-indigo-700' },
  ENGAGE: { tile: 'hover:border-rose-300 hover:bg-rose-50', icon: 'bg-rose-100 text-rose-600', head: 'bg-rose-50 border-rose-100', chip: 'bg-rose-100 text-rose-700' },
  COMMERCE: { tile: 'hover:border-pink-300 hover:bg-pink-50', icon: 'bg-pink-100 text-pink-600', head: 'bg-pink-50 border-pink-100', chip: 'bg-pink-100 text-pink-700' },
  INTEGRATIONS: { tile: 'hover:border-emerald-300 hover:bg-emerald-50', icon: 'bg-emerald-100 text-emerald-600', head: 'bg-emerald-50 border-emerald-100', chip: 'bg-emerald-100 text-emerald-700' },
  START: { tile: '', icon: 'bg-gray-900 text-white', head: 'bg-gray-100 border-gray-200', chip: 'bg-gray-200 text-gray-700' },
};
const groupStyle = (group: string) => GROUP_STYLE[group] || GROUP_STYLE.SEND;

// type|actionType → the palette entry it came from (group, label, icon)
type PaletteInfo = { group: string; label: string; icon: React.ReactNode };
const PALETTE_INDEX: Record<string, PaletteInfo> = {};
PALETTE.forEach(g => g.items.forEach(it => { PALETTE_INDEX[`${it.type}|${it.actionType || ''}`] = { group: g.group, label: it.label, icon: it.icon }; }));
const paletteInfo = (type: string, actionType?: string): PaletteInfo =>
  PALETTE_INDEX[`${type}|${actionType || ''}`]
  || PALETTE_INDEX[`${type}|`]
  || { group: 'CONTACT', label: type, icon: <Zap className="w-3.5 h-3.5" /> };

const newNode = (type: FlowNode['type'], x: number, y: number, actionType?: string): FlowNode => ({
  id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  name: '', type, text: '', mediaType: 'image', mediaUrl: '', caption: '',
  header: '', headerType: 'none', headerMediaUrl: '', footer: '', mode: 'buttons',
  ctaText: '', ctaUrl: '', ctas: [], buttons: [{ title: '', next: '' }],
  listButtonText: '', rows: [{ title: '', description: '', next: '' }],
  templateName: '', templateLanguage: 'en', presetId: '', next: '', x, y,
  actionTag: '', actionAgent: '', apptTitle: '', apptDaysAhead: 1, apptDate: '', apptTime: '10:00',
  apptDuration: 30, apptDayEnd: '18:00', productIds: [],
  actionType: actionType === 'book_appointment_form' ? 'book_appointment' : (actionType || 'book_appointment'),
  apptMode: actionType === 'book_appointment_form' ? 'form' : 'auto',
  payAmount: 0, payDesc: '', payMethod: 'razorpay', payUpiId: '',
  webhookUrl: '', webhookMethod: 'POST', webhookBody: '{"phone": "{phone_number}", "name": "{full_name}"}', webhookHeaders: [], apiSaveVars: [],
  answerVar: '', waitTimeoutHours: 0, nextTimeout: '', delaySeconds: 30, delayUnit: 'seconds',
  condField: 'reply', condVarName: '', condOp: 'contains', condValue: '', nextTrue: '', nextFalse: '',
  emailTo: '', emailSubject: '', emailBody: '',
  locLat: '', locLng: '', locName: '', locAddress: '',
  subflowId: '', aiPrompt: '', aiMaxWords: 60,
  formId: '', formMode: 'flow', formCta: 'Fill Form',
  fieldName: '', fieldValue: '', campaignId: '', stageId: '', noteText: '',
  varName: '', varValue: '', waitDate: '', waitTime: '10:00', waitForOpen: false,
  gotoNode: '', splitPercent: 50, actionTeam: '', convStatus: 'open',
  followupText: '', followupInHours: 24, priority: 'normal', closeReason: '', dealValue: 0,
  gwTitle: '', gwStart: '', gwDuration: 30, gwTimezone: '', gwTemplateId: '', gwReplacements: '',
  gwFormId: '', gwMessage: '', gwSendLink: true, gwLabel: '',
});

export default function BotFlowBuilderPage() {
  useCurrency();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [flow, setFlow] = useState<Flow | null>(null);
  const [nodes, setNodes] = useState<FlowNode[]>([]);
  const [startNode, setStartNode] = useState('');
  const [startPos, setStartPos] = useState({ x: 40, y: 60 });
  const [isActive, setIsActive] = useState(false);
  const [addMenu, setAddMenu] = useState(false);
  const [editing, setEditing] = useState<FlowNode | null>(null);
  const [saving, setSaving] = useState(false);
  const [templates, setTemplates] = useState<{ _id: string; name: string; language?: string; body?: string }[]>([]);
  const templateVarCount = (name: string) => {
    const m = (templates.find(t => t.name === name)?.body || '').match(/\{\{(\d+)\}\}/g) || [];
    return m.length ? Math.max(...m.map(x => parseInt(x.replace(/\D/g, ''), 10))) : 0;
  };
  const [presets, setPresets] = useState<{ _id: string; name: string }[]>([]);
  const [tags, setTags] = useState<{ _id: string; name: string }[]>([]);
  const [gwConnected, setGwConnected] = useState(true);
  const [agents, setAgents] = useState<{ _id: string; name: string }[]>([]);
  const [teams, setTeams] = useState<{ _id: string; name: string }[]>([]);
  const [products, setProducts] = useState<{ _id: string; name: string; price?: number }[]>([]);
  const [campaigns, setCampaigns] = useState<{ _id: string; name: string }[]>([]);
  const [stages, setStages] = useState<{ _id: string; name: string }[]>([]);
  const [otherFlows, setOtherFlows] = useState<{ _id: string; name: string }[]>([]);
  const [forms, setForms] = useState<{ _id: string; name: string; waFlow?: { status?: string } }[]>([]);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [cardMenu, setCardMenu] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [hits, setHits] = useState<Record<string, number>>({});
  const [runs, setRuns] = useState(0);
  const [connectFrom, setConnectFrom] = useState<ConnectFrom | null>(null);
  // true while an output port was armed by pressing the mouse down (drag-to-connect)
  const dragArmRef = useRef(false);
  const [mousePos, setMousePos] = useState<PortPos | null>(null);
  const [ports, setPorts] = useState<Record<string, PortPos>>({});
  const canvasRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const headerFileRef = useRef<HTMLInputElement>(null);
  const VARIABLES = ['{first_name}', '{last_name}', '{full_name}', '{phone_number}'];
  const dragRef = useRef<{ target: string; offX: number; offY: number } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [autoSaved, setAutoSaved] = useState(false);
  const loadedRef = useRef(false);
  // SEC-15 webhook trigger: the keyed URL is only ever returned once (create / generate)
  const [triggerUrl, setTriggerUrl] = useState<string | null>(null);
  const [hasKey, setHasKey] = useState(false);
  const [genKey, setGenKey] = useState(false);

  useEffect(() => {
    if (!loadedRef.current) return;
    setDirty(true);
  }, [nodes, startNode, startPos, isActive]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const [leavePrompt, setLeavePrompt] = useState<'page' | 'modal' | null>(null);
  const editSnapRef = useRef<string>('');

  const goBack = () => {
    if (dirty) { setLeavePrompt('page'); return; }
    router.push('/client/bot-flows');
  };

  const requestCloseModal = () => {
    if (editing && JSON.stringify(editing) !== editSnapRef.current) { setLeavePrompt('modal'); return; }
    setEditing(null);
  };

  useEffect(() => {
    botFlowApi.get(id).then(r => {
      const f: Flow = r.data.data;
      setFlow(f);
      setNodes((f.nodes || []).map((n, i) => ({ ...n, x: n.x || 320 + (i % 3) * 300, y: n.y || 60 + Math.floor(i / 3) * 260 })));
      setStartNode(f.startNode || '');
      setStartPos({ x: f.startX || 40, y: f.startY || 60 });
      setIsActive(!!f.isActive);
      setHits((f as unknown as { nodeHits?: Record<string, number> }).nodeHits || {});
      setRuns((f as unknown as { runs?: number }).runs || 0);
      setHasKey(!!(f as unknown as { hasWebhookKey?: boolean }).hasWebhookKey);
      try { const k = `bfTriggerUrl:${id}`; const u = sessionStorage.getItem(k); if (u) { setTriggerUrl(u); sessionStorage.removeItem(k); } } catch { /* ignore */ }
      setTimeout(() => { loadedRef.current = true; }, 300);
    }).catch(() => { toast.error('Flow not found'); router.push('/client/bot-flows'); });
    templateApi.list({ limit: 500 }).then(r => setTemplates(((r.data.data || []) as { _id: string; name: string; language?: string; body?: string; status?: string }[]).filter(t => (t.status || '').toLowerCase() === 'approved'))).catch(() => {});
    presetMessageApi.list().then(r => setPresets(((r.data.data || []) as { _id: string; name: string }[]))).catch(() => {});
    tagApi.list().then(r => setTags(r.data.data || [])).catch(() => {});
    teamApi.listAgents().then(r => setAgents(r.data.data || [])).catch(() => {});
    teamApi.list().then(r => setTeams(((r.data.data || []) as { _id: string; name: string }[]))).catch(() => {});
    catalogApi.getProducts().then(r => setProducts(((r.data.data || []) as { _id: string; name: string; price?: number }[])) ).catch(() => {});
    campaignApi.list({ limit: 200 }).then(r => setCampaigns(((r.data.data || []) as { _id: string; name: string }[]))).catch(() => {});
    crmApi.stages().then(r => setStages(((r.data.data || []) as { _id: string; name: string }[]))).catch(() => {});
    botFlowApi.list().then(r => setOtherFlows(((r.data.data || []) as { _id: string; name: string }[]).filter(f => f._id !== id))).catch(() => {});
    formApi.list().then(r => setForms(((r.data.data || []) as { _id: string; name: string; waFlow?: { status?: string } }[]))).catch(() => {});
    integrationApi.list().then(r => setGwConnected(((r.data.data || []) as { type: string; connected?: boolean }[])
      .some(i => i.type === 'google-workspace' && i.connected))).catch(() => {});
  }, [id, router]);

  // Measure port positions relative to canvas
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cRect = canvas.getBoundingClientRect();
    const next: Record<string, PortPos> = {};
    canvas.querySelectorAll<HTMLElement>('[data-port]').forEach(el => {
      const r = el.getBoundingClientRect();
      next[el.dataset.port as string] = {
        x: (r.left - cRect.left + r.width / 2 + canvas.scrollLeft) / zoom,
        y: (r.top - cRect.top + r.height / 2 + canvas.scrollTop) / zoom,
      };
    });
    setPorts(prev => JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
  }, [nodes, startPos, startNode, flow, zoom]);

  // Dragging
  const onDragStart = (e: React.MouseEvent, target: string) => {
    e.preventDefault();
    // While a connection is armed a press on a card picks it as the target instead of moving it.
    if (connectFrom && (connectFrom.kind === 'start' || connectFrom.nodeId !== target)) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cRect = canvas.getBoundingClientRect();
    const cur = target === 'start' ? startPos : nodes.find(n => n.id === target);
    if (!cur) return;
    dragRef.current = {
      target,
      offX: (e.clientX - cRect.left + canvas.scrollLeft) / zoom - cur.x,
      offY: (e.clientY - cRect.top + canvas.scrollTop) / zoom - cur.y,
    };
    const move = (ev: MouseEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const x = Math.max(0, (ev.clientX - cRect.left + canvas.scrollLeft) / zoom - d.offX);
      const y = Math.max(0, (ev.clientY - cRect.top + canvas.scrollTop) / zoom - d.offY);
      if (d.target === 'start') setStartPos({ x, y });
      else setNodes(prev => prev.map(n => n.id === d.target ? { ...n, x, y } : n));
    };
    const up = () => { dragRef.current = null; window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  // First spot in the visible area that no card already occupies (scans right, then down).
  const freeSpot = () => {
    const c = canvasRef.current;
    const x0 = (c?.scrollLeft || 0) / zoom + 340, y0 = (c?.scrollTop || 0) / zoom + 80;
    const cols = Math.max(1, Math.floor(((c?.clientWidth || 900) / zoom - 340) / 300));
    for (let i = 0; i < 400; i++) {
      const x = x0 + (i % cols) * 300, y = y0 + Math.floor(i / cols) * 240;
      const taken = nodes.some(n => Math.abs(n.x - x) < 270 && Math.abs(n.y - y) < 200) || (Math.abs(startPos.x - x) < 270 && Math.abs(startPos.y - y) < 200);
      if (!taken) return { x, y };
    }
    return { x: x0, y: y0 };
  };

  // Palette: click adds a card in a free spot, drag-and-drop adds it where it is dropped.
  const addNode = (type: FlowNode['type'], actionType?: string, at?: { x: number; y: number }) => {
    const pos = at || freeSpot();
    setEditing(newNode(type, Math.max(0, pos.x), Math.max(0, pos.y), actionType));
  };

  // Auto arrange: columns by distance from Trigger, rows by measured card height.
  const autoArrange = () => {
    const heights: Record<string, number> = {};
    canvasRef.current?.querySelectorAll<HTMLElement>('[data-node]').forEach(el => { heights[el.dataset.node as string] = el.offsetHeight / zoom; });
    const outs = (n: FlowNode) => [n.next, n.nextTrue || '', n.nextFalse || '', ...n.buttons.map(b => b.next), ...n.rows.map(r => r.next)].flatMap(splitNext);
    const depth: Record<string, number> = {};
    const queue: string[] = splitNext(startNode);
    queue.forEach(id => { depth[id] = 1; });
    while (queue.length) {
      const id = queue.shift() as string;
      const n = nodes.find(x => x.id === id);
      if (!n) continue;
      outs(n).forEach(t => { if (depth[t] === undefined && nodes.some(x => x.id === t)) { depth[t] = depth[id] + 1; queue.push(t); } });
    }
    const unreachedDepth = 1 + Math.max(0, ...Object.values(depth));
    nodes.forEach(n => { if (depth[n.id] === undefined) depth[n.id] = unreachedDepth; });
    // Each depth becomes a column group; a column wraps to a new column once it gets taller than MAX_COL_H.
    const MAX_COL_H = 2400;
    const groups: Record<number, FlowNode[]> = {};
    nodes.forEach(n => { (groups[depth[n.id]] ||= []).push(n); });
    const pos: Record<string, { x: number; y: number }> = {};
    let x = 360;
    Object.keys(groups).map(Number).sort((a, b) => a - b).forEach(d => {
      let y = 60;
      groups[d].forEach(n => {
        const h = (heights[n.id] || 160) + 40;
        if (y > 60 && y + h > MAX_COL_H) { y = 60; x += 320; }
        pos[n.id] = { x, y };
        y += h;
      });
      x += 320;
    });
    const placed = nodes.map(n => ({ ...n, ...pos[n.id] }));
    setStartPos({ x: 40, y: 60 });
    setNodes(placed);
    toast.success('Flow arranged');
  };

  const onCanvasDrop = (e: React.DragEvent) => {
    const raw = e.dataTransfer.getData('text/plain');
    if (!raw.startsWith('bfnode:')) return;
    e.preventDefault();
    const [type, actionType] = raw.slice(7).split('|');
    const c = canvasRef.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    addNode(type as FlowNode['type'], actionType || undefined, {
      x: (e.clientX - r.left + c.scrollLeft) / zoom - 120,
      y: (e.clientY - r.top + c.scrollTop) / zoom - 16,
    });
  };

  const handleSave = useCallback(async (active?: boolean, opts?: { silent?: boolean }) => {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = { nodes, startNode, startX: startPos.x, startY: startPos.y };
      if (active !== undefined) payload.isActive = active;
      const res = await botFlowApi.update(id, payload);
      const saved = res?.data?.data as Flow | undefined;
      if (saved && typeof saved.isActive === 'boolean') setIsActive(saved.isActive);
      if (!opts?.silent) toast.success('Flow saved');
      setDirty(false);
      setAutoSaved(true);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      if (!opts?.silent) toast.error(e.response?.data?.message || 'Save failed');
    }
    setSaving(false);
  }, [id, nodes, startNode, startPos]);

  // Auto-save: debounce ~1.5s after any change so work is never lost
  const handleSaveRef = useRef(handleSave);
  useEffect(() => { handleSaveRef.current = handleSave; }, [handleSave]);
  useEffect(() => {
    if (!loadedRef.current || !dirty) return;
    const t = setTimeout(() => { handleSaveRef.current(undefined, { silent: true }); }, 1500);
    return () => clearTimeout(t);
  }, [nodes, startNode, startPos, isActive, dirty]);

  // Cancel an armed connection with Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setConnectFrom(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const targetsOf = (c: ConnectFrom, list: FlowNode[] = nodes): string[] => {
    if (c.kind === 'start') return splitNext(startNode);
    const n = list.find(x => x.id === c.nodeId);
    if (!n) return [];
    if (c.kind === 'next') return splitNext(n.next);
    if (c.kind === 'condT') return splitNext(n.nextTrue || '');
    if (c.kind === 'condF') return splitNext(n.nextFalse || '');
    if (c.kind === 'btn') return splitNext(n.buttons[c.idx]?.next || '');
    if (c.kind === 'row') return splitNext(n.rows[c.idx]?.next || '');
    return [];
  };

  // Rewrite one output's target list on the node it belongs to.
  const setTargets = (c: ConnectFrom, fn: (v: string) => string) => {
    if (c.kind === 'start') { setStartNode(v => fn(v)); return; }
    setNodes(prev => prev.map(n => {
      if (n.id !== c.nodeId) return n;
      if (c.kind === 'next') return { ...n, next: fn(n.next) };
      if (c.kind === 'condT') return { ...n, nextTrue: fn(n.nextTrue || '') };
      if (c.kind === 'condF') return { ...n, nextFalse: fn(n.nextFalse || '') };
      if (c.kind === 'btn') return { ...n, buttons: n.buttons.map((b, i) => i === c.idx ? { ...b, next: fn(b.next) } : b) };
      if (c.kind === 'row') return { ...n, rows: n.rows.map((r, i) => i === c.idx ? { ...r, next: fn(r.next) } : r) };
      return n;
    }));
  };

  // Connect: click (or drag from) an output port, then click anywhere on the target card.
  // Connecting is add-only; a line is removed by clicking the line itself.
  const applyConnection = (targetId: string) => {
    dragArmRef.current = false;
    if (!connectFrom) return;
    const from = connectFrom;
    setConnectFrom(null);
    if (from.kind !== 'start' && targetId === from.nodeId) { toast.error('A card cannot connect to itself'); return; }
    if (targetsOf(from).includes(targetId)) { toast('Already connected — click the line to remove it', { icon: 'ℹ️' }); return; }
    if (from.kind === 'start') setStartNode(targetId);
    else setTargets(from, v => addNext(v, targetId));
    toast.success('Connected');
  };

  const removeConnection = (from: ConnectFrom, targetId: string) => {
    if (from.kind === 'start') setStartNode('');
    else setTargets(from, v => dropNext(v, targetId));
    toast.success('Connection removed');
  };

  const outPortKey = (c: ConnectFrom) =>
    c.kind === 'start' ? 'out:start'
      : c.kind === 'btn' || c.kind === 'row' ? `out:${c.nodeId}:${c.kind}:${c.idx}`
      : `out:${c.nodeId}:${c.kind}`;
  const isConnecting = (c: ConnectFrom) => connectFrom && outPortKey(connectFrom) === outPortKey(c);

  const deleteNode = (nodeId: string) => {
    if (!confirm('Delete this step?')) return;
    const drop = (v: string) => joinNext(splitNext(v).filter(x => x !== nodeId));
    setNodes(prev => prev.filter(n => n.id !== nodeId).map(n => ({
      ...n,
      next: drop(n.next),
      nextTrue: drop(n.nextTrue || ''),
      nextFalse: drop(n.nextFalse || ''),
      buttons: n.buttons.map(b => ({ ...b, next: drop(b.next) })),
      rows: n.rows.map(r => ({ ...r, next: drop(r.next) })),
    })));
    if (startNode === nodeId) setStartNode('');
    setCardMenu(null);
  };

  // Duplicate: same settings, new id, offset a little so it does not sit on top of the original.
  // Outgoing connections are cleared so the copy can be wired up on its own.
  const duplicateNode = (n: FlowNode) => {
    const copy: FlowNode = JSON.parse(JSON.stringify(n));
    copy.id = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    copy.name = (n.name || 'Card') + ' copy';
    copy.x = n.x + 40; copy.y = n.y + 40;
    copy.next = ''; copy.nextTrue = ''; copy.nextFalse = ''; copy.nextTimeout = '';
    copy.buttons = (copy.buttons || []).map(b => ({ ...b, next: '' }));
    copy.rows = (copy.rows || []).map(r => ({ ...r, next: '' }));
    setNodes(prev => [...prev, copy]);
    setCardMenu(null);
    toast.success('Card duplicated');
  };

  useEffect(() => {
    if (editing) editSnapRef.current = editSnapRef.current || JSON.stringify(editing);
    else editSnapRef.current = '';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!editing]);

  const saveNode = () => {
    if (!editing) return;
    if (editing.type === 'text' && !editing.text) { toast.error('Reply text is required'); return; }
    if (editing.type === 'media' && !editing.mediaUrl) { toast.error('Upload or paste a media URL'); return; }
    if (editing.type === 'template' && !editing.templateName) { toast.error('Select a template'); return; }
    if (editing.type === 'preset' && !editing.presetId) { toast.error('Select a preset message'); return; }
    if (editing.type === 'products' && !(editing.productIds || []).length) { toast.error('Select at least one product'); return; }
    if (editing.type === 'action' && editing.actionType === 'add_tag' && !editing.actionTag) { toast.error('Select a tag'); return; }
    if (editing.type === 'action' && editing.actionType === 'send_payment' && !(editing.payAmount > 0)) { toast.error('Enter amount'); return; }
    if (editing.type === 'action' && editing.actionType === 'send_payment' && editing.payMethod === 'upi' && !editing.payUpiId) { toast.error('Enter UPI ID'); return; }
    if (editing.type === 'action' && editing.actionType === 'assign_agent' && !editing.actionAgent) { toast.error('Select an agent'); return; }
    if (editing.type === 'action' && editing.actionType === 'remove_tag' && !editing.actionTag) { toast.error('Select the tag to remove'); return; }
    if (editing.type === 'action' && editing.actionType === 'update_contact' && !editing.fieldName) { toast.error('Enter the field to update'); return; }
    if (editing.type === 'action' && editing.actionType === 'add_to_campaign' && !editing.campaignId) { toast.error('Select a campaign'); return; }
    if (editing.type === 'action' && editing.actionType === 'move_stage' && !editing.stageId) { toast.error('Select a CRM stage'); return; }
    if (editing.type === 'action' && editing.actionType === 'add_note' && !editing.noteText) { toast.error('Enter the note text'); return; }
    if (editing.type === 'email' && !editing.emailBody) { toast.error('Email body is required'); return; }
    if (editing.type === 'location' && (!editing.locLat || !editing.locLng)) { toast.error('Enter latitude and longitude'); return; }
    if (editing.type === 'subflow' && !editing.subflowId) { toast.error('Select the flow to run'); return; }
    if (editing.type === 'form' && !editing.formId) { toast.error('Select the form to send'); return; }
    if (editing.type === 'webhook' && !editing.webhookUrl) { toast.error('Webhook URL is required'); return; }
    if (editing.type === 'api_call' && !editing.webhookUrl) { toast.error('API URL is required'); return; }
    if (editing.type === 'question' && !editing.text) { toast.error('Question text is required'); return; }
    if (editing.type === 'delay' && !(editing.delaySeconds > 0)) { toast.error('Enter delay seconds'); return; }
    if (editing.type === 'condition' && editing.condField !== 'stage' && (editing.condOp !== 'exists' || editing.condField === 'tag') && !editing.condValue) { toast.error('Enter the value to check'); return; }
    if (editing.type === 'condition' && editing.condField === 'stage' && !editing.condValue) { toast.error('Select the stage to check'); return; }
    if (editing.type === 'condition' && editing.condField === 'variable' && !editing.condVarName) { toast.error('Enter the variable name'); return; }
    if (editing.type === 'condition' && editing.condField === 'field' && !editing.fieldName) { toast.error('Enter the field name'); return; }
    if (editing.type === 'set_variable' && !editing.varName) { toast.error('Enter the variable name'); return; }
    if (editing.type === 'wait_until' && !editing.waitDate) { toast.error('Select the date to wait until'); return; }
    if (editing.type === 'goto' && !editing.gotoNode) { toast.error('Select the card to jump to'); return; }
    if (editing.type === 'action' && editing.actionType === 'assign_team' && !editing.actionTeam) { toast.error('Select a team'); return; }
    if (editing.type === 'action' && editing.actionType === 'create_followup' && !editing.followupText) { toast.error('Enter the reminder text'); return; }
    if (editing.type === 'interactive') {
      if (!editing.text) { toast.error('Body text is required'); return; }
      if (editing.mode === 'buttons' && !editing.buttons.some(b => b.title)) { toast.error('Add at least one button'); return; }
      if (editing.mode === 'list' && !editing.rows.some(r => r.title)) { toast.error('Add at least one list item'); return; }
      if (editing.mode === 'cta' && !editing.ctas.some(c => c.url)) { toast.error('CTA URL is required'); return; }
    }
    const isNew = !nodes.some(n => n.id === editing.id);
    setNodes(prev => isNew ? [...prev, editing] : prev.map(n => n.id === editing.id ? editing : n));
    if (isNew && !nodes.length && !startNode) setStartNode(editing.id);
    setEditing(null);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: 'mediaUrl' | 'headerMediaUrl' = 'mediaUrl') => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', editing.mediaType === 'sticker' ? 'stickers' : 'bot-flows');
      const res = await uploadApi.uploadFile(fd);
      setEditing({ ...editing, [field]: res.data.data.url });
      toast.success('Uploaded');
    } catch { toast.error('Upload failed'); }
    setUploading(false);
  };

  const VarChips = ({ onInsert }: { onInsert: (v: string) => void }) => (
    <div className="-mt-2 space-y-1">
      <div className="flex flex-wrap gap-1">
        {VARIABLES.map(v => (
          <button key={v} type="button" onClick={() => onInsert(v)}
            className="text-[11px] px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full hover:bg-emerald-100">{v}</button>
        ))}
      </div>
      <p className="text-[11px] text-gray-400">🌐 Multi-language: write your text as <span className="font-mono">[hi] Hindi message [en] English message</span> — the customer&apos;s language is auto-detected and the matching version is sent.</p>
    </div>
  );

  const openEdit = (n: FlowNode) => {
    const c: FlowNode = JSON.parse(JSON.stringify(n));
    if (!c.ctas) c.ctas = [];
    if (c.ctaUrl && !c.ctas.length) { c.ctas = [{ text: c.ctaText || '', url: c.ctaUrl }]; c.ctaText = ''; c.ctaUrl = ''; }
    setEditing(c);
  };

  const nodeLabel = (n: FlowNode) => n.name || (n.type === 'template' ? n.templateName : n.type === 'preset' ? (presets.find(p => p._id === n.presetId)?.name || 'Preset') : (n.text || n.caption || 'Untitled').slice(0, 28)) || 'Untitled';

  // Multi-target picker: shows connected replies as removable chips + a select to add more
  const MultiNextPicker = ({ value, onChange, excludeId, className }: { value: string; onChange: (v: string) => void; excludeId?: string; className?: string }) => {
    const ids = splitNext(value);
    const available = nodes.filter(n => n.id !== excludeId && !ids.includes(n.id));
    return (
      <div className={`space-y-1 ${className || ''}`}>
        {ids.map(idv => {
          const n = nodes.find(x => x.id === idv);
          return (
            <span key={idv} className="flex items-center justify-between gap-1 text-xs px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg">
              <span className="truncate">{n ? nodeLabel(n) : idv}</span>
              <button type="button" onClick={() => onChange(joinNext(ids.filter(x => x !== idv)))} className="text-emerald-400 hover:text-red-500 font-bold shrink-0">×</button>
            </span>
          );
        })}
        <select value="" onChange={e => { if (e.target.value) onChange(joinNext([...ids, e.target.value])); }}
          className="w-full text-xs px-2 py-1.5 border border-gray-200 rounded-lg bg-white text-gray-500">
          <option value="">{ids.length ? '+ also send…' : '— none —'}</option>
          {available.map(n => <option key={n.id} value={n.id}>{nodeLabel(n)}</option>)}
        </select>
      </div>
    );
  };

  // Build edges (each output can connect to multiple targets)
  const edges: { from: string; to: string; src: ConnectFrom; target: string }[] = [];
  const pushEdges = (src: ConnectFrom, next: string) => splitNext(next).forEach(t => edges.push({ from: outPortKey(src), to: `in:${t}`, src, target: t }));
  if (startNode) pushEdges({ kind: 'start' }, startNode);
  nodes.forEach(n => {
    pushEdges({ kind: 'next', nodeId: n.id }, n.next);
    if (n.type === 'condition' || n.type === 'biz_hours' || n.type === 'ab_split' || n.type === 'api_call') { pushEdges({ kind: 'condT', nodeId: n.id }, n.nextTrue || ''); pushEdges({ kind: 'condF', nodeId: n.id }, n.nextFalse || ''); }
    if (n.type === 'interactive') {
      if (n.mode === 'buttons') n.buttons.forEach((b, i) => { if (b.title) pushEdges({ kind: 'btn', nodeId: n.id, idx: i }, b.next); });
      else if (n.mode === 'list') n.rows.forEach((r, i) => { if (r.title) pushEdges({ kind: 'row', nodeId: n.id, idx: i }, r.next); });
    }
    if (n.type === 'template') n.buttons.forEach((b, i) => { if (b.title) pushEdges({ kind: 'btn', nodeId: n.id, idx: i }, b.next); });
  });

  // Canvas grows with the flow — there is no cap on how many cards fit.
  const canvasW = Math.max(3000, startPos.x + 700, ...nodes.map(n => n.x + 700));
  const canvasH = Math.max(2000, startPos.y + 700, ...nodes.map(n => n.y + 700));
  const armedTargets = connectFrom ? targetsOf(connectFrom) : [];
  const canTarget = (nodeId: string) => !!connectFrom && (connectFrom.kind === 'start' || connectFrom.nodeId !== nodeId);

  const outCount = (c: ConnectFrom) => {
    if (c.kind === 'start') return startNode ? 1 : 0;
    const n = nodes.find(x => x.id === c.nodeId);
    if (!n) return 0;
    if (c.kind === 'next') return splitNext(n.next).length;
    if (c.kind === 'condT') return splitNext(n.nextTrue || '').length;
    if (c.kind === 'condF') return splitNext(n.nextFalse || '').length;
    if (c.kind === 'btn') return splitNext(n.buttons[c.idx]?.next || '').length;
    if (c.kind === 'row') return splitNext(n.rows[c.idx]?.next || '').length;
    return 0;
  };

  const OutPort = ({ c }: { c: ConnectFrom }) => {
    const count = outCount(c);
    return (
      <span className="relative inline-flex shrink-0">
        <button
          data-port={outPortKey(c)}
          onMouseDown={(e) => {
            e.stopPropagation();
            // Armed and pressing a port on another card: that card is the target.
            if (connectFrom && c.kind !== 'start' && canTarget(c.nodeId)) { applyConnection(c.nodeId); return; }
            if (!isConnecting(c)) { dragArmRef.current = true; setConnectFrom(c); }
          }}
          onMouseUp={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (dragArmRef.current) { dragArmRef.current = false; return; }
            setConnectFrom(isConnecting(c) ? null : c);
          }}
          title="Click here, then click the card you want to connect to (or drag the line onto it). One button can connect to multiple cards. Click a line to remove it."
          className={`w-4 h-4 rounded-full border-2 shrink-0 transition ${isConnecting(c) ? 'bg-amber-400 border-amber-500 animate-pulse' : 'bg-emerald-500 border-emerald-600 hover:scale-125'}`}
        />
        {count > 1 && <span className="absolute -top-2 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-indigo-500 text-white text-[9px] font-bold flex items-center justify-center pointer-events-none">{count}</span>}
      </span>
    );
  };

  const InPort = ({ nodeId }: { nodeId: string }) => (
    <button
      data-port={`in:${nodeId}`}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={`absolute -left-2 top-4 w-4 h-4 rounded-full border-2 ${canTarget(nodeId) ? 'bg-amber-300 border-amber-500 animate-pulse cursor-pointer scale-125' : 'bg-gray-300 border-gray-400'}`}
      title={canTarget(nodeId) ? 'Click to connect here' : 'Input'}
    />
  );

  const generateWebhookKey = async () => {
    if (hasKey && !confirm('Generate a new key? The old trigger URL stops working immediately.')) return;
    setGenKey(true);
    try {
      const r = await botFlowApi.update(id, { generateWebhookKey: true });
      setTriggerUrl(r.data.webhookTriggerUrl || null);
      setHasKey(true);
      toast.success('New webhook key generated — copy the URL now');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Could not generate a key');
    }
    setGenKey(false);
  };
  const copyTriggerUrl = async () => {
    if (!triggerUrl) return;
    try { await navigator.clipboard.writeText(triggerUrl); toast.success('Copied'); } catch { toast.error('Copy failed — select the URL and copy it manually'); }
  };

  if (!flow) return <div className="p-8 text-center text-gray-400">Loading...</div>;

  return (
    <div className="space-y-3">
      {/* Editor toolbar: flow name + status on the left, save / activate on the right */}
      <div className="bg-white border border-gray-200 rounded-xl px-3 py-2 flex items-center gap-3 flex-wrap">
        <button onClick={goBack} title="Back to Bot Flows" className="p-2 hover:bg-gray-100 rounded-lg"><ArrowLeft className="w-4 h-4" /></button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold text-gray-900 truncate max-w-[260px]">{flow.name}</h1>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{isActive ? 'Active' : 'Draft'}</span>
            {runs > 0 && <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600">{runs} runs</span>}
          </div>
          <p className="text-[11px] text-gray-400">{connectFrom ? 'Now click the card you want to connect to (Esc to cancel)' : <>{nodes.length} step{nodes.length === 1 ? '' : 's'} • {edges.length} connection{edges.length === 1 ? '' : 's'} • click a green ●, then click the target card</>}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11px] text-gray-400 min-w-[84px] text-right flex items-center justify-end gap-1">
            {saving ? 'Saving…' : dirty ? 'Unsaved changes' : autoSaved ? <><Check className="w-3 h-3 text-emerald-500" /> Saved</> : ''}
          </span>
          <div className="relative">
            <Button variant="outline" onClick={() => setAddMenu(!addMenu)} icon={<Plus className="w-4 h-4" />}>Add step <ChevronDown className="w-3.5 h-3.5 ml-1" /></Button>
            {addMenu && (
              <div className="absolute right-0 top-11 z-30 bg-white border rounded-lg shadow-lg py-1 w-64 max-h-[60vh] overflow-y-auto">
                {NODE_TYPES.map(t => (
                  <button key={t.type} onClick={() => { addNode(t.type); setAddMenu(false); }} className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 text-left">{t.icon} {t.label}</button>
                ))}
              </div>
            )}
          </div>
          <Button variant="outline" onClick={() => handleSave()} loading={saving} icon={<Save className="w-4 h-4" />}>Save draft</Button>
          <Button variant={isActive ? 'secondary' : 'primary'} onClick={() => { setIsActive(!isActive); handleSave(!isActive); }}>{isActive ? 'Deactivate' : 'Activate'}</Button>
        </div>
      </div>

      {!isActive && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-[12px] text-amber-800">
          <Zap className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <p>This flow is a <span className="font-semibold">draft</span> — customers will not receive it until you press <span className="font-semibold">Activate</span>. Changes are saved automatically while you edit.</p>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm flex flex-wrap items-center gap-3">
        <span className="font-medium text-gray-700">Webhook trigger</span>
        {triggerUrl ? (
          <>
            <code className="flex-1 min-w-0 truncate bg-gray-50 border rounded px-2 py-1 text-xs select-all">{triggerUrl}</code>
            <Button type="button" size="sm" variant="outline" onClick={copyTriggerUrl}>Copy</Button>
          </>
        ) : (
          <span className="flex-1 min-w-0 text-xs text-gray-500">
            {hasKey
              ? 'Secured with a key (hidden). Callers send {"phone":"91XXXXXXXXXX"} to the trigger URL with ?key=...; generate a new key if you lost it.'
              : 'Keyless (legacy) — generate a key to secure it.'}
          </span>
        )}
        <Button type="button" size="sm" variant="outline" loading={genKey} onClick={generateWebhookKey}>Generate new key</Button>
        {triggerUrl && <span className="w-full text-xs text-amber-600">Copy now — shown once; generating again replaces the old key.</span>}
      </div>

      <div className="flex gap-3 items-start">
        <aside className="w-64 shrink-0 flex flex-col bg-white border border-gray-200 rounded-xl overflow-hidden" style={{ height: 'calc(100vh - 210px)' }}>
          <div className="px-3 pt-3 pb-2 border-b border-gray-100">
            <p className="text-xs font-bold text-gray-800 mb-2">Components</p>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-2.5 pointer-events-none" />
              <input value={paletteQuery} onChange={e => setPaletteQuery(e.target.value)} placeholder="Search components…"
                className="w-full text-xs pl-7 pr-2 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-100" />
            </div>
            <p className="text-[10px] text-gray-400 mt-1.5 leading-snug">Drag onto the canvas — or click to add.</p>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {PALETTE.map(g => {
              const q = paletteQuery.trim().toLowerCase();
              const items = g.items.filter(it => !q || it.label.toLowerCase().includes(q) || g.group.toLowerCase().includes(q));
              if (!items.length) return null;
              const st = groupStyle(g.group);
              const open = q ? true : !collapsedGroups[g.group];
              return (
                <div key={g.group} className="border border-gray-100 rounded-lg overflow-hidden">
                  <button type="button" onClick={() => setCollapsedGroups(p => ({ ...p, [g.group]: !!open }))}
                    className="w-full flex items-center gap-1.5 px-2 py-1.5 bg-gray-50 hover:bg-gray-100">
                    {open ? <ChevronDown className="w-3 h-3 text-gray-400" /> : <ChevronRight className="w-3 h-3 text-gray-400" />}
                    <span className="text-[10px] font-bold text-gray-500 tracking-wider">{g.group}</span>
                    <span className={`ml-auto text-[9px] font-bold px-1.5 rounded-full ${st.chip}`}>{items.length}</span>
                  </button>
                  {open && (
                    <div className="grid grid-cols-2 gap-1.5 p-1.5">
                      {items.map(it => (
                        <button key={`${g.group}-${it.label}`} type="button" draggable
                          onDragStart={e => { e.dataTransfer.setData('text/plain', `bfnode:${it.type}|${it.actionType || ''}`); e.dataTransfer.effectAllowed = 'copy'; }}
                          onClick={() => addNode(it.type, it.actionType)}
                          title={it.label}
                          className={`flex flex-col items-center gap-1 px-1.5 py-2 border border-gray-200 rounded-lg bg-white cursor-grab active:cursor-grabbing transition ${st.tile}`}>
                          <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${st.icon}`}>{it.icon}</span>
                          <span className="text-[10px] leading-tight text-center text-gray-600 line-clamp-2">{it.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {!PALETTE.some(g => g.items.some(it => it.label.toLowerCase().includes(paletteQuery.trim().toLowerCase()) || g.group.toLowerCase().includes(paletteQuery.trim().toLowerCase()))) && (
              <p className="text-[11px] text-gray-400 px-1">No component matches “{paletteQuery}”.</p>
            )}
          </div>
        </aside>

      <div className="relative flex-1 min-w-0">
      <div ref={canvasRef}
        onClick={() => {
          // A drag from a port that ended on empty canvas keeps the port armed; a plain click cancels.
          if (dragArmRef.current) { dragArmRef.current = false; return; }
          setConnectFrom(null); setCardMenu(null);
        }}
        onMouseMove={e => {
          if (!connectFrom) return;
          const c = canvasRef.current; if (!c) return;
          const r = c.getBoundingClientRect();
          setMousePos({ x: (e.clientX - r.left + c.scrollLeft) / zoom, y: (e.clientY - r.top + c.scrollTop) / zoom });
        }}
        onDragOver={e => { if (e.dataTransfer.types.includes('text/plain')) e.preventDefault(); }}
        onDrop={onCanvasDrop}
        className="relative w-full bg-white border border-gray-200 rounded-xl overflow-auto"
        style={{ height: 'calc(100vh - 210px)' }}>
        <div className="relative origin-top-left" style={{ width: canvasW, height: canvasH, transform: `scale(${zoom})`,
          backgroundImage: showGrid ? 'radial-gradient(#e5e7eb 1px, transparent 1px)' : undefined, backgroundSize: '20px 20px' }}>
          <svg className="absolute inset-0 pointer-events-none" width={canvasW} height={canvasH}>
            {edges.map((e, i) => {
              const a = ports[e.from]; const b = ports[e.to];
              if (!a || !b) return null;
              const dx = Math.max(50, Math.abs(b.x - a.x) / 2);
              const d = `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
              const lit = !!connectFrom && e.from === outPortKey(connectFrom);
              return (
                <g key={i} className="group">
                  <path d={d} stroke={lit ? '#f59e0b' : '#15803d'} strokeWidth={lit ? 3.5 : 2.5} fill="none" className="group-hover:stroke-red-500 group-hover:[stroke-width:4]" />
                  <path d={d} stroke="transparent" strokeWidth="14" fill="none" style={{ pointerEvents: connectFrom ? 'none' : 'stroke', cursor: 'pointer' }}
                    onMouseDown={ev => ev.stopPropagation()}
                    onClick={ev => { ev.stopPropagation(); removeConnection(e.src, e.target); }}>
                    <title>Click to remove this connection</title>
                  </path>
                </g>
              );
            })}
            {connectFrom && mousePos && ports[outPortKey(connectFrom)] && (() => {
              const a = ports[outPortKey(connectFrom)];
              const dx = Math.max(50, Math.abs(mousePos.x - a.x) / 2);
              return <path d={`M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${mousePos.x - dx} ${mousePos.y}, ${mousePos.x} ${mousePos.y}`} stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="6 5" fill="none" />;
            })()}
          </svg>

          {/* Start node */}
          <div className="absolute bg-white border border-gray-300 rounded-xl shadow-sm hover:shadow-md w-64 select-none transition" style={{ left: startPos.x, top: startPos.y }}>
            <div onMouseDown={(e) => onDragStart(e, 'start')} className="bg-gray-100 border-b border-gray-200 px-3 py-2 rounded-t-xl cursor-move flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-gray-900 text-white flex items-center justify-center shrink-0"><Zap className="w-3.5 h-3.5" /></span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-gray-800 leading-tight">Trigger</p>
                <p className="text-[9px] font-bold text-gray-400 tracking-wider uppercase">Start of flow</p>
              </div>
            </div>
            <div className="px-3 py-3 flex items-center justify-between gap-2">
              <p className="text-xs text-gray-500 text-right flex-1">{(flow.triggerKeywords || []).join(', ') || 'trigger keywords'}</p>
              <OutPort c={{ kind: 'start' }} />
            </div>
          </div>

          {/* Reply nodes */}
          {nodes.map(n => {
            const info = paletteInfo(n.type, n.type === 'action' ? n.actionType : undefined);
            const st = groupStyle(info.group);
            return (
            <div key={n.id} data-node={n.id}
              onMouseUp={(e) => { if (canTarget(n.id)) { e.stopPropagation(); applyConnection(n.id); } }}
              className={`absolute bg-white rounded-xl shadow-sm hover:shadow-md w-64 select-none transition border ${canTarget(n.id) ? (armedTargets.includes(n.id) ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-amber-400 ring-2 ring-amber-200 cursor-pointer hover:ring-4') : 'border-gray-300'}`}
              style={{ left: n.x, top: n.y }}>
              <InPort nodeId={n.id} />
              <div onMouseDown={(e) => onDragStart(e, n.id)} onDoubleClick={() => openEdit(n)}
                className={`border-b px-2.5 py-2 rounded-t-xl cursor-move flex items-center gap-2 ${st.head}`}>
                <span className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${st.icon}`}>{info.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold text-gray-800 truncate leading-tight">{nodeLabel(n)}</p>
                  <p className="text-[9px] font-bold text-gray-400 tracking-wider uppercase truncate">{info.group} • {info.label}</p>
                </div>
                {hits[n.id] ? <span className="text-[9px] font-bold text-indigo-600 shrink-0" title="How many times this card ran">👆{hits[n.id]}</span> : null}
                <div className="relative shrink-0">
                  <button onClick={e => { e.stopPropagation(); setCardMenu(cardMenu === n.id ? null : n.id); }}
                    onMouseDown={e => e.stopPropagation()} title="More actions"
                    className="p-1 rounded hover:bg-white/70 text-gray-500"><EllipsisVertical className="w-3.5 h-3.5" /></button>
                  {cardMenu === n.id && (
                    <div className="absolute right-0 top-7 z-30 w-36 bg-white border border-gray-200 rounded-lg shadow-lg py-1" onMouseDown={e => e.stopPropagation()}>
                      <button onClick={e => { e.stopPropagation(); setCardMenu(null); openEdit(n); }} className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-gray-50 text-left text-gray-700"><Edit className="w-3.5 h-3.5" /> Edit</button>
                      <button onClick={e => { e.stopPropagation(); duplicateNode(n); }} className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-gray-50 text-left text-gray-700"><Copy className="w-3.5 h-3.5" /> Duplicate</button>
                      <button onClick={e => { e.stopPropagation(); deleteNode(n.id); }} className="w-full flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-red-50 text-left text-red-600"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                    </div>
                  )}
                </div>
              </div>
              <div className="px-3 py-2.5 space-y-1.5">
                {n.type === 'media' && <p className="text-[11px] text-gray-400 truncate">{n.mediaType}: {n.mediaUrl}</p>}
                {n.type === 'template' && <p className="text-[11px] text-gray-400 truncate">Template: {n.templateName}</p>}
                {n.type === 'preset' && <p className="text-[11px] text-gray-400 truncate">Preset: {presets.find(p => p._id === n.presetId)?.name || '—'}</p>}
                {n.type === 'products' && <p className="text-[11px] text-pink-500 font-medium">🛍 {(n.productIds || []).length} products list</p>}
                {n.type === 'action' && (
                  <p className="text-[11px] text-indigo-500 font-medium">
                    ⚡ {n.actionType === 'book_appointment' ? `Book meeting${n.apptTitle ? `: ${n.apptTitle}` : ''}`
                      : n.actionType === 'add_tag' ? `Add tag: ${tags.find(t => t._id === n.actionTag)?.name || ''}`
                      : n.actionType === 'assign_agent' ? `Assign: ${agents.find(a => a._id === n.actionAgent)?.name || ''}`
                      : n.actionType === 'unassign_agent' ? 'Unassign agent (back to unassigned)'
                      : n.actionType === 'send_payment' ? `💳 Payment link: ${sym()}${n.payAmount || 0}`
                      : n.actionType === 'remove_tag' ? `Remove tag: ${tags.find(t => t._id === n.actionTag)?.name || ''}`
                      : n.actionType === 'update_contact' ? `Update contact: ${n.fieldName} = ${n.fieldValue}`
                      : n.actionType === 'add_to_campaign' ? `Add to campaign: ${campaigns.find(c => c._id === n.campaignId)?.name || ''}`
                      : n.actionType === 'move_stage' ? `Move to stage: ${stages.find(s => s._id === n.stageId)?.name || ''}`
                      : n.actionType === 'add_note' ? `📝 Note: ${(n.noteText || '').slice(0, 30)}`
                      : n.actionType === 'assign_team' ? `Assign team: ${teams.find(t => t._id === n.actionTeam)?.name || ''}`
                      : n.actionType === 'conv_status' ? `Chat status: ${n.convStatus || 'open'}`
                      : n.actionType === 'set_priority' ? `Priority: ${n.priority || 'normal'}`
                      : n.actionType === 'create_followup' ? `⏰ Follow-up in ${n.followupInHours ?? 24}h`
                      : n.actionType === 'mark_won' ? 'Mark lead WON'
                      : n.actionType === 'mark_lost' ? 'Mark lead LOST'
                      : n.actionType === 'ai_on' ? 'Turn AI ON' : 'Turn AI OFF'}
                  </p>
                )}
                {n.type === 'webhook' && <p className="text-[11px] text-cyan-600 font-medium truncate">🌐 {n.webhookMethod || 'POST'} {n.webhookUrl}</p>}
                {n.type === 'api_call' && <p className="text-[11px] text-cyan-600 font-medium truncate">🔌 {n.webhookMethod || 'POST'} {n.webhookUrl}{(n.apiSaveVars || []).filter(v => v.varName).length ? ` → ${(n.apiSaveVars || []).filter(v => v.varName).map(v => '{' + v.varName + '}').join(', ')}` : ''}</p>}
                {n.type === 'wait_input' && <p className="text-[11px] text-teal-600 font-medium truncate">⏳ Wait for customer&apos;s reply{n.answerVar ? ` → {${n.answerVar}}` : ''}</p>}
                {n.type === 'email' && <p className="text-[11px] text-blue-600 font-medium truncate">✉️ {n.emailSubject || 'Email'} → {n.emailTo || "contact's email"}</p>}
                {n.type === 'location' && <p className="text-[11px] text-teal-600 font-medium truncate">📍 {n.locName || `${n.locLat}, ${n.locLng}`}</p>}
                {n.type === 'ai_reply' && <p className="text-[11px] text-violet-600 font-medium line-clamp-2">✨ AI writes the reply{n.aiPrompt ? `: ${n.aiPrompt.slice(0, 40)}` : ''}</p>}
                {n.type === 'subflow' && <p className="text-[11px] text-amber-600 font-medium truncate">🔁 Run flow: {otherFlows.find(f => f._id === n.subflowId)?.name || '—'}</p>}
                {n.type === 'sheets' && <p className="text-[11px] text-green-600 font-medium truncate">📊 Add this contact as a Google Sheet row</p>}
                {n.type === 'gmeet' && <p className="text-[11px] text-blue-600 font-medium truncate">📹 Google Meet link{n.gwTitle ? ` — ${n.gwTitle}` : ''}</p>}
                {n.type === 'gdocs' && <p className="text-[11px] text-blue-600 font-medium truncate">📄 Google Doc{n.gwTitle ? ` — ${n.gwTitle}` : ' from template'}</p>}
                {n.type === 'gforms' && <p className="text-[11px] text-violet-600 font-medium truncate">📝 Send Google Form link</p>}
                {n.type === 'gcontacts' && <p className="text-[11px] text-emerald-600 font-medium truncate">👤 Save this lead in Google Contacts{n.gwLabel ? ` — ${n.gwLabel}` : ''}</p>}
                {n.type === 'form' && <p className="text-[11px] text-indigo-600 font-medium truncate">📋 Form: {forms.find(f => f._id === n.formId)?.name || '—'}{n.formMode === 'link' ? ' (link)' : ''}</p>}
                {n.type === 'question' && <p className="text-[11px] text-purple-600 font-medium line-clamp-2 whitespace-pre-wrap">❓ {n.text}{n.answerVar ? ` → {${n.answerVar}}` : ''}</p>}
                {n.type === 'delay' && <p className="text-[11px] text-orange-500 font-medium">⏱ Wait {n.delaySeconds || 0} {n.delayUnit || 'seconds'}, then continue</p>}
                {n.type === 'set_variable' && <p className="text-[11px] text-gray-500 font-medium truncate">🔤 {`{${n.varName}}`} = {n.varValue}</p>}
                {n.type === 'wait_until' && <p className="text-[11px] text-orange-500 font-medium">📅 Wait until {n.waitDate} {n.waitTime}</p>}
                {n.type === 'goto' && <p className="text-[11px] text-amber-600 font-medium truncate">↩ Go to: {nodes.find(x => x.id === n.gotoNode)?.name || n.gotoNode || '—'}</p>}
                {n.type === 'end' && <p className="text-[11px] text-gray-500 font-medium">⏹ End of flow</p>}
                {(n.type === 'condition' || n.type === 'biz_hours' || n.type === 'ab_split' || n.type === 'api_call') && (
                  <>
                    {n.type === 'biz_hours' && <p className="text-[11px] text-rose-600 font-medium">🕒 Are we open right now?{n.waitForOpen ? ' (else wait till open)' : ''}</p>}
                    {n.type === 'ab_split' && <p className="text-[11px] text-rose-600 font-medium">🔀 A/B split — {n.splitPercent ?? 50}% on A</p>}
                    {n.type === 'condition' && <p className="text-[11px] text-rose-600 font-medium">🔀 If {n.condField === 'tag' ? `has tag "${n.condValue}"` : n.condField === 'stage' ? `stage is "${stages.find(s => s._id === n.condValue)?.name || ''}"` : `${n.condField === 'variable' ? `{${n.condVarName}}` : n.condField === 'field' ? n.fieldName : 'last reply'} ${n.condOp} ${n.condOp === 'exists' ? '' : `"${n.condValue}"`}`}</p>}
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-xs text-emerald-700 text-right">{n.type === 'ab_split' ? 'A' : n.type === 'biz_hours' ? '✔ Open' : n.type === 'api_call' ? '✔ Success' : '✔ Yes / True'}</span>
                      <OutPort c={{ kind: 'condT', nodeId: n.id }} />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-xs text-red-600 text-right">{n.type === 'ab_split' ? 'B' : n.type === 'biz_hours' ? '✖ Closed' : n.type === 'api_call' ? '✖ Failed' : '✖ No / False'}</span>
                      <OutPort c={{ kind: 'condF', nodeId: n.id }} />
                    </div>
                  </>
                )}
                {(n.type === 'text' || n.type === 'interactive') && <p className="text-[11px] text-gray-400 line-clamp-2 whitespace-pre-wrap">{n.text}</p>}
                {n.type === 'interactive' && [...(n.ctaUrl ? [{ text: n.ctaText, url: n.ctaUrl }] : []), ...(n.ctas || []).filter(c => c.url)].map((c, i) => (
                  <div key={`cta${i}`} className="flex justify-end">
                    <span className="inline-flex items-center gap-1 text-[11px] px-3 py-1 bg-blue-50 text-blue-600 border border-blue-200 rounded-full font-medium" title={c.url}>🔗 {c.text || 'Open'}</span>
                  </div>
                ))}
                {n.type === 'interactive' && n.mode !== 'cta' && (n.mode === 'buttons' ? n.buttons : n.rows).map((opt, i) => (
                  (opt as FlowButton | FlowRow).title ? (
                    <div key={i} className="flex items-center justify-end gap-2">
                      <span className="text-xs text-gray-700 text-right">{(opt as FlowButton).title}</span>
                      <OutPort c={{ kind: n.mode === 'buttons' ? 'btn' : 'row', nodeId: n.id, idx: i }} />
                    </div>
                  ) : null
                ))}
                {n.type === 'template' && n.buttons.map((b, i) => (
                  b.title ? (
                    <div key={i} className="flex items-center justify-end gap-2">
                      <span className="text-xs text-gray-700 text-right">{b.title}</span>
                      <OutPort c={{ kind: 'btn', nodeId: n.id, idx: i }} />
                    </div>
                  ) : null
                ))}
                {n.type !== 'condition' && (
                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-dashed border-gray-100">
                    <span className="text-[10px] text-gray-400">{n.type === 'question' || n.type === 'wait_input' ? 'after answer →' : n.type === 'delay' ? 'after delay →' : 'then send →'}</span>
                    <OutPort c={{ kind: 'next', nodeId: n.id }} />
                  </div>
                )}
              </div>
            </div>
            );
          })}

          {nodes.length === 0 && (
            <div className="absolute left-[360px] top-[90px] w-[340px] bg-white border-2 border-dashed border-gray-200 rounded-2xl p-5 text-center">
              <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto"><Plus className="w-5 h-5" /></span>
              <p className="text-sm font-semibold text-gray-800 mt-3">Start building your flow</p>
              <p className="text-xs text-gray-500 mt-1">Pick a component from the left panel, or use &ldquo;Add step&rdquo; on the top bar.</p>
            </div>
          )}
        </div>
      </div>

      {connectFrom && (
        <div className="absolute left-1/2 -translate-x-1/2 top-3 z-20 flex items-center gap-2 bg-amber-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow pointer-events-none">
          <MousePointerClick className="w-3.5 h-3.5" /> Now click the card to connect to · Esc to cancel
        </div>
      )}

      {/* Canvas tools */}
      <div className="absolute left-3 bottom-4 z-20 flex flex-col bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <button type="button" title="Zoom in" onClick={() => setZoom(z => Math.min(1.5, Math.round((z + 0.1) * 10) / 10))} className="p-1.5 hover:bg-gray-50 text-gray-500"><ZoomIn className="w-4 h-4" /></button>
        <button type="button" title="Zoom out" onClick={() => setZoom(z => Math.max(0.2, Math.round((z - 0.1) * 10) / 10))} className="p-1.5 hover:bg-gray-50 text-gray-500 border-t border-gray-100"><ZoomOut className="w-4 h-4" /></button>
        <button type="button" title="Reset zoom" onClick={() => setZoom(1)} className="p-1.5 hover:bg-gray-50 text-gray-500 border-t border-gray-100"><Maximize className="w-4 h-4" /></button>
        <button type="button" title="Auto arrange cards" onClick={autoArrange} className="p-1.5 hover:bg-gray-50 text-gray-500 border-t border-gray-100"><GitBranch className="w-4 h-4" /></button>
        <button type="button" title={showGrid ? 'Hide grid' : 'Show grid'} onClick={() => setShowGrid(g => !g)} className={`p-1.5 hover:bg-gray-50 border-t border-gray-100 ${showGrid ? 'text-emerald-600' : 'text-gray-400'}`}><LayoutGrid className="w-4 h-4" /></button>
        <span className="px-1 py-1 text-[9px] font-bold text-gray-400 text-center border-t border-gray-100">{Math.round(zoom * 100)}%</span>
      </div>
      </div>
      </div>

      <Modal isOpen={!!editing} onClose={requestCloseModal} guard={false} title={editing && nodes.some(n => n.id === editing.id) ? 'Edit step' : 'Add step'} size="lg">
        {editing && (
          <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
            {(() => {
              const info = paletteInfo(editing.type, editing.type === 'action' ? editing.actionType : undefined);
              const st = groupStyle(info.group);
              return (
                <div className={`flex items-center gap-3 border rounded-xl px-3 py-2.5 ${st.head}`}>
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${st.icon}`}>{info.icon}</span>
                  <div className="min-w-0">
                    <p className="text-[9px] font-bold text-gray-400 tracking-wider uppercase">{info.group}</p>
                    <p className="text-sm font-bold text-gray-800 truncate">{info.label}</p>
                  </div>
                </div>
              );
            })()}
            <Input label="Step name" value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Welcome message" />

            {editing.type === 'text' && (
              <>
                <Textarea label="Reply Text" rows={4} value={editing.text} onChange={e => setEditing({ ...editing, text: e.target.value })} placeholder="Your message..." />
                <VarChips onInsert={v => setEditing({ ...editing, text: (editing.text || '') + v })} />
              </>
            )}

            {editing.type === 'media' && (
              <>
                <Select label="Media Type" value={editing.mediaType} onChange={e => setEditing({ ...editing, mediaType: e.target.value })}
                  options={[{ value: 'image', label: 'Image' }, { value: 'video', label: 'Video' }, { value: 'document', label: 'Document' }, { value: 'audio', label: 'Audio' }, { value: 'sticker', label: 'Sticker (WebP)' }]} />
                <div className="flex items-end gap-2">
                  <div className="flex-1"><Input label="Media URL" value={editing.mediaUrl} onChange={e => setEditing({ ...editing, mediaUrl: e.target.value })} placeholder="https://..." /></div>
                  <input ref={fileRef} type="file" className="hidden" onChange={e => handleUpload(e, 'mediaUrl')} />
                  <Button variant="outline" onClick={() => fileRef.current?.click()} loading={uploading} icon={<Upload className="w-4 h-4" />}>Upload</Button>
                </div>
                <Textarea label="Caption (optional)" rows={2} value={editing.caption} onChange={e => setEditing({ ...editing, caption: e.target.value })} />
              </>
            )}

            {editing.type === 'products' && (
              <>
                <Textarea label="Body Text" rows={2} value={editing.text} onChange={e => setEditing({ ...editing, text: e.target.value })} placeholder="Hamare products dekhein 👇" />
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Select products (max 10) — when the customer taps a product in the list, its detail card is sent</label>
                  <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg divide-y">
                    {products.length === 0 && <p className="text-xs text-gray-400 p-3">No products yet — create products on the Catalog page first.</p>}
                    {products.map(p => (
                      <label key={p._id} className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50">
                        <input type="checkbox" checked={(editing.productIds || []).includes(p._id)}
                          onChange={e => {
                            const cur = editing.productIds || [];
                            setEditing({ ...editing, productIds: e.target.checked ? [...cur, p._id].slice(0, 10) : cur.filter(x => x !== p._id) });
                          }} />
                        <span className="flex-1">{p.name}</span>
                        {p.price ? <span className="text-xs text-gray-400">{sym()}{p.price}</span> : null}
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}

            {editing.type === 'action' && (
              <>
                <Select label="Action" value={editing.actionType} onChange={e => setEditing({ ...editing, actionType: e.target.value })}
                  options={[
                    { value: 'book_appointment', label: 'Book Meeting' },
                    { value: 'add_tag', label: 'Add Tag / Label to contact' },
                    { value: 'remove_tag', label: 'Remove Tag / Label from contact' },
                    { value: 'update_contact', label: 'Update contact field / variable' },
                    { value: 'assign_agent', label: 'Assign chat to agent' },
                    { value: 'unassign_agent', label: 'Unassign agent from this chat' },
                    { value: 'add_to_campaign', label: 'Add contact to a campaign' },
                    { value: 'move_stage', label: 'Move contact to a CRM stage' },
                    { value: 'add_note', label: 'Add a note to the contact' },
                    { value: 'ai_on', label: 'Turn AI ON for this chat' },
                    { value: 'ai_off', label: 'Turn AI OFF for this chat' },
                    { value: 'send_payment', label: 'Send Payment Link (Razorpay / UPI)' },
                    { value: 'assign_team', label: 'Assign chat to a team' },
                    { value: 'conv_status', label: 'Change chat status (open / pending / resolved)' },
                    { value: 'set_priority', label: 'Set lead priority' },
                    { value: 'create_followup', label: 'Create a follow-up reminder' },
                    { value: 'mark_won', label: 'Mark lead as WON' },
                    { value: 'mark_lost', label: 'Mark lead as LOST' },
                  ]} />
                {editing.actionType === 'book_appointment' && (
                  <>
                    <Input label="Meeting Title" value={editing.apptTitle} onChange={e => setEditing({ ...editing, apptTitle: e.target.value })} placeholder="e.g. Demo call" />
                    <Select label="Booking mode" value={editing.apptMode || 'auto'} onChange={e => setEditing({ ...editing, apptMode: e.target.value })}
                      options={[
                        { value: 'auto', label: 'Auto — next available slot is booked automatically' },
                        { value: 'choose', label: 'Customer picks — send a list of available slots' },
                        { value: 'form', label: 'Send my appointment form — customer books on the booking page' },
                      ]} />
                    {editing.apptMode === 'form' && (
                      <p className="text-xs text-gray-500">Your workspace booking form is picked automatically (Appointments → Booking settings). The customer gets its link and chooses a slot there.</p>
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <Input label="Meeting date (leave empty for the next free date)" type="date" value={editing.apptDate || ''} onChange={e => setEditing({ ...editing, apptDate: e.target.value })} />
                      <Select label="Duration" value={String(editing.apptDuration || 30)} onChange={e => setEditing({ ...editing, apptDuration: Number(e.target.value) })}
                        options={[{ value: '15', label: '15 min' }, { value: '30', label: '30 min' }, { value: '45', label: '45 min' }, { value: '60', label: '1 hour' }, { value: '90', label: '1.5 hour' }, { value: '120', label: '2 hour' }]} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Input label="Slots from (time)" type="time" value={editing.apptTime} onChange={e => setEditing({ ...editing, apptTime: e.target.value })} />
                      <Input label="Slots till (time)" type="time" value={editing.apptDayEnd || '18:00'} onChange={e => setEditing({ ...editing, apptDayEnd: e.target.value })} />
                    </div>
                    <p className="text-xs text-gray-500">Each customer gets the next available slot — if a time is already booked, the next free slot is used (or the next day if the day is full). Add {'{appointment_date}'} and {'{appointment_time}'} to the confirmation to include the customer&apos;s exact slot.</p>
                  </>
                )}
                {(editing.actionType === 'add_tag' || editing.actionType === 'remove_tag') && (
                  <Select label={editing.actionType === 'remove_tag' ? 'Tag / Label to remove' : 'Tag / Label'} value={editing.actionTag} onChange={e => setEditing({ ...editing, actionTag: e.target.value })}
                    options={[{ value: '', label: 'Select tag' }, ...tags.map(t => ({ value: t._id, label: t.name }))]} />
                )}
                {editing.actionType === 'update_contact' && (
                  <>
                    <Input label="Field / variable name" value={editing.fieldName} onChange={e => setEditing({ ...editing, fieldName: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })} placeholder="name, email, or any custom field e.g. city" />
                    <Input label="Value" value={editing.fieldValue} onChange={e => setEditing({ ...editing, fieldValue: e.target.value })} placeholder="e.g. {last_reply}" />
                    <p className="text-xs text-gray-500">Use <span className="font-mono">name</span> / <span className="font-mono">email</span> to update the contact itself; anything else is saved as a custom field usable as <span className="font-mono">{'{field}'}</span> in later messages. Variables like <span className="font-mono">{'{last_reply}'}</span> are replaced before saving.</p>
                  </>
                )}
                {editing.actionType === 'add_to_campaign' && (
                  <Select label="Campaign" value={editing.campaignId} onChange={e => setEditing({ ...editing, campaignId: e.target.value })}
                    options={[{ value: '', label: 'Select campaign' }, ...campaigns.map(c => ({ value: c._id, label: c.name }))]} />
                )}
                {editing.actionType === 'move_stage' && (
                  <Select label="CRM Stage" value={editing.stageId} onChange={e => setEditing({ ...editing, stageId: e.target.value })}
                    options={[{ value: '', label: 'Select stage' }, ...stages.map(s => ({ value: s._id, label: s.name }))]} />
                )}
                {editing.actionType === 'add_note' && (
                  <Textarea label="Note" rows={2} value={editing.noteText} onChange={e => setEditing({ ...editing, noteText: e.target.value })} placeholder="e.g. Asked about pricing — follow up" />
                )}
                {editing.actionType === 'send_payment' && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Input label={`Amount (${sym()})`} type="number" value={String(editing.payAmount || '')} onChange={e => setEditing({ ...editing, payAmount: Number(e.target.value) || 0 })} placeholder="499" />
                      <Select label="Method" value={editing.payMethod || 'razorpay'} onChange={e => setEditing({ ...editing, payMethod: e.target.value })}
                        options={PAY_METHODS} />
                    </div>
                    <Input label="Description (optional)" value={editing.payDesc} onChange={e => setEditing({ ...editing, payDesc: e.target.value })} placeholder="e.g. Course fees" />
                    {editing.payMethod === 'upi' && (
                      <Input label="UPI ID" value={editing.payUpiId} onChange={e => setEditing({ ...editing, payUpiId: e.target.value })} placeholder="yourname@upi" />
                    )}
                    <p className="text-xs text-gray-500">Connect the chosen gateway (Razorpay, Cashfree, PhonePe, Paytm, PayU, Stripe, PayPal, Paystack, Mercado Pago) on the Integrations page first. Add {'{payment_link}'} to the message to place the link there (leave empty to send the default payment message).</p>
                  </>
                )}
                {editing.actionType === 'assign_agent' && (
                  <Select label="Agent" value={editing.actionAgent} onChange={e => setEditing({ ...editing, actionAgent: e.target.value })}
                    options={[{ value: '', label: 'Select agent' }, ...agents.map(a => ({ value: a._id, label: a.name }))]} />
                )}
                {editing.actionType === 'assign_team' && (
                  <Select label="Team" value={editing.actionTeam} onChange={e => setEditing({ ...editing, actionTeam: e.target.value })}
                    options={[{ value: '', label: teams.length ? 'Select team' : 'No team created yet' }, ...teams.map(t => ({ value: t._id, label: t.name }))]} />
                )}
                {editing.actionType === 'conv_status' && (
                  <Select label="Chat status" value={editing.convStatus || 'open'} onChange={e => setEditing({ ...editing, convStatus: e.target.value })}
                    options={[{ value: 'open', label: 'Open' }, { value: 'pending', label: 'Pending' }, { value: 'resolved', label: 'Resolved / closed' }]} />
                )}
                {editing.actionType === 'set_priority' && (
                  <Select label="Priority" value={editing.priority || 'normal'} onChange={e => setEditing({ ...editing, priority: e.target.value })}
                    options={[{ value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }]} />
                )}
                {editing.actionType === 'create_followup' && (
                  <>
                    <Input label="Reminder text" value={editing.followupText} onChange={e => setEditing({ ...editing, followupText: e.target.value })} placeholder="e.g. Call back about pricing" />
                    <Input label="Remind after (hours)" type="number" value={String(editing.followupInHours ?? 24)} onChange={e => setEditing({ ...editing, followupInHours: Number(e.target.value) || 0 })} />
                    <p className="text-xs text-gray-500">The reminder shows in CRM → Follow-ups and alerts the assigned agent when due.</p>
                  </>
                )}
                {(editing.actionType === 'mark_won' || editing.actionType === 'mark_lost') && (
                  <>
                    <Input label="Reason (optional)" value={editing.closeReason} onChange={e => setEditing({ ...editing, closeReason: e.target.value })} placeholder={editing.actionType === 'mark_won' ? 'e.g. Paid online' : 'e.g. Budget too high'} />
                    {editing.actionType === 'mark_won' && (
                      <Input label={`Deal value ${sym()} (optional)`} type="number" value={String(editing.dealValue || '')} onChange={e => setEditing({ ...editing, dealValue: Number(e.target.value) || 0 })} placeholder="e.g. 4999" />
                    )}
                  </>
                )}
                <Textarea label="Confirmation message (optional)" rows={2} value={editing.text} onChange={e => setEditing({ ...editing, text: e.target.value })} placeholder="e.g. Your booking is confirmed for {appointment_date} at {appointment_time} ✅" />
                <VarChips onInsert={v => setEditing({ ...editing, text: (editing.text || '') + v })} />
                {editing.actionType === 'book_appointment' && (
                  <div className="flex flex-wrap gap-1.5 -mt-2">
                    {['{appointment_date}', '{appointment_time}'].map(v => (
                      <button key={v} type="button" onClick={() => setEditing({ ...editing, text: (editing.text || '') + v })}
                        className="text-[11px] px-2 py-0.5 bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-full hover:bg-indigo-100">{v}</button>
                    ))}
                  </div>
                )}
              </>
            )}

            {editing.type === 'email' && (
              <>
                <Input label="To (leave empty to use the contact's email)" value={editing.emailTo} onChange={e => setEditing({ ...editing, emailTo: e.target.value })} placeholder="team@company.com" />
                <Input label="Subject" value={editing.emailSubject} onChange={e => setEditing({ ...editing, emailSubject: e.target.value })} placeholder="e.g. New enquiry from {full_name}" />
                <Textarea label="Email body" rows={5} value={editing.emailBody} onChange={e => setEditing({ ...editing, emailBody: e.target.value })} placeholder="Hi {first_name}, ..." />
                <VarChips onInsert={v => setEditing({ ...editing, emailBody: (editing.emailBody || '') + v })} />
                <p className="text-xs text-gray-500">Sent through your SMTP settings (Admin → Settings → Email). No WhatsApp message goes out from this card — the flow continues with &quot;then send →&quot;.</p>
              </>
            )}

            {editing.type === 'location' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Latitude" value={editing.locLat} onChange={e => setEditing({ ...editing, locLat: e.target.value })} placeholder="17.385044" />
                  <Input label="Longitude" value={editing.locLng} onChange={e => setEditing({ ...editing, locLng: e.target.value })} placeholder="78.486671" />
                </div>
                <Input label="Place name" value={editing.locName} onChange={e => setEditing({ ...editing, locName: e.target.value })} placeholder="e.g. Clinic — Kukatpally" />
                <Input label="Address" value={editing.locAddress} onChange={e => setEditing({ ...editing, locAddress: e.target.value })} placeholder="Full address shown under the map" />
                <p className="text-xs text-gray-500">Sends a WhatsApp map pin. Copy the coordinates from Google Maps (right-click the spot → the first line are the lat, long values). Supported on WhatsApp Cloud API numbers.</p>
              </>
            )}

            {editing.type === 'ai_reply' && (
              <>
                <Textarea label="AI instructions (optional)" rows={4} value={editing.aiPrompt} onChange={e => setEditing({ ...editing, aiPrompt: e.target.value })} placeholder="e.g. Answer the customer's question about our courses. Be short and friendly, and ask for their city at the end." />
                <Input label="Max words in the reply" type="number" value={String(editing.aiMaxWords || 60)} onChange={e => setEditing({ ...editing, aiMaxWords: Math.max(10, Number(e.target.value) || 60) })} />
                <p className="text-xs text-gray-500">The AI writes the reply itself using the last 10 messages of the chat and your knowledge base. Leave the instructions empty to use the AI Settings prompt. Needs an AI provider key in AI Settings.</p>
              </>
            )}

            {editing.type === 'subflow' && (
              <>
                <Select label="Flow to run" value={editing.subflowId} onChange={e => setEditing({ ...editing, subflowId: e.target.value })}
                  options={[{ value: '', label: 'Select flow' }, ...otherFlows.map(f => ({ value: f._id, label: f.name }))]} />
                <p className="text-xs text-gray-500">Runs the selected flow from its start card for this customer, then continues with &quot;then send →&quot; here. Keep sub-flows short — nesting is limited to avoid loops.</p>
              </>
            )}

            {editing.type === 'form' && (
              <>
                <Select label="Form to send" value={editing.formId} onChange={e => setEditing({ ...editing, formId: e.target.value })}
                  options={[{ value: '', label: 'Select form' }, ...forms.map(f => ({ value: f._id, label: f.name + (f.waFlow?.status === 'published' ? ' (WhatsApp form ready)' : '') }))]} />
                <Select label="How to send" value={editing.formMode || 'flow'} onChange={e => setEditing({ ...editing, formMode: e.target.value as 'flow' | 'link' })}
                  options={[{ value: 'flow', label: 'Native WhatsApp form (opens inside WhatsApp)' }, { value: 'link', label: 'Web link to the form' }]} />
                {(editing.formMode || 'flow') === 'flow' && (
                  <Input label="Button text" value={editing.formCta || ''} onChange={e => setEditing({ ...editing, formCta: e.target.value })} placeholder="Fill Form" />
                )}
                <Textarea label="Message text (optional)" rows={3} value={editing.text} onChange={e => setEditing({ ...editing, text: e.target.value })} placeholder="Please fill this short form so we can help you faster." />
                <p className="text-xs text-gray-500">Sends a form from Automation &rarr; Forms. Native mode needs that form published as a WhatsApp Flow (Forms page &rarr; Publish as WhatsApp form); if it is not published, or on Telegram/QR chats, the form&apos;s web link is sent instead.</p>
              </>
            )}

            {editing.type === 'sheets' && (
              <p className="text-xs text-gray-500">Adds this contact (name, phone, tags, stage) as a new row in the Google Sheet connected on the Integrations page. No WhatsApp message goes out from this card — the flow continues with &quot;then send →&quot;.</p>
            )}

            {editing.type === 'gcontacts' && (
              <>
                {!gwConnected && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <p className="text-xs text-amber-800">
                      Google Workspace is not connected. Add it under <strong>Integrations → Google Workspace</strong> to use this card.
                    </p>
                  </div>
                )}
                <Input label="Contact group / label (optional)" value={editing.gwLabel || ''} onChange={e => setEditing({ ...editing, gwLabel: e.target.value })} placeholder="WhatsApp Leads" />
                <Textarea label="Note saved with the contact (optional)" rows={2} value={editing.gwMessage || ''} onChange={e => setEditing({ ...editing, gwMessage: e.target.value })}
                  placeholder="Lead from WhatsApp bot flow — {full_name}" />
                <p className="text-xs text-gray-500">Saves this lead&apos;s name, phone and email in the Google Contacts of the delegated user set under Integrations → Google Workspace (the service account needs the <strong>contacts</strong> scope in domain-wide delegation). A contact with the same phone number is not added twice. No WhatsApp message goes out from this card — the flow continues with &quot;then send →&quot;.</p>
              </>
            )}

            {(editing.type === 'gmeet' || editing.type === 'gdocs' || editing.type === 'gforms') && (
              <>
                {!gwConnected && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <p className="text-xs text-amber-800">
                      Google Workspace is not connected. Add it under <strong>Integrations → Google Workspace</strong> to use this card.
                    </p>
                  </div>
                )}

                {editing.type === 'gmeet' && (
                  <>
                    <Input label="Meeting title" value={editing.gwTitle || ''} onChange={e => setEditing({ ...editing, gwTitle: e.target.value })} placeholder="Meeting with {full_name}" />
                    <Input label="Start date & time" value={editing.gwStart || ''} onChange={e => setEditing({ ...editing, gwStart: e.target.value })} placeholder="2026-09-01 14:00 (blank = 1 hour from now)" />
                    <div className="grid grid-cols-2 gap-3">
                      <Input label="Duration (min)" type="number" value={String(editing.gwDuration ?? 30)} onChange={e => setEditing({ ...editing, gwDuration: Number(e.target.value) || 30 })} placeholder="30" />
                      <Input label="Timezone (optional)" value={editing.gwTimezone || ''} onChange={e => setEditing({ ...editing, gwTimezone: e.target.value })} placeholder="Asia/Kolkata" />
                    </div>
                  </>
                )}

                {editing.type === 'gdocs' && (
                  <>
                    <Input label="Template Document ID" value={editing.gwTemplateId || ''} onChange={e => setEditing({ ...editing, gwTemplateId: e.target.value })} placeholder="1AbC...xyz (from the Doc URL)" />
                    <Input label="New document title" value={editing.gwTitle || ''} onChange={e => setEditing({ ...editing, gwTitle: e.target.value })} placeholder="Contract for {full_name}" />
                    <Textarea label="Replacements (optional)" rows={3} value={editing.gwReplacements || ''} onChange={e => setEditing({ ...editing, gwReplacements: e.target.value })}
                      placeholder={'One per line: key=value\nname={full_name}\namount=4999'} />
                  </>
                )}

                {editing.type === 'gforms' && (
                  <Input label="Form ID" value={editing.gwFormId || ''} onChange={e => setEditing({ ...editing, gwFormId: e.target.value })} placeholder="1AbC...xyz (from the Form URL)" />
                )}

                <Textarea label="Message with the link (optional)" rows={2} value={editing.gwMessage || ''} onChange={e => setEditing({ ...editing, gwMessage: e.target.value })}
                  placeholder={editing.type === 'gmeet' ? 'Aapki meeting ka link:' : editing.type === 'gdocs' ? 'Aapka document taiyar hai:' : 'Please fill out our form:'} />
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={editing.gwSendLink !== false} onChange={e => setEditing({ ...editing, gwSendLink: e.target.checked })} className="rounded" />
                  Send the link to the contact on WhatsApp
                </label>
                <p className="text-xs text-gray-500">
                  Uses the service account from Integrations → Google Workspace. Tokens like {'{full_name}'}, {'{phone_number}'} and {'{{contact.name}}'} are filled in before the {editing.type === 'gmeet' ? 'meeting is created' : editing.type === 'gdocs' ? 'document is created' : 'message is sent'}. If the link cannot be created the flow still continues with &quot;then send →&quot;.
                </p>
              </>
            )}

            {editing.type === 'webhook' && (
              <>
                <Input label="Webhook URL" value={editing.webhookUrl} onChange={e => setEditing({ ...editing, webhookUrl: e.target.value })} placeholder="https://example.com/api/webhook" />
                <Select label="HTTP Method" value={editing.webhookMethod || 'POST'} onChange={e => setEditing({ ...editing, webhookMethod: e.target.value })}
                  options={[{ value: 'POST', label: 'POST' }, { value: 'GET', label: 'GET' }, { value: 'PUT', label: 'PUT' }, { value: 'DELETE', label: 'DELETE' }]} />
                {(editing.webhookMethod || 'POST') !== 'GET' && (editing.webhookMethod || 'POST') !== 'DELETE' && (
                  <Textarea label="Request Body (JSON)" rows={4} value={editing.webhookBody} onChange={e => setEditing({ ...editing, webhookBody: e.target.value })} placeholder='{"phone": "{phone_number}", "name": "{full_name}"}' />
                )}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">Custom Headers (optional)</label>
                  {(editing.webhookHeaders || []).map((h, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input value={h.key} onChange={e => setEditing({ ...editing, webhookHeaders: editing.webhookHeaders.map((x, xi) => xi === i ? { ...x, key: e.target.value } : x) })}
                        placeholder="Header name" className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                      <input value={h.value} onChange={e => setEditing({ ...editing, webhookHeaders: editing.webhookHeaders.map((x, xi) => xi === i ? { ...x, value: e.target.value } : x) })}
                        placeholder="Value" className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                      <button onClick={() => setEditing({ ...editing, webhookHeaders: editing.webhookHeaders.filter((_, xi) => xi !== i) })}><Trash2 className="w-4 h-4 text-red-400" /></button>
                    </div>
                  ))}
                  <button onClick={() => setEditing({ ...editing, webhookHeaders: [...(editing.webhookHeaders || []), { key: '', value: '' }] })} className="text-xs text-emerald-600 font-medium">+ Add header</button>
                </div>
                <VarChips onInsert={v => setEditing({ ...editing, webhookBody: (editing.webhookBody || '') + v })} />
                <Textarea label="Confirmation message (optional)" rows={2} value={editing.text} onChange={e => setEditing({ ...editing, text: e.target.value })} placeholder="Use {webhook_response} to include the API response" />
                <p className="text-xs text-gray-500">Leave blank to run the webhook silently (no WhatsApp message sent). Use {'{webhook_response}'} to include the response body.</p>
              </>
            )}

            {editing.type === 'api_call' && (
              <>
                <Input label="API URL" value={editing.webhookUrl} onChange={e => setEditing({ ...editing, webhookUrl: e.target.value })} placeholder="https://api.example.com/v1/orders/{order_id}" />
                <Select label="HTTP Method" value={editing.webhookMethod || 'POST'} onChange={e => setEditing({ ...editing, webhookMethod: e.target.value })}
                  options={[{ value: 'POST', label: 'POST' }, { value: 'GET', label: 'GET' }, { value: 'PUT', label: 'PUT' }, { value: 'PATCH', label: 'PATCH' }, { value: 'DELETE', label: 'DELETE' }]} />
                {(editing.webhookMethod || 'POST') !== 'GET' && (editing.webhookMethod || 'POST') !== 'DELETE' && (
                  <Textarea label="Request Body (JSON)" rows={4} value={editing.webhookBody} onChange={e => setEditing({ ...editing, webhookBody: e.target.value })} placeholder='{"phone": "{phone_number}", "name": "{full_name}"}' />
                )}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">Headers (optional)</label>
                  {(editing.webhookHeaders || []).map((h, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input value={h.key} onChange={e => setEditing({ ...editing, webhookHeaders: editing.webhookHeaders.map((x, xi) => xi === i ? { ...x, key: e.target.value } : x) })}
                        placeholder="Header name (e.g. Authorization)" className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                      <input value={h.value} onChange={e => setEditing({ ...editing, webhookHeaders: editing.webhookHeaders.map((x, xi) => xi === i ? { ...x, value: e.target.value } : x) })}
                        placeholder="Value" className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                      <button onClick={() => setEditing({ ...editing, webhookHeaders: editing.webhookHeaders.filter((_, xi) => xi !== i) })}><Trash2 className="w-4 h-4 text-red-400" /></button>
                    </div>
                  ))}
                  <button onClick={() => setEditing({ ...editing, webhookHeaders: [...(editing.webhookHeaders || []), { key: '', value: '' }] })} className="text-xs text-emerald-600 font-medium">+ Add header</button>
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">Save response values as variables</label>
                  {(editing.apiSaveVars || []).map((m, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input value={m.path} onChange={e => setEditing({ ...editing, apiSaveVars: (editing.apiSaveVars || []).map((x, xi) => xi === i ? { ...x, path: e.target.value } : x) })}
                        placeholder="Response path (e.g. data.order.status)" className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg font-mono" />
                      <input value={m.varName} onChange={e => setEditing({ ...editing, apiSaveVars: (editing.apiSaveVars || []).map((x, xi) => xi === i ? { ...x, varName: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') } : x) })}
                        placeholder="Variable name" className="w-40 text-sm px-3 py-1.5 border border-gray-200 rounded-lg font-mono" />
                      <button onClick={() => setEditing({ ...editing, apiSaveVars: (editing.apiSaveVars || []).filter((_, xi) => xi !== i) })}><Trash2 className="w-4 h-4 text-red-400" /></button>
                    </div>
                  ))}
                  <button onClick={() => setEditing({ ...editing, apiSaveVars: [...(editing.apiSaveVars || []), { path: '', varName: '' }] })} className="text-xs text-emerald-600 font-medium">+ Add variable</button>
                  <p className="text-xs text-gray-500">Leave the path blank to save the whole response. Saved variables can be used as <span className="font-mono">{'{variable_name}'}</span> in later cards and conditions.</p>
                </div>
                <VarChips onInsert={v => setEditing({ ...editing, webhookBody: (editing.webhookBody || '') + v })} />
                <Textarea label="Message after the call (optional)" rows={2} value={editing.text} onChange={e => setEditing({ ...editing, text: e.target.value })} placeholder="Your order status: {order_status}" />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-emerald-700 mb-1">✔ Success → send</label>
                    <MultiNextPicker excludeId={editing.id} value={editing.nextTrue || ''} onChange={v => setEditing({ ...editing, nextTrue: v })} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-red-600 mb-1">✖ Failed → send</label>
                    <MultiNextPicker excludeId={editing.id} value={editing.nextFalse || ''} onChange={v => setEditing({ ...editing, nextFalse: v })} />
                  </div>
                </div>
                <p className="text-xs text-gray-500">The API is called with a 15 second timeout. Any error or non-2xx status takes the Failed branch. If both branches are empty the flow continues with &quot;then send →&quot;. Use <span className="font-mono">{'{api_response}'}</span> in the message to include the raw response.</p>
              </>
            )}

            {editing.type === 'wait_input' && (
              <>
                <Input label="Save answer as variable (optional)" value={editing.answerVar} onChange={e => setEditing({ ...editing, answerVar: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })} placeholder="e.g. city" />
                <Textarea label="Message before waiting (optional)" rows={2} value={editing.text} onChange={e => setEditing({ ...editing, text: e.target.value })} placeholder="Leave blank to wait silently" />
                <Input label="No-reply timeout (hours, 0 = 24 hours)" type="number" value={String(editing.waitTimeoutHours || '')} onChange={e => setEditing({ ...editing, waitTimeoutHours: Math.max(0, Number(e.target.value) || 0) })} placeholder="e.g. 24" />
                <Select label="If no reply within timeout, go to →" value={editing.nextTimeout || ''} onChange={e => setEditing({ ...editing, nextTimeout: e.target.value })}
                  options={[{ value: '', label: 'Nothing (stop here)' }, ...nodes.filter(n => n.id !== editing.id).map(n => ({ value: n.id, label: n.name || n.type }))]} />
                <p className="text-xs text-gray-500">The flow pauses here until the customer sends their next message — no question is asked unless you fill the message above. The reply is available as <span className="font-mono">{'{last_reply}'}</span>{editing.answerVar ? <> and <span className="font-mono">{'{' + editing.answerVar + '}'}</span></> : null} in the next cards.</p>
              </>
            )}

            {editing.type === 'question' && (
              <>
                <Textarea label="Question Text" rows={3} value={editing.text} onChange={e => setEditing({ ...editing, text: e.target.value })} placeholder="e.g. Aapki location kya hai?" />
                <VarChips onInsert={v => setEditing({ ...editing, text: (editing.text || '') + v })} />
                <Input label="Save answer as variable (optional)" value={editing.answerVar} onChange={e => setEditing({ ...editing, answerVar: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })} placeholder="e.g. location" />
                <p className="text-xs text-gray-500">The flow pauses here and waits for the customer&apos;s typed reply (no buttons). The answer is saved to the contact{editing.answerVar ? <> as <span className="font-mono">{'{' + editing.answerVar + '}'}</span>, usable in later messages</> : null}, then the flow continues with &quot;then send →&quot;. You can also use <span className="font-mono">{'{last_reply}'}</span> in the next message.</p>
                <Input label="No-reply timeout (hours, 0 = wait indefinitely)" type="number" value={String(editing.waitTimeoutHours || '')} onChange={e => setEditing({ ...editing, waitTimeoutHours: Math.max(0, Number(e.target.value) || 0) })} placeholder="e.g. 24" />
                <Select label="If no reply within timeout, go to →" value={editing.nextTimeout || ''} onChange={e => setEditing({ ...editing, nextTimeout: e.target.value })}
                  options={[{ value: '', label: '— stop (no follow-up) —' }, ...nodes.filter(n => n.id !== editing.id).map(n => ({ value: n.id, label: n.name || (n.text || '').slice(0, 30) || n.type }))]} />
                <p className="text-xs text-gray-500">If the customer doesn&apos;t reply within the timeout, the flow jumps to the chosen card (used for follow-up / bump-up reminders). Set 0 hours to never time out.</p>
              </>
            )}

            {editing.type === 'delay' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <Input label="Wait" type="number" value={String(editing.delaySeconds || '')} onChange={e => setEditing({ ...editing, delaySeconds: Math.max(0, Number(e.target.value) || 0) })} placeholder="30" />
                  <Select label="Unit" value={editing.delayUnit || 'seconds'} onChange={e => setEditing({ ...editing, delayUnit: e.target.value })}
                    options={[{ value: 'seconds', label: 'Seconds' }, { value: 'minutes', label: 'Minutes' }, { value: 'hours', label: 'Hours' }, { value: 'days', label: 'Days' }]} />
                </div>
                <p className="text-xs text-gray-500">The flow waits this long before sending the next card. Delays over 1 hour are saved and resumed reliably even across restarts (used for day-wise bump-up reminders).</p>
              </>
            )}

            {editing.type === 'condition' && (
              <>
                <Select label="Check what?" value={editing.condField || 'reply'} onChange={e => setEditing({ ...editing, condField: e.target.value })}
                  options={[
                    { value: 'reply', label: "Customer's last reply text" },
                    { value: 'variable', label: 'A saved variable (from a Question card)' },
                    { value: 'tag', label: 'Contact has a tag' },
                    { value: 'stage', label: 'Contact is in a CRM stage' },
                    { value: 'field', label: 'A contact field (name / email / phone / custom)' },
                  ]} />
                {editing.condField === 'field' && (
                  <Input label="Field name" value={editing.fieldName} onChange={e => setEditing({ ...editing, fieldName: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })} placeholder="name, email, phone or any custom field" />
                )}
                {editing.condField === 'stage' && (
                  <Select label="Stage" value={editing.condValue} onChange={e => setEditing({ ...editing, condValue: e.target.value })}
                    options={[{ value: '', label: 'Select stage' }, ...stages.map(s => ({ value: s._id, label: s.name }))]} />
                )}
                {editing.condField === 'variable' && (
                  <Input label="Variable name" value={editing.condVarName} onChange={e => setEditing({ ...editing, condVarName: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })} placeholder="e.g. location" />
                )}
                {editing.condField !== 'tag' && editing.condField !== 'stage' && (
                  <Select label="Match type" value={editing.condOp || 'contains'} onChange={e => setEditing({ ...editing, condOp: e.target.value })}
                    options={[
                      { value: 'contains', label: 'Contains' },
                      { value: 'equals', label: 'Equals exactly' },
                      { value: 'exists', label: 'Is not empty (any value)' },
                    ]} />
                )}
                {editing.condField !== 'stage' && (editing.condField === 'tag' || editing.condOp !== 'exists') && (
                  editing.condField === 'tag'
                    ? <Select label="Tag" value={editing.condValue} onChange={e => setEditing({ ...editing, condValue: e.target.value })}
                        options={[{ value: '', label: 'Select tag' }, ...tags.map(t => ({ value: t.name, label: t.name }))]} />
                    : <Input label="Value to check" value={editing.condValue} onChange={e => setEditing({ ...editing, condValue: e.target.value })} placeholder="e.g. yes" />
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-emerald-700 mb-1">✔ If Yes / True → send</label>
                    <MultiNextPicker excludeId={editing.id} value={editing.nextTrue || ''} onChange={v => setEditing({ ...editing, nextTrue: v })} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-red-600 mb-1">✖ If No / False → send</label>
                    <MultiNextPicker excludeId={editing.id} value={editing.nextFalse || ''} onChange={v => setEditing({ ...editing, nextFalse: v })} />
                  </div>
                </div>
              </>
            )}

            {editing.type === 'set_variable' && (
              <>
                <Input label="Variable name" value={editing.varName} onChange={e => setEditing({ ...editing, varName: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })} placeholder="e.g. city" />
                <Input label="Value" value={editing.varValue} onChange={e => setEditing({ ...editing, varValue: e.target.value })} placeholder="e.g. {last_reply}" />
                <VarChips onInsert={v => setEditing({ ...editing, varValue: (editing.varValue || '') + v })} />
                <p className="text-xs text-gray-500">Saved on the contact as a custom field, so it can be used later as <span className="font-mono">{'{city}'}</span> or checked in a Condition card.</p>
              </>
            )}

            {editing.type === 'wait_until' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Date" type="date" value={editing.waitDate} onChange={e => setEditing({ ...editing, waitDate: e.target.value })} />
                  <Input label="Time (IST)" type="time" value={editing.waitTime || '10:00'} onChange={e => setEditing({ ...editing, waitTime: e.target.value })} />
                </div>
                <p className="text-xs text-gray-500">The flow pauses and continues at this exact date & time. Outside the 24-hour window only an approved template card can be delivered.</p>
              </>
            )}

            {editing.type === 'biz_hours' && (
              <>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={!!editing.waitForOpen} onChange={e => setEditing({ ...editing, waitForOpen: e.target.checked })} />
                  Outside business hours, wait until we open (instead of taking the No branch)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-emerald-700 mb-1">✔ Open now → send</label>
                    <MultiNextPicker excludeId={editing.id} value={editing.nextTrue || ''} onChange={v => setEditing({ ...editing, nextTrue: v })} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-red-600 mb-1">✖ Closed now → send</label>
                    <MultiNextPicker excludeId={editing.id} value={editing.nextFalse || ''} onChange={v => setEditing({ ...editing, nextFalse: v })} />
                  </div>
                </div>
                <p className="text-xs text-gray-500">Uses the working hours set in Automation → Out of Office (IST).</p>
              </>
            )}

            {editing.type === 'goto' && (
              <>
                <Select label="Jump to card" value={editing.gotoNode} onChange={e => setEditing({ ...editing, gotoNode: e.target.value })}
                  options={[{ value: '', label: 'Select card' }, ...nodes.filter(n => n.id !== editing.id).map(n => ({ value: n.id, label: n.name || n.type }))]} />
                <p className="text-xs text-gray-500">Continues the flow from the selected card — useful to loop back to a menu.</p>
              </>
            )}

            {editing.type === 'ab_split' && (
              <>
                <Input label="% of customers on branch A" type="number" value={String(editing.splitPercent ?? 50)} onChange={e => setEditing({ ...editing, splitPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-emerald-700 mb-1">A → send</label>
                    <MultiNextPicker excludeId={editing.id} value={editing.nextTrue || ''} onChange={v => setEditing({ ...editing, nextTrue: v })} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-indigo-600 mb-1">B → send</label>
                    <MultiNextPicker excludeId={editing.id} value={editing.nextFalse || ''} onChange={v => setEditing({ ...editing, nextFalse: v })} />
                  </div>
                </div>
              </>
            )}

            {editing.type === 'end' && (
              <p className="text-xs text-gray-500">Stops this flow for the customer and clears any pending wait, so no further card is sent.</p>
            )}

            {editing.type === 'preset' && (
              <>
                <Select label="Preset message (saved reply)" value={editing.presetId}
                  onChange={e => setEditing({ ...editing, presetId: e.target.value })}
                  options={[{ value: '', label: presets.length ? 'Select preset message' : 'No preset saved yet' }, ...presets.map(p => ({ value: p._id, label: p.name }))]} />
                <p className="text-xs text-gray-500 -mt-1">Sends a preset saved in Chat &rarr; Preset messages (text, media, buttons, list or carousel) &mdash; free inside the 24-hour window, no template charge.</p>
              </>
            )}

            {editing.type === 'template' && (
              <Select label="WhatsApp Template (paid)" value={editing.templateName}
                onChange={e => {
                  const t = templates.find(x => x.name === e.target.value);
                  setEditing({ ...editing, templateName: e.target.value, templateLanguage: t?.language || 'en' });
                }}
                options={[{ value: '', label: 'Select approved template' }, ...templates.map(t => ({ value: t.name, label: t.name }))]} />
            )}

            {editing.type === 'template' && editing.templateName && templateVarCount(editing.templateName) > 0 && (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">Template variables</label>
                <p className="text-xs text-gray-500 -mt-1">Value for each {'{{n}}'}. Use tokens: {'{name}'}, {'{phone}'}, or any Google Sheet / webhook column in lowercase with _ (e.g. &quot;Fee Amount&quot; &rarr; {'{fee_amount}'}). Blank = filled from contact fields by the template&apos;s variable name.</p>
                {Array.from({ length: templateVarCount(editing.templateName) }, (_, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-xs font-mono text-gray-500 w-12">{`{{${i + 1}}}`}</span>
                    <input value={editing.templateVars?.[i] || ''} placeholder={i === 0 ? '{student_name}' : i === 1 ? '{fee_amount}' : i === 2 ? '{due_date}' : '{status}'}
                      onChange={e => {
                        const vars = Array.from({ length: templateVarCount(editing.templateName) }, (_, k) => editing.templateVars?.[k] || '');
                        vars[i] = e.target.value;
                        setEditing({ ...editing, templateVars: vars });
                      }}
                      className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg font-mono" />
                  </div>
                ))}
              </div>
            )}

            {editing.type === 'template' && (
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">Template Button Branches (optional)</label>
                <p className="text-xs text-gray-500 -mt-1">Type the template&apos;s button text exactly, and pick which reply to send when the customer taps it.</p>
                {editing.buttons.map((b, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input value={b.title} onChange={e => setEditing({ ...editing, buttons: editing.buttons.map((x, xi) => xi === i ? { ...x, title: e.target.value } : x) })}
                      placeholder={`Template button ${i + 1} text`} maxLength={25}
                      className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                    <span className="text-xs text-gray-400">→</span>
                    <MultiNextPicker className="w-44" excludeId={editing.id} value={b.next}
                      onChange={v => setEditing({ ...editing, buttons: editing.buttons.map((x, xi) => xi === i ? { ...x, next: v } : x) })} />
                    {editing.buttons.length > 1 && <button onClick={() => setEditing({ ...editing, buttons: editing.buttons.filter((_, xi) => xi !== i) })}><Trash2 className="w-4 h-4 text-red-400" /></button>}
                  </div>
                ))}
                {editing.buttons.length < 3 && <button onClick={() => setEditing({ ...editing, buttons: [...editing.buttons, { title: '', next: '' }] })} className="text-xs text-emerald-600 font-medium">+ Add button branch</button>}
              </div>
            )}

            {editing.type === 'interactive' && (
              <>
                <Textarea label="Body Text" rows={3} value={editing.text} onChange={e => setEditing({ ...editing, text: e.target.value })} placeholder="Main message text" />
                <VarChips onInsert={v => setEditing({ ...editing, text: (editing.text || '') + v })} />
                <div className="grid grid-cols-2 gap-3">
                  <Select label="Header Type (optional)" value={editing.headerType || 'none'} onChange={e => setEditing({ ...editing, headerType: e.target.value })}
                    options={[{ value: 'none', label: 'None' }, { value: 'text', label: 'Text' }, { value: 'image', label: 'Image' }, { value: 'video', label: 'Video' }, { value: 'document', label: 'Document' }]} />
                  <Input label="Footer (optional)" value={editing.footer} onChange={e => setEditing({ ...editing, footer: e.target.value })} />
                </div>
                {editing.headerType === 'text' && (
                  <Input label="Header Text" value={editing.header} onChange={e => setEditing({ ...editing, header: e.target.value })} maxLength={60} />
                )}
                {['image', 'video', 'document'].includes(editing.headerType) && (
                  <div className="flex items-end gap-2">
                    <div className="flex-1"><Input label={`Header ${editing.headerType} URL`} value={editing.headerMediaUrl} onChange={e => setEditing({ ...editing, headerMediaUrl: e.target.value })} placeholder="https://..." /></div>
                    <input ref={headerFileRef} type="file" className="hidden" onChange={e => handleUpload(e, 'headerMediaUrl')} />
                    <Button variant="outline" onClick={() => headerFileRef.current?.click()} loading={uploading} icon={<Upload className="w-4 h-4" />}>Upload</Button>
                  </div>
                )}
                <div className="flex items-center gap-4 text-sm flex-wrap">
                  <label className="flex items-center gap-1.5"><input type="radio" checked={editing.mode === 'buttons'} onChange={() => setEditing({ ...editing, mode: 'buttons' })} /> Reply Buttons (max 3)</label>
                  <label className="flex items-center gap-1.5"><input type="radio" checked={editing.mode === 'list'} onChange={() => setEditing({ ...editing, mode: 'list' })} /> List Message (max 10)</label>
                  <label className="flex items-center gap-1.5"><input type="radio" checked={editing.mode === 'cta'} onChange={() => setEditing({ ...editing, mode: 'cta' })} /> CTA URL Button</label>
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">{editing.mode === 'cta' ? 'URL Buttons' : 'URL Buttons (optional, sent with menu)'}</label>
                  {editing.ctas.map((c, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input value={c.text} onChange={e => setEditing({ ...editing, ctas: editing.ctas.map((x, xi) => xi === i ? { ...x, text: e.target.value } : x) })}
                        placeholder="Button text" maxLength={20} className="w-44 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                      <input value={c.url} onChange={e => setEditing({ ...editing, ctas: editing.ctas.map((x, xi) => xi === i ? { ...x, url: e.target.value } : x) })}
                        placeholder="https://..." className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                      <button onClick={() => setEditing({ ...editing, ctas: editing.ctas.filter((_, xi) => xi !== i) })}><Trash2 className="w-4 h-4 text-red-400" /></button>
                    </div>
                  ))}
                  <button onClick={() => setEditing({ ...editing, ctas: [...editing.ctas, { text: '', url: '' }] })} className="text-xs text-emerald-600 font-medium">+ Add URL button</button>
                  {editing.mode !== 'cta' && editing.ctas.length > 0 && <p className="text-xs text-gray-500">Each URL goes out as its own URL-button message right after the menu (WhatsApp allows only one URL button per message).</p>}
                </div>
                {editing.mode === 'buttons' && (
                  <div className="space-y-2">
                    {editing.buttons.map((b, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input value={b.title} onChange={e => setEditing({ ...editing, buttons: editing.buttons.map((x, xi) => xi === i ? { ...x, title: e.target.value } : x) })}
                          placeholder={`Button ${i + 1} text (max 20 chars)`} maxLength={20}
                          className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                        <span className="text-xs text-gray-400">→</span>
                        <MultiNextPicker className="w-44" excludeId={editing.id} value={b.next}
                          onChange={v => setEditing({ ...editing, buttons: editing.buttons.map((x, xi) => xi === i ? { ...x, next: v } : x) })} />
                        {editing.buttons.length > 1 && <button onClick={() => setEditing({ ...editing, buttons: editing.buttons.filter((_, xi) => xi !== i) })}><Trash2 className="w-4 h-4 text-red-400" /></button>}
                      </div>
                    ))}
                    {editing.buttons.length < 3 && <button onClick={() => setEditing({ ...editing, buttons: [...editing.buttons, { title: '', next: '' }] })} className="text-xs text-emerald-600 font-medium">+ Add button</button>}
                  </div>
                )}
                {editing.mode === 'list' && (
                  <div className="space-y-2">
                    <Input label="List button text" value={editing.listButtonText} onChange={e => setEditing({ ...editing, listButtonText: e.target.value })} placeholder="Choose" />
                    {editing.rows.map((r, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input value={r.title} onChange={e => setEditing({ ...editing, rows: editing.rows.map((x, xi) => xi === i ? { ...x, title: e.target.value } : x) })}
                          placeholder={`Item ${i + 1} title`} maxLength={24} className="w-36 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                        <input value={r.description} onChange={e => setEditing({ ...editing, rows: editing.rows.map((x, xi) => xi === i ? { ...x, description: e.target.value } : x) })}
                          placeholder="Description (optional)" maxLength={72} className="flex-1 text-sm px-3 py-1.5 border border-gray-200 rounded-lg" />
                        <span className="text-xs text-gray-400">→</span>
                        <MultiNextPicker className="w-40" excludeId={editing.id} value={r.next}
                          onChange={v => setEditing({ ...editing, rows: editing.rows.map((x, xi) => xi === i ? { ...x, next: v } : x) })} />
                        {editing.rows.length > 1 && <button onClick={() => setEditing({ ...editing, rows: editing.rows.filter((_, xi) => xi !== i) })}><Trash2 className="w-4 h-4 text-red-400" /></button>}
                      </div>
                    ))}
                    {editing.rows.length < 10 && <button onClick={() => setEditing({ ...editing, rows: [...editing.rows, { title: '', description: '', next: '' }] })} className="text-xs text-emerald-600 font-medium">+ Add list item</button>}
                  </div>
                )}
              </>
            )}

            {editing.type !== 'condition' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{editing.type === 'question' ? 'After the customer answers, send (optional — multiple allowed)' : editing.type === 'delay' ? 'After the delay, send (optional — multiple allowed)' : 'After sending, also send (optional — multiple allowed)'}</label>
                <MultiNextPicker excludeId={editing.id} value={editing.next} onChange={v => setEditing({ ...editing, next: v })} />
              </div>
            )}

            <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
              {nodes.some(n => n.id === editing.id) && (
                <>
                  <button type="button" title="Duplicate this step" onClick={() => { const e2 = editing; setEditing(null); duplicateNode(e2); }}
                    className="p-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"><Copy className="w-4 h-4" /></button>
                  <button type="button" title="Delete this step" onClick={() => { const nid = editing.id; setEditing(null); deleteNode(nid); }}
                    className="p-2 rounded-lg border border-gray-200 text-red-500 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                </>
              )}
              <div className="ml-auto flex gap-2">
                <Button variant="secondary" onClick={requestCloseModal}>Cancel</Button>
                <Button onClick={saveNode}>Save Configuration</Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {leavePrompt && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/40" onClick={() => setLeavePrompt(null)}>
          <div className="bg-white rounded-2xl shadow-xl p-6 w-[380px] max-w-[92vw]" onClick={e => e.stopPropagation()}>
            <h3 className="text-base font-semibold text-gray-900">Unsaved changes</h3>
            <p className="text-sm text-gray-500 mt-1">Your changes have not been saved. What would you like to do?</p>
            <div className="flex flex-col gap-2 mt-4">
              <Button onClick={async () => {
                if (leavePrompt === 'modal') { setLeavePrompt(null); saveNode(); }
                else { setLeavePrompt(null); await handleSave(); router.push('/client/bot-flows'); }
              }}>Save{leavePrompt === 'page' ? ' & Exit' : ''}</Button>
              <Button variant="secondary" onClick={() => {
                setLeavePrompt(null);
                if (leavePrompt === 'modal') setEditing(null);
                else { setDirty(false); router.push('/client/bot-flows'); }
              }}>Discard changes{leavePrompt === 'page' ? ' & Exit' : ''}</Button>
              <Button variant="secondary" onClick={() => setLeavePrompt(null)}>Cancel — stay here</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
