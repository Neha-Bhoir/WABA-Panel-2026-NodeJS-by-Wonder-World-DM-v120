'use client';
import { useEffect, useState } from 'react';
import { paymentApi } from './api';

interface CurrencyInfo { code: string; symbol: string }

const CACHE_KEY = 'wp_base_currency';
const listeners = new Set<() => void>();
let base: CurrencyInfo = { code: '', symbol: '' };
let all: CurrencyInfo[] = [];
let started = false;

const apply = (next: CurrencyInfo, list?: CurrencyInfo[]) => {
  if (list) all = list;
  if (next.code === base.code && next.symbol === base.symbol) return;
  base = next;
  listeners.forEach((l) => l());
};

const load = () => {
  if (started) return;
  started = true;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (raw) {
      const cached = JSON.parse(raw) as { base?: CurrencyInfo; all?: CurrencyInfo[] };
      if (cached.base?.code) apply(cached.base, cached.all || []);
    }
  } catch { /* cached value is optional */ }
  paymentApi.getCurrencies().then((r) => {
    const data = r.data?.data as { currencies?: { code?: string; symbol?: string }[]; baseCurrency?: string } | undefined;
    const list = (data?.currencies || []).map((c) => ({ code: String(c.code || '').toUpperCase(), symbol: c.symbol || '' }));
    const code = String(data?.baseCurrency || '').toUpperCase();
    if (!code) return;
    const next = { code, symbol: list.find((c) => c.code === code)?.symbol || code + ' ' };
    try { window.localStorage.setItem(CACHE_KEY, JSON.stringify({ base: next, all: list })); } catch { /* cache is optional */ }
    apply(next, list);
  }).catch(() => { /* keep the cached value */ });
};

// Symbol of the admin's default (base) currency — use for every money value shown to a client.
export const sym = () => base.symbol;

export const currencyCode = () => base.code;

// Symbol of a specific currency code (a payment actually charged in that currency); base symbol otherwise.
export const symbolFor = (code?: string) => {
  const c = String(code || '').toUpperCase();
  if (!c || c === base.code) return base.symbol;
  return all.find((x) => x.code === c)?.symbol || c + ' ';
};

export const useCurrency = () => {
  const [, force] = useState(0);
  useEffect(() => {
    const listener = () => force((n) => n + 1);
    listeners.add(listener);
    load();
    listener();
    return () => { listeners.delete(listener); };
  }, []);
  return { code: base.code, symbol: base.symbol, sym, symbolFor };
};
