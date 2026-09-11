const mongoose = require('mongoose');

const botFlowNodeSchema = new mongoose.Schema({
  id: { type: String, required: true },
  name: { type: String, default: '' },
  type: { type: String, default: 'text' },
  
  // Forms & Flows
  formId: { type: String, default: '' },
  formMode: { type: String, default: 'flow' },
  formCta: { type: String, default: 'Fill Form' },
  
  // Google Workspace & External Services
  gwTitle: { type: String, default: '' },
  gwStart: { type: String, default: '' },
  gwDuration: { type: Number, default: 30 },
  gwTimezone: { type: String, default: '' },
  gwTemplateId: { type: String, default: '' },
  gwReplacements: { type: String, default: '' },
  gwFormId: { type: String, default: '' },
  gwMessage: { type: String, default: '' },
  gwSendLink: { type: Boolean, default: true },
  gwLabel: { type: String, default: '' },
  
  // Variables & Logic
  varName: { type: String, default: '' },
  varValue: { type: String, default: '' },
  waitDate: { type: String, default: '' },
  waitTime: { type: String, default: '' },
  waitForOpen: { type: Boolean, default: false },
  gotoNode: { type: String, default: '' },
  splitPercent: { type: Number, default: 50 },
  
  // Actions & CRM
  actionType: { type: String, default: 'book_appointment' },
  actionTeam: { type: String, default: '' },
  actionTag: { type: String, default: '' },
  actionAgent: { type: String, default: '' },
  convStatus: { type: String, default: '' },
  followupText: { type: String, default: '' },
  followupInHours: { type: Number, default: 0 },
  priority: { type: String, default: '' },
  closeReason: { type: String, default: '' },
  dealValue: { type: Number, default: 0 },
  fieldName: { type: String, default: '' },
  fieldValue: { type: String, default: '' },
  campaignId: { type: String, default: '' },
  stageId: { type: String, default: '' },
  noteText: { type: String, default: '' },
  
  // Email & Location & AI
  emailTo: { type: String, default: '' },
  emailSubject: { type: String, default: '' },
  emailBody: { type: String, default: '' },
  locLat: { type: String, default: '' },
  locLng: { type: String, default: '' },
  locName: { type: String, default: '' },
  locAddress: { type: String, default: '' },
  subflowId: { type: String, default: '' },
  aiPrompt: { type: String, default: '' },
  aiMaxWords: { type: Number, default: 100 },
  
  // Appointments & Payments
  apptTitle: { type: String, default: '' },
  apptDaysAhead: { type: Number, default: 1 },
  apptDate: { type: String, default: '' },
  apptTime: { type: String, default: '10:00' },
  apptDuration: { type: Number, default: 30 },
  apptDayEnd: { type: String, default: '18:00' },
  apptMode: { type: String, default: 'auto' },
  payAmount: { type: Number, default: 0 },
  payDesc: { type: String, default: '' },
  payMethod: { type: String, default: 'razorpay' },
  payUpiId: { type: String, default: '' },
  productIds: [{ type: String }],
  
  // Standard Messages
  text: { type: String, default: '' },
  mediaType: { type: String, default: 'image' },
  mediaUrl: { type: String, default: '' },
  caption: { type: String, default: '' },
  header: { type: String, default: '' },
  headerType: { type: String, default: 'none' },
  headerMediaUrl: { type: String, default: '' },
  footer: { type: String, default: '' },
  mode: { type: String, default: 'buttons' },
  ctaText: { type: String, default: '' },
  ctaUrl: { type: String, default: '' },
  ctas: [{ text: { type: String, default: '' }, url: { type: String, default: '' } }],
  buttons: [{ title: { type: String, default: '' }, next: { type: String, default: '' } }],
  listButtonText: { type: String, default: '' },
  rows: [{ title: { type: String, default: '' }, description: { type: String, default: '' }, next: { type: String, default: '' } }],
  templateName: { type: String, default: '' },
  templateLanguage: { type: String, default: 'en' },
  presetId: { type: String, default: '' },
  
  // Conditions & Questions & Delays
  answerVar: { type: String, default: '' },
  waitTimeoutHours: { type: Number, default: 0 },
  nextTimeout: { type: String, default: '' },
  delaySeconds: { type: Number, default: 0 },
  delayUnit: { type: String, default: 'seconds' },
  condField: { type: String, default: 'reply' },
  condVarName: { type: String, default: '' },
  condOp: { type: String, default: 'contains' },
  condValue: { type: String, default: '' },
  nextTrue: { type: String, default: '' },
  nextFalse: { type: String, default: '' },
  
  // Webhooks & API Calls
  webhookUrl: { type: String, default: '' },
  webhookMethod: { type: String, default: 'POST' },
  webhookHeaders: [{ key: { type: String, default: '' }, value: { type: String, default: '' } }],
  webhookBody: { type: String, default: '' },
  apiSaveVars: [{ path: { type: String, default: '' }, varName: { type: String, default: '' } }],
  
  next: { type: String, default: '' },
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
}, { _id: false, strict: false });

const botFlowSchema = new mongoose.Schema({
  workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
  name: { type: String, required: true },
  triggerKeywords: [{ type: String }],
  matchType: { type: String, default: 'exact' },
  eventTrigger: { type: String, default: '' },
  isActive: { type: Boolean, default: false },
  runs: { type: Number, default: 0 },
  nodeHits: { type: Map, of: Number, default: {} },
  startNode: { type: String, default: '' },
  startX: { type: Number, default: 40 },
  startY: { type: Number, default: 60 },
  nodes: [botFlowNodeSchema],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, strict: false });

botFlowSchema.index({ workspace: 1, isActive: 1 });

module.exports = mongoose.model('BotFlow', botFlowSchema);
