'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { adminPartnersApi } from '@/lib/api';
import Card from '@/components/ui/Card';

export default function AffiliateAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<{ licensed: boolean; enabled: boolean; active: boolean } | null>({ licensed: true, enabled: true, active: true });

  useEffect(() => {
    adminPartnersApi.module()
      .then((r) => setState(r.data.data || { licensed: true, enabled: true, active: true }))
      .catch(() => setState({ licensed: true, enabled: true, active: true }));
  }, []);

  const onSettings = pathname === '/admin/affiliate-partners/settings';

  return (
    <div className="space-y-6">
      {state && !state.active && !onSettings ? (
        <Card>
          <h2 className="text-lg font-semibold text-gray-900">Affiliate Partners is not active</h2>
          <p className="text-sm text-gray-600 mt-2">
            {!state.licensed
              ? 'This add-on is not licensed for this panel. Enable “Affiliate Partners” for this domain in the KKHS Media store, then turn it on here.'
              : 'The add-on is licensed but switched off. Turn it on in Settings to start the program.'}
          </p>
          <Link href="/admin/affiliate-partners/settings" className="inline-block mt-4 text-sm font-medium text-emerald-700 hover:underline">
            Go to Settings
          </Link>
        </Card>
      ) : (
        children
      )}
    </div>
  );
}
