'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { isAxiosError } from 'axios';
import { Handshake } from 'lucide-react';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { affiliatePublicApi } from '@/lib/api';
import { usePartnerAuthStore } from '@/stores/partnerAuthStore';
import toast from 'react-hot-toast';

const emptyForm = { name: '', email: '', phone: '', company: '', password: '', confirmPassword: '' };

export default function PartnerSignupPage() {
  const router = useRouter();
  const loadPartner = usePartnerAuthStore((s) => s.loadPartner);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [state, setState] = useState<{ available: boolean; signupOpen: boolean; commissionRate: number } | null>(null);

  useEffect(() => {
    affiliatePublicApi.state()
      .then((res) => setState({
        available: res.data.data?.available === true,
        signupOpen: res.data.data?.signupOpen === true,
        commissionRate: Number(res.data.data?.commissionRate) || 0,
      }))
      .catch(() => setState({ available: false, signupOpen: false, commissionRate: 0 }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.phone || !form.password) {
      toast.error('Please fill in all fields');
      return;
    }
    if (form.password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (form.password !== form.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      const res = await affiliatePublicApi.register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim(),
        company: form.company.trim(),
      });
      const token = res.data.data?.token;
      if (token) {
        localStorage.setItem('token', token);
        localStorage.removeItem('workspaceId');
        await loadPartner();
        toast.success(`Welcome aboard! Your referral code is ${res.data.data?.partner?.code}`);
        router.push('/partner/dashboard');
        return;
      }
      toast.success('Application submitted');
      router.push('/partner/login');
    } catch (err) {
      toast.error(isAxiosError(err) ? err.response?.data?.message || 'Signup failed' : 'Signup failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (state && (!state.available || !state.signupOpen)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md text-center bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <h1 className="text-xl font-bold text-gray-900">Partner registration is closed</h1>
          <p className="text-gray-500 mt-2">
            {state.available
              ? 'New partner applications are paused right now. Please check back later.'
              : 'The affiliate partner program is not available on this panel.'}
          </p>
          <Link href="/partner/login">
            <Button variant="outline" className="w-full mt-6">Back to Sign In</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-emerald-100 flex items-center justify-center">
            <Handshake className="w-7 h-7 text-emerald-600" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">Become an Authorized Business Partner</h1>
          <p className="text-gray-500 mt-2">
            {state?.commissionRate
              ? `Earn ${state.commissionRate}% commission on every customer you refer`
              : 'Apply to join the affiliate program'}
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            <Input label="Mobile Number" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            <Input label="Company / Business Name" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            <Input label="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <Input label="Confirm Password" type="password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} required />
            <Button type="submit" className="w-full" loading={submitting}>Create Partner Account</Button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-6">
            Already a partner?{' '}
            <Link href="/partner/login" className="text-emerald-600 hover:text-emerald-700 font-medium">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
