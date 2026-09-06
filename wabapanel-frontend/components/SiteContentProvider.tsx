/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import { createContext, useMemo } from 'react';
import { buildSiteContent } from '@/lib/siteContentData';

export const SiteContentContext = createContext<any | null>(null);

// The root layout already loads the panel's website content on the server, so
// every marketing page can render its own copy on the first paint instead of
// briefly showing the shipped WabaPanel defaults.
export default function SiteContentProvider(
  { content, bizName, children }: { content: any | null; bizName: string; children: React.ReactNode }
) {
  const value = useMemo(
    () => (content ? buildSiteContent(content, bizName || 'KKHS Media') : null),
    [content, bizName]
  );
  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}
