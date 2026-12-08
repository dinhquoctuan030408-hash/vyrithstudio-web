'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

const FOOTER_LINKS = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Forum', href: '/forum' },
  { label: 'App Store', href: '/appstore' },
  { label: 'Projects', href: '/project' },
  { label: 'About Us', href: '/aboutus' },
];

export default function Footer() {
  return (
    <footer className="mt-20 w-full border-t border-white/[0.08] bg-[#090D16]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#121826]/80 p-1.5 shadow-sm">
            <img src="/icons/logo.png" alt="Vyrith Studio logo" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="flex items-center justify-center gap-2 sm:justify-start">
              <span className="text-sm font-black tracking-[0.14em] text-white">
                VYRITH<span className="text-blue-500">.</span>STUDIO
              </span>
              <span className="rounded-full border border-blue-500/25 bg-blue-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-400">
                R&amp;D Hub
              </span>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Software, systems &amp; interactive worlds • © 2026 Vyrith Studio. All rights reserved.
            </p>
          </div>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {FOOTER_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.025] px-3.5 py-1.5 text-xs font-medium text-[#94A3B8] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/35 hover:bg-blue-500/[0.07] hover:text-white"
            >
              <span>{item.label}</span>
              <ArrowUpRight className="h-3 w-3 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
