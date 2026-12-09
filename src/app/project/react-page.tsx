'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import StudioIcon from '@/components/StudioIcon';
import StatusBadge from '@/components/StatusBadge';
import { AnimatedCount, PageFrame, SpotlightCard } from '@/components/MotionPrimitives';
import { fetchAndSyncCloudData } from '@/data/projectManager';
import { UpcomingProject, isVisibleInCatalog } from '@/data/config';
import { Sparkles, Orbit, Search, Cpu, Terminal, Network, Layers } from 'lucide-react';
import { StudioFeatureGrid, StudioPageHero } from '@/components/StudioPageElements';

function ProjectProgressRing({ value }: { value: number }) {
  const circumference = 163.4;
  const progress = Math.max(0, Math.min(100, value));
  const shouldReduceMotion = useReducedMotion();
  const offset = circumference * (1 - progress / 100);

  return (
    <span className="studio-progress-ring" role="img" aria-label={`${progress}% complete`}>
      <svg viewBox="0 0 60 60" aria-hidden="true">
        <circle className="studio-progress-ring-track" cx="30" cy="30" r="26" />
        <motion.circle
          className="studio-progress-ring-fill"
          cx="30"
          cy="30"
          r="26"
          initial={{ strokeDashoffset: shouldReduceMotion ? offset : circumference }}
          whileInView={{ strokeDashoffset: offset }}
          viewport={{ once: false, amount: 0.4 }}
          transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <b><AnimatedCount value={progress} suffix="%" /></b>
    </span>
  );
}

export default function ProjectPage() {
  const [projects, setProjects] = useState<UpcomingProject[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    document.title = 'Vyrith Studio - Projects';
    fetchAndSyncCloudData()
      .then((data) => setProjects(data.projects.filter(isVisibleInCatalog)))
      .catch((reason: unknown) => setLoadError(reason instanceof Error ? reason.message : 'The project catalog is temporarily unavailable.'))
      .finally(() => setLoading(false));
  }, []);

  const statuses = useMemo(() => {
    const unique = Array.from(new Set(projects.map((p) => p.status).filter(Boolean)));
    return ['All', ...unique];
  }, [projects]);

  const visibleProjects = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return projects.filter((project) => {
      const matchesStatus = selectedStatus === 'All' || project.status === selectedStatus;
      const searchableText = [
        project.name,
        project.tagline,
        project.overview,
        project.status,
        ...project.techStack,
        ...(project.tags || []),
      ].join(' ').toLocaleLowerCase();
      return matchesStatus && (!normalizedQuery || searchableText.includes(normalizedQuery));
    });
  }, [projects, query, selectedStatus]);

  return (
    <PageFrame className="studio-reference catalog-page w-full mx-auto">
      <StudioPageHero
        eyebrow="Research & game experiences"
        title={<>Ideas<br /><span className="studio-page-title-muted">in motion.</span></>}
        description="Core technology experiments spanning C++ native game loops, Luau sandboxes, low-latency netcode, and custom rendering pipelines."
        artIcons={[Sparkles, Orbit, Cpu]}
        metric={{ value: projects.length, label: 'active initiatives' }}
      />

      <StudioFeatureGrid items={[
        { icon: Cpu, title: 'C++ native game loops' },
        { icon: Terminal, title: 'Luau sandboxes' },
        { icon: Network, title: 'Low-latency netcode' },
        { icon: Layers, title: 'Custom rendering pipelines' },
      ]} />

      <div className="studio-page-toolbar">
        <label className="studio-page-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search projects or tags"
            aria-label="Search projects or tags"
          />
        </label>
        {statuses.length > 1 && (
          <div className="studio-page-segmented" role="group" aria-label="Filter projects by status">
            {statuses.map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={selectedStatus === status}
                onClick={() => setSelectedStatus(status)}
              >
                {status}
              </button>
            ))}
          </div>
        )}
      </div>

      {loadError && <p role="alert" className="studio-catalog-grid rounded-2xl border border-red-500/25 bg-red-500/[0.06] p-4 text-sm text-red-500">{loadError}</p>}
      {loading && <p role="status" className="studio-catalog-grid rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-sm text-slate-500">Loading projects...</p>}
      {!loading && !loadError && visibleProjects.length === 0 && (
        <div className="studio-catalog-grid rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-slate-500" />
          <h2 className="mt-3 text-lg font-semibold text-white">No projects found</h2>
          <p className="mt-1 text-sm text-slate-500">Try another search or choose a different status.</p>
        </div>
      )}

      <motion.div layout className="studio-catalog-grid grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 sm:gap-7">
        <AnimatePresence mode="popLayout">
          {visibleProjects.map((proj, index) => (
            <SpotlightCard
              key={proj.id}
              layout
              index={index}
              tilt
              exit={{ opacity: 0, y: -18, scale: 0.97, filter: 'blur(8px)' }}
              className="catalog-card studio-catalog-card group relative flex flex-col justify-between gap-5 overflow-hidden rounded-[1.75rem] border border-white/10 p-4 backdrop-blur-2xl sm:p-5"
            >
              <Link
                href={`/project/${proj.id}`}
                aria-label={`View ${proj.name} project details`}
                className="absolute inset-0 z-0 rounded-[1.75rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
              />
              <div className="studio-catalog-body pointer-events-none relative z-10 min-h-0 space-y-4">
              <div className="studio-catalog-visual">
                  {proj.icon && (
                    <img
                      src={proj.icon}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      decoding="async"
                      className="studio-catalog-backdrop"
                    />
                  )}
                  <div className="studio-catalog-visual-status">
                    <StatusBadge status={proj.status} size="sm" />
                  </div>
                  <div className="studio-catalog-visual-feature">
                    <div className="catalog-card-icon studio-catalog-icon flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 p-3.5 shadow-md sm:h-20 sm:w-20">
                      <StudioIcon src={proj.icon} alt={proj.name} fallbackType="sparkles" className="h-full w-full object-contain" />
                    </div>
                    <div className="studio-catalog-visual-meta">
                      <h3>{proj.name}</h3>
                      <span>{proj.tagline}</span>
                    </div>
                  </div>
                </div>

                <div className="studio-catalog-content">
                  <span className="studio-catalog-category">Tech architecture &amp; tags</span>
                  <div className="flex flex-wrap gap-1.5">
                    {proj.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="studio-catalog-tag rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold"
                      >
                        {tech}
                      </span>
                    ))}
                    {proj.tags && proj.tags.map((tag) => (
                      <span
                        key={tag}
                        className="studio-catalog-tag rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pointer-events-none relative z-10 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-4">
                <span className="text-xs font-semibold text-white">Completion</span>
                <ProjectProgressRing value={proj.progress} />
              </div>
            </SpotlightCard>
          ))}
        </AnimatePresence>
      </motion.div>
    </PageFrame>
  );
}
