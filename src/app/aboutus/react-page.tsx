'use client';

import React, { useEffect, useState } from 'react';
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
import { PageFrame, RevealSection, SpotlightCard } from '@/components/MotionPrimitives';
import { StudioFeatureGrid, StudioPageHero } from '@/components/StudioPageElements';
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
    <PageFrame className="studio-reference catalog-page w-full mx-auto">
      <StudioPageHero
        eyebrow="Independent software & game studio"
        title={about.heading}
        description={about.introduction}
        artIcons={[Code2, Zap, Globe2]}
        actions={
          <>
            <a href="#studio-focus" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-blue-600 px-5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-blue-500">
              Explore our focus
              <ArrowDownRight className="h-4 w-4" />
            </a>
            <a href={`mailto:${about.founderEmail}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:border-blue-500/35 hover:bg-blue-500/[0.07]">
              Contact the studio
              <ArrowUpRight className="h-4 w-4 text-blue-300" />
            </a>
          </>
        }
      />

      <StudioFeatureGrid items={[
        { icon: Code2, title: 'Software', description: 'Useful tools and systems' },
        { icon: Zap, title: 'Experiences', description: 'Interactive worlds and games' },
        { icon: ShieldCheck, title: 'Engineering', description: 'Built with thoughtful foundations' },
        { icon: Globe2, title: 'Research', description: 'Ideas explored with purpose' },
      ]} />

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
