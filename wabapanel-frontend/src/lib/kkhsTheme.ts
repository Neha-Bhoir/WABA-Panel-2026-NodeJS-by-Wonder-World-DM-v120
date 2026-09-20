/**
 * KKHS Theme 2026 — enablement gate.
 *
 * The theme is OFF for everyone by default. It turns on only when one of
 * these is true, checked in this order:
 *
 *   1. The host is in the allow-list (NEXT_PUBLIC_KKHS_THEME_HOSTS).
 *      Used for the wabapanel.com pilot.
 *   2. The backend reports the "new_ui_2026" addon as active on this
 *      install's licence. Used later, once the addon is sold from
 *      kkhsmedia.com/store.
 *   3. The user ticked "Try the new look" and the install may offer it.
 *
 * Nothing here touches business logic. If every check fails, the panel
 * renders exactly as it does today.
 */

export const KKHS_THEME_VERSION = '2026.1';
const LS_KEY = 'kkhs-theme-optin';

function allowedHosts(): string[] {
  const raw = process.env.NEXT_PUBLIC_KKHS_THEME_HOSTS ?? '';
  return raw.split(',').map(h => h.trim().toLowerCase()).filter(Boolean);
}

export function hostIsAllowed(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  return allowedHosts().some(a => host === a || host.endsWith('.' + a));
}

export function readOptIn(): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    const v = window.localStorage.getItem(LS_KEY);
    return v === null ? null : v === '1';
  } catch { return null; }
}

export function writeOptIn(on: boolean): void {
  try { window.localStorage.setItem(LS_KEY, on ? '1' : '0'); } catch { /* private mode */ }
}

/** Fails closed: any error means the theme stays off. */
export async function addonIsActive(): Promise<boolean> {
  try {
    const base = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/api\/?$/, '');
    const res = await fetch(`${base}/api/kkhs-theme/status`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return false;
    const data = await res.json();
    return data?.enabled === true;
  } catch { return false; }
}

export async function shouldEnableTheme(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const optIn = readOptIn();
  if (optIn === false) return false;                          // explicit opt-out wins
  if (hostIsAllowed(window.location.hostname)) return true;   // pilot host
  return await addonIsActive();                               // paid addon
}
