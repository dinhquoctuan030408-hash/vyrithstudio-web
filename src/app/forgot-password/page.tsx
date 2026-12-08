'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, LoaderCircle, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    const result = await requestPasswordReset(email);
    setLoading(false);
    if (result.success) {
      setSent(true);
    } else {
      setError(result.error || 'Could not send a password reset link.');
    }
  };

  return (
    <div className="auth-page flex w-full flex-1 items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-[2rem] border border-white/10 bg-[#111827]/90 p-6 shadow-2xl backdrop-blur-2xl sm:p-9">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10 text-blue-300">
          {sent ? <CheckCircle2 className="h-7 w-7" /> : <ShieldCheck className="h-7 w-7" />}
        </div>
        <h1 className="text-center text-2xl font-bold text-white">Forgot your password?</h1>
        <p className="mt-2 text-center text-sm leading-6 text-slate-400">
          {sent
            ? 'If an account exists for that email, a password reset link has been sent. Check your inbox.'
            : 'Enter the email address associated with your account and we will send you a reset link.'}
        </p>

        {!sent && (
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
            <label className="block text-xs font-medium text-slate-300">
              Email address
              <span className="relative mt-1.5 block">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  required
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/10 bg-[#090D16] py-3 pl-10 pr-4 text-sm text-white outline-none transition-colors placeholder:text-slate-500 focus:border-blue-500/60"
                />
              </span>
            </label>
            <button
              type="submit"
              disabled={loading}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-wait disabled:opacity-50"
            >
              {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              {loading ? 'Sending link...' : 'Send reset link'}
            </button>
          </form>
        )}

        <Link href="/login" className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-blue-300 transition-colors hover:text-blue-200">
          <ArrowLeft className="h-4 w-4" />
          Back to sign in
        </Link>
      </section>
    </div>
  );
}
