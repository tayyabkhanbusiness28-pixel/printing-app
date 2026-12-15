'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AnimatedAuthCard } from '@/components/auth/AnimatedAuthCard';

function LoginPageContent() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next');
  return <AnimatedAuthCard initialMode="login" redirectTo={nextPath} />;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#09090E] text-sm text-slate-400">
          Loading SmartPrint Pro login...
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
