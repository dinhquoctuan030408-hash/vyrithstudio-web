'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { Mail, Lock, ArrowRight, ShieldCheck, AlertCircle, CheckSquare, Square, Eye, EyeOff, AlertTriangle, Sparkles, Code2, Zap } from 'lucide-react';

function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRedirect = searchParams.get('redirect') || '/dashboard';
  const redirectUrl = requestedRedirect.startsWith('/')
    && !requestedRedirect.startsWith('//')
    && !requestedRedirect.includes('\\')
    ? requestedRedirect
    : '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockActive, setCapsLockActive] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const passwordResetComplete = searchParams.get('reset') === 'success';

  useEffect(() => {
    document.title = 'Vyrith Studio - Sign In';
    const rememberedEmail = localStorage.getItem('vyrith_remember_email');
    if (rememberedEmail) {
      setEmail(rememberedEmail);
      setRememberMe(true);
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockActive(e.getModifierState('CapsLock'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const res = await login(email, password);
    setLoading(false);

    if (res.success) {
      if (rememberMe) {
        localStorage.setItem('vyrith_remember_email', email.trim());
      } else {
        localStorage.removeItem('vyrith_remember_email');
      }
      router.push(redirectUrl);
    } else {
      setError(res.error || 'Authentication failed. Please verify your credentials.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 22, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="studio-auth-card auth-card relative w-full max-w-[480px] overflow-hidden rounded-[2rem] border border-white/10 p-6 backdrop-blur-2xl sm:p-9"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-blue-500/10 blur-3xl" />
      <div className="relative mb-7 space-y-2 text-center">
        <motion.div whileHover={{ rotate: 4, scale: 1.04 }} transition={{ type: 'spring', stiffness: 350, damping: 18 }} className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-400/20 bg-[#090D16] p-2 shadow-[0_0_32px_-10px_rgba(59,130,246,0.7)]">
          <img src="/icons/logo.png" alt="Vyrith Studio" className="h-full w-full" />
        </motion.div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-blue-300">Vyrith Studio workspace</p>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Welcome back</h1>
        <p className="mx-auto max-w-sm text-sm leading-6 text-[#94A3B8]">Sign in securely to continue building with your studio workspace.</p>
      </div>

      <AnimatePresence initial={false}>
      {passwordResetComplete && (
        <motion.div initial={{ opacity: 0, height: 0, y: -6 }} animate={{ opacity: 1, height: 'auto', y: 0 }} className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300" role="status">
          Password updated successfully. Sign in with your new password.
        </motion.div>
      )}
      {error && (
        <motion.div initial={{ opacity: 0, height: 0, y: -6 }} animate={{ opacity: 1, height: 'auto', y: 0 }} exit={{ opacity: 0, height: 0, y: -4 }} className="mb-4 flex items-center gap-2 overflow-hidden rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </motion.div>
      )}
      </AnimatePresence>

      {capsLockActive && (
        <div className="mb-4 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2 font-mono">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>CAPS LOCK is ON</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-medium block mb-1.5 font-mono">
            Email address or admin username
          </label>
          <div className="auth-input-wrap relative">
            <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3.5" />
            <input
              type="text"
              required
              autoComplete="username"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#090D16] py-3 pl-10 pr-4 text-xs text-white transition-all duration-200 placeholder:text-[#94A3B8]/60 hover:border-white/20 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-medium block mb-1.5 font-mono">
            Password
          </label>
          <div className="auth-input-wrap relative">
            <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3.5" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={handleKeyDown}
              onKeyUp={handleKeyDown}
              className="w-full rounded-xl border border-white/10 bg-[#090D16] py-3 pl-10 pr-10 text-xs text-white transition-all duration-200 placeholder:text-[#94A3B8]/60 hover:border-white/20 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-3 text-[#94A3B8] hover:text-white"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <div className="mt-2 text-right">
            <Link href="/forgot-password" className="text-xs font-medium text-blue-400 transition-colors hover:text-blue-300 hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>

        <div 
          onClick={() => setRememberMe(!rememberMe)}
          role="checkbox"
          aria-checked={rememberMe}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault();
              setRememberMe(!rememberMe);
            }
          }}
          className="flex cursor-pointer select-none items-center gap-2 pt-1 text-xs text-[#94A3B8] transition-colors hover:text-white focus-visible:rounded focus-visible:outline"
        >
          {rememberMe ? (
            <CheckSquare className="w-4 h-4 text-blue-400" />
          ) : (
            <Square className="w-4 h-4 text-[#94A3B8]" />
          )}
          <span>Remember email on this device</span>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="group mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-semibold uppercase tracking-wider text-white shadow-[0_0_20px_-3px_rgba(59,130,246,0.5)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-blue-500 hover:shadow-[0_12px_30px_-14px_rgba(59,130,246,0.75)] disabled:cursor-wait disabled:opacity-50"
        >
          {loading ? <Sparkles className="h-4 w-4 animate-pulse" /> : <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
          <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[#94A3B8]">
        Don't have an account?{' '}
        <Link href="/signup" className="font-semibold text-blue-400 transition-colors hover:text-blue-300 hover:underline">
          Sign Up
        </Link>
      </p>
    </motion.div>
  );
}

export default function LoginPage() {
  return (
    <div className="studio-reference studio-auth-page auth-page relative flex w-full flex-1 items-center justify-center overflow-hidden px-4 py-8 sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[40rem] w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/[0.07] blur-3xl" />
      <div className="studio-auth-layout relative grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1fr_0.9fr] lg:gap-16">
      <section className="studio-auth-aside hidden max-w-xl space-y-8 lg:block">
        <div className="flex items-center gap-3">
          <img src="/icons/logo.png" alt="" className="h-12 w-12 rounded-2xl" />
          <div>
            <p className="font-bold tracking-[0.16em] text-white">VYRITH STUDIO</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400">Independent software & game studio</p>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">Build with intention</p>
          <h2 className="mt-4 text-5xl font-semibold leading-[1.08] tracking-[-0.04em] text-white">A better workspace for ideas in motion.</h2>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-400">Sign in to access your studio profile, project details, releases, and member tools.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"><Code2 className="h-5 w-5 text-blue-300" /><p className="mt-3 text-sm font-semibold text-white">Thoughtful tools</p><p className="mt-1 text-xs text-slate-400">Made to support focused work.</p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"><Zap className="h-5 w-5 text-indigo-300" /><p className="mt-3 text-sm font-semibold text-white">One studio</p><p className="mt-1 text-xs text-slate-400">Projects, releases, and people.</p></div>
        </div>
      </section>
      <Suspense fallback={
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      }>
        <LoginForm />
      </Suspense>
      </div>
    </div>
  );
}