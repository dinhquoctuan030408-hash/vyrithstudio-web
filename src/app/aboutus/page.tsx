'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  Code2,
  Globe2,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Terminal,
  UserRound,
  Video,
  Zap,
} from 'lucide-react';
import { PageFrame, RevealSection, SpotlightCard, STUDIO_EASE } from '@/components/MotionPrimitives';
import { AboutUsContent, DEFAULT_ABOUT_US_CONTENT } from '@/data/config';

const focusIcons = [Terminal, Zap, Globe2];

export default function AboutUsPage() {
  const [about, setAbout] = useState<AboutUsContent>(DEFAULT_ABOUT_US_CONTENT);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    document.title = 'Vyrith Studio - About Us';
    let mounted = true;
    fetch('/api/studio/about', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`About Us request returned ${response.status}.`);
        return response.json();
      })
      .then((data) => {
        if (mounted && data.aboutUs) setAbout(data.aboutUs);
      })
      .catch((error) => console.error('Could not load About Us content.', error));
    return () => { mounted = false; };
  }, []);

  const safeExternalUrl = (value: string, fallback: string) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' ? url.toString() : fallback;
    } catch {
      return fallback;
    }
  };

  const focusAreas = [
    {
      title: 'Core technology',
      eyebrow: '01 / Engineering',
      description: about.coreTechnology,
    },
    {
      title: 'Next-gen gaming',
      eyebrow: '02 / Interactive worlds',
      description: about.nextGenGaming,
    },
    {
      title: 'Global scalability',
      eyebrow: '03 / Built to grow',
      description: about.globalScalability,
    },
  ];

  return (
    <PageFrame className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10 sm:space-y-12">
      {/* Editorial Hero + Bento Capabilities */}
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-white/10 bg-[#121826]/75 p-6 shadow-[0_35px_90px_-65px_rgba(37,99,235,0.8)] sm:rounded-[2.5rem] sm:p-10 lg:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 -z-10 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 -z-10 h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl" />
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="max-w-3xl">
            <motion.span
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: STUDIO_EASE }}
              className="inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-500/[0.08] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300 sm:text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Independent software &amp; game studio
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.06, ease: STUDIO_EASE }}
              className="mt-6 text-4xl font-semibold leading-[1.04] tracking-[-0.045em] text-white sm:text-6xl"
            >
              {about.heading}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.12, ease: STUDIO_EASE }}
              className="mt-5 max-w-2xl text-sm leading-7 text-[#B0BACB] sm:text-base sm:leading-8"
            >
              {about.introduction}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.18, ease: STUDIO_EASE }}
              className="mt-8 flex flex-col gap-3 sm:flex-row"
            >
              <a href="#studio-focus" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-blue-600 px-5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-blue-500">
                Explore our focus
                <ArrowDownRight className="h-4 w-4" />
              </a>
              <a href={`mailto:${about.founderEmail}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:border-blue-500/35 hover:bg-blue-500/[0.07]">
                Contact the studio
                <ArrowUpRight className="h-4 w-4 text-blue-300" />
              </a>
            </motion.div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {[
              { icon: Code2, title: 'Software', detail: 'Useful tools and systems' },
              { icon: Zap, title: 'Experiences', detail: 'Interactive worlds and games' },
              { icon: ShieldCheck, title: 'Engineering', detail: 'Built with thoughtful foundations' },
              { icon: Globe2, title: 'Research', detail: 'Ideas explored with purpose' },
            ].map(({ icon: Icon, title, detail }, index) => (
              <SpotlightCard
                key={title}
                index={index}
                className="min-h-32 rounded-2xl border border-white/[0.08] bg-[#090D16]/55 p-4 sm:p-5"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-300">
                  <Icon className="h-4 w-4" />
                </span>
                <h2 className="mt-4 text-sm font-semibold text-white">{title}</h2>
                <p className="mt-1 text-[11px] leading-5 text-[#94A3B8]">{detail}</p>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>

      {/* Founder Spotlight */}
      <RevealSection className="grid overflow-hidden rounded-[2rem] border border-white/10 bg-[#121826]/70 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="relative flex min-h-72 items-center justify-center overflow-hidden border-b border-white/[0.08] bg-gradient-to-br from-blue-500/10 via-[#121826] to-indigo-500/10 p-8 lg:border-b-0 lg:border-r">
          <div aria-hidden="true" className="dashboard-showcase-ring absolute h-56 w-56 rounded-full border border-blue-400/15" />
          <div aria-hidden="true" className="dashboard-showcase-ring dashboard-showcase-ring-inner absolute h-40 w-40 rounded-full border border-indigo-300/20" />
          <div className="relative h-40 w-40 overflow-hidden rounded-[2rem] border border-blue-300/25 bg-[#090D16] p-1 shadow-[0_25px_70px_-30px_rgba(59,130,246,0.7)] sm:h-48 sm:w-48">
            {avatarError ? (
              <div role="img" aria-label={`${about.founderName} avatar placeholder`} className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-[1.7rem] bg-gradient-to-br from-[#172b49] to-[#0b1220] text-blue-200">
                <UserRound className="h-12 w-12" strokeWidth={1.2} />
                <span className="font-mono text-xs font-semibold uppercase tracking-widest">
                  {about.founderName.split(/\s+/).map((part) => part[0]).slice(-2).join('')}
                </span>
              </div>
            ) : (
              <img src={about.founderAvatar} alt={about.founderName} className="h-full w-full rounded-[1.7rem] object-cover" onError={() => setAvatarError(true)} />
            )}
          </div>
          <span className="absolute bottom-5 left-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#090D16]/80 px-3 py-2 text-[10px] font-medium text-slate-200 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Studio leadership
          </span>
        </div>

        <div className="flex flex-col justify-center p-6 sm:p-9 lg:p-12">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-blue-300">The people behind the work</span>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{about.founderName}</h2>
          <p className="mt-1 text-sm text-[#94A3B8]">{about.founderTitle}</p>
          <p className="mt-6 max-w-2xl text-sm leading-7 text-[#B0BACB]">{about.founderBio}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <a href={`mailto:${about.founderEmail}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-blue-500">
              <Mail className="h-4 w-4" />
              {about.founderEmail}
            </a>
            <a href={`tel:${about.founderPhone}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-4 text-xs font-semibold text-[#D3DAE5] transition-all hover:-translate-y-0.5 hover:border-emerald-500/30 hover:text-white">
              <Phone className="h-4 w-4 text-emerald-300" />
              {about.founderPhone}
            </a>
          </div>
        </div>
      </RevealSection>

      {/* Studio Focus Pillars */}
      <RevealSection id="studio-focus" className="space-y-5 sm:space-y-7">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300 sm:text-xs">
              <Sparkles className="h-4 w-4" />
              Inside the studio
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">What we focus on</h2>
          </div>
          <p className="max-w-md text-xs leading-6 text-[#94A3B8] sm:text-sm">
            A connected practice: strong technical foundations, thoughtful experiences, and systems designed to grow.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3 sm:gap-5">
          {focusAreas.map((area, index) => {
            const Icon = focusIcons[index];
            return (
              <SpotlightCard
                key={area.title}
                index={index}
                className="catalog-card group relative overflow-hidden rounded-3xl border border-white/10 bg-[#121826]/70 p-6 sm:p-7"
              >
                <div aria-hidden="true" className="absolute -right-12 -top-12 h-36 w-36 rounded-full bg-blue-500/[0.06] blur-2xl transition-colors group-hover:bg-blue-500/[0.12]" />
                <div className="relative">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="mt-7 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">{area.eyebrow}</p>
                  <h3 className="mt-2 text-lg font-semibold text-white">{area.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-[#A9B4C5]">{area.description}</p>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      </RevealSection>

      {/* Social Channels */}
      <RevealSection className="rounded-[2rem] border border-white/10 bg-[#121826]/60 p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">Keep in touch</span>
            <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">Follow the studio and join the conversation.</h2>
            <p className="mt-2 text-xs leading-6 text-[#94A3B8] sm:text-sm">Find community discussions, studio updates, and short-form demos on our social channels.</p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:min-w-[480px]">
            <a href={safeExternalUrl(about.discordUrl, 'https://discord.com')} target="_blank" rel="noopener noreferrer" className="group inline-flex min-h-12 items-center gap-3 rounded-xl border border-white/10 bg-[#090D16]/50 px-4 text-xs font-semibold text-[#D3DAE5] transition-all hover:-translate-y-0.5 hover:border-indigo-400/40 hover:text-white">
              <MessageCircle className="h-4 w-4 text-indigo-300" />
              <span>Discord</span>
              <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
            <a href={safeExternalUrl(about.facebookUrl, 'https://facebook.com')} target="_blank" rel="noopener noreferrer" className="group inline-flex min-h-12 items-center gap-3 rounded-xl border border-white/10 bg-[#090D16]/50 px-4 text-xs font-semibold text-[#D3DAE5] transition-all hover:-translate-y-0.5 hover:border-blue-400/40 hover:text-white">
              <UserRound className="h-4 w-4 text-blue-300" />
              <span>Facebook</span>
              <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
            <a href={safeExternalUrl(about.tiktokUrl, 'https://tiktok.com')} target="_blank" rel="noopener noreferrer" className="group inline-flex min-h-12 items-center gap-3 rounded-xl border border-white/10 bg-[#090D16]/50 px-4 text-xs font-semibold text-[#D3DAE5] transition-all hover:-translate-y-0.5 hover:border-pink-400/40 hover:text-white">
              <Video className="h-4 w-4 text-pink-300" />
              <span>TikTok</span>
              <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>
      </RevealSection>
    </PageFrame>
  );
}
