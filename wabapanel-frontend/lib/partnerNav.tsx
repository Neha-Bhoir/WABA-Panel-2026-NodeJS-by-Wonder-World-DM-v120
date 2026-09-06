import React from 'react';
import {
  LayoutDashboard, Share2, Users, IndianRupee, Wallet, Banknote, Megaphone, ShieldCheck, User, Lock,
} from 'lucide-react';

export interface PartnerNavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

export const partnerNavItems: PartnerNavItem[] = [
  { label: 'Dashboard', href: '/partner/dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
  { label: 'Referral Link', href: '/partner/referral', icon: <Share2 className="w-5 h-5" /> },
  { label: 'My Referrals', href: '/partner/referrals', icon: <Share2 className="w-5 h-5" /> },
  { label: 'Customers', href: '/partner/customers', icon: <Users className="w-5 h-5" /> },
  { label: 'Commissions', href: '/partner/commissions', icon: <IndianRupee className="w-5 h-5" /> },
  { label: 'Wallet', href: '/partner/wallet', icon: <Wallet className="w-5 h-5" /> },
  { label: 'Withdraw', href: '/partner/withdraw-request', icon: <Banknote className="w-5 h-5" /> },
  { label: 'Announcements', href: '/partner/announcements', icon: <Megaphone className="w-5 h-5" /> },
  { label: 'KYC', href: '/partner/kyc', icon: <ShieldCheck className="w-5 h-5" /> },
  { label: 'Profile', href: '/partner/profile', icon: <User className="w-5 h-5" /> },
  { label: 'Security', href: '/partner/security', icon: <Lock className="w-5 h-5" /> },
];
