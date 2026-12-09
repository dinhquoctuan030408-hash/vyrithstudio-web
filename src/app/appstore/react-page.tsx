'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import StudioIcon from '@/components/StudioIcon';
import StatusBadge from '@/components/StatusBadge';
import { PageFrame, SpotlightCard } from '@/components/MotionPrimitives';
import { fetchAndSyncCloudData } from '@/data/projectManager';
import { AppItem, isVisibleInCatalog } from '@/data/config';
import { Download, Ban, Wrench, FileText, Layers, Search, Package, Terminal, Cpu } from 'lucide-react';
import { StudioFeatureGrid, StudioPageHero } from '@/components/StudioPageElements';

export default function AppStorePage() {
  const [apps, setApps] = useState<AppItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    document.title = 'Vyrith Studio - App Store';
    fetchAndSyncCloudData()
      .then((data) => setApps(data.apps.filter(isVisibleInCatalog)))
      .catch((reason: unknown) => setLoadError(reason instanceof Error ? reason.message : 'The software catalog is temporarily unavailable.'))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(apps.map((app) => app.category).filter(Boolean)));
    return ['All', ...unique];
  }, [apps]);

  const visibleApps = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return apps.filter((app) => {
      const matchesCategory = selectedCategory === 'All' || app.category === selectedCategory;
      const searchableText = [app.name, app.category, app.description, app.version, ...(app.tags || [])]
        .join(' ')
        .toLocaleLowerCase();
      return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery));
    });
  }, [apps, query, selectedCategory]);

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
    <PageFrame className="studio-reference catalog-page w-full mx-auto">
      <StudioPageHero
        eyebrow="Open software library"
        title={<>Software,<br /><span className="studio-page-title-muted">thoughtfully engineered.</span></>}
        description="Official binaries, development tools, and low-level modules, ready to download."
        artIcons={[Package, Layers, Cpu]}
        metric={{ value: apps.length, label: 'available releases' }}
      />

      <StudioFeatureGrid items={[
        { icon: Package, title: 'Official binaries' },
        { icon: Terminal, title: 'Development tools' },
        { icon: Cpu, title: 'Low-level modules' },
      ]} />

      <div className="studio-page-toolbar">
        <label className="studio-page-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search software"
            aria-label="Search software"
          />
        </label>
        {categories.length > 1 && (
          <div className="studio-page-segmented" role="group" aria-label="Filter applications by category">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={selectedCategory === category}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
        )}
      </div>

      {loadError && <p role="alert" className="studio-catalog-grid rounded-2xl border border-red-500/25 bg-red-500/[0.06] p-4 text-sm text-red-500">{loadError}</p>}
      {loading && <p role="status" className="studio-catalog-grid rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-sm text-slate-500">Loading software catalog...</p>}
      {!loading && !loadError && visibleApps.length === 0 && (
        <div className="studio-catalog-grid rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center">
          <Package className="mx-auto h-8 w-8 text-slate-500" />
          <h2 className="mt-3 text-lg font-semibold text-white">No software found</h2>
          <p className="mt-1 text-sm text-slate-500">Try another search or choose a different category.</p>
        </div>
      )}

      <motion.div layout className="studio-catalog-grid grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 sm:gap-7">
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
                hoverLift={false}
                exit={{ opacity: 0, y: -18, scale: 0.97, filter: 'blur(8px)' }}
                className="catalog-card studio-catalog-card group relative flex flex-col justify-between gap-5 overflow-hidden rounded-[1.75rem] border border-white/10 p-4 backdrop-blur-2xl sm:p-5"
              >
                <Link
                  href={`/appstore/${app.id}`}
                  aria-label={`View ${app.name} details`}
                  className="absolute inset-0 z-0 rounded-[1.75rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
                />
                <div className="studio-catalog-body pointer-events-none relative z-10 min-h-0 space-y-4">
                  <div className="studio-catalog-visual">
                    {app.icon && (
                      <img
                        src={app.icon}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        className="studio-catalog-backdrop"
                      />
                    )}
                    <div className="studio-catalog-visual-status">
                      <StatusBadge status={app.status} size="sm" />
                    </div>
                    <div className="studio-catalog-visual-feature">
                      <div className="catalog-card-icon studio-catalog-icon flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 p-3.5 shadow-md sm:h-20 sm:w-20">
                        <StudioIcon src={app.icon} alt={app.name} fallbackType="cpu" className="h-full w-full object-contain" />
                      </div>
                      <div className="studio-catalog-visual-meta">
                        <h3>{app.name}</h3>
                        <span>{app.version}</span>
                      </div>
                    </div>
                  </div>

                  <div className="studio-catalog-content">
                    <span className="studio-catalog-category">{app.category}</span>
                    <p className="line-clamp-3 text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
                      {app.description}
                    </p>
                    {app.tags && app.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {app.tags.slice(0, 5).map((tag) => (
                          <span
                            key={tag}
                            className="studio-catalog-tag rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative z-10 grid grid-cols-2 gap-2.5 border-t border-white/[0.08] pt-4">
                  <Link
                    href={`/appstore/${app.id}`}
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
