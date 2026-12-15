'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Eye,
  EyeOff,
  Loader2,
  Printer,
  RotateCcw,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';

type AuthMode = 'login' | 'register';
type SubmitPhase = 'idle' | 'submitting' | 'success';

interface PasswordFeedback {
  percent: number;
  barColor: string;
  textColor: string;
  label: string;
}

function evaluatePassword(pw: string): PasswordFeedback {
  if (!pw) {
    return {
      percent: 0,
      barColor: 'bg-white/10',
      textColor: 'text-slate-400',
      label: 'Enter a password to continue.',
    };
  }

  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (pw.length >= 14) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (pw.length < 8 || score <= 2) {
    const needed = Math.max(1, 8 - pw.length);
    return {
      percent: Math.max(18, Math.min(38, pw.length * 5)),
      barColor: 'bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.65)]',
      textColor: 'text-rose-400',
      label: pw.length < 8 ? `Weak. Add ${needed} more character${needed > 1 ? 's' : ''}.` : 'Weak. Mix uppercase, numbers, or symbols.',
    };
  }

  if (pw.length < 12 && score <= 4) {
    return {
      percent: 68,
      barColor: 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.65)]',
      textColor: 'text-amber-300',
      label: '10+ characters. A few words work well.',
    };
  }

  return {
    percent: 100,
    barColor: 'bg-emerald-500 shadow-[0_0_14px_rgba(16,185,129,0.75)]',
    textColor: 'text-emerald-400',
    label: 'Strong. Long beats clever.',
  };
}

function safeRedirectTarget(rawNext?: string | null): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return '/dashboard';
  }
  return rawNext;
}

export function AnimatedAuthCard({
  initialMode = 'login',
  redirectTo,
  embedded = false,
  onAuthenticated,
}: {
  initialMode?: AuthMode;
  redirectTo?: string | null;
  embedded?: boolean;
  onAuthenticated?: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [phase, setPhase] = useState<SubmitPhase>('idle');
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const feedback = useMemo(() => evaluatePassword(password), [password]);
  const dotCount = Math.min(24, password.length);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
    setPhase('idle');
  }

  function handleReset() {
    setPhase('idle');
    setError(null);
    setPassword('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (phase !== 'idle') return;
    setError(null);
    setPhase('submitting');

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { name, email, password, phoneNumber, whatsappConsent };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      // Trigger the converging-dots -> green-checkmark animation
      setPhase('success');

      setTimeout(() => {
        if (onAuthenticated) {
          onAuthenticated();
        } else {
          router.push(safeRedirectTarget(redirectTo));
          router.refresh();
        }
      }, 950);
    } catch (err) {
      setPhase('idle');
      setError(err instanceof Error ? err.message : 'Unable to authenticate');
    }
  }

  const card = (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="relative w-full max-w-[430px]"
    >
      {/* Ambient Radial Aura Glow Behind Glass Card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[40px] bg-gradient-to-br from-amber-500/20 via-primary/15 to-indigo-600/20 blur-2xl"
      />

      {/* Dark Glassmorphic Card */}
      <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#13141C]/90 p-7 text-white shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-8">
        {/* Subtle Top-Edge Highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/50 to-transparent"
        />

        {/* Header Row: Warm Orange Icon Badge + Title/Subtitle */}
        <div className="flex items-center gap-3.5">
          <motion.div
            whileHover={{ rotate: -6, scale: 1.05 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-[#11131B] shadow-lg shadow-amber-500/30"
          >
            <Printer className="h-5 w-5" strokeWidth={2.4} />
          </motion.div>

          <div className="min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                <h1 className="text-xl font-bold tracking-tight text-white">
                  {mode === 'login' ? 'Sign in to SmartPrint Pro' : 'Join SmartPrint Pro'}
                </h1>
                <p className="text-xs text-slate-400">
                  {mode === 'login'
                    ? 'Sign in to your account and start printing.'
                    : 'Create your account and start printing.'}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          {/* Registration-only Name & WhatsApp fields */}
          <AnimatePresence initial={false}>
            {mode === 'register' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22 }}
                className="space-y-3.5 overflow-hidden"
              >
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required={mode === 'register'}
                    disabled={phase !== 'idle'}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ayesha Khan"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-amber-400/70 focus:bg-white/[0.08] focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="auth-phone" className="block text-xs font-medium text-slate-300">
                    WhatsApp Number (for PDF bills)
                  </label>
                  <input
                    id="auth-phone"
                    type="text"
                    disabled={phase !== 'idle'}
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="923001234567"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-amber-400/70 focus:bg-white/[0.08] focus:outline-none disabled:opacity-60"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Email Field */}
          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              disabled={phase !== 'idle'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@smartprint.local"
              className="w-full rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-amber-400/70 focus:bg-white/[0.08] focus:outline-none disabled:opacity-60"
            />
          </div>

          {/* Animated Password Field (Spring Dots + Strength Bar + Checkmark Morph) */}
          <div className="space-y-2">
            <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
              Password
            </label>

            <div className="relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.06] transition-colors focus-within:border-amber-400/70 focus-within:bg-white/[0.08]">
              {/* Real accessible input (hidden text when masked + dots overlay, visible when showPassword) */}
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                disabled={phase !== 'idle'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={showPassword ? 'Enter your password' : ''}
                className={`w-full bg-transparent py-3 pr-11 pl-3.5 text-sm outline-none ${
                  phase === 'success' || !showPassword
                    ? 'text-transparent caret-amber-400 selection:bg-amber-400/30'
                    : 'text-white placeholder:text-slate-500'
                }`}
              />

              {/* Animated Masked Dots Overlay (when hidden & not yet succeeded) */}
              {!showPassword && phase !== 'success' && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-11 left-3.5 flex items-center gap-1.5 overflow-hidden"
                >
                  {password.length === 0 && (
                    <span className="text-sm text-slate-500">Enter your password</span>
                  )}
                  <AnimatePresence initial={false}>
                    {Array.from({ length: dotCount }).map((_, idx) => {
                      const isLast = idx === dotCount - 1;
                      return (
                        <motion.span
                          key={idx}
                          initial={{ scale: 0, opacity: 0, y: 4 }}
                          animate={{ scale: 1, opacity: 1, y: 0 }}
                          exit={{ scale: 0, opacity: 0 }}
                          transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                          className={`inline-block rounded-full ${
                            isLast ? 'h-2.5 w-2.5 bg-amber-300' : 'h-2 w-2 bg-white'
                          }`}
                        />
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}

              {/* Success Morph: Dots Collapse Into Glowing Green Checkmark */}
              <AnimatePresence>
                {phase === 'success' && (
                  <motion.div
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 20 }}
                    className="pointer-events-none absolute inset-0 flex items-center justify-center bg-emerald-500/10"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_16px_rgba(16,185,129,0.7)]">
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Show / Hide Password Toggle */}
              {phase !== 'success' && (
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              )}

              {/* Animated Strength Progress Bar Along Bottom Edge */}
              <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/5">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${phase === 'success' ? 100 : feedback.percent}%` }}
                  transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                  className={`h-full transition-colors duration-300 ${
                    phase === 'success' ? 'bg-emerald-500' : feedback.barColor
                  }`}
                />
              </div>
            </div>

            <motion.p
              key={feedback.label}
              initial={{ opacity: 0.5, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              className={`text-xs font-medium ${
                phase === 'success' ? 'text-emerald-400' : feedback.textColor
              }`}
            >
              {phase === 'success'
                ? mode === 'login'
                  ? 'Verified. Opening SmartPrint Pro...'
                  : 'Strong. Account created.'
                : feedback.label}
            </motion.p>
          </div>

          {mode === 'register' && (
            <label className="flex items-start gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={whatsappConsent}
                onChange={(e) => setWhatsappConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-amber-400"
              />
              <span>Send my paid print invoices &amp; PDF bills on WhatsApp</span>
            </label>
          )}

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-300"
            >
              {error}
            </motion.div>
          )}

          {/* Morphing Amber Primary Action Button */}
          <motion.button
            type="submit"
            disabled={phase !== 'idle'}
            whileHover={phase === 'idle' ? { scale: 1.01 } : undefined}
            whileTap={phase === 'idle' ? { scale: 0.985 } : undefined}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-all shadow-lg ${
              phase === 'success'
                ? 'bg-emerald-500 text-white shadow-emerald-500/30'
                : 'bg-gradient-to-r from-amber-400 to-orange-400 text-[#11131B] shadow-amber-500/25 hover:from-amber-300 hover:to-orange-300'
            } disabled:cursor-default`}
          >
            <AnimatePresence mode="wait">
              {phase === 'submitting' ? (
                <motion.span
                  key="submitting"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="inline-flex items-center gap-2"
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === 'login' ? 'Signing in...' : 'Creating account...'}
                </motion.span>
              ) : phase === 'success' ? (
                <motion.span
                  key="success"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="inline-flex items-center gap-2"
                >
                  <Check className="h-4 w-4" strokeWidth={2.8} />
                  {mode === 'login' ? 'Signed in' : 'Account created'}
                </motion.span>
              ) : (
                <motion.span
                  key="idle"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                >
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </form>

        {/* Footer Switcher */}
        <div className="mt-5 flex flex-col items-center gap-2 text-center text-xs text-slate-400">
          {mode === 'login' ? (
            <p>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-bold text-white transition-colors hover:text-amber-300"
              >
                Create account
              </button>
            </p>
          ) : (
            <p>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-bold text-white transition-colors hover:text-amber-300"
              >
                Log in
              </button>
            </p>
          )}

          <div className="flex items-center gap-4 pt-1">
            {phase !== 'idle' && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Start over
              </button>
            )}
            {!embedded && (
              <Link href="/dashboard" className="text-[11px] text-slate-400 hover:text-white">
                Back to Dashboard
              </Link>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );

  if (embedded) return card;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#09090E] px-4 py-10">
      {/* Subtle Top & Bottom Radial Spotlights */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 h-[420px] w-[700px] -translate-x-1/2 rounded-full bg-amber-500/10 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-1/4 bottom-0 h-[360px] w-[520px] rounded-full bg-primary/15 blur-[120px]"
      />
      <div className="relative z-10 flex w-full justify-center">{card}</div>
    </div>
  );
}
