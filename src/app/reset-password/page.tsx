'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, LoaderCircle, Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

function ResetPasswordForm() {
  const { resetPassword } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (password.length < 12 || password.length > 128) {
      setError('Use a password between 12 and 128 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setError('This reset link is invalid or has expired. Request a new one.');
      return;
    }

    setLoading(true);
    const result = await resetPassword(token, password);
    setLoading(false);
    if (result.success) {
      router.replace('/login?reset=success');
    } else {
      setError(result.error || 'Could not reset your password.');
    }
  };

  return (
    <div className="auth-page flex w-full flex-1 items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-[2rem] border border-white/10 bg-[#111827]/90 p-6 shadow-2xl backdrop-blur-2xl sm:p-9">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10 text-blue-300">
          <KeyRound className="h-7 w-7" />
        </div>
        <h1 className="text-center text-2xl font-bold text-white">Create a new password</h1>
        <p className="mt-2 text-center text-sm leading-6 text-slate-400">Choose a new password to secure your account.</p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
          <label className="block text-xs font-medium text-slate-300">
            New password
            <span className="relative mt-1.5 block">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                required
                type={showPassword ? 'text' : 'password'}
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="12–128 characters"
                className="w-full rounded-xl border border-white/10 bg-[#090D16] py-3 pl-10 pr-11 text-sm text-white outline-none transition-colors placeholder:text-slate-500 focus:border-blue-500/60"
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-3 text-slate-400 hover:text-white">
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </label>
          <label className="block text-xs font-medium text-slate-300">
            Confirm new password
            <span className="relative mt-1.5 block">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                required
                type={showConfirmPassword ? 'text' : 'password'}
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Enter the password again"
                className="w-full rounded-xl border border-white/10 bg-[#090D16] py-3 pl-10 pr-11 text-sm text-white outline-none transition-colors placeholder:text-slate-500 focus:border-blue-500/60"
              />
              <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-3 text-slate-400 hover:text-white">
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </label>
          <button
            type="submit"
            disabled={loading}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-wait disabled:opacity-50"
          >
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {loading ? 'Saving password...' : 'Save new password'}
          </button>
        </form>

        <Link href="/forgot-password" className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-blue-300 transition-colors hover:text-blue-200">
          <ArrowLeft className="h-4 w-4" />
          Request another reset link
        </Link>
      </section>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="auth-page flex w-full flex-1 items-center justify-center"><LoaderCircle className="h-7 w-7 animate-spin text-blue-400" /></div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
