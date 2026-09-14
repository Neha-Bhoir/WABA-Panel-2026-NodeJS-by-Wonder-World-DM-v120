'use client';

import { useEffect, useState } from 'react';
import { planAllowanceApi } from '@/lib/api';
import useKkhsTheme from '@/lib/useKkhsTheme';

const LABELS: Record<string, string> = {
  whatsappNumbers: 'WhatsApp numbers',
  agents: 'Agents',
  botFlows: 'Bot flows',
  messageBots: 'Keyword bots',
  templateBots: 'Template bots',
  whatsappForms: 'Forms',
  kanbanFunnels: 'Pipelines',
  aiCallingAgents: 'AI calling agents',
};

type Allowance = { allowed: Record<string, unknown[] | null>; limits: Record<string, number | null> };

export default function KkhsUsageGrid() {
  const kkhs = useKkhsTheme();
  const [data, setData] = useState<Allowance | null>(null);

  useEffect(() => {
    if (!kkhs) return;
    planAllowanceApi.get().then(r => setData(r.data?.data || null)).catch(() => setData(null));
  }, [kkhs]);

  if (!kkhs || !data) return null;

  return (
    <div className="kd-panel">
      <div className="kd-hl"><span className="kd-t">Plan usage</span><span className="kd-s" style={{ marginLeft: 8 }}>Items your current plan allows</span></div>
      <div className="ku-grid">
        {Object.keys(LABELS).map(k => {
          const used = Array.isArray(data.allowed[k]) ? (data.allowed[k] as unknown[]).length : null;
          const limit = data.limits[k];
          const pct = limit && used !== null ? Math.min(100, Math.round((used / limit) * 100)) : 0;
          return (
            <div key={k} className="ku-item" data-full={limit !== null && used !== null && used >= limit ? '1' : '0'}>
              <span>{LABELS[k]}</span>
              <b>{used ?? '—'} <small>/ {limit === null ? 'Unlimited' : limit}</small></b>
              <i><i style={{ width: `${limit === null ? 6 : pct}%` }} /></i>
            </div>
          );
        })}
      </div>
    </div>
  );
}
