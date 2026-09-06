/* eslint-disable @typescript-eslint/no-explicit-any */
import HomeLanding from '@/components/HomeLanding';
import { DEFAULT_THEME, type SiteThemeData } from '@/lib/siteTheme';
import { buildSiteContent } from '@/lib/siteContentData';
import { publicJson } from '@/lib/serverSite';

export const dynamic = 'force-dynamic';

async function getSiteTheme(): Promise<SiteThemeData | null> {
  const d = await publicJson('/public/site-theme');
  return d?.data ? { ...DEFAULT_THEME, ...d.data } : null;
}

async function getSiteContent(): Promise<any | null> {
  const [c, s] = await Promise.all([publicJson('/public/site-content'), publicJson('/public/site-settings')]);
  const bizName = s?.data?.business?.name || 'KKHS Media';
  return buildSiteContent(c && c.success ? c.data : null, bizName);
}

export default async function Page() {
  const [theme, content] = await Promise.all([getSiteTheme(), getSiteContent()]);
  return (
    <HomeLanding initialTheme={theme || undefined} initialContent={content || undefined} />
  );
}
