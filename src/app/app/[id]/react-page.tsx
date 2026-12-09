'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowDownToLine, ArrowLeft, FileText, Sparkles } from 'lucide-react';
import DocumentationExplorer from '@/components/DocumentationExplorer';
import AppFeedbackSection from '@/components/AppFeedbackSection';
import StatusBadge from '@/components/StatusBadge';
import StudioIcon from '@/components/StudioIcon';
import { PageFrame, RevealSection } from '@/components/MotionPrimitives';
import { AppItem, getAppDocumentation, isAccessibleByLink } from '@/data/config';
import { fetchAndSyncCloudData } from '@/data/projectManager';

export default function AppDocumentationPage() {
  const params = useParams();
  const appId = (params?.id as string) || '';
  const [app, setApp] = useState<AppItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    fetchAndSyncCloudData().then(({ apps }) => {
      if (!mounted) return;
      const match = apps.find((item) => item.id === appId && isAccessibleByLink(item));
      setApp(match || null);
      if (match) document.title = `Vyrith Studio - ${match.name} Documentation`;
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [appId]);

  const handleDownload = () => {
    if (!app || app.status === 'Maintenance' || app.status === 'Discontinued' || app.downloadEnabled === false) return;
    const downloadLink = document.createElement('a');
    downloadLink.href = app.downloadUrl;
    downloadLink.download = `${app.name}.zip`;
    downloadLink.target = '_blank';
    downloadLink.rel = 'noopener noreferrer';
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
        <span className="text-xs font-mono text-[#94A3B8]">Loading application documentation...</span>
      </div>
    );
  }

  if (!app) {
    return (
      <PageFrame className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center gap-5 px-4 text-center">
        <Sparkles className="h-9 w-9 text-blue-500" />
        <h1 className="text-3xl font-bold text-white">Application not found</h1>
        <p className="text-sm text-[#94A3B8]">This application may have been removed or is no longer available.</p>
        <Link href="/appstore" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-blue-500">
          <ArrowLeft size={16} />
          Back to App Store
        </Link>
      </PageFrame>
    );
  }

  const canDownload = app.status !== 'Maintenance' && app.status !== 'Discontinued' && app.downloadEnabled !== false;

  return (
    <PageFrame className="studio-reference studio-detail-page catalog-page mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <Link href="/appstore" className="group inline-flex items-center gap-2 text-sm font-medium text-[#64748B] transition-colors hover:text-blue-500">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" />
        Back to App Store
      </Link>

      <header className="catalog-hero studio-detail-hero relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#121826] p-6 shadow-xl sm:p-10">
        <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-24 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="studio-detail-hero-copy">
          <span className="studio-detail-category">{app.category}</span>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">{app.name}</h1>
          <p className="max-w-2xl text-sm leading-7 text-[#94A3B8]">{app.description}</p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 font-mono text-xs text-[#64748B]">{app.version}</span>
            {canDownload && (
              <button onClick={handleDownload} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-blue-500">
                <ArrowDownToLine size={16} />
                Download app
              </button>
            )}
          </div>
          {app.tags && app.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {app.tags.map((tag) => (
                <span key={tag} className="studio-catalog-tag rounded-full px-3 py-1 text-xs font-medium">{tag}</span>
              ))}
            </div>
          )}
        </div>
        <div className="studio-detail-hero-visual">
          {app.icon && <img src={app.icon} alt="" aria-hidden="true" className="studio-detail-hero-backdrop" />}
          <div className="studio-detail-hero-status"><StatusBadge status={app.status} size="sm" /></div>
          <div className="studio-detail-hero-feature">
            <div className="studio-detail-hero-icon"><StudioIcon src={app.icon} alt={app.name} fallbackType="cpu" /></div>
            <div>
              <h2>{app.name}</h2>
              <span>{app.version}</span>
            </div>
          </div>
        </div>
      </header>

      <div className="studio-detail-metrics" aria-label="Application information">
        <div className="studio-detail-metric"><small>Version</small><b>{app.version}</b></div>
        <div className="studio-detail-metric"><small>Category</small><b>{app.category}</b></div>
        <div className="studio-detail-metric"><small>Status</small><b>{app.status}</b></div>
      </div>

      <RevealSection className="catalog-section rounded-[2rem] border border-white/10 bg-[#121826]/75 p-5 sm:p-8">
        <h2 className="text-xl font-bold text-white sm:text-2xl">Overview</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-[#94A3B8]">{app.description}</p>
      </RevealSection>

      <RevealSection className="catalog-section rounded-[2rem] border border-white/10 bg-[#121826]/75 p-5 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-500"><FileText size={19} /></div>
          <div>
            <h2 className="text-xl font-bold text-white sm:text-2xl">Documentation</h2>
            <p className="mt-1 text-sm text-[#94A3B8]">Guides and notes for using {app.name}.</p>
          </div>
        </div>
        <DocumentationExplorer content={getAppDocumentation(app)} />
      </RevealSection>

      <AppFeedbackSection appId={app.id} appName={app.name} />
    </PageFrame>
  );
}
