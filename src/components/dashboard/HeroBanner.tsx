'use client';

import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

export function HeroBanner() {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary to-secondary p-6 text-white shadow-lg shadow-primary/20 sm:p-8">
      {/* Subtle Decorative Radial Light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-white/10 blur-2xl"
      />

      <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div className="max-w-lg space-y-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Windows 11 Print Engine</span>
          </div>

          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Print. Pay. Enjoy.
          </h2>

          <p className="text-sm leading-relaxed text-blue-50 sm:text-base">
            SmartPrint Pro makes printing simple, secure, and accessible for everyone.
          </p>

          <div className="pt-1">
            <Link href="/print" className="inline-block">
              <motion.span
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-primary shadow-md transition-colors hover:bg-blue-50"
              >
                <span>Start Printing</span>
                <ArrowRight className="h-4 w-4" />
              </motion.span>
            </Link>
          </div>
        </div>

        {/* Compact 3D Printer Image */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mx-auto shrink-0 md:mx-0"
        >
          <div className="w-36 rounded-2xl bg-white/95 p-2.5 shadow-lg shadow-sidebar/20 sm:w-40">
            <Image
              src="/images/hero-printer.png"
              alt="SmartPrint Pro 3D Printer"
              width={160}
              height={160}
              priority
              className="h-auto w-full object-contain"
            />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
