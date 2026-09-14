'use client';
import React from 'react';
import { Copy, Mail, MessageCircle } from 'lucide-react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { usePartnerAuthStore } from '@/stores/partnerAuthStore';
import toast from 'react-hot-toast';

export default function PartnerReferralLinkPage() {
  const account = usePartnerAuthStore((s) => s.account);
  const code = account?.code || '';
  const link = code && typeof window !== 'undefined' ? `${window.location.origin}/auth/register?ref=${code}` : '';

  const copy = (value: string, label: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value)
      .then(() => toast.success(`${label} copied`))
      .catch(() => toast.error(`Could not copy ${label.toLowerCase()}`));
  };

  const shareText = `Join me on this WhatsApp Business platform and grow your business: ${link}`;

  return (
    <div className="space-y-6">
      <div className="page-hero max-w-2xl">
        <h1 className="text-2xl font-bold">Referral Link</h1>
        <p className="text-emerald-50 text-sm mt-1">
          Share this link — anyone who signs up through it is mapped to you, and you earn commission on their payments.
        </p>
      </div>

      <Card className="max-w-2xl">
        <label className="text-sm text-gray-500">Your Partner Code</label>
        <div className="flex items-center gap-3 mt-1.5">
          <div className="flex-1 px-4 py-3 rounded-xl bg-purple-50 text-purple-700 font-bold tracking-[0.2em] text-center">
            {code || '—'}
          </div>
          <Button variant="outline" onClick={() => copy(code, 'Partner code')}>
            <Copy className="w-4 h-4" /> Copy
          </Button>
        </div>

        <label className="text-sm text-gray-500 block mt-5">Your Referral Link</label>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-1.5">
          <div className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50/50 text-sm text-gray-700 truncate">
            {link || '—'}
          </div>
          <Button onClick={() => copy(link, 'Referral link')}>
            <Copy className="w-4 h-4" /> Copy
          </Button>
        </div>

        <div className="flex flex-wrap gap-3 mt-4">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
          >
            <MessageCircle className="w-4 h-4" /> Share on WhatsApp
          </a>
          <a
            href={`mailto:?subject=${encodeURIComponent('Join this WhatsApp Business platform')}&body=${encodeURIComponent(shareText)}`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
          >
            <Mail className="w-4 h-4" /> Share via Email
          </a>
        </div>
      </Card>

      <Card className="max-w-2xl">
        <h3 className="text-base font-semibold text-gray-900 mb-3">How it works</h3>
        <ol className="space-y-2 text-sm text-gray-600">
          <li>1. Share your referral link with businesses who could use this platform.</li>
          <li>2. When they sign up through your link, they&apos;re automatically mapped to you as a customer.</li>
          <li>3. When they pay for a plan or top up their wallet, you earn a commission automatically.</li>
          <li>4. Your commission is credited straight to your Partner Wallet — track it any time and request a withdrawal.</li>
        </ol>
      </Card>
    </div>
  );
}
