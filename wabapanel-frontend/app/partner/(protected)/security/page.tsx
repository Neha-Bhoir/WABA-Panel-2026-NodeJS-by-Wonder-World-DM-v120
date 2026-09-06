'use client';
import React from 'react';
import AccountSecurity from '@/components/AccountSecurity';

export default function PartnerSecurityPage() {
  return (
    <div className="space-y-6">
      <div className="page-hero">
        <h1 className="text-2xl font-bold">Security</h1>
        <p className="text-emerald-50 text-sm mt-1">Protect your partner account with two-factor authentication</p>
      </div>
      <AccountSecurity />
    </div>
  );
}
