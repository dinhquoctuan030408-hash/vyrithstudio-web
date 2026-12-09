'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Flag, FolderKanban, Heart, ImagePlus, LoaderCircle, MessageCircle, PencilLine, Pin, Send, Trash2, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import MarkdownRenderer from '@/components/MarkdownRenderer';
import type { ForumCommentView, ForumPostView } from '@/lib/forumTypes';

const REACTIONS = ['👍', '❤️', '😂', '😮', '😢'];
const MAX_FORUM_IMAGES = 4;
const MAX_FORUM_IMAGE_BYTES = 3 * 1024 * 1024;
const reportReasons = [
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'misinformation', label: 'Misleading information' },
  { value: 'other', label: 'Something else' },
] as const;

interface Props {
  initialPost: ForumPostView;
  onPostUpdate?: (post: ForumPostView) => void;
  onPostDelete?: (postId: string) => void;
  showPin?: boolean;
}

export default function ForumPostCard({ initialPost, onPostUpdate, onPostDelete, showPin = true }: Props) {
  const { user, isAuthenticated } = useAuth();
  const [post, setPost] = useState(initialPost);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [comments, setComments] = useState<ForumCommentView[]>([]);
  const [commentsError, setCommentsError] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [replyingTo, setReplyingTo] = useState<ForumCommentView | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [editingPost, setEditingPost] = useState(false);
  const [editTitle, setEditTitle] = useState(post.title);
  const [editBody, setEditBody] = useState(post.body);
  const [editImages, setEditImages] = useState(post.images);
  const [editTags, setEditTags] = useState<string[]>(post.tags || []);
  const [editTagInput, setEditTagInput] = useState('');
  const [editImageError, setEditImageError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<(typeof reportReasons)[number]['value']>('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMessage, setReportMessage] = useState('');
  const [editingCommentId, setEditingCommentId] = useState('');
  const [editingCommentBody, setEditingCommentBody] = useState('');

  useEffect(() => {
    setPost(initialPost);
    setEditTitle(initialPost.title);
    setEditBody(initialPost.body);
    setEditImages(initialPost.images);
    setEditTags(initialPost.tags || []);
  }, [initialPost]);

  useEffect(() => {
    if (!showComments || commentsLoaded) return;
    const controller = new AbortController();
    setCommentsLoading(true);
    fetch(`/api/community/forum/${encodeURIComponent(post.id)}/comments`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Could not load comments.');
        setComments(data.comments as ForumCommentView[]);
        setCommentsLoaded(true);
        setCommentsError('');
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError') setCommentsError(reason.message);
      })
      .finally(() => { if (!controller.signal.aborted) setCommentsLoading(false); });
    return () => controller.abort();
  }, [showComments, commentsLoaded, post.id]);

  const isOwnPost = user?.uid.toUpperCase() === post.authorUid.toUpperCase();
  const isModerator = user?.role === 'ADMIN' || user?.role === 'FOUNDER';
  const canDeletePost = isOwnPost || isModerator;
  const postIsPublished = post.status === 'published';

  const publishPostUpdate = (nextPost: ForumPostView) => {
    setPost(nextPost);
    onPostUpdate?.(nextPost);
  };

  const postAction = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/community/forum/${encodeURIComponent(post.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not update this post.');
      if (data.post) publishPostUpdate(data.post as ForumPostView);
      return data;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update this post.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleLike = async () => {
    if (!isAuthenticated) return;
    const data = await postAction(post.likedByViewer ? 'unlike' : 'like');
    if (data) setPost(data.post as ForumPostView);
  };

  const handlePostSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/community/forum/${encodeURIComponent(post.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTitle.trim(), body: editBody.trim(), images: editImages, tags: editTags }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Post could not be updated.');
      publishPostUpdate(data.post as ForumPostView);
      setEditingPost(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Post could not be updated.');
    } finally {
      setBusy(false);
    }
  };

  const handleEditImageFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.currentTarget.files || [])];
    event.currentTarget.value = '';
    setEditImageError('');
    if (editImages.length + files.length > MAX_FORUM_IMAGES) {
      setEditImageError(`A post can include up to ${MAX_FORUM_IMAGES} images.`);
      return;
    }
    const embeddedSize = (image: string) => {
      const comma = image.indexOf(',');
      if (!image.startsWith('data:image/') || comma < 0) return 0;
      const encoded = image.slice(comma + 1);
      const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
      return Math.max(0, Math.floor(encoded.length * 3 / 4) - padding);
    };
    let totalBytes = editImages.reduce((sum, image) => sum + embeddedSize(image), 0);
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
        setEditImageError('Choose JPG, PNG, WebP, or GIF images.');
        return;
      }
      totalBytes += file.size;
    }
    if (totalBytes > MAX_FORUM_IMAGE_BYTES) {
      setEditImageError('Keep the combined size of uploaded images at or below 3 MB.');
      return;
    }
    try {
      const dataUrls = await Promise.all(files.map((file) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this image.'));
        reader.onerror = () => reject(new Error('Could not read this image.'));
        reader.readAsDataURL(file);
      })));
      setEditImages((current) => [...current, ...dataUrls]);
    } catch (reason) {
      setEditImageError(reason instanceof Error ? reason.message : 'Could not read the selected images.');
    }
  };

  const handleDeletePost = async () => {
    if (!window.confirm('Delete this post and its comments? This cannot be undone.')) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/community/forum/${encodeURIComponent(post.id)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Post could not be deleted.');
      onPostDelete?.(post.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Post could not be deleted.');
    } finally {
      setBusy(false);
    }
  };

  const submitReport = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = await postAction('report', { reason: reportReason, details: reportDetails });
    if (result) {
      setReportOpen(false);
      setReportDetails('');
      setReportMessage('Thanks. A moderator will review your report.');
    }
  };

  const sendComment = async (text: string, parentId?: string) => {
    if (!text.trim()) return;
    setCommentBusy(true);
    setCommentsError('');
    try {
      const response = await fetch(`/api/community/forum/${encodeURIComponent(post.id)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text.trim(), ...(parentId ? { parentId } : {}) }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Comment could not be posted.');
      const comment = data.comment as ForumCommentView;
      if (parentId) {
        setComments((current) => current.map((item) => item.id === parentId ? { ...item, replies: [comment, ...item.replies] } : item));
        setReplyBody('');
        setReplyingTo(null);
      } else {
        setComments((current) => [comment, ...current]);
        setCommentBody('');
      }
      const updatedPost = { ...post, commentCount: post.commentCount + 1 };
      setPost(updatedPost);
      onPostUpdate?.(updatedPost);
    } catch (reason) {
      setCommentsError(reason instanceof Error ? reason.message : 'Comment could not be posted.');
    } finally {
      setCommentBusy(false);
    }
  };

  const replaceComment = (updated: ForumCommentView) => {
    setComments((current) => current.map((item) => {
      if (item.id === updated.id) return updated;
      return { ...item, replies: item.replies.map((reply) => reply.id === updated.id ? updated : reply) };
    }));
  };

  const reactToComment = async (comment: ForumCommentView, emoji: string) => {
    if (!isAuthenticated) return;
    try {
      const response = await fetch(`/api/community/forum/${encodeURIComponent(post.id)}/comments/${encodeURIComponent(comment.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Reaction could not be saved.');
      replaceComment(data.comment as ForumCommentView);
    } catch (reason) {
      setCommentsError(reason instanceof Error ? reason.message : 'Reaction could not be saved.');
    }
  };

  const saveCommentEdit = async (comment: ForumCommentView) => {
    const text = editingCommentBody.trim();
    if (!text) return;
    try {
      const response = await fetch(`/api/community/forum/${encodeURIComponent(post.id)}/comments/${encodeURIComponent(comment.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Comment could not be updated.');
      replaceComment(data.comment as ForumCommentView);
      setEditingCommentId('');
      setEditingCommentBody('');
    } catch (reason) {
      setCommentsError(reason instanceof Error ? reason.message : 'Comment could not be updated.');
    }
  };

  const deleteComment = async (comment: ForumCommentView) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      const response = await fetch(`/api/community/forum/${encodeURIComponent(post.id)}/comments/${encodeURIComponent(comment.id)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Comment could not be deleted.');
      if (comment.parentId) {
        setComments((current) => current.map((item) => item.id === comment.parentId ? { ...item, replies: item.replies.filter((reply) => reply.id !== comment.id) } : item));
      } else {
        setComments((current) => current.filter((item) => item.id !== comment.id));
      }
      const updatedPost = { ...post, commentCount: Math.max(0, post.commentCount - data.removedCount) };
      setPost(updatedPost);
      onPostUpdate?.(updatedPost);
    } catch (reason) {
      setCommentsError(reason instanceof Error ? reason.message : 'Comment could not be deleted.');
    }
  };

  const renderComment = (comment: ForumCommentView, nested = false) => {
    const isOwnComment = user?.uid.toUpperCase() === comment.authorUid.toUpperCase();
    const isGuestComment = comment.authorUid.startsWith('guest-');
    const CommentAvatar = <img src={comment.authorAvatar} alt="" className="h-8 w-8 rounded-xl border border-white/10 object-cover" />;
    return (
      <div key={comment.id} className={`${nested ? 'ml-8 border-l border-white/10 pl-4 sm:ml-10' : ''} py-3`}>
        <div className="flex items-start gap-2.5">
          {isGuestComment ? <span className="shrink-0">{CommentAvatar}</span> : <Link href={`/profile/${encodeURIComponent(comment.authorUid)}`} className="shrink-0">{CommentAvatar}</Link>}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {isGuestComment ? <span className="text-xs font-semibold text-white">{comment.authorName}</span> : <Link href={`/profile/${encodeURIComponent(comment.authorUid)}`} className="text-xs font-semibold text-white hover:text-blue-300">{comment.authorName}</Link>}
              <span className="text-[10px] text-slate-500">{new Date(comment.createdAt).toLocaleString()}{comment.updatedAt > comment.createdAt ? ' · edited' : ''}</span>
            </div>
            {editingCommentId === comment.id ? (
              <div className="mt-2 space-y-2">
                <textarea value={editingCommentBody} onChange={(event) => setEditingCommentBody(event.target.value)} maxLength={2000} rows={3} className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-2 text-sm text-white outline-none focus:border-blue-500/50" />
                <div className="flex gap-2"><button type="button" onClick={() => void saveCommentEdit(comment)} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white">Save</button><button type="button" onClick={() => setEditingCommentId('')} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300">Cancel</button></div>
              </div>
            ) : <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">{comment.body}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {REACTIONS.map((emoji) => {
                const reaction = comment.reactions.find((item) => item.emoji === emoji);
                return <button key={emoji} type="button" disabled={!isAuthenticated} onClick={() => void reactToComment(comment, emoji)} aria-label={`React ${emoji}`} aria-pressed={reaction?.reactedByViewer || false} className={`rounded-lg border px-2 py-1 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${reaction?.reactedByViewer ? 'border-blue-400/30 bg-blue-500/15' : 'border-white/[0.08] bg-white/[0.025] hover:bg-white/[0.07]'}`}>{emoji}{reaction && <span className="ml-1 text-[10px] text-slate-300">{reaction.count}</span>}</button>;
              })}
              {!nested && <button type="button" onClick={() => { setReplyingTo(comment); setReplyBody(''); }} className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 hover:bg-white/[0.05] hover:text-blue-300">Reply</button>}
              {isOwnComment && !editingCommentId && <button type="button" onClick={() => { setEditingCommentId(comment.id); setEditingCommentBody(comment.body); }} className="rounded-lg px-2 py-1 text-[11px] text-slate-500 hover:text-white">Edit</button>}
              {(isOwnComment || isModerator) && <button type="button" onClick={() => void deleteComment(comment)} className="rounded-lg px-2 py-1 text-[11px] text-slate-500 hover:text-red-300">Delete</button>}
            </div>
            {replyingTo?.id === comment.id && !nested && <form onSubmit={(event) => { event.preventDefault(); void sendComment(replyBody, comment.id); }} className="mt-3 flex gap-2">
              <input value={replyBody} onChange={(event) => setReplyBody(event.target.value)} maxLength={2000} autoFocus placeholder={`Reply to ${comment.authorName}...`} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#090D16] px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50" />
              <button type="submit" disabled={commentBusy || !replyBody.trim()} aria-label="Send reply" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white disabled:opacity-50"><Send className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => setReplyingTo(null)} aria-label="Cancel reply" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-400"><X className="h-3.5 w-3.5" /></button>
            </form>}
            {comment.replies?.length > 0 && <div className="mt-1">{comment.replies.map((reply) => renderComment(reply, true))}</div>}
          </div>
        </div>
      </div>
    );
  };

  return (
    <article id={`forum-post-${post.id}`} className="studio-forum-post overflow-hidden rounded-3xl border border-white/10 bg-[#111827]/90 shadow-xl shadow-black/10">
      <div className="flex items-start gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <Link href={`/profile/${encodeURIComponent(post.authorUid)}`} className="shrink-0"><img src={post.authorAvatar} alt="" loading="lazy" decoding="async" className="h-11 w-11 rounded-2xl border border-white/10 object-cover" /></Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/profile/${encodeURIComponent(post.authorUid)}`} className="truncate text-sm font-semibold text-white hover:text-blue-300">{post.authorName}</Link>
            {post.pinned && <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/20 bg-amber-400/[0.06] px-2 py-0.5 text-[10px] font-semibold text-amber-200"><Pin className="h-3 w-3" /> Pinned</span>}
            {isOwnPost && <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${post.status === 'pending' ? 'border-amber-400/20 bg-amber-400/[0.06] text-amber-200' : post.status === 'published' ? 'border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200' : 'border-red-400/20 bg-red-400/[0.06] text-red-200'}`}>{post.status === 'pending' ? 'Waiting for review' : post.status === 'published' ? 'Approved' : 'Cancelled'}</span>}
            {post.pendingEdit && <span className="rounded-full border border-blue-400/20 bg-blue-400/[0.06] px-2 py-0.5 text-[10px] font-semibold text-blue-200">Edit in review</span>}
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">{new Date(post.createdAt).toLocaleString()}{post.editedAt ? ' (edited)' : ''}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {showPin && isOwnPost && postIsPublished && <button type="button" disabled={busy} onClick={() => void postAction('pin')} aria-label={post.pinned ? 'Unpin post from profile' : 'Pin post to profile'} title={post.pinned ? 'Unpin from profile' : 'Pin to profile'} className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${post.pinned ? 'border-amber-400/25 bg-amber-400/10 text-amber-200' : 'border-white/10 text-slate-400 hover:bg-white/[0.06] hover:text-white'}`}><Pin className="h-4 w-4" /></button>}
          {isOwnPost && !post.pendingEdit && <button type="button" disabled={busy} onClick={() => { setEditingPost((value) => !value); setEditTitle(post.title); setEditBody(post.body); setEditImages(post.images); setEditTags(post.tags || []); setEditTagInput(''); setEditImageError(''); }} aria-label="Edit post" title="Edit post" className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"><PencilLine className="h-4 w-4" /></button>}
          {isAuthenticated && !isOwnPost && postIsPublished && <button type="button" disabled={busy} onClick={() => setReportOpen((value) => !value)} aria-label="Report post" title="Report post" className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition-colors hover:border-amber-400/25 hover:text-amber-200"><Flag className="h-4 w-4" /></button>}
          {canDeletePost && <button type="button" disabled={busy} onClick={() => void handleDeletePost()} aria-label="Delete post" title="Delete post" className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition-colors hover:border-red-400/25 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>}
        </div>
      </div>

      <div className="px-5 pb-4 pt-4 sm:px-6">
        {editingPost ? <form onSubmit={handlePostSave} className="space-y-3">
          <input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={160} required className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3.5 py-3 text-sm font-semibold text-white outline-none focus:border-blue-500/50" aria-label="Edit post title" />
          <textarea value={editBody} onChange={(event) => setEditBody(event.target.value)} maxLength={10_000} rows={6} required className="w-full resize-y rounded-xl border border-white/10 bg-[#090D16] px-3.5 py-3 text-sm leading-6 text-white outline-none focus:border-blue-500/50" aria-label="Edit post text" />
          <div className="space-y-2"><p className="text-[10px] text-slate-500">Markdown is supported: # headings, **bold**, _italic_, ~~strike~~, `code`, lists and quotes.</p><div className="flex gap-2"><input value={editTagInput} onChange={(event) => setEditTagInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); const tag = editTagInput.trim().replace(/^#/, '').slice(0, 32); if (tag && editTags.length < 8 && !editTags.some((item) => item.toLowerCase() === tag.toLowerCase())) setEditTags((current) => [...current, tag]); setEditTagInput(''); } }} maxLength={32} placeholder="Add a tag" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#090D16] px-3 py-2 text-xs text-white outline-none focus:border-blue-500/40" /><button type="button" disabled={!editTagInput.trim() || editTags.length >= 8} onClick={() => { const tag = editTagInput.trim().replace(/^#/, '').slice(0, 32); if (tag && !editTags.some((item) => item.toLowerCase() === tag.toLowerCase())) setEditTags((current) => [...current, tag]); setEditTagInput(''); }} className="rounded-lg border border-white/10 px-3 text-xs font-semibold text-slate-300 disabled:opacity-50">Add tag</button></div>{!!editTags.length && <div className="flex flex-wrap gap-1.5">{editTags.map((tag) => <span key={tag} className="inline-flex items-center gap-1 rounded-full border border-blue-400/15 bg-blue-500/[0.07] pl-2.5 pr-1 py-1 text-[10px] font-semibold text-blue-200">#{tag}<button type="button" aria-label={`Remove ${tag} tag`} onClick={() => setEditTags((current) => current.filter((item) => item !== tag))} className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-white/10"><X className="h-3 w-3" /></button></span>)}</div>}</div>
          <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => void handleEditImageFiles(event)} className="hidden" id={`edit-forum-images-${post.id}`} />
          {editImages.length > 0 && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{editImages.map((image, index) => <div key={`${post.id}-${index}-${image.length}`} className="relative aspect-[4/3] overflow-hidden rounded-xl"><img src={image} alt={`Attachment ${index + 1}`} className="h-full w-full object-cover" /><button type="button" aria-label={`Remove attachment ${index + 1}`} onClick={() => setEditImages((current) => current.filter((_, imageIndex) => imageIndex !== index))} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-white hover:bg-red-600"><X className="h-4 w-4" /></button></div>)}</div>}
          {editImageError && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-300">{editImageError}</p>}
          <div className="flex items-center justify-between gap-3"><p className="text-[11px] text-slate-500">Up to 4 images, 3 MB total.</p><button type="button" onClick={() => document.getElementById(`edit-forum-images-${post.id}`)?.click()} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/[0.05]"><ImagePlus className="h-3.5 w-3.5" /> Add images</button></div>
          <div className="flex gap-2"><button type="submit" disabled={busy} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Submit edit</button><button type="button" onClick={() => setEditingPost(false)} className="min-h-9 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300">Cancel</button></div>
        </form> : <>
          <h2 className="text-lg font-bold leading-7 text-white sm:text-xl">{post.title}</h2>
          {!!post.tags?.length && <div className="mt-2 flex flex-wrap gap-1.5">{post.tags.map((tag) => <span key={tag} className="rounded-full border border-blue-400/15 bg-blue-500/[0.07] px-2.5 py-1 text-[10px] font-semibold text-blue-200">#{tag}</span>)}</div>}
          {post.showcaseProject && <Link href={`/profile/${encodeURIComponent(post.authorUid)}?tab=projects#showcase-${encodeURIComponent(post.showcaseProject.id)}`} className="mt-3 inline-flex max-w-full items-center gap-2 rounded-xl border border-indigo-400/20 bg-indigo-500/[0.06] px-3 py-2 text-xs font-semibold text-indigo-200 transition-colors hover:bg-indigo-500/[0.12]"><FolderKanban className="h-3.5 w-3.5 shrink-0" /><span className="truncate">Project showcase · {post.showcaseProject.name}</span></Link>}
          {post.status === 'pending' && <p className="mt-2 text-xs text-amber-200">Only you and moderators can see this post while it is being reviewed.</p>}
          {post.moderationNote && <p className="mt-2 rounded-xl border border-red-400/15 bg-red-400/[0.05] px-3 py-2 text-xs text-red-200">Moderator note: {post.moderationNote}</p>}
          {post.pendingEdit && <p className="mt-2 text-xs text-blue-200">Your edit is under review. The currently published version remains visible.</p>}
          <div className="mt-2 break-words text-sm leading-7 text-slate-300"><MarkdownRenderer content={post.body} showHeadingMarkers={false} /></div>
          {post.images.length > 0 && <div className={`mt-4 grid gap-2 ${post.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>{post.images.map((image, index) => <img key={`${post.id}-${index}`} src={image} alt={`Post attachment ${index + 1}`} loading="lazy" decoding="async" className={`max-h-[34rem] w-full rounded-2xl border border-white/[0.07] bg-black/20 object-cover ${post.images.length === 1 ? 'aspect-[16/9]' : 'aspect-[4/3]'}`} />)}</div>}
        </>}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] px-5 py-3 sm:px-6">
        <button type="button" disabled={!isAuthenticated || busy || !postIsPublished || isOwnPost} onClick={() => void handleLike()} aria-pressed={post.likedByViewer} title={!isAuthenticated ? 'Sign in to like posts' : isOwnPost ? 'You cannot like your own post' : undefined} className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${post.likedByViewer ? 'bg-pink-500/10 text-pink-200' : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'}`}><Heart className={`h-4 w-4 ${post.likedByViewer ? 'fill-current' : ''}`} /> {post.likeCount} Like</button>
        {postIsPublished ? <button type="button" onClick={() => setShowComments((value) => !value)} aria-expanded={showComments} className="inline-flex min-h-9 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white"><MessageCircle className="h-4 w-4" /> {post.commentCount} Comments</button> : <span className="px-3 py-2 text-[11px] text-slate-500">Comments open after approval</span>}
        {reportMessage && <span role="status" className="ml-auto text-[11px] text-emerald-300">{reportMessage}</span>}
      </div>

      {reportOpen && <form onSubmit={submitReport} className="space-y-3 border-t border-white/[0.07] bg-amber-400/[0.025] px-5 py-4 sm:px-6">
        <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-white">Report this post</h3><button type="button" onClick={() => setReportOpen(false)} aria-label="Close report form" className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button></div>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"><select value={reportReason} onChange={(event) => setReportReason(event.target.value as typeof reportReason)} className="rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-xs text-white outline-none focus:border-amber-400/40">{reportReasons.map((reason) => <option key={reason.value} value={reason.value}>{reason.label}</option>)}</select><input value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={500} placeholder="Add context for the moderators (optional)" className="rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-xs text-white outline-none placeholder:text-slate-500 focus:border-amber-400/40" /></div>
        <button type="submit" disabled={busy} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 disabled:opacity-50"><Flag className="h-3.5 w-3.5" /> Send report</button>
      </form>}

      {error && <p role="alert" className="mx-5 mb-3 rounded-xl border border-red-500/25 bg-red-500/[0.06] px-3 py-2 text-xs text-red-300 sm:mx-6">{error}</p>}

      {showComments && <section className="border-t border-white/[0.07] px-5 py-4 sm:px-6">
        <h3 className="text-sm font-semibold text-white">Comments and replies</h3>
        {commentsError && <p role="alert" className="mt-3 rounded-xl border border-red-500/25 bg-red-500/[0.06] px-3 py-2 text-xs text-red-300">{commentsError}</p>}
        {commentsLoading ? <div className="flex items-center gap-2 py-6 text-xs text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading comments...</div> : commentsLoaded && comments.length === 0 ? <p className="py-5 text-center text-xs text-slate-500">No comments yet. Start the conversation.</p> : comments.map((comment) => renderComment(comment))}
        {postIsPublished ? <form onSubmit={(event) => { event.preventDefault(); void sendComment(commentBody); }} className="mt-4 flex items-end gap-2 border-t border-white/[0.06] pt-4">
          <img src={user?.avatar || '/icons/avatar-founder.jpg'} alt="" className="mb-0.5 h-8 w-8 shrink-0 rounded-xl object-cover" />
          <textarea value={commentBody} onChange={(event) => setCommentBody(event.target.value)} maxLength={2000} rows={2} placeholder="Write a comment..." className="min-h-10 min-w-0 flex-1 resize-y rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-xs leading-5 text-white outline-none placeholder:text-slate-500 focus:border-blue-500/40" />
          <button type="submit" disabled={commentBusy || !commentBody.trim()} aria-label="Post comment" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white disabled:cursor-not-allowed disabled:opacity-50">{commentBusy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</button>
        </form> : null}
      </section>}
    </article>
  );
}
