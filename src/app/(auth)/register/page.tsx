'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AnimatedAuthCard } from '@/components/auth/AnimatedAuthCard';

function RegisterPageContent() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next');
  return <AnimatedAuthCard initialMode="register" redirectTo={nextPath} />;
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#09090E] text-sm text-slate-400">
          Loading SmartPrint Pro registration...
        </div>
      }
    >
      <RegisterPageContent />
    </Suspense>
  );
}
