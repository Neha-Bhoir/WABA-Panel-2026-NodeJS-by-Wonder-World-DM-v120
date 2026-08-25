/* eslint-disable @typescript-eslint/no-explicit-any */
import { headers } from 'next/headers';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'https://api.wabapanel.com/api').replace(/\/$/, '');
const TTL = 60000;

const cache = new Map<string, { at: number; data: any }>();

// Server-side fetch base: prefer INTERNAL_API_URL (localhost backend) to avoid
// hairpin routing to the public domain, then absolute NEXT_PUBLIC_API_URL, then host-derived.
export async function serverApiBase(): Promise<string> {
  const internal = (process.env.INTERNAL_API_URL || '').replace(/\/$/, '');
  if (internal) return internal;
  if (!API_BASE.startsWith('/')) return API_BASE;
  const h = await headers();
  const host = h.get('host') || '';
  const proto = h.get('x-forwarded-proto') || 'https';
  return host ? `${proto}://${host}${API_BASE}` : API_BASE;
}

// Public branding/content changes rarely, so keep it in memory for a minute:
// every page is force-dynamic and would otherwise wait on the API on each hit.
export async function publicJson(path: string): Promise<any | null> {
  const url = `${await serverApiBase()}${path}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return hit ? hit.data : null;
    const data = await r.json();
    cache.set(url, { at: Date.now(), data });
    return data;
  } catch {
    return hit ? hit.data : null;
  }
}
