'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import StudioIcon from '@/components/StudioIcon';
import StatusBadge from '@/components/StatusBadge';
import { PageFrame, SpotlightCard, STUDIO_EASE } from '@/components/MotionPrimitives';
import { fetchAndSyncCloudData } from '@/data/projectManager';
import { AppItem } from '@/data/config';
import { Download, ShieldCheck, Ban, Wrench, FileText, Layers } from 'lucide-react';

export default function AppStorePage() {
  const [apps, setApps] = useState<AppItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  useEffect(() => {
    document.title = 'Vyrith Studio - App Store';
    fetchAndSyncCloudData().then(data => setApps(data.apps));
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(apps.map((app) => app.category).filter(Boolean)));
    return ['All', ...unique];
  }, [apps]);

  const visibleApps = useMemo(() => {
    if (selectedCategory === 'All') return apps;
    return apps.filter((app) => app.category === selectedCategory);
  }, [apps, selectedCategory]);

  const handleDownload = (app: AppItem) => {
    if (app.status === 'Maintenance') {
      alert('This app is currently under maintenance. Please check back later.');
      return;
    }
    if (app.status === 'Discontinued') {
      alert('This application has been discontinued and is no longer available for download.');
      return;
    }
    if (app.downloadEnabled === false) {
      alert('Download access is temporarily paused by the administrator.');
      return;
    }

    const link = document.createElement('a');
    link.href = app.downloadUrl;
    link.setAttribute('download', `${app.name}.zip`);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <PageFrame className="catalog-page w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 sm:space-y-10">
      <section className="catalog-hero relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#121826]/75 p-6 sm:rounded-[2.5rem] sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-mono uppercase text-blue-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>OPEN SOFTWARE LIBRARY</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Software, thoughtfully engineered.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
              Official binaries, development tools, and low-level modules, ready to download.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start rounded-2xl border border-white/10 bg-[#090D16]/45 px-4 py-3 text-xs text-[#94A3B8] lg:self-auto">
            <Layers className="h-4 w-4 text-blue-400" />
            <span>
              <strong className="font-mono text-white">{apps.length}</strong> available releases
            </span>
          </div>
        </div>

        {categories.length > 1 && (
          <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-5" role="tablist" aria-label="Filter applications by category">
            {categories.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`relative isolate rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'text-white' : 'border border-white/10 bg-white/[0.03] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="appstore-category-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-full bg-blue-600 shadow-[0_8px_20px_-8px_rgba(37,99,235,0.8)]"
                    />
                  )}
                  {category}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <motion.div layout className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 sm:gap-7">
        <AnimatePresence mode="popLayout">
          {visibleApps.map((app, index) => {
            const isMaintenance = app.status === 'Maintenance';
            const isDiscontinued = app.status === 'Discontinued';
            const isDisabled = isMaintenance || isDiscontinued || app.downloadEnabled === false;

            return (
              <SpotlightCard
                key={app.id}
                layout
                index={index}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3, ease: STUDIO_EASE }}
                className="catalog-card group relative flex flex-col justify-between gap-6 overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#121826]/75 p-6 backdrop-blur-2xl"
              >
                <Link
                  href={`/app/${app.id}`}
                  aria-label={`View ${app.name} details`}
                  className="absolute inset-0 z-0 rounded-[1.75rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
                />
                <div className="pointer-events-none relative z-10 min-h-0 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="catalog-card-icon flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-[#090D16] p-3.5 shadow-md sm:h-20 sm:w-20">
                      <StudioIcon src={app.icon} alt={app.name} fallbackType="cpu" className="h-full w-full object-contain" />
                    </div>
                    <StatusBadge status={app.status} size="sm" />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-mono text-xs font-semibold text-blue-400">{app.version}</span>
                      <span className="font-mono text-[10px] text-[#94A3B8]">• {app.category}</span>
                    </div>
                    <h3 className="mt-1 truncate text-xl font-bold text-white transition-colors group-hover:text-blue-400">
                      {app.name}
                    </h3>
                  </div>

                  <p className="line-clamp-3 text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
                    {app.description}
                  </p>

                  {app.tags && app.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {app.tags.slice(0, 5).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-lg border border-white/10 bg-[#182234] px-2.5 py-0.5 font-mono text-[10px] font-medium text-blue-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative z-10 grid grid-cols-2 gap-2.5 border-t border-white/[0.08] pt-4">
                  <Link
                    href={`/app/${app.id}`}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white transition-all hover:border-blue-500/35 hover:bg-blue-500/10"
                  >
                    <FileText className="h-4 w-4 text-blue-400" />
                    <span>Documentation</span>
                  </Link>
                  <button
                    onClick={() => handleDownload(app)}
                    disabled={isDisabled}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-all duration-200 ${
                      isDiscontinued
                        ? 'cursor-not-allowed border border-rose-500/30 bg-rose-500/10 text-rose-400'
                        : isMaintenance
                        ? 'cursor-not-allowed border border-amber-500/30 bg-amber-500/10 text-amber-300'
                        : app.downloadEnabled === false
                        ? 'cursor-not-allowed border border-white/10 bg-white/5 text-[#94A3B8]'
                        : 'bg-blue-600 text-white shadow-[0_8px_22px_-6px_rgba(59,130,246,0.6)] hover:bg-blue-500 active:scale-95'
                    }`}
                  >
                    {isDiscontinued ? (
                      <>
                        <Ban className="h-4 w-4" />
                        <span>Discontinued</span>
                      </>
                    ) : isMaintenance ? (
                      <>
                        <Wrench className="h-4 w-4" />
                        <span>Maintenance</span>
                      </>
                    ) : app.downloadEnabled === false ? (
                      <span>Paused</span>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        <span>Download</span>
                      </>
                    )}
                  </button>
                </div>
              </SpotlightCard>
            );
          })}
        </AnimatePresence>
      </motion.div>
    </PageFrame>
  );
}
