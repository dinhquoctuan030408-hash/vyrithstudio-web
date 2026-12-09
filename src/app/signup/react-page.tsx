'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { Mail, Lock, User, Phone, ArrowRight, AlertCircle, KeyRound, CheckCircle2, ArrowLeft, ShieldCheck, RefreshCw, Eye, EyeOff, AlertTriangle, Code2, Globe2 } from 'lucide-react';

export default function SignupPage() {
  const { signup, sendEmailOtp } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2>(1);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [capsLockActive, setCapsLockActive] = useState(false);

  const [otpCode, setOtpCode] = useState('');
  const [countdown, setCountdown] = useState(0);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Vyrith Studio - Sign Up';
  }, []);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setCapsLockActive(e.getModifierState('CapsLock'));
  };

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!formData.name.trim() || !formData.email.trim() || !formData.phone.trim() || !formData.password || !formData.confirmPassword) {
      setError('Please fill in all required fields.');
      return;
    }

    if (formData.password.length < 12 || formData.password.length > 128) {
      setError('Use a password between 12 and 128 characters.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Confirm password does not match.');
      return;
    }

    setLoading(true);
    const res = await sendEmailOtp(formData.email, formData.name, 'signup');
    setLoading(false);

    if (res.success) {
      setStep(2);
      setCountdown(60);
      setSuccessMsg('6-digit verification code has been dispatched to your email.');
    } else {
      setError(res.error || 'Failed to dispatch verification OTP.');
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0) return;
    setError('');
    setSuccessMsg('');
    setLoading(true);
    const res = await sendEmailOtp(formData.email, formData.name, 'signup');
    setLoading(false);
    if (res.success) {
      setCountdown(60);
      setSuccessMsg('A new verification code has been sent to your email.');
    } else {
      setError(res.error || 'Failed to dispatch verification OTP.');
    }
  };

  const handleFinalSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    const res = await signup({
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      password: formData.password,
      otp: otpCode.trim(),
    });
    setLoading(false);

    if (res.success) {
      router.push('/dashboard');
    } else {
      setError(res.error || 'Registration failed.');
    }
  };

  return (
    <div className="studio-reference studio-auth-page auth-page relative flex w-full flex-1 items-center justify-center overflow-hidden px-4 py-8 sm:py-12">
      <motion.div aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pointer-events-none absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/[0.06] blur-3xl" />
      <div className="studio-auth-layout relative grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[0.9fr_1fr] lg:gap-16">
      <section className="studio-auth-aside hidden max-w-xl space-y-8 lg:block">
        <div className="flex items-center gap-3">
          <img src="/icons/logo.png" alt="" className="h-12 w-12 rounded-2xl" />
          <div>
            <p className="font-bold tracking-[0.16em] text-white">VYRITH STUDIO</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400">Join the workspace</p>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">Start building</p>
          <h2 className="mt-4 text-5xl font-semibold leading-[1.08] tracking-[-0.04em] text-white">Your next idea deserves a place to grow.</h2>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-400">Create a studio account to follow projects, access releases, and stay connected with the Vyrith community.</p>
        </div>
        <div className="space-y-3">
          {[['Verified email', 'Confirm ownership of your email address.'], ['Protected account', 'Your password is stored securely.']].map(([title, description], index) => {
            const Icon = index === 0 ? ShieldCheck : Lock;
            return (
              <div key={title} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300"><Icon className="h-5 w-5" /></span>
                <div><p className="text-sm font-semibold text-white">{title}</p><p className="mt-1 text-xs text-slate-400">{description}</p></div>
              </div>
            );
          })}
        </div>
      </section>
      <motion.div
        initial={{ opacity: 0, y: 22, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="studio-auth-card auth-card relative w-full max-w-[520px] overflow-hidden rounded-[2rem] border border-white/10 p-6 backdrop-blur-2xl sm:p-9"
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-indigo-500/10 blur-3xl" />

        <div className="relative mb-6 space-y-2 text-center">
          <motion.div whileHover={{ rotate: 4, scale: 1.04 }} transition={{ type: 'spring', stiffness: 350, damping: 18 }} className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-400/20 bg-[#090D16] p-2 shadow-[0_0_28px_-10px_rgba(59,130,246,0.7)]">
            <img src="/icons/logo.png" alt="Vyrith Studio" className="h-full w-full" />
          </motion.div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-blue-300">Vyrith Studio workspace</p>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Create your account</h1>
          <p className="text-sm text-[#94A3B8]">
            {step === 1 ? '1. Account Information' : '2. Email Security Verification'}
          </p>
          <div className="mx-auto mt-4 flex max-w-[220px] items-center gap-2" aria-label={`Registration step ${step} of 2`}>
            {[1, 2].map((stepNumber) => (
              <span key={stepNumber} className={`h-1 flex-1 overflow-hidden rounded-full ${stepNumber <= step ? 'bg-blue-500/20' : 'bg-white/[0.08]'}`}>
                {stepNumber <= step && <motion.span layoutId="signup-progress" className="block h-full w-full rounded-full bg-blue-400" transition={{ duration: 0.3 }} />}
              </span>
            ))}
          </div>
        </div>

        <AnimatePresence initial={false}>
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
        <p className="mb-4 text-[11px] leading-5 text-slate-400">Use 12–128 characters. A longer, unique passphrase is easier to remember and harder to guess.</p>

        <AnimatePresence initial={false}>
        {successMsg && (
          <motion.div initial={{ opacity: 0, height: 0, y: -6 }} animate={{ opacity: 1, height: 'auto', y: 0 }} exit={{ opacity: 0, height: 0, y: -4 }} className="mb-4 flex items-center gap-2 overflow-hidden rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </motion.div>
        )}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
        {step === 1 ? (
          <motion.form key="account-details" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.24 }} onSubmit={handleStep1Submit} className="space-y-3.5">
            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-medium block mb-1">
                Full Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  maxLength={100}
                  autoComplete="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-medium block mb-1">
                Email address *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-medium block mb-1">
                Phone Number *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                <input
                  type="tel"
                  required
                  maxLength={32}
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-medium block mb-1">
                  Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="At least 12 characters"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    onKeyDown={handleKeyDown}
                    onKeyUp={handleKeyDown}
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 text-[#94A3B8] hover:text-white"
                  >
                    {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-medium block mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    onKeyDown={handleKeyDown}
                    onKeyUp={handleKeyDown}
                    className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    aria-label={showConfirmPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 text-[#94A3B8] hover:text-white"
                  >
                    {showConfirmPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs tracking-wider uppercase shadow-[0_0_20px_-3px_rgba(59,130,246,0.5)] transition-all mt-4 disabled:opacity-50"
            >
              <span>{loading ? 'Dispatching OTP...' : 'Send Verification OTP'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.form>
        ) : (
          <motion.form key="email-verification" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.24 }} onSubmit={handleFinalSignup} className="space-y-4">
            <div className="p-3 rounded-xl bg-[#090D16] border border-white/10 space-y-1">
              <span className="text-[10px] text-[#94A3B8] uppercase tracking-widest font-mono">OTP Target Email</span>
              <p className="text-xs font-bold text-white font-mono truncate">{formData.email}</p>
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-medium block mb-1.5 font-mono">
                6-Digit OTP Code *
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  maxLength={6}
                  required
                  placeholder="000000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-sm font-mono tracking-widest text-center text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-[#94A3B8] hover:text-white flex items-center gap-1 font-mono text-[11px]"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={countdown > 0 || loading}
                className={`flex items-center gap-1 font-mono text-[11px] ${
                  countdown > 0 ? 'text-[#94A3B8]/60 cursor-not-allowed' : 'text-blue-400 hover:underline'
                }`}
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                <span>{countdown > 0 ? `${countdown}s` : 'Resend Code'}</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs tracking-wider uppercase shadow-[0_0_20px_-3px_rgba(59,130,246,0.5)] transition-all mt-3 disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{loading ? 'Creating account...' : 'Verify & create account'}</span>
            </button>
          </motion.form>
        )}
        </AnimatePresence>

        <p className="mt-6 text-center text-xs text-[#94A3B8]">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-blue-400 transition-colors hover:text-blue-300 hover:underline">
            Sign In
          </Link>
        </p>
      </motion.div>
    </div>
    </div>
  );
}