'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness, ExternalLink, Github, LoaderCircle, Plus, Save, Trash2, X } from 'lucide-react';
import type { CommunityShowcaseProject } from '@/lib/showcaseTypes';
import { MAX_SHOWCASE_PROJECTS } from '@/lib/showcaseTypes';

interface Draft {
  name: string;
  tagline: string;
  description: string;
  websiteUrl: string;
  repositoryUrl: string;
  coverImageUrl: string;
  tags: string;
}

const EMPTY_DRAFT: Draft = { name: '', tagline: '', description: '', websiteUrl: '', repositoryUrl: '', coverImageUrl: '', tags: '' };

export default function ProjectShowcase({ uid, isOwnProfile }: { uid: string; isOwnProfile: boolean }) {
  const [projects, setProjects] = useState<CommunityShowcaseProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(`/api/community/showcase?uid=${encodeURIComponent(uid)}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Could not load projects.');
        setProjects(data.projects as CommunityShowcaseProject[]);
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError') setError(reason.message);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [uid]);

  useEffect(() => {
    const targetId = window.location.hash.slice(1);
    if (!targetId.startsWith('showcase-')) return;
    requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }, [projects]);

  const editingProject = useMemo(() => projects.find((project) => project.id === editingId), [editingId, projects]);

  const openCreate = () => {
    setEditingId('');
    setDraft(EMPTY_DRAFT);
    setError('');
    setEditorOpen(true);
  };

  const openEdit = (project: CommunityShowcaseProject) => {
    setEditingId(project.id);
    setDraft({
      name: project.name,
      tagline: project.tagline,
      description: project.description,
      websiteUrl: project.websiteUrl,
      repositoryUrl: project.repositoryUrl,
      coverImageUrl: project.coverImageUrl,
      tags: project.tags.join(', '),
    });
    setError('');
    setEditorOpen(true);
  };

  const saveProject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      name: draft.name.trim(),
      tagline: draft.tagline.trim(),
      description: draft.description.trim(),
      websiteUrl: draft.websiteUrl.trim(),
      repositoryUrl: draft.repositoryUrl.trim(),
      coverImageUrl: draft.coverImageUrl.trim(),
      tags: draft.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    };
    try {
      const response = await fetch(editingId ? `/api/community/showcase/${encodeURIComponent(editingId)}` : '/api/community/showcase', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Project could not be saved.');
      const project = data.project as CommunityShowcaseProject;
      setProjects((current) => editingId
        ? current.map((item) => item.id === project.id ? project : item)
        : [project, ...current]);
      setEditorOpen(false);
      setDraft(EMPTY_DRAFT);
      setEditingId('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Project could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const deleteProject = async (project: CommunityShowcaseProject) => {
    if (!window.confirm(`Remove “${project.name}” from your showcase?`)) return;
    setDeletingId(project.id);
    setError('');
    try {
      const response = await fetch(`/api/community/showcase/${encodeURIComponent(project.id)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Project could not be deleted.');
      setProjects((current) => current.filter((item) => item.id !== project.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Project could not be deleted.');
    } finally {
      setDeletingId('');
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-300">Selected work</p><h2 className="mt-1 text-xl font-bold text-white">Project showcase</h2><p className="mt-1 text-sm text-slate-400">Share the projects you want people to discover.</p></div>
        {isOwnProfile && <button type="button" onClick={openCreate} disabled={projects.length >= MAX_SHOWCASE_PROJECTS} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"><Plus className="h-4 w-4" /> Add project</button>}
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3 text-sm text-red-300">{error}</p>}
      {loading ? <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.025] p-10 text-sm text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading showcase...</div>
        : projects.length ? <div className="grid gap-4 sm:grid-cols-2">{projects.map((project) => <article key={project.id} id={`showcase-${project.id}`} className="overflow-hidden rounded-2xl border border-white/10 bg-[#121826]/65 transition-colors hover:border-indigo-400/20">
          {project.coverImageUrl ? <img src={project.coverImageUrl} alt={`${project.name} cover`} loading="lazy" decoding="async" className="h-40 w-full border-b border-white/[0.08] bg-[#090D16] object-cover" /> : <div className="flex h-28 items-end bg-gradient-to-br from-indigo-500/15 via-blue-500/[0.07] to-transparent p-4"><BriefcaseBusiness className="h-8 w-8 text-indigo-300/80" /></div>}
          <div className="space-y-3 p-4">
            <div><h3 className="text-base font-bold text-white">{project.name}</h3><p className="mt-1 text-xs font-medium text-indigo-200">{project.tagline}</p></div>
            {project.description && <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-6 text-slate-400">{project.description}</p>}
            {!!project.tags.length && <div className="flex flex-wrap gap-1.5">{project.tags.map((tag) => <span key={tag} className="rounded-full border border-indigo-400/15 bg-indigo-500/[0.07] px-2.5 py-1 text-[10px] font-semibold text-indigo-200">{tag}</span>)}</div>}
            <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-3">
              <a href={project.websiteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-500/20"><ExternalLink className="h-3.5 w-3.5" /> Visit project</a>
              {project.repositoryUrl && <a href={project.repositoryUrl} target="_blank" rel="noopener noreferrer" aria-label="Open source repository" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:bg-white/[0.05] hover:text-white"><Github className="h-4 w-4" /></a>}
              {isOwnProfile && <div className="ml-auto flex gap-1.5"><button type="button" onClick={() => openEdit(project)} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.05]">Edit</button><button type="button" disabled={deletingId === project.id} onClick={() => void deleteProject(project)} aria-label={`Delete ${project.name}`} className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-400/15 text-red-300 hover:bg-red-400/[0.08] disabled:opacity-50">{deletingId === project.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}</button></div>}
            </div>
          </div>
        </article>)}</div>
          : <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-12 text-center"><BriefcaseBusiness className="mx-auto h-8 w-8 text-slate-500" /><h3 className="mt-3 font-semibold text-white">No projects showcased yet</h3><p className="mt-1 text-sm text-slate-400">{isOwnProfile ? 'Add a project to share your work on your profile.' : 'This member has not added a project yet.'}</p>{isOwnProfile && <button type="button" onClick={openCreate} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"><Plus className="h-4 w-4" /> Add your first project</button>}</div>}
      {isOwnProfile && <p className="text-[11px] text-slate-500">You can showcase up to {MAX_SHOWCASE_PROJECTS} projects. Project links must use HTTPS.</p>}

      {editorOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setEditorOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="showcase-editor-title" className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#111827] shadow-2xl shadow-black/40">
          <header className="flex items-center gap-3 border-b border-white/[0.08] px-5 py-4"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-200"><BriefcaseBusiness className="h-5 w-5" /></span><div className="min-w-0 flex-1"><h2 id="showcase-editor-title" className="font-semibold text-white">{editingProject ? 'Edit showcase project' : 'Add a project'}</h2><p className="mt-0.5 text-xs text-slate-400">Visitors can see these project details on your profile.</p></div><button type="button" disabled={saving} onClick={() => setEditorOpen(false)} aria-label="Close project editor" className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-slate-400 hover:bg-white/[0.05] hover:text-white"><X className="h-4 w-4" /></button></header>
          <form onSubmit={saveProject} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-1.5 text-xs font-semibold text-slate-300">Project name<input required maxLength={100} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Vyrith Code" className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500/50" /></label><label className="space-y-1.5 text-xs font-semibold text-slate-300">Short description<input required maxLength={180} value={draft.tagline} onChange={(event) => setDraft((current) => ({ ...current, tagline: event.target.value }))} placeholder="What does it do?" className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500/50" /></label></div>
              <label className="block space-y-1.5 text-xs font-semibold text-slate-300">Project overview<textarea maxLength={4000} rows={5} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} placeholder="Explain the idea, what you built, and who it helps." className="w-full resize-y rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-sm leading-6 text-white outline-none focus:border-blue-500/50" /></label>
              <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-1.5 text-xs font-semibold text-slate-300">Project website (HTTPS)<input type="url" required value={draft.websiteUrl} onChange={(event) => setDraft((current) => ({ ...current, websiteUrl: event.target.value }))} placeholder="https://example.com" className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500/50" /></label><label className="space-y-1.5 text-xs font-semibold text-slate-300">Repository URL (optional)<input type="url" value={draft.repositoryUrl} onChange={(event) => setDraft((current) => ({ ...current, repositoryUrl: event.target.value }))} placeholder="https://github.com/..." className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500/50" /></label></div>
              <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-1.5 text-xs font-semibold text-slate-300">Cover image URL (optional)<input type="url" value={draft.coverImageUrl} onChange={(event) => setDraft((current) => ({ ...current, coverImageUrl: event.target.value }))} placeholder="https://example.com/cover.jpg" className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500/50" /></label><label className="space-y-1.5 text-xs font-semibold text-slate-300">Tags, comma separated<input value={draft.tags} onChange={(event) => setDraft((current) => ({ ...current, tags: event.target.value }))} placeholder="Open source, Game, Tool" className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500/50" /><span className="block text-[10px] font-normal text-slate-500">Up to 8 tags, 32 characters each.</span></label></div>
            </div>
            {error && <p role="alert" className="mx-5 mb-3 rounded-xl border border-red-500/25 bg-red-500/[0.06] px-3 py-2 text-xs text-red-300">{error}</p>}
            <footer className="flex justify-end gap-2 border-t border-white/[0.08] px-5 py-4"><button type="button" disabled={saving} onClick={() => setEditorOpen(false)} className="min-h-10 rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.05]">Cancel</button><button type="submit" disabled={saving} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50">{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{saving ? 'Saving...' : 'Save project'}</button></footer>
          </form>
        </section>
      </div>}
    </section>
  );
}
