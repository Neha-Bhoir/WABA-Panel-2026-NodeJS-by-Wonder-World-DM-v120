'use client';
import { useEffect, useState } from 'react';
import { planAllowanceApi } from '@/lib/api';

export type AllowanceKey =
  | 'botFlows'
  | 'messageBots'
  | 'templateBots'
  | 'whatsappForms'
  | 'kanbanFunnels'
  | 'aiCallingAgents'
  | 'agents'
  | 'whatsappNumbers';

type Allowance = { allowed: Record<string, string[] | null>; limits: Record<string, number | null> };

// Items beyond the plan's limit are kept but cannot be used. `isAllowed` tells
// the UI which ones to badge; enforcement itself is server-side.
export function usePlanAllowance(key: AllowanceKey) {
  const [data, setData] = useState<Allowance | null>(null);

  useEffect(() => {
    planAllowanceApi.get().then((r) => setData(r.data.data)).catch(() => {});
  }, []);

  const ids = data ? data.allowed[key] : null;
  return {
    limit: data ? data.limits[key] : null,
    loaded: !!data,
    isAllowed: (id: string) => !data || ids === null || (ids || []).includes(String(id)),
  };
}
