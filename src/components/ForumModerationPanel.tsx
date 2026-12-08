'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, LoaderCircle, MessageSquareText, RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import MarkdownRenderer from '@/components/MarkdownRenderer';
import type { ForumPostView, ForumReport } from '@/lib/forumTypes';

interface ReportedPost extends ForumPostView {
  reports: ForumReport[];
}

interface QueueData {
  pending: ForumPostView[];
  reported: ReportedPost[];
}

export default function ForumModerationPanel() {
  const [queue, setQueue] = useState<QueueData>({ pending: [], reported: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [cancelPostId, setCancelPostId] = useState('');
  const [cancelReason, setCancelReason] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/community/forum/moderation', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not load the moderation queue.');
      setQueue({ pending: data.pending as ForumPostView[], reported: data.reported as ReportedPost[] });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load the moderation queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadQueue(); }, [loadQueue]);

  const moderate = async (postId: string, action: 'approve' | 'reject' | 'remove' | 'dismiss_reports', note = '') => {
    setBusyId(postId);
    setError('');
    try {
      const response = await fetch('/api/community/forum/moderation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, action, note }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not update this post.');
      if (action === 'reject') {
        setCancelPostId('');
        setCancelReason('');
      }
      await loadQueue();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update this post.');
    } finally {
      setBusyId('');
    }
  };

  const renderPost = (post: ForumPostView, reported = false, reports: ForumReport[] = []) => (
    <article key={post.id} className="rounded-2xl border border-white/10 bg-[#090D16]/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <img src={post.authorAvatar} alt="" loading="lazy" decoding="async" className="h-9 w-9 rounded-xl border border-white/10 object-cover" />
          <div><Link href={`/profile/${encodeURIComponent(post.authorUid)}`} className="text-xs font-semibold text-white hover:text-blue-300">{post.authorName}</Link><p className="text-[10px] text-slate-500">{new Date(post.updatedAt).toLocaleString()}</p></div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {post.status === 'pending' && <span className="rounded-full border border-amber-400/20 bg-amber-400/[0.06] px-2 py-1 text-[10px] font-semibold text-amber-200">New post</span>}
          {post.pendingEdit && <span className="rounded-full border border-blue-400/20 bg-blue-400/[0.06] px-2 py-1 text-[10px] font-semibold text-blue-200">Edit request</span>}
          {reported && <span className="rounded-full border border-red-400/20 bg-red-400/[0.06] px-2 py-1 text-[10px] font-semibold text-red-200">{reports.length} reports</span>}
        </div>
      </div>
      <h3 className="mt-4 text-base font-semibold text-white">{post.title}</h3>
      {!!post.tags?.length && <div className="mt-2 flex flex-wrap gap-1.5">{post.tags.map((tag) => <span key={tag} className="rounded-full border border-blue-400/15 bg-blue-500/[0.07] px-2 py-1 text-[10px] font-semibold text-blue-200">#{tag}</span>)}</div>}
      <div className="mt-2 break-words text-sm leading-6 text-slate-300"><MarkdownRenderer content={post.body} showHeadingMarkers={false} /></div>
      {post.showcaseProject && <p className="mt-2 text-xs font-semibold text-indigo-200">Attached project: {post.showcaseProject.name}</p>}
      {post.images.length > 0 && <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{post.images.map((image, index) => <img key={`${post.id}-${index}`} src={image} alt={`Attachment ${index + 1}`} loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-xl object-cover" />)}</div>}
      {reported && <div className="mt-4 space-y-2 rounded-xl border border-red-400/10 bg-red-400/[0.035] p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-red-200">Report details</p>
        {reports.map((report) => <div key={report.reporterUid} className="text-xs text-slate-300"><span className="font-semibold text-slate-100">{report.reporterName}</span><span className="text-slate-500"> · {report.reason}</span>{report.details && <p className="mt-1 whitespace-pre-wrap text-slate-400">{report.details}</p>}</div>)}
      </div>}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3 text-[11px] text-slate-500"><span>{post.likeCount} likes</span><span>·</span><span>{post.commentCount} comments</span></div>
      <div className="mt-4 flex flex-wrap gap-2">
        {!reported && <>
          <button type="button" disabled={busyId === post.id} onClick={() => void moderate(post.id, 'approve')} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-600/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-600/25 disabled:opacity-50">{busyId === post.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Approve</button>
          <button type="button" disabled={busyId === post.id} onClick={() => { setCancelPostId((current) => current === post.id ? '' : post.id); setCancelReason(''); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-red-400/25 hover:bg-red-500/[0.06] hover:text-red-200 disabled:opacity-50"><X className="h-3.5 w-3.5" /> Cancel post</button>
        </>}
        {reported && <button type="button" disabled={busyId === post.id} onClick={() => void moderate(post.id, 'dismiss_reports')} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.05] disabled:opacity-50"><ShieldCheck className="h-3.5 w-3.5" /> Dismiss reports</button>}
        <button type="button" disabled={busyId === post.id} onClick={() => { if (window.confirm('Remove this post and all its comments?')) void moderate(post.id, 'remove'); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-400/15 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/[0.08] disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /> Remove post</button>
      </div>
      {!reported && cancelPostId === post.id && <div className="mt-3 space-y-2 rounded-xl border border-red-400/15 bg-red-400/[0.035] p-3">
        <label htmlFor={`cancel-reason-${post.id}`} className="block text-xs font-semibold text-red-100">Reason shown to the author</label>
        <textarea id={`cancel-reason-${post.id}`} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} maxLength={500} rows={3} placeholder="Explain why this post or edit was cancelled (at least 8 characters)." className="w-full rounded-lg border border-white/10 bg-[#090D16]/80 px-3 py-2 text-xs leading-5 text-white outline-none placeholder:text-slate-500 focus:border-red-400/40" />
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[10px] text-slate-500">{cancelReason.trim().length}/500</span><div className="flex gap-2"><button type="button" onClick={() => { setCancelPostId(''); setCancelReason(''); }} className="min-h-8 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/[0.05]">Keep in queue</button><button type="button" disabled={busyId === post.id || cancelReason.trim().length < 8} onClick={() => void moderate(post.id, 'reject', cancelReason.trim())} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50">{busyId === post.id && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />} Confirm cancellation</button></div></div>
      </div>}
    </article>
  );

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-3xl border border-amber-400/15 bg-gradient-to-r from-amber-500/[0.07] to-transparent p-5 sm:p-6">
        <div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-amber-200"><ShieldCheck className="h-4 w-4" /> Community safety</div><h2 className="mt-2 text-xl font-bold text-white">Forum moderation</h2><p className="mt-1 text-sm text-slate-400">Review new posts and reported content before it appears in the community.</p></div>
        <button type="button" disabled={loading} onClick={() => void loadQueue()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.07] hover:text-white disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh queue</button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3 text-sm text-red-300">{error}</p>}
      {loading && <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#121826]/70 p-8 text-sm text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading moderation queue...</div>}
      {!loading && <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-white">Waiting for review</h3><span className="rounded-full bg-amber-400/10 px-2 py-1 text-[10px] font-semibold text-amber-200">{queue.pending.length}</span></div>{queue.pending.length ? queue.pending.map((post) => renderPost(post)) : <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-500">No posts are waiting for approval.</p>}</div>
        <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-white">Reported posts</h3><span className="rounded-full bg-red-400/10 px-2 py-1 text-[10px] font-semibold text-red-200">{queue.reported.length}</span></div>{queue.reported.length ? queue.reported.map((post) => renderPost(post, true, post.reports)) : <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-500">No posts have been reported.</p>}</div>
      </div>}
      <p className="flex items-center gap-2 text-[11px] text-slate-500"><MessageSquareText className="h-3.5 w-3.5" /> Approved posts publish immediately and appear on the author profile.</p>
    </section>
  );
}
