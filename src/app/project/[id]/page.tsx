'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import StudioIcon from '@/components/StudioIcon';
import StatusBadge from '@/components/StatusBadge';
import DocumentationExplorer from '@/components/DocumentationExplorer';
import { AnimatedProgressBar, PageFrame, RevealSection, STUDIO_EASE } from '@/components/MotionPrimitives';
import { useAuth } from '@/context/AuthContext';
import { fetchProjectById } from '@/data/projectManager';
import { UpcomingProject, ProjectAttachment } from '@/data/config';
import { ArrowLeft, Download, FileText, Lock, Sparkles, Image as ImageIcon, Eye, X } from 'lucide-react';

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const projectId = (params?.id as string) || '';
  const [project, setProject] = useState<UpcomingProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (projectId) {
      setLoading(true);
      fetchProjectById(projectId).then((data) => {
        if (!isMounted) return;
        if (data) {
          setProject(data);
          document.title = `Vyrith Studio - ${data.name}`;
        }
        setLoading(false);
      });
    }
    return () => {
      isMounted = false;
    };
  }, [projectId]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-[#94A3B8] font-mono">Loading Project Details...</span>
      </div>
    );
  }

  if (!project) {
    return (
      <PageFrame className="w-full max-w-4xl mx-auto px-4 py-24 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-500/30 flex items-center justify-center mx-auto text-blue-400">
          <Sparkles className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold text-white">Project Not Found</h1>
        <p className="text-xs text-[#94A3B8]">The project &quot;{projectId}&quot; does not exist or has been relocated.</p>
        <Link href="/project" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-glow transition-all">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Projects</span>
        </Link>
      </PageFrame>
    );
  }

  const handleDownloadAttachment = (att: ProjectAttachment) => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(`/project/${projectId}`)}`);
      return;
    }

    const downloadLink = document.createElement('a');
    downloadLink.href = att.url;
    downloadLink.setAttribute('download', att.name);
    downloadLink.target = '_blank';
    downloadLink.rel = 'noopener noreferrer';
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  return (
    <PageFrame className="catalog-page w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8 sm:space-y-10">
      {/* Top back */}
      <Link href="/project" className="group inline-flex items-center gap-2 text-xs font-mono text-[#94A3B8] hover:text-white transition-colors">
        <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
        <span>Back to Projects</span>
      </Link>

      {/* Header */}
      <div className="catalog-hero border border-white/10 bg-[#121826]/80 backdrop-blur-xl p-6 sm:p-10 rounded-[2rem] space-y-6 shadow-[0_0_30px_-5px_rgba(59,130,246,0.15)]">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border border-white/10 bg-[#090D16] p-3 flex items-center justify-center shrink-0 shadow-md">
            <StudioIcon src={project.icon} alt={project.name} fallbackType="sparkles" />
          </div>

          <div className="flex-1 space-y-2 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <StatusBadge status={project.status} size="sm" />
              <span className="text-xs text-[#94A3B8] font-mono">{project.tagline}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white">{project.name}</h1>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="pt-4 border-t border-white/[0.08] space-y-2">
          <div className="flex justify-between items-center text-xs font-mono">
            <span className="text-[#94A3B8]">Completion Progress</span>
            <span className="text-blue-400 font-bold">{project.progress}%</span>
          </div>
          <AnimatedProgressBar value={project.progress} />
        </div>
      </div>

      {/* Tech Stack & Overview Bento Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <RevealSection className="catalog-section border border-white/10 bg-[#121826]/70 backdrop-blur-xl p-6 sm:p-8 rounded-2xl space-y-3">
          <h2 className="text-lg font-bold text-white">Project Overview</h2>
          <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
            {project.overview || project.tagline}
          </p>
        </RevealSection>

        <RevealSection className="catalog-section border border-white/10 bg-[#121826]/60 backdrop-blur-xl p-6 rounded-2xl space-y-3">
          <h3 className="text-xs uppercase tracking-wider font-mono text-[#94A3B8]">Tech Stack &amp; Tags</h3>
          <div className="flex flex-wrap gap-2">
            {project.techStack.map(tech => (
              <span key={tech} className="px-3 py-1 rounded-lg bg-[#182234] border border-white/10 text-xs font-mono text-blue-300 font-semibold">
                {tech}
              </span>
            ))}
            {project.tags && project.tags.map(t => (
              <span key={t} className="px-3 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-xs font-mono text-blue-400">
                {t}
              </span>
            ))}
          </div>
        </RevealSection>
      </div>

      {/* Gallery Screenshots */}
      {project.galleryImages && project.galleryImages.length > 0 && (
        <RevealSection className="catalog-section border border-white/10 bg-[#121826]/70 backdrop-blur-xl p-6 sm:p-8 rounded-2xl space-y-4">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-bold text-white">Visual Previews &amp; Screenshots</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {project.galleryImages.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedImage(img)}
                className="relative group rounded-xl overflow-hidden border border-white/10 aspect-video bg-[#090D16] cursor-pointer hover:border-blue-500/50 transition-all text-left"
              >
                <img src={img} alt="screenshot" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs gap-1 font-mono">
                  <Eye className="w-4 h-4" />
                  <span>View Preview</span>
                </div>
              </button>
            ))}
          </div>
        </RevealSection>
      )}

      {/* Specifications & Documentation with Markdown & Math Renderer */}
      {project.detailedDocs && (
        <RevealSection className="catalog-section border border-white/10 bg-[#121826]/70 backdrop-blur-xl p-6 sm:p-8 rounded-2xl space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-400" />
            <span>Specifications &amp; Documentation</span>
          </h2>
          <DocumentationExplorer content={project.detailedDocs} />
        </RevealSection>
      )}

      {/* Attachments */}
      <RevealSection className="border border-white/10 bg-[#121826]/70 backdrop-blur-xl p-6 sm:p-8 rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">Project Resources &amp; Attachments</h2>
            <p className="text-xs text-[#94A3B8]">Download design specs and technical resources</p>
          </div>
          {!isAuthenticated && (
            <span className="text-[11px] text-amber-400 flex items-center gap-1 font-mono">
              <Lock className="w-3.5 h-3.5" /> Authentication Required
            </span>
          )}
        </div>

        {project.attachments && project.attachments.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {project.attachments.map((att, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleDownloadAttachment(att)}
                className="flex items-center justify-between p-3.5 rounded-xl border border-white/10 bg-[#090D16] hover:border-blue-500/40 cursor-pointer transition-all group text-left"
              >
                <div className="flex items-center gap-3 truncate">
                  <FileText className="w-5 h-5 text-blue-400 shrink-0" />
                  <div className="truncate">
                    <p className="text-xs font-mono text-white truncate font-medium">{att.name}</p>
                    {att.size && <p className="text-[10px] text-[#94A3B8] font-mono">{att.size}</p>}
                  </div>
                </div>

                <div className="shrink-0 ml-2">
                  {isAuthenticated ? (
                    <Download className="w-4 h-4 text-blue-400 group-hover:scale-110 transition-transform" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-400" />
                  )}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#94A3B8]">No attachments uploaded for this project yet.</p>
        )}
      </RevealSection>

      {/* Image Modal */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setSelectedImage(null)}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.24, ease: STUDIO_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl border border-white/20"
            >
              <button
                type="button"
                onClick={() => setSelectedImage(null)}
                aria-label="Close preview"
                className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black"
              >
                <X className="h-4 w-4" />
              </button>
              <img src={selectedImage} alt="zoomed preview" className="w-full h-full object-contain" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageFrame>
  );
}
