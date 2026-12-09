'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye, ImagePlus, LoaderCircle, Plus, Send, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import MarkdownRenderer from '@/components/MarkdownRenderer';
import type { ForumPostView } from '@/lib/forumTypes';
import type { CommunityShowcaseProject } from '@/lib/showcaseTypes';

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_IMAGES = 4;

function embeddedBytes(value: string): number {
  const comma = value.indexOf(',');
  if (!value.startsWith('data:image/') || comma < 0) return 0;
  const encoded = value.slice(comma + 1);
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(encoded.length * 3 / 4) - padding);
}

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this image.'));
    reader.onerror = () => reject(new Error('Could not read this image.'));
    reader.readAsDataURL(file);
  });
}

export default function ForumComposer({ onCreated }: { onCreated: (post: ForumPostView) => void }) {
  const { user, isAuthenticated, isAuthLoading } = useAuth();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const bodyInputRef = useRef<HTMLTextAreaElement>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [showcaseProjects, setShowcaseProjects] = useState<CommunityShowcaseProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;
    const controller = new AbortController();
    fetch(`/api/community/showcase?uid=${encodeURIComponent(user.uid)}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (response.ok && data.success) setShowcaseProjects(data.projects as CommunityShowcaseProject[]);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [user?.uid]);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) setIsOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, saving]);

  const handleImages = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.currentTarget.files || [])];
    event.currentTarget.value = '';
    if (!files.length) return;
    setError('');
    if (images.length + files.length > MAX_IMAGES) {
      setError(`A post can include up to ${MAX_IMAGES} images.`);
      return;
    }
    let totalBytes = images.reduce((sum, image) => sum + embeddedBytes(image), 0);
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
        setError('Choose JPG, PNG, WebP, or GIF images.');
        return;
      }
      totalBytes += file.size;
    }
    if (totalBytes > MAX_IMAGE_BYTES) {
      setError('Keep the combined size of uploaded images at or below 3 MB.');
      return;
    }
    try {
      const dataUrls = await Promise.all(files.map(readImage));
      setImages((current) => [...current, ...dataUrls]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not read the selected images.');
    }
  };

  const openComposer = () => {
    setSuccess('');
    setError('');
    setPreviewMode(false);
    setIsOpen(true);
  };

  const addTag = (value = tagInput) => {
    const nextTag = value.trim().replace(/^#/, '').slice(0, 32);
    if (!nextTag || tags.some((tag) => tag.toLocaleLowerCase() === nextTag.toLocaleLowerCase())) {
      setTagInput('');
      return;
    }
    if (tags.length >= 8) {
      setError('A post can include up to 8 tags.');
      return;
    }
    setTags((current) => [...current, nextTag]);
    setTagInput('');
    setError('');
  };

  const insertMarkup = (prefix: string, suffix = prefix) => {
    const input = bodyInputRef.current;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const selected = body.slice(start, end) || 'text';
    const nextBody = `${body.slice(0, start)}${prefix}${selected}${suffix}${body.slice(end)}`;
    setBody(nextBody);
    requestAnimationFrame(() => {
      input.focus();
      const cursor = start + prefix.length + selected.length + suffix.length;
      input.setSelectionRange(cursor, cursor);
    });
  };

  const showPreview = () => {
    setError('');
    if (!title.trim() || !body.trim()) {
      setError('Add a title and post text before previewing.');
      return;
    }
    setPreviewMode(true);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!isAuthenticated) {
      setError('Sign in to create a forum post.');
      return;
    }
    if (!title.trim() || !body.trim()) {
      setError('Add a post title and some text.');
      setPreviewMode(false);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch('/api/community/forum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), body: body.trim(), images, tags, projectShowcaseId: selectedProjectId || undefined }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Your post could not be submitted.');
      onCreated(data.post as ForumPostView);
      setTitle('');
      setBody('');
      setImages([]);
      setTags([]);
      setTagInput('');
      setSelectedProjectId('');
      setPreviewMode(false);
      setIsOpen(false);
      setSuccess(data.message || 'Your post is waiting for moderator review.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your post could not be submitted.');
    } finally {
      setSaving(false);
    }
  };

  if (isAuthLoading) return <div className="studio-forum-composer h-16 animate-pulse rounded-2xl border border-white/10 bg-[#121826]/70" aria-label="Loading sign-in status" />;

  if (!isAuthenticated) {
    return (
      <div className="studio-forum-composer flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121826]/75 px-4 py-3">
        <div><h2 className="text-sm font-semibold text-white">Join the conversation</h2><p className="mt-0.5 text-xs text-slate-400">Sign in to create posts, comment, and react.</p></div>
        <Link href="/login?redirect=%2Fforum" className="inline-flex min-h-9 items-center justify-center rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500">Sign in</Link>
      </div>
    );
  }

  return (
    <>
      <div className="studio-forum-composer flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121826]/75 p-3.5 sm:px-4">
        <button type="button" onClick={openComposer} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/[0.08] bg-[#090D16]/55 px-3 text-left text-sm text-slate-400 transition-colors hover:border-blue-400/25 hover:bg-white/[0.04] hover:text-slate-200">
          <img src={user?.avatar || '/icons/avatar-founder.jpg'} alt="" className="h-8 w-8 shrink-0 rounded-xl border border-white/10 object-cover" />
          <span className="truncate">Share something with the community...</span>
        </button>
        <button type="button" onClick={openComposer} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"><Plus className="h-4 w-4" /> Create post</button>
        {success && <p role="status" className="w-full rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-2 text-xs text-emerald-300">{success}</p>}
      </div>

      {isOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setIsOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="forum-composer-title" className="flex max-h-[min(92vh,900px)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#111827] shadow-2xl shadow-black/40">
          <header className="flex items-start gap-3 border-b border-white/[0.07] px-4 py-4 sm:px-6">
            <img src={user?.avatar || '/icons/avatar-founder.jpg'} alt="" className="h-10 w-10 shrink-0 rounded-2xl border border-white/10 object-cover" />
            <div className="min-w-0 flex-1"><h2 id="forum-composer-title" className="font-semibold text-white">Create a forum post</h2><p className="mt-0.5 text-xs text-slate-400">Posts and edits are reviewed before they appear publicly.</p></div>
            <span className="hidden items-center gap-1.5 rounded-full border border-amber-400/15 bg-amber-400/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-200 sm:inline-flex"><ShieldCheck className="h-3.5 w-3.5" /> Reviewed</span>
            <button type="button" onClick={() => setIsOpen(false)} disabled={saving} aria-label="Close post composer" className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-50"><X className="h-4 w-4" /></button>
          </header>

          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
              {previewMode ? <div className="space-y-4">
                <div className="flex items-center gap-2 rounded-xl border border-blue-400/15 bg-blue-400/[0.05] px-3 py-2 text-xs text-blue-200"><Eye className="h-4 w-4" /> Preview · only you can see this until it is approved.</div>
                <article className="rounded-2xl border border-white/10 bg-[#090D16]/65 p-4 sm:p-5">
                  <div className="flex items-center gap-2.5"><img src={user?.avatar || '/icons/avatar-founder.jpg'} alt="" className="h-9 w-9 rounded-xl object-cover" /><div><p className="text-xs font-semibold text-white">{user?.name || 'You'}</p><p className="text-[10px] text-slate-500">Just now · Waiting for review</p></div></div>
                  <h3 className="mt-4 text-lg font-bold text-white">{title.trim()}</h3>
                  {!!tags.length && <div className="mt-2 flex flex-wrap gap-1.5">{tags.map((tag) => <span key={tag} className="rounded-full border border-blue-400/15 bg-blue-500/[0.07] px-2.5 py-1 text-[10px] font-semibold text-blue-200">#{tag}</span>)}</div>}
                  {showcaseProjects.find((project) => project.id === selectedProjectId) && <a href={showcaseProjects.find((project) => project.id === selectedProjectId)?.websiteUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-xl border border-indigo-400/20 bg-indigo-500/[0.07] px-3 py-2 text-xs font-semibold text-indigo-200"><ShieldCheck className="h-3.5 w-3.5" /> Project showcase: {showcaseProjects.find((project) => project.id === selectedProjectId)?.name}</a>}
                  <div className="mt-2 break-words text-sm leading-7 text-slate-300"><MarkdownRenderer content={body.trim()} showHeadingMarkers={false} /></div>
                  {images.length > 0 && <div className={`mt-4 grid gap-2 ${images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>{images.map((image, index) => <img key={`preview-${index}-${image.length}`} src={image} alt={`Post attachment ${index + 1}`} className={`max-h-80 w-full rounded-xl border border-white/[0.07] object-cover ${images.length === 1 ? 'aspect-[16/9]' : 'aspect-[4/3]'}`} />)}</div>}
                </article>
              </div> : <>
                <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required placeholder="Give your post a clear title" aria-label="Post title" className="w-full rounded-xl border border-white/10 bg-[#090D16]/80 px-4 py-3 text-sm font-semibold text-white outline-none placeholder:font-normal placeholder:text-slate-500 focus:border-blue-500/50" />
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5" aria-label="Markdown formatting tools">
                    {[
                      { label: 'Bold', prefix: '**', suffix: '**' },
                      { label: 'Italic', prefix: '*', suffix: '*' },
                      { label: 'Strike', prefix: '~~', suffix: '~~' },
                      { label: 'Heading', prefix: '# ', suffix: '' },
                      { label: 'Quote', prefix: '> ', suffix: '' },
                      { label: 'Code', prefix: '`', suffix: '`' },
                    ].map((format) => <button key={format.label} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => insertMarkup(format.prefix, format.suffix)} className="rounded-lg border border-white/10 bg-white/[0.025] px-2.5 py-1.5 text-[10px] font-semibold text-slate-300 transition-colors hover:border-blue-400/25 hover:bg-blue-500/[0.07] hover:text-white">{format.label}</button>)}
                  </div>
                  <textarea ref={bodyInputRef} value={body} onChange={(event) => setBody(event.target.value)} maxLength={10_000} required rows={7} placeholder="Share an update, idea, question, or project with the community..." aria-label="Post text" className="w-full resize-y rounded-xl border border-white/10 bg-[#090D16]/80 px-4 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-500 focus:border-blue-500/50" />
                  <p className="text-[10px] text-slate-500">Markdown supported: <code># heading</code>, <code>**bold**</code>, <code>_italic_</code>, <code>~~strike~~</code>, <code>`code`</code>, lists and quotes.</p>
                </div>
                <div className="space-y-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                  <label htmlFor="forum-post-tags" className="block text-xs font-semibold text-slate-300">Tags <span className="font-normal text-slate-500">(up to 8)</span></label>
                  <div className="flex gap-2"><input id="forum-post-tags" value={tagInput} onChange={(event) => setTagInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); addTag(); } }} maxLength={32} placeholder="Add a topic, then press Enter" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#090D16] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-500 focus:border-blue-500/40" /><button type="button" onClick={() => addTag()} disabled={!tagInput.trim() || tags.length >= 8} className="rounded-lg border border-white/10 px-3 text-xs font-semibold text-slate-300 hover:bg-white/[0.05] disabled:opacity-50">Add</button></div>
                  {!!tags.length && <div className="flex flex-wrap gap-1.5">{tags.map((tag) => <span key={tag} className="inline-flex items-center gap-1 rounded-full border border-blue-400/15 bg-blue-500/[0.07] pl-2.5 pr-1 py-1 text-[10px] font-semibold text-blue-200">#{tag}<button type="button" aria-label={`Remove ${tag} tag`} onClick={() => setTags((current) => current.filter((item) => item !== tag))} className="flex h-5 w-5 items-center justify-center rounded-full text-blue-200/70 hover:bg-white/10 hover:text-white"><X className="h-3 w-3" /></button></span>)}</div>}
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                  <label htmlFor="forum-showcase-project" className="block text-xs font-semibold text-slate-300">Attach a project <span className="font-normal text-slate-500">(optional)</span></label>
                  {showcaseProjects.length ? <select id="forum-showcase-project" value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#090D16] px-3 py-2.5 text-xs text-white outline-none focus:border-indigo-400/40"><option value="">No project attached</option>{showcaseProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select> : <p className="mt-1 text-[11px] text-slate-500">Add a project to your <Link href={user?.uid ? `/profile/${encodeURIComponent(user.uid)}` : '/profile'} className="font-semibold text-blue-300 hover:text-blue-200">project showcase</Link> first.</p>}
                </div>
                <div className="flex items-center justify-between gap-3 text-[11px] text-slate-500"><span>Your images will be public after approval. Up to 4 images, 3 MB total.</span><span className="shrink-0">{body.length}/10,000</span></div>
                {images.length > 0 && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{images.map((image, index) => <div key={`${index}-${image.length}`} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/10 bg-black/20">
                  <img src={image} alt={`Post attachment ${index + 1}`} className="h-full w-full object-cover" />
                  <button type="button" aria-label={`Remove image ${index + 1}`} onClick={() => setImages((current) => current.filter((_, imageIndex) => imageIndex !== index))} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-white hover:bg-red-600"><X className="h-4 w-4" /></button>
                </div>)}</div>}
              </>}
              {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">{error}</p>}
            </div>
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] px-4 py-3.5 sm:px-6">
              {previewMode ? <button type="button" onClick={() => setPreviewMode(false)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/[0.05]"><ArrowLeft className="h-4 w-4" /> Back to edit</button> : <>
                <input ref={imageInputRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => void handleImages(event)} className="hidden" />
                <button type="button" onClick={() => imageInputRef.current?.click()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white"><ImagePlus className="h-4 w-4 text-blue-300" /> Add images</button>
              </>}
              {previewMode
                ? <button type="submit" disabled={saving} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60">{saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{saving ? 'Submitting...' : 'Submit for review'}</button>
                : <button type="button" onClick={showPreview} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-500"><Eye className="h-4 w-4" /> Preview post</button>}
            </footer>
          </form>
        </section>
      </div>}
    </>
  );
}
