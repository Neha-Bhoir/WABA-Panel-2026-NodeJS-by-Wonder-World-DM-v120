'use client';
import React, { useState } from 'react';
import Button from '@/components/ui/Button';
import api from '@/lib/api';
import toast from 'react-hot-toast';

export type DiagCheck = { key: string; label: string; ok: boolean; detail: string; fix?: string };
export type Diagnosis = { ok: boolean; summary: string; checks: DiagCheck[] };

export function DiagnosisList({ diag }: { diag: Diagnosis }) {
  return (
    <div className="space-y-2">
      <p className={`text-sm font-medium ${diag.ok ? 'text-green-700' : 'text-red-700'}`}>{diag.summary}</p>
      <ul className="space-y-1.5">
        {diag.checks.map((c) => (
          <li key={c.key} className={`text-xs rounded-md px-2.5 py-1.5 ${c.ok ? 'bg-green-50 text-gray-700' : 'bg-red-50 text-gray-800'}`}>
            <div className="flex gap-2">
              <span>{c.ok ? '✅' : '❌'}</span>
              <span><b>{c.label}</b>{c.detail ? ` — ${c.detail}` : ''}</span>
            </div>
            {!c.ok && c.fix && <p className="mt-1 ml-6 text-red-800"><b>How to fix:</b> {c.fix}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

type Channel = 'whatsapp' | 'telegram' | 'email' | 'waqr' | 'tgpersonal';

export default function ChannelDiagnose({ channel, extra }: { channel: Channel; extra?: React.ReactNode }) {
  const [diag, setDiag] = useState<Diagnosis | null>(null);
  const [busy, setBusy] = useState(false);
  const errMsg = (err: unknown) => (err as { response?: { data?: { message?: string } } }).response?.data?.message;
  const run = async () => {
    setBusy(true);
    try {
      const r = await api.get(`/channel-diagnose/${channel}`);
      setDiag(r.data.data);
    } catch (err) {
      toast.error(errMsg(err) || 'Diagnose failed');
    }
    setBusy(false);
  };
  const fixWebhook = async () => {
    setBusy(true);
    try {
      await api.post('/channel-diagnose/whatsapp/fix-webhook', {});
      toast.success('Webhook subscription refreshed');
      const r = await api.get('/channel-diagnose/whatsapp');
      setDiag(r.data.data);
    } catch (err) {
      toast.error(errMsg(err) || 'Fix failed');
    }
    setBusy(false);
  };
  return (
    <div className="border-t border-gray-100 pt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" loading={busy} onClick={run}>Check connection</Button>
        {channel === 'whatsapp' && <Button size="sm" variant="outline" loading={busy} onClick={fixWebhook}>Fix webhook</Button>}
        {extra}
        <span className="text-[11px] text-gray-400">Run after saving — verifies every setting and shows the exact fix for any error.</span>
      </div>
      {diag && <DiagnosisList diag={diag} />}
    </div>
  );
}
