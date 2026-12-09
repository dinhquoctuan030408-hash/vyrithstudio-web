'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Eye,
  Globe2,
  Image as ImageIcon,
  LoaderCircle,
  Save,
  Sparkles,
  Upload,
} from 'lucide-react';
import MarkdownRenderer from '@/components/MarkdownRenderer';
import DocumentationExplorer from '@/components/DocumentationExplorer';
import VisibilityField from '@/components/VisibilityField';
import StatusBadge from '@/components/StatusBadge';
import StudioIcon from '@/components/StudioIcon';
import { useAuth } from '@/context/AuthContext';
import {
  AboutUsContent,
  AppItem,
  AppProjectStatus,
  DEFAULT_ABOUT_US_CONTENT,
  getAppDocumentation,
  STUDIO_CONFIG,
  UpcomingProject,
} from '@/data/config';
import {
  fetchAboutUsContent,
  fetchAndSyncCloudData,
  saveAboutUsContent,
  saveLiveApps,
  saveLiveProjects,
} from '@/data/projectManager';
import { parseEditorLines, parseEditorList } from '@/lib/studioEditorInputs';
import { uploadStudioImage } from '@/lib/studioImageUpload';

const statuses: AppProjectStatus[] = ['Ready', 'In Development', 'Maintenance', 'Discontinued', 'Alpha', 'Beta'];

const inputClass = 'mt-1.5 w-full rounded-xl border border-white/10 bg-[#090D16] px-3.5 py-3 text-sm text-white outline-none transition-colors placeholder:text-slate-500 focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500/10';
const labelClass = 'block text-xs font-medium text-slate-300';

function Field({
  label,
  value,
  onChange,
  type = 'text',
  multiline = false,
  rows = 4,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <label className={labelClass}>
      {label}
      {multiline ? (
        <textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={`${inputClass} resize-y leading-6`} />
      ) : (
        <input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={inputClass} />
      )}
    </label>
  );
}

function ImageUploadButton({
  label,
  disabled,
  onUpload,
}: {
  label: string;
  disabled: boolean;
  onUpload: (file: File) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          void onUpload(file).finally(() => {
            if (inputRef.current) inputRef.current.value = '';
          });
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-blue-400/20 bg-blue-500/10 px-3 text-xs font-semibold text-blue-200 hover:bg-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Upload className="h-3.5 w-3.5" />
        {label}
      </button>
    </>
  );
}

function EditorPreview({
  app,
  project,
}: {
  app?: AppItem;
  project?: UpcomingProject;
}) {
  if (app) {
    return (
      <div className="space-y-5">
        <article className="rounded-3xl border border-white/10 bg-[#121826]/80 p-5 sm:p-7">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 shrink-0 rounded-2xl border border-white/10 bg-[#090D16] p-2.5">
              <StudioIcon src={app.icon} alt={app.name || 'App icon'} fallbackType="cpu" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-white">{app.name || 'Untitled app'}</h2>
                <StatusBadge status={app.status || 'Ready'} size="sm" />
              </div>
              <p className="mt-1 text-xs text-blue-300">{app.category} · {app.version}</p>
            </div>
          </div>
          <p className="mt-5 text-sm leading-7 text-slate-300">{app.description || 'Your app summary will appear here.'}</p>
          <p className="mt-3 break-all text-xs text-slate-400">Rating: {app.rating} · Downloads {app.downloadEnabled === false ? 'paused' : 'enabled'} · {app.downloadUrl || 'No download URL set'}</p>
          {!!app.tags?.length && (
            <div className="mt-4 flex flex-wrap gap-2">
              {app.tags.map((tag) => <span key={tag} className="studio-catalog-tag rounded-full px-3 py-1 text-[11px]">{tag}</span>)}
            </div>
          )}
        </article>
        <section className="rounded-3xl border border-white/10 bg-[#121826]/70 p-5 sm:p-7">
          <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">Documentation preview</p>
          <MarkdownRenderer content={getAppDocumentation(app)} />
        </section>
      </div>
    );
  }

  if (project) {
    return (
      <div className="space-y-5">
        <article className="rounded-3xl border border-white/10 bg-[#121826]/80 p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="h-12 w-12 shrink-0 rounded-2xl border border-white/10 bg-[#090D16] p-2.5">
                <StudioIcon src={project.icon} alt={project.name || 'Project icon'} fallbackType="sparkles" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold text-white">{project.name || 'Untitled project'}</h2>
                <p className="mt-1 text-xs text-slate-400">{project.tagline}</p>
              </div>
            </div>
            <StatusBadge status={project.status} size="sm" />
          </div>
          <p className="mt-5 text-sm leading-7 text-slate-300">{project.overview || 'Your project overview will appear here.'}</p>
          {project.projectUrl && <p className="mt-3 break-all text-xs text-slate-400">Project link: {project.projectUrl}</p>}
          <div className="mt-5 flex items-center justify-between text-xs">
            <span className="text-slate-400">Progress</span>
            <span className="font-mono text-blue-300">{project.progress}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#090D16]">
            <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-400" style={{ width: `${project.progress}%` }} />
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {project.techStack.map((item) => <span key={item} className="studio-catalog-tag rounded-full px-3 py-1 text-[11px]">{item}</span>)}
            {project.tags?.map((item) => <span key={item} className="studio-catalog-tag rounded-full px-3 py-1 text-[11px]">{item}</span>)}
          </div>
        </article>
        {!!project.galleryImages?.length && (
          <section className="rounded-3xl border border-white/10 bg-[#121826]/70 p-5 sm:p-7">
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-300">Gallery</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {project.galleryImages.map((image, index) => (
                <img key={`${image}-${index}`} src={image} alt={`${project.name || 'Project'} preview ${index + 1}`} className="max-h-64 w-full rounded-2xl border border-white/10 object-cover" />
              ))}
            </div>
          </section>
        )}
        {!!project.attachments?.length && (
          <section className="rounded-3xl border border-white/10 bg-[#121826]/70 p-5 sm:p-7">
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-300">Attachments</p>
            <ul className="space-y-2 text-xs text-slate-300">
              {project.attachments.map((attachment, index) => <li key={`${attachment.name}-${index}`} className="break-all">{attachment.name} · {attachment.url}</li>)}
            </ul>
          </section>
        )}
        <section className="rounded-3xl border border-white/10 bg-[#121826]/70 p-5 sm:p-7">
          <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-300">Project documentation preview</p>
          <MarkdownRenderer content={project.detailedDocs || project.overview || ''} />
        </section>
      </div>
    );
  }

  return null;
}

export default function PanelEditorPage() {
  const params = useParams<{ editor: string[] }>();
  const section = params.editor?.[0] || '';
  const recordId = params.editor?.[1] || '';
  const editorPath = params.editor?.join('/') || '';
  const router = useRouter();
  const { user, isAuthenticated, isAuthLoading } = useAuth();
  const isFounder = user?.role === 'FOUNDER'
    || user?.role === 'ADMIN'
    || user?.email?.toLowerCase() === STUDIO_CONFIG.founderAuth.email.toLowerCase();
  const isAbout = section === 'aboutus' && !recordId;
  const kind = section === 'apps' ? 'app' : section === 'projects' ? 'project' : isAbout ? 'about' : '';
  const isNew = recordId === 'new';

  const [app, setApp] = useState<AppItem | null>(null);
  const [project, setProject] = useState<UpcomingProject | null>(null);
  const [about, setAbout] = useState<AboutUsContent>(DEFAULT_ABOUT_US_CONTENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [projectAttachments, setProjectAttachments] = useState('[]');
  const [appTagsInput, setAppTagsInput] = useState('');
  const [projectTagsInput, setProjectTagsInput] = useState('');
  const [projectTechStackInput, setProjectTechStackInput] = useState('');
  const [projectGalleryImagesInput, setProjectGalleryImagesInput] = useState('');
  const [imageUploading, setImageUploading] = useState(false);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent(`/panel/${editorPath}`)}`);
      return;
    }
    if (!isFounder) {
      router.replace('/dashboard');
      return;
    }
    if (!kind) {
      setError('This editor page does not exist.');
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);
    setError('');
    const load = async () => {
      try {
        if (kind === 'about') {
          const content = await fetchAboutUsContent();
          if (mounted) setAbout(content);
          return;
        }

        const data = await fetchAndSyncCloudData();
        if (!mounted) return;
        if (kind === 'app') {
          if (isNew) {
            setAppTagsInput('');
            setApp({
              id: `app-${Date.now().toString(36)}`,
              visibility: 'everyone',
              name: '',
              category: 'Software Tool',
              rating: 5,
              description: '',
              icon: '/icons/vyrithcode.png',
              version: 'v1.0.0',
              status: 'Ready',
              tags: [],
              downloadUrl: '',
              downloadEnabled: true,
              detailedDocs: '## Overview\nDescribe what this application does.\n\n## Getting started\nAdd installation and setup instructions here.\n\n## Features\n- Add key application features.',
            });
          } else {
            const match = data.apps.find((item) => item.id === recordId);
            if (!match) throw new Error('This app could not be found. Return to the panel and refresh the app list.');
            const tags = match.tags || [];
            setAppTagsInput(tags.join('\n'));
            setApp({ ...match, visibility: match.visibility || 'everyone', detailedDocs: getAppDocumentation(match), tags });
          }
        } else {
          if (isNew) {
            setProjectTagsInput('');
            setProjectTechStackInput('Luau');
            setProjectGalleryImagesInput('');
            setProject({
              id: `proj-${Date.now().toString(36)}`,
              visibility: 'everyone',
              name: '',
              tagline: 'Roblox Experience',
              status: 'In Development',
              progress: 0,
              icon: '/icons/prj1.png',
              techStack: ['Luau'],
              tags: [],
              projectUrl: '',
              overview: '',
              detailedDocs: '## Project overview\nDescribe this project and its current direction.',
              galleryImages: [],
              attachments: [],
            });
            setProjectAttachments('[]');
          } else {
            const match = data.projects.find((item) => item.id === recordId);
            if (!match) throw new Error('This project could not be found. Return to the panel and refresh the project list.');
            const tags = match.tags || [];
            const techStack = match.techStack || [];
            const galleryImages = match.galleryImages || [];
            setProjectTagsInput(tags.join('\n'));
            setProjectTechStackInput(techStack.join('\n'));
            setProjectGalleryImagesInput(galleryImages.join('\n'));
            setProject({
              ...match,
              visibility: match.visibility || 'everyone',
              tags,
              techStack,
              galleryImages,
              attachments: match.attachments || [],
            });
            setProjectAttachments(JSON.stringify(match.attachments || [], null, 2));
          }
        }
      } catch (loadError) {
        if (mounted) setError(loadError instanceof Error ? loadError.message : 'Could not load this editor.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => { mounted = false; };
  }, [isAuthLoading, isAuthenticated, isFounder, isNew, kind, editorPath, recordId, router]);

  useEffect(() => {
    document.title = kind === 'about'
      ? 'Edit About Us - Vyrith Studio'
      : `Edit ${kind === 'app' ? 'App' : 'Project'} - Vyrith Studio`;
  }, [kind]);

  const backHref = kind === 'app'
    ? '/panel?tab=apps'
    : kind === 'project'
      ? '/panel?tab=projects'
      : kind === 'about'
        ? '/panel?tab=about'
        : '/panel';
  const title = kind === 'about' ? 'About Us' : kind === 'app' ? 'App editor' : 'Project editor';

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (imageUploading) {
      setError('Wait for the image upload to finish before saving.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (kind === 'about') {
        const success = await saveAboutUsContent(about);
        if (!success) throw new Error('About Us could not be saved. Check the connection and try again.');
        setNotice('About Us changes have been saved.');
        return;
      }
      const data = await fetchAndSyncCloudData();
      if (kind === 'app' && app) {
        if (!app.name.trim() || !app.category.trim() || !app.version.trim()) {
          throw new Error('Add an app name, category, and version before saving.');
        }
        const nextApp = { ...app, tags: parseEditorList(appTagsInput) };
        const nextApps = isNew
          ? [...data.apps.filter((item) => item.id !== nextApp.id), nextApp]
          : data.apps.map((item) => item.id === nextApp.id ? nextApp : item);
        if (!await saveLiveApps(nextApps)) throw new Error('App changes could not be saved. Check the connection and data size.');
        setApp(nextApp);
        setNotice('App changes have been saved.');
        if (isNew) router.replace(`/panel/apps/${nextApp.id}`);
      } else if (kind === 'project' && project) {
        if (!project.name.trim() || !project.tagline.trim()) {
          throw new Error('Add a project name and tagline before saving.');
        }
        let attachments = project.attachments || [];
        const galleryImages = parseEditorLines(projectGalleryImagesInput);
        if (galleryImages.length > 5) throw new Error('A project can have at most 5 gallery images.');
        try {
          const parsed: unknown = JSON.parse(projectAttachments);
          if (!Array.isArray(parsed) || parsed.some((item) => !item || typeof item !== 'object' || typeof item.name !== 'string' || typeof item.url !== 'string')) {
            throw new Error('Attachments must be a JSON array of objects containing name and url.');
          }
          attachments = parsed;
        } catch {
          throw new Error('Attachments must be valid JSON: use an array of objects with name and url fields.');
        }
        const nextProject = {
          ...project,
          techStack: parseEditorList(projectTechStackInput),
          tags: parseEditorList(projectTagsInput),
          galleryImages,
          attachments,
        };
        const nextProjects = isNew
          ? [...data.projects.filter((item) => item.id !== nextProject.id), nextProject]
          : data.projects.map((item) => item.id === nextProject.id ? nextProject : item);
        if (!await saveLiveProjects(nextProjects)) throw new Error('Project changes could not be saved. Check the connection and data size.');
        setProject(nextProject);
        setNotice('Project changes have been saved.');
        if (isNew) router.replace(`/panel/projects/${nextProject.id}`);
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (file: File, onUploaded: (url: string) => void) => {
    setError('');
    setNotice('');
    setImageUploading(true);
    try {
      const url = await uploadStudioImage(file);
      onUploaded(url);
      setNotice('Image uploaded. Save changes to publish it.');
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload this image.');
    } finally {
      setImageUploading(false);
    }
  };

  const previewApp = app ? { ...app, tags: parseEditorList(appTagsInput) } : null;
  const previewProject = project ? {
    ...project,
    techStack: parseEditorList(projectTechStackInput),
    tags: parseEditorList(projectTagsInput),
    galleryImages: parseEditorLines(projectGalleryImagesInput),
  } : null;

  if (isAuthLoading || !isAuthenticated || !isFounder || loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <LoaderCircle className="h-8 w-8 animate-spin text-blue-400" />
      </div>
    );
  }

  if (!kind || error && !app && !project && kind !== 'about') {
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center px-4 text-center">
        <p role="alert" className="text-sm text-rose-300">{error || 'This editor page does not exist.'}</p>
        <Link href={backHref} className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5">
          <ArrowLeft className="h-4 w-4" /> Back to panel
        </Link>
      </div>
    );
  }

  return (
    <div className="studio-panel mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="panel-header panel-surface mb-6 flex flex-col gap-4 rounded-[2rem] border border-white/10 bg-[#121826]/80 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <Link href={backHref} className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-slate-400 transition-colors hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Back to admin panel
          </Link>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10 text-blue-300">
              {kind === 'project' ? <ImageIcon className="h-5 w-5" /> : kind === 'about' ? <Globe2 className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">Founder workspace · Content manager</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => { setPreview((value) => !value); setError(''); setNotice(''); }} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ${preview ? 'border-blue-400/35 bg-blue-500/10 text-blue-200' : 'border-white/10 bg-white/[0.035] text-slate-200 hover:border-blue-400/30 hover:text-white'}`}>
            <Eye className="h-4 w-4" />
            {preview ? 'Continue editing' : 'Preview changes'}
          </button>
          {!preview && (
            <button form="studio-editor-form" type="submit" disabled={saving || imageUploading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-[0_10px_28px_-14px_rgba(59,130,246,0.8)] transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60">
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : notice ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {saving ? 'Saving...' : notice ? 'Saved' : 'Save changes'}
            </button>
          )}
        </div>
      </div>

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-blue-400/15 bg-blue-500/[0.06] p-4 text-xs leading-5 text-slate-300">
        <Eye className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
        <p>Changes are drafts until saved. Use <strong className="text-white">Preview changes</strong> to inspect the current draft before publishing.</p>
      </div>
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</p>}
      {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{notice}</p>}

      {preview ? (
        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-[2rem] border border-white/10 bg-[#090D16]/70 p-4 sm:p-8">
          <div className="mb-6 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">
            <Eye className="h-4 w-4" /> Draft preview
          </div>
          {kind === 'about' ? (
              <div className="mx-auto max-w-5xl space-y-5">
                <section className="panel-card overflow-hidden p-6 sm:p-9">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">About Vyrith Studio</p>
                  <h2 className="mt-3 text-3xl font-bold text-white">{about.heading || 'Your studio heading'}</h2>
                  <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300">{about.introduction || 'Your studio introduction will appear here.'}</p>
                </section>
                <section className="panel-card grid gap-6 p-6 sm:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)] sm:p-9">
                  <div>
                    <div className="flex items-center gap-4">
                      <img src={about.founderAvatar} alt={about.founderName || 'Founder'} className="h-16 w-16 rounded-2xl border border-white/10 object-cover" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wider text-blue-300">{about.founderTitle}</p>
                        <h3 className="mt-1 text-2xl font-bold text-white">{about.founderName || 'Founder name'}</h3>
                      </div>
                    </div>
                    <p className="mt-5 text-sm leading-7 text-slate-300">{about.founderBio || 'The founder biography will appear here.'}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-[#090D16]/55 p-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Contact</p>
                    <p className="mt-3 break-all text-sm font-medium text-white">{about.founderEmail || 'Email not set'}</p>
                    <p className="mt-1 text-sm text-slate-400">{about.founderPhone || 'Phone not set'}</p>
                    <div className="mt-5 border-t border-white/[0.08] pt-4">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Social profiles</p>
                      <div className="mt-3 space-y-2 text-xs text-slate-300">
                        <p className="break-all">Discord · {about.discordUrl || 'Not set'}</p>
                        <p className="break-all">Facebook · {about.facebookUrl || 'Not set'}</p>
                        <p className="break-all">TikTok · {about.tiktokUrl || 'Not set'}</p>
                      </div>
                    </div>
                  </div>
                </section>
                <section>
                  <div className="mb-3"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-300">Our focus</p><h3 className="mt-1 text-lg font-bold text-white">What we build around</h3></div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[about.coreTechnology, about.nextGenGaming, about.globalScalability].map((description, index) => (
                      <article key={index} className="panel-card p-5">
                        <h4 className="font-semibold text-white">{['Core technology', 'Next-gen gaming', 'Global scalability'][index]}</h4>
                        <p className="mt-2 text-sm leading-6 text-slate-300">{description || 'Add a short description in the editor.'}</p>
                      </article>
                    ))}
                  </div>
                </section>
              </div>
          ) : <EditorPreview app={previewApp || undefined} project={previewProject || undefined} />}
        </motion.section>
      ) : (
        <form id="studio-editor-form" onSubmit={handleSave} className={`grid items-start gap-5 ${kind === 'about' ? 'mx-auto max-w-5xl grid-cols-1' : 'xl:grid-cols-[minmax(0,1fr)_300px]'}`}>
          <div className="space-y-5">
            {kind === 'app' && app && (
              <>
                <section className="rounded-3xl border border-white/10 bg-[#121826]/75 p-5 sm:p-7">
                  <div className="mb-5">
                    <h2 className="font-semibold text-white">App details</h2>
                    <p className="mt-1 text-xs text-slate-400">The name, summary, and release details shown in the App Store.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="App name" value={app.name} onChange={(value) => setApp({ ...app, name: value })} />
                    <Field label="Category" value={app.category} onChange={(value) => setApp({ ...app, category: value })} />
                    <Field label="Version" value={app.version} onChange={(value) => setApp({ ...app, version: value })} />
                    <label className={labelClass}>Status<select value={app.status} onChange={(event) => setApp({ ...app, status: event.target.value as AppProjectStatus })} className={inputClass}>{statuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
                    <VisibilityField value={app.visibility} onChange={(visibility) => setApp({ ...app, visibility })} className={inputClass} />
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1"><Field label="Icon URL" value={app.icon} onChange={(value) => setApp({ ...app, icon: value })} /></div>
                      <ImageUploadButton label="Upload" disabled={imageUploading} onUpload={(file) => handleImageUpload(file, (url) => setApp((current) => current ? { ...current, icon: url } : current))} />
                    </div>
                    <Field label="Download URL" value={app.downloadUrl} onChange={(value) => setApp({ ...app, downloadUrl: value })} />
                    <Field label="Description" value={app.description} onChange={(value) => setApp({ ...app, description: value })} multiline rows={4} />
                    <Field label="Tags (comma or line separated)" value={appTagsInput} onChange={setAppTagsInput} multiline rows={4} />
                    <label className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#090D16]/70 p-4 sm:col-span-2">
                      <span><span className="block text-sm font-medium text-white">Enable downloads</span><span className="mt-1 block text-xs text-slate-400">Allow visitors to download this app from the App Store.</span></span>
                      <input type="checkbox" checked={app.downloadEnabled !== false} onChange={(event) => setApp({ ...app, downloadEnabled: event.target.checked })} className="h-5 w-5 accent-blue-500" />
                    </label>
                  </div>
                </section>
                <section className="rounded-3xl border border-white/10 bg-[#121826]/75 p-5 sm:p-7">
                  <h2 className="font-semibold text-white">Documentation</h2>
                  <p className="mb-4 mt-1 text-xs text-slate-400">Organize Markdown by section in Explorer and preview each section while editing.</p>
                  <DocumentationExplorer
                    content={app.detailedDocs || ''}
                    editable
                    onChange={(detailedDocs) => setApp((current) => current ? { ...current, detailedDocs } : current)}
                  />
                </section>
              </>
            )}
            {kind === 'project' && project && (
              <>
                <section className="rounded-3xl border border-white/10 bg-[#121826]/75 p-5 sm:p-7">
                  <div className="mb-5">
                    <h2 className="font-semibold text-white">Project details</h2>
                    <p className="mt-1 text-xs text-slate-400">The title, status, progress, and summary shown in the Projects catalog.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Project name" value={project.name} onChange={(value) => setProject({ ...project, name: value })} />
                    <Field label="Tagline" value={project.tagline} onChange={(value) => setProject({ ...project, tagline: value })} />
                    <label className={labelClass}>Status<select value={project.status} onChange={(event) => setProject({ ...project, status: event.target.value as AppProjectStatus })} className={inputClass}>{statuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
                    <VisibilityField value={project.visibility} onChange={(visibility) => setProject({ ...project, visibility })} className={inputClass} />
                    <label className={labelClass}>Progress · {project.progress}%<input type="range" min="0" max="100" value={project.progress} onChange={(event) => setProject({ ...project, progress: Number(event.target.value) })} className="mt-4 w-full accent-blue-500" /></label>
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1"><Field label="Icon URL" value={project.icon} onChange={(value) => setProject({ ...project, icon: value })} /></div>
                      <ImageUploadButton label="Upload" disabled={imageUploading} onUpload={(file) => handleImageUpload(file, (url) => setProject((current) => current ? { ...current, icon: url } : current))} />
                    </div>
                    <Field label="Project URL" value={project.projectUrl} onChange={(value) => setProject({ ...project, projectUrl: value })} />
                    <Field label="Overview" value={project.overview || ''} onChange={(value) => setProject({ ...project, overview: value })} multiline rows={4} />
                    <Field label="Tech stack (comma or line separated)" value={projectTechStackInput} onChange={setProjectTechStackInput} multiline rows={4} />
                    <Field label="Tags (comma or line separated)" value={projectTagsInput} onChange={setProjectTagsInput} multiline rows={4} />
                  </div>
                </section>
                <section className="rounded-3xl border border-white/10 bg-[#121826]/75 p-5 sm:p-7">
                  <h2 className="font-semibold text-white">Documentation & media</h2>
                  <p className="mb-4 mt-1 text-xs text-slate-400">Organize project Markdown by section and preview updates as you edit.</p>
                  <DocumentationExplorer
                    content={project.detailedDocs || ''}
                    editable
                    onChange={(detailedDocs) => setProject((current) => current ? { ...current, detailedDocs } : current)}
                  />
                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <p className="text-xs font-medium text-slate-300">Gallery images</p>
                      <ImageUploadButton
                        label="Upload image"
                        disabled={imageUploading || parseEditorLines(projectGalleryImagesInput).length >= 5}
                        onUpload={(file) => handleImageUpload(file, (url) => setProjectGalleryImagesInput((current) => [...parseEditorLines(current), url].join('\n')))}
                      />
                    </div>
                    <Field label="Image URLs (one per line)" value={projectGalleryImagesInput} onChange={setProjectGalleryImagesInput} multiline rows={4} />
                    <p className="mt-1 text-[10px] text-slate-500">Up to 5 images. Uploaded images are stored remotely.</p>
                  </div>
                  <div className="mt-4">
                    <Field label="Attachments (JSON array with name and url)" value={projectAttachments} onChange={setProjectAttachments} multiline rows={6} />
                  </div>
                </section>
              </>
            )}
            {kind === 'about' && (
              <section className="rounded-3xl border border-white/10 bg-[#121826]/75 p-5 sm:p-7">
                <div className="mb-6">
                  <h2 className="font-semibold text-white">Public About Us content</h2>
                  <p className="mt-1 text-xs leading-5 text-slate-400">Update studio information, leadership details, and links. Use preview before saving.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {([
                    ['heading', 'Page heading', false],
                    ['introduction', 'Introduction', true],
                    ['founderName', 'Founder name', false],
                    ['founderTitle', 'Founder title', false],
                    ['founderEmail', 'Founder email', false],
                    ['founderPhone', 'Founder phone', false],
                    ['founderAvatar', 'Founder avatar URL', false],
                    ['founderBio', 'Founder biography', true],
                    ['discordUrl', 'Discord URL', false],
                    ['facebookUrl', 'Facebook URL', false],
                    ['tiktokUrl', 'TikTok URL', false],
                    ['coreTechnology', 'Core technology', true],
                    ['nextGenGaming', 'Next-gen gaming', true],
                    ['globalScalability', 'Global scalability', true],
                  ] as [keyof AboutUsContent, string, boolean][]).map(([field, label, multiline]) => (
                    <div key={field} className={multiline ? 'sm:col-span-2' : ''}>
                      <Field label={label} value={about[field]} type={field === 'founderEmail' ? 'email' : field.endsWith('Url') ? 'url' : 'text'} onChange={(value) => setAbout({ ...about, [field]: value })} multiline={multiline} rows={field === 'founderBio' ? 5 : 3} />
                    </div>
                  ))}
                </div>
              </section>
            )}
            <div className="flex justify-end">
              <button type="submit" disabled={saving || imageUploading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60">
                {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
          <aside className={`space-y-4 ${kind === 'about' ? 'hidden' : 'xl:sticky xl:top-28'}`}>
            <div className="rounded-3xl border border-white/10 bg-[#121826]/70 p-5">
              <p className="text-xs font-semibold text-white">Editor guide</p>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-400">
                <li>1. Update the fields on this page.</li>
                <li>2. Select <strong className="text-slate-200">Preview changes</strong> to review the draft.</li>
                <li>3. Save only when everything looks right.</li>
              </ul>
              {(!isNew || kind === 'about') && (
                <Link href={kind === 'app' ? `/app/${recordId}` : kind === 'project' ? `/project/${recordId}` : '/aboutus'} target="_blank" className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-blue-300 hover:text-blue-200">
                  Open published page <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
            {kind === 'app' && app && (
              <div className="rounded-3xl border border-white/10 bg-[#121826]/70 p-5">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-[#090D16] p-2"><StudioIcon src={app.icon} alt={app.name} fallbackType="cpu" /></div>
                  <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{app.name || 'Untitled app'}</p><p className="text-[11px] text-slate-400">{app.version}</p></div>
                </div>
              </div>
            )}
            {kind === 'project' && project && (
              <div className="rounded-3xl border border-white/10 bg-[#121826]/70 p-5">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-[#090D16] p-2"><StudioIcon src={project.icon} alt={project.name} fallbackType="sparkles" /></div>
                  <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{project.name || 'Untitled project'}</p><p className="text-[11px] text-slate-400">{project.progress}% complete</p></div>
                </div>
              </div>
            )}
          </aside>
        </form>
      )}
    </div>
  );
}
