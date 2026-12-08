'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import StudioIcon from '@/components/StudioIcon';
import StatusBadge from '@/components/StatusBadge';
import { AnimatedProgressBar, PageFrame, SpotlightCard, STUDIO_EASE } from '@/components/MotionPrimitives';
import { fetchAndSyncCloudData } from '@/data/projectManager';
import { UpcomingProject } from '@/data/config';
import { ExternalLink, Sparkles, Orbit } from 'lucide-react';

export default function ProjectPage() {
  const [projects, setProjects] = useState<UpcomingProject[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('All');

  useEffect(() => {
    document.title = 'Vyrith Studio - Projects';
    fetchAndSyncCloudData().then(data => setProjects(data.projects));
  }, []);

  const statuses = useMemo(() => {
    const unique = Array.from(new Set(projects.map((p) => p.status).filter(Boolean)));
    return ['All', ...unique];
  }, [projects]);

  const visibleProjects = useMemo(() => {
    if (selectedStatus === 'All') return projects;
    return projects.filter((proj) => proj.status === selectedStatus);
  }, [projects, selectedStatus]);

  return (
    <PageFrame className="catalog-page w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 sm:space-y-10">
      <section className="catalog-hero relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#121826]/75 p-6 sm:rounded-[2.5rem] sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-mono uppercase text-indigo-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>RESEARCH &amp; GAME EXPERIENCES</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">Ideas in motion.</h1>
            <p className="mt-3 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
              Core technology experiments spanning C++ native game loops, Luau sandboxes, low-latency netcode, and custom rendering pipelines.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start rounded-2xl border border-white/10 bg-[#090D16]/45 px-4 py-3 text-xs text-[#94A3B8] lg:self-auto">
            <Orbit className="h-4 w-4 text-indigo-400" />
            <span>
              <strong className="font-mono text-white">{projects.length}</strong> active initiatives
            </span>
          </div>
        </div>

        {statuses.length > 1 && (
          <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-5" role="tablist" aria-label="Filter projects by status">
            {statuses.map((status) => {
              const active = selectedStatus === status;
              return (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedStatus(status)}
                  className={`relative isolate rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'text-white' : 'border border-white/10 bg-white/[0.03] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="project-status-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-full bg-blue-600 shadow-[0_8px_20px_-8px_rgba(37,99,235,0.8)]"
                    />
                  )}
                  {status}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <motion.div layout className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 sm:gap-7">
        <AnimatePresence mode="popLayout">
          {visibleProjects.map((proj, index) => (
            <SpotlightCard
              key={proj.id}
              layout
              index={index}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3, ease: STUDIO_EASE }}
              className="catalog-card group relative flex flex-col justify-between gap-6 overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#121826]/75 p-6 backdrop-blur-2xl"
            >
              <Link
                href={`/project/${proj.id}`}
                aria-label={`View ${proj.name} project details`}
                className="absolute inset-0 z-0 rounded-[1.75rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
              />
              <div className="pointer-events-none relative z-10 min-h-0 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="catalog-card-icon flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-[#090D16] p-3.5 shadow-md sm:h-20 sm:w-20">
                    <StudioIcon src={proj.icon} alt={proj.name} fallbackType="sparkles" className="h-full w-full object-contain" />
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={proj.status} size="sm" />
                    <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-blue-400">
                      {proj.progress}%
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-white transition-colors group-hover:text-indigo-400">
                    {proj.name}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-[#94A3B8]">{proj.tagline}</p>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
                    {proj.overview || proj.tagline}
                  </p>
                </div>

                <div className="space-y-2 border-t border-white/[0.08] pt-3">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                    Tech Architecture &amp; Tags
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {proj.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-lg border border-white/10 bg-[#182234] px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-300"
                      >
                        {tech}
                      </span>
                    ))}
                    {proj.tags && proj.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg border border-blue-500/20 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[11px] text-blue-400"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pointer-events-none relative z-10 space-y-3 border-t border-white/[0.08] pt-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#94A3B8]">Milestone Progress</span>
                    <span className="font-bold text-blue-400">{proj.progress}%</span>
                  </div>
                  <AnimatedProgressBar value={proj.progress} className="h-1.5" />
                </div>

                <div className="flex min-h-11 items-center justify-between rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-2.5 text-xs font-semibold text-white transition-colors group-hover:border-blue-500/35 group-hover:bg-blue-500/[0.08]">
                  <span>Open project details</span>
                  <ExternalLink className="h-4 w-4 text-indigo-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </div>
            </SpotlightCard>
          ))}
        </AnimatePresence>
      </motion.div>
    </PageFrame>
  );
}
