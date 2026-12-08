'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import StudioIcon from '@/components/StudioIcon';
import StatusBadge from '@/components/StatusBadge';
import {
  AnimatedProgressBar,
  PageFrame,
  RevealSection,
  SpotlightCard,
  STUDIO_EASE,
} from '@/components/MotionPrimitives';
import { fetchAndSyncCloudData, fetchDashboardContent } from '@/data/projectManager';
import { UpcomingProject, AppItem, DashboardContent, DEFAULT_DASHBOARD_CONTENT, STUDIO_CONFIG } from '@/data/config';
import {
  ArrowRight,
  Sparkles,
  Layers,
  ExternalLink,
  Download,
  FileText,
  Award,
  ArrowUpRight,
  Orbit,
  Boxes,
  Rocket,
  MessageSquareText,
} from 'lucide-react';

export default function DashboardPage() {
  const [activeApps, setActiveApps] = useState<AppItem[]>(STUDIO_CONFIG.activeApps);
  const [upcomingProjects, setUpcomingProjects] = useState<UpcomingProject[]>(STUDIO_CONFIG.upcomingProjects);
  const [content, setContent] = useState<DashboardContent>(DEFAULT_DASHBOARD_CONTENT);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    document.title = 'Vyrith Studio - Dashboard';
    Promise.all([fetchAndSyncCloudData(), fetchDashboardContent()]).then(([data, dashboard]) => {
      setActiveApps(data.apps);
      setUpcomingProjects(data.projects);
      setContent(dashboard);
    }).catch((error) => {
      console.error('Could not load dashboard content.', error);
    });
  }, []);

  const featuredProject = upcomingProjects[0];

  return (
    <PageFrame className="dashboard-page w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-16 pt-6 sm:pb-24 sm:pt-10 space-y-12 sm:space-y-16">
      {/* SECTION 1: HERO */}
      <section className="dashboard-hero relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#121826]/65 px-5 py-9 sm:rounded-[2.5rem] sm:px-10 sm:py-14 lg:px-14 lg:py-16">
        <div aria-hidden="true" className="dashboard-hero-orbit pointer-events-none absolute -right-36 -top-40 h-[32rem] w-[32rem] rounded-full border border-blue-400/10" />
        <div aria-hidden="true" className="dashboard-hero-orbit dashboard-hero-orbit-delayed pointer-events-none absolute -right-20 -top-24 h-[24rem] w-[24rem] rounded-full border border-blue-400/10" />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
          <div className="max-w-3xl">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: STUDIO_EASE }}
              className="mb-6 inline-flex max-w-full items-center gap-2 rounded-full border border-blue-500/25 bg-blue-500/[0.08] px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-400 sm:text-xs sm:tracking-[0.2em]"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-500/10">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span>{content.heroKicker}</span>
            </motion.div>

            <motion.h1
              initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.06, ease: STUDIO_EASE }}
              className="max-w-[12ch] text-[2.5rem] font-semibold leading-[1.01] tracking-[-0.05em] text-white sm:text-6xl lg:text-[4.4rem] xl:text-[5rem]"
            >
              {content.heroTitle}
            </motion.h1>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: STUDIO_EASE }}
              className="mt-6 max-w-xl text-sm leading-7 text-[#94A3B8] sm:text-base sm:leading-8"
            >
              {content.heroDescription}
            </motion.p>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.18, ease: STUDIO_EASE }}
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap"
            >
              <Link
                href="/appstore"
                className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-blue-600 px-6 text-sm font-semibold text-white shadow-[0_12px_28px_-14px_rgba(37,99,235,0.8)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-500"
              >
                Explore the studio
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/project"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-6 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/35 hover:bg-blue-500/[0.08]"
              >
                Discover our projects
                <ArrowUpRight className="h-4 w-4 text-[#94A3B8]" />
              </Link>
              <Link
                href="/forum"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.025] px-5 text-sm font-semibold text-[#94A3B8] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500/30 hover:text-white"
              >
                <MessageSquareText className="h-4 w-4 text-blue-400" />
                Community Forum
              </Link>
            </motion.div>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.26 }}
              className="mt-9 flex flex-wrap items-center gap-4 text-xs text-[#94A3B8]"
            >
              <span className="flex -space-x-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#121826] bg-blue-500/15 text-blue-400"><Boxes size={14} /></span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#121826] bg-indigo-500/15 text-indigo-400"><Rocket size={14} /></span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#121826] bg-amber-500/15 text-amber-500"><Orbit size={14} /></span>
              </span>
              <span>Software, systems &amp; interactive worlds</span>
            </motion.div>
          </div>

          {/* Interactive Studio Ecosystem Showcase */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.14, ease: STUDIO_EASE }}
            className="dashboard-showcase relative mx-auto w-full max-w-[620px] lg:ml-auto lg:mr-0"
          >
            <div aria-hidden="true" className="absolute inset-[9%] rounded-full bg-blue-500/15 blur-3xl" />
            <div className="dashboard-showcase-frame relative aspect-[0.86/1] overflow-hidden rounded-[2rem] border border-white/10 bg-[#0c1424] p-4 shadow-[0_35px_90px_-45px_rgba(37,99,235,0.6)] sm:aspect-square sm:rounded-[2.5rem] sm:p-6">
              <div
                className="absolute inset-0 opacity-80"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 50% 45%, rgba(69, 115, 201, .22), transparent 42%), linear-gradient(rgba(148,163,184,.055) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,.055) 1px, transparent 1px)',
                  backgroundSize: 'auto, 34px 34px, 34px 34px',
                }}
              />
              <div className="relative flex h-full flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-200 backdrop-blur sm:text-[10px]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.8)]" />
                    <span className="truncate">Studio ecosystem</span>
                  </span>
                  <span className="shrink-0 font-mono text-[9px] text-slate-400 sm:text-[10px]">VYRITH / 01</span>
                </div>

                <div className="relative flex min-h-[160px] flex-1 items-center justify-center py-4 sm:min-h-[240px]">
                  <div aria-hidden="true" className="dashboard-showcase-ring absolute h-[74%] aspect-square rounded-full border border-blue-300/20" />
                  <div aria-hidden="true" className="dashboard-showcase-ring dashboard-showcase-ring-inner absolute h-[52%] aspect-square rounded-full border border-indigo-300/20" />

                  <Link
                    href={activeApps[0] ? `/app/${activeApps[0].id}` : '/appstore'}
                    title={activeApps[0]?.name || 'Explore App Store'}
                    className="dashboard-showcase-core group relative z-10 flex h-[40%] aspect-square items-center justify-center rounded-[2rem] border border-blue-200/25 bg-gradient-to-br from-blue-500/25 via-[#182d50] to-[#101827] shadow-[0_28px_80px_-28px_rgba(59,130,246,.8)] transition-transform duration-300 hover:scale-105 sm:rounded-[2.4rem]"
                  >
                    {activeApps[0] ? (
                      <StudioIcon src={activeApps[0].icon} alt={activeApps[0].name} fallbackType="cpu" />
                    ) : (
                      <Orbit className="h-12 w-12 text-blue-300 sm:h-16 sm:w-16" strokeWidth={1.2} />
                    )}
                  </Link>

                  {activeApps.slice(0, 3).map((app, index) => (
                    <Link
                      key={app.id}
                      href={`/app/${app.id}`}
                      title={app.name}
                      className={`dashboard-float-chip dashboard-float-chip-${index + 1} group absolute z-20 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-[#111d31]/90 p-2.5 shadow-xl backdrop-blur-md transition-all duration-200 hover:scale-110 hover:border-blue-400/50 sm:h-14 sm:w-14`}
                    >
                      <StudioIcon src={app.icon} alt={app.name} fallbackType="cpu" />
                    </Link>
                  ))}

                  <Link
                    href={featuredProject ? `/project/${featuredProject.id}` : '/project'}
                    className="dashboard-project-chip group absolute bottom-[5%] left-[5%] z-20 max-w-[76%] rounded-2xl border border-white/15 bg-[#111d31]/90 p-3 shadow-xl backdrop-blur-xl transition-all duration-200 hover:border-blue-400/40 sm:bottom-[8%] sm:left-[8%] sm:p-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                        <Layers size={17} />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[9px] font-semibold uppercase tracking-[0.14em] text-blue-300">In the lab</span>
                        <span className="block truncate text-xs font-semibold text-white group-hover:text-blue-200 sm:text-sm">
                          {featuredProject?.name || 'New ideas taking shape'}
                        </span>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-300" />
                    </div>
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  <Link
                    href="/appstore"
                    className="group rounded-xl border border-white/10 bg-white/[0.045] px-3.5 py-2.5 transition-colors hover:border-blue-400/30 hover:bg-white/[0.07] sm:rounded-2xl sm:px-4 sm:py-3"
                  >
                    <span className="block text-[9px] uppercase tracking-[0.1em] text-slate-400 sm:text-[10px] sm:tracking-[0.12em]">Studio apps</span>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-xl font-semibold tracking-tight text-white sm:text-2xl">{String(activeApps.length).padStart(2, '0')}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-blue-300" />
                    </div>
                  </Link>
                  <Link
                    href="/project"
                    className="group rounded-xl border border-white/10 bg-white/[0.045] px-3.5 py-2.5 transition-colors hover:border-blue-400/30 hover:bg-white/[0.07] sm:rounded-2xl sm:px-4 sm:py-3"
                  >
                    <span className="block text-[9px] uppercase tracking-[0.1em] text-slate-400 sm:text-[10px] sm:tracking-[0.12em]">Projects in view</span>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-xl font-semibold tracking-tight text-white sm:text-2xl">{String(upcomingProjects.length).padStart(2, '0')}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-blue-300" />
                    </div>
                  </Link>
                </div>

                <p className="pt-2.5 text-center text-[9px] font-medium tracking-wide text-slate-300 sm:text-[10px]">
                  Built with curiosity. Shipped with care.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SECTION 2: ACTIVE APPS */}
      <RevealSection className="space-y-6 sm:space-y-8">
        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-400">Software Catalog</span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {content.appsHeading}
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">{content.appsDescription}</p>
          </div>
          <Link
            href="/appstore"
            className="group inline-flex items-center gap-1.5 self-start rounded-full border border-blue-500/25 bg-blue-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-blue-400 transition-colors hover:bg-blue-500/20 sm:self-auto"
          >
            <span>Explore App Store</span>
            <ExternalLink className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 sm:gap-7">
          {activeApps.map((app: AppItem, index) => (
            <SpotlightCard
              key={app.id}
              index={index}
              className="catalog-card relative flex flex-col justify-between space-y-6 rounded-3xl border border-white/10 bg-[#121826]/75 p-6 backdrop-blur-2xl sm:p-7"
            >
              <Link
                href={`/app/${app.id}`}
                aria-label={`View ${app.name} details`}
                className="absolute inset-0 z-0 rounded-3xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
              />
              <div className="pointer-events-none relative z-10 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="catalog-card-icon flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[#090D16] p-2.5 shadow-md">
                    <StudioIcon src={app.icon} alt={app.name} fallbackType="cpu" />
                  </div>
                  <StatusBadge status={app.status || 'Ready'} size="sm" />
                </div>

                <div>
                  <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-blue-400">
                    {app.category}
                  </div>
                  <h3 className="text-lg font-bold text-white sm:text-xl">{app.name}</h3>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
                    {app.description}
                  </p>
                </div>
              </div>

              <div className="relative z-10 flex items-center justify-between border-t border-white/[0.08] pt-4">
                <span className="font-mono text-[11px] text-[#94A3B8]">{app.version}</span>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/app/${app.id}`}
                    className="relative z-20 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Documentation</span>
                  </Link>
                  <Link
                    href="/appstore"
                    aria-label={`Get ${app.name}`}
                    className="relative z-20 flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-blue-400 transition-colors hover:border-blue-500/35 hover:bg-white/5"
                  >
                    <Download className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>
      </RevealSection>

      {/* SECTION 3: UPCOMING PROJECTS */}
      <RevealSection className="space-y-6 sm:space-y-8">
        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-400">R&amp;D Pipeline</span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {content.projectsHeading}
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">{content.projectsDescription}</p>
          </div>
          <Link
            href="/project"
            className="group inline-flex items-center gap-1.5 self-start rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#94A3B8] transition-colors hover:border-blue-500/30 hover:text-white sm:self-auto"
          >
            <span>All Projects</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 sm:gap-7">
          {upcomingProjects.map((proj: UpcomingProject, index) => (
            <SpotlightCard
              key={proj.id}
              index={index}
              className="catalog-card group relative flex flex-col justify-between space-y-6 rounded-3xl border border-white/10 bg-[#121826]/75 p-6 backdrop-blur-2xl sm:p-7"
            >
              <Link
                href={`/project/${proj.id}`}
                aria-label={`Open ${proj.name}`}
                className="absolute inset-0 z-0 rounded-3xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
              />
              <div className="pointer-events-none relative z-10 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="catalog-card-icon flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-[#090D16] p-2">
                      <StudioIcon src={proj.icon} alt={proj.name} fallbackType="sparkles" />
                    </div>
                    <StatusBadge status={proj.status} size="sm" />
                  </div>
                  <ExternalLink className="h-4 w-4 text-[#94A3B8] transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-400" />
                </div>

                <div>
                  <h3 className="text-lg font-bold text-white transition-colors group-hover:text-blue-400 sm:text-xl">{proj.name}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
                    {proj.tagline}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {proj.techStack.map((tech: string) => (
                    <span
                      key={tech}
                      className="rounded-lg border border-white/10 bg-[#182234] px-2.5 py-0.5 font-mono text-[10px] text-blue-300"
                    >
                      {tech}
                    </span>
                  ))}
                  {proj.tags && proj.tags.map((t: string) => (
                    <span
                      key={t}
                      className="rounded-lg border border-blue-500/20 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[10px] text-blue-400"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pointer-events-none relative z-10 space-y-2 border-t border-white/[0.08] pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[11px] text-[#94A3B8]">Completion</span>
                  <span className="font-mono text-xs font-bold text-blue-400">{proj.progress}%</span>
                </div>
                <AnimatedProgressBar value={proj.progress} className="h-1.5 sm:h-2" />
              </div>
            </SpotlightCard>
          ))}
        </div>
      </RevealSection>

      {/* SECTION 4: ACHIEVEMENTS & MILESTONES */}
      <RevealSection className="space-y-6 sm:space-y-8">
        <div className="border-b border-white/[0.08] pb-5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-400">Track Record</span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">{content.achievementsHeading}</h2>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">{content.achievementsDescription}</p>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {content.achievements.map((achievement, index) => (
            <SpotlightCard
              key={achievement.id}
              index={index}
              className="catalog-card min-h-52 rounded-3xl border border-white/10 bg-[#121826]/75 p-6 sm:p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-500">
                  <Award size={21} />
                </div>
                <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 font-mono text-xs font-semibold text-blue-400">
                  {achievement.metric}
                </span>
              </div>
              <h3 className="mt-6 text-lg font-bold text-white">{achievement.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#94A3B8]">{achievement.description}</p>
            </SpotlightCard>
          ))}
        </div>
      </RevealSection>

      {/* SECTION 5: PRINCIPLES & STUDIO CTA */}
      <RevealSection className="space-y-8">
        <div className="border-b border-white/[0.08] pb-5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-400">Philosophy</span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            How we turn ideas into useful work
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            A few principles that guide the way we build software and interactive experiences.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 sm:gap-5">
          {[
            {
              title: 'Start with strong foundations',
              description: 'Clear architecture and thoughtful engineering help products stay reliable as they grow.',
              icon: Layers,
              label: '01 / ENGINEER',
            },
            {
              title: 'Make progress in real steps',
              description: 'Break ambitious ideas into focused milestones that can be built, tested, and improved.',
              icon: Orbit,
              label: '02 / ITERATE',
            },
            {
              title: 'Build for people',
              description: 'Turn complex systems into useful tools and engaging experiences people can enjoy.',
              icon: Rocket,
              label: '03 / DELIVER',
            },
          ].map((principle, index) => {
            const Icon = principle.icon;
            return (
              <SpotlightCard
                key={principle.label}
                index={index}
                className="catalog-card min-h-52 rounded-3xl border border-white/10 bg-[#121826]/75 p-5 sm:p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-[9px] font-semibold tracking-[0.12em] text-[#94A3B8]">{principle.label}</span>
                </div>
                <h3 className="mt-6 text-base font-bold leading-snug text-white sm:text-lg">{principle.title}</h3>
                <p className="mt-2 text-xs leading-6 text-[#94A3B8] sm:text-sm">{principle.description}</p>
              </SpotlightCard>
            );
          })}
        </div>

        {/* Closing Studio CTA */}
        <div className="dashboard-cta relative isolate overflow-hidden rounded-[2rem] border border-blue-500/20 bg-[#121826]/75 px-6 py-9 shadow-[0_28px_70px_-50px_rgba(37,99,235,0.5)] sm:rounded-[2.5rem] sm:px-10 sm:py-11 lg:px-14">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-28 -z-10 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-400 sm:text-xs">
                <Sparkles className="h-4 w-4" />
                The next milestone starts here
              </span>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Have an idea worth building?
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#94A3B8]">
                Explore what we are making or get to know the people and principles behind the studio.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <Link href="/project" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-blue-600 px-5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-blue-500">
                Explore projects
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/aboutus" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:border-blue-500/30 hover:bg-blue-500/[0.07]">
                Meet the studio
                <ArrowUpRight className="h-4 w-4 text-[#94A3B8]" />
              </Link>
            </div>
          </div>
        </div>
      </RevealSection>
    </PageFrame>
  );
}
