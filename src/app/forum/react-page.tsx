'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock3, MessageSquareText, RefreshCw, Search, ShieldCheck, Users, Tag, FileText } from 'lucide-react';
import ForumComposer from '@/components/ForumComposer';
import ForumPostCard from '@/components/ForumPostCard';
import { PageFrame, STUDIO_EASE } from '@/components/MotionPrimitives';
import { useAuth } from '@/context/AuthContext';
import type { ForumPostView, ForumSearchField } from '@/lib/forumTypes';
import { StudioPageHero } from '@/components/StudioPageElements';

type ForumView = 'community' | 'mine';
const FORUM_PAGE_SIZE = 50;

export default function ForumPage() {
  const { user, isAuthenticated, isAuthLoading } = useAuth();
  const [view, setView] = useState<ForumView>('community');
  const [posts, setPosts] = useState<ForumPostView[]>([]);
  const [myPosts, setMyPosts] = useState<ForumPostView[]>([]);
  const [postSearch, setPostSearch] = useState('');
  const [postSearchField, setPostSearchField] = useState<ForumSearchField>('all');
  const [searchedPosts, setSearchedPosts] = useState<ForumPostView[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [myPostsLoaded, setMyPostsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [myPostsLoading, setMyPostsLoading] = useState(false);
  const [error, setError] = useState('');
  const [myPostsError, setMyPostsError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);

  const loadPosts = useCallback(async (signal?: AbortSignal, offset = 0, append = false) => {
    setLoading(true);
    if (!append) setError('');
    try {
      const response = await fetch(`/api/community/forum?offset=${offset}`, { cache: 'no-store', signal });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Forum is temporarily unavailable.');
      const nextPosts = data.posts as ForumPostView[];
      setPosts((current) => {
        if (!append) return nextPosts;
        const knownIds = new Set(current.map((post) => post.id));
        return [...current, ...nextPosts.filter((post) => !knownIds.has(post.id))];
      });
      setHasMore(Boolean(data.hasMore));
      // The API offset indexes Redis list entries, including any stale IDs it filters out.
      setNextOffset(offset + FORUM_PAGE_SIZE);
    } catch (reason) {
      if (reason instanceof Error && reason.name !== 'AbortError') setError(reason.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  const loadMyPosts = useCallback(async (signal?: AbortSignal) => {
    if (!user?.uid) return;
    setMyPostsLoading(true);
    setMyPostsError('');
    try {
      const response = await fetch(`/api/community/forum?authorUid=${encodeURIComponent(user.uid)}`, { cache: 'no-store', signal });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Your posts are temporarily unavailable.');
      setMyPosts(data.posts as ForumPostView[]);
      setMyPostsLoaded(true);
    } catch (reason) {
      if (reason instanceof Error && reason.name !== 'AbortError') setMyPostsError(reason.message);
    } finally {
      if (!signal?.aborted) setMyPostsLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    document.title = 'Forum - Vyrith Studio';
    const controller = new AbortController();
    void loadPosts(controller.signal);
    return () => controller.abort();
  }, [loadPosts]);

  useEffect(() => {
    setMyPosts([]);
    setMyPostsLoaded(false);
    setMyPostsError('');
  }, [user?.uid]);

  useEffect(() => {
    if (view !== 'mine' || !isAuthenticated || !user?.uid || myPostsLoaded) return;
    const controller = new AbortController();
    void loadMyPosts(controller.signal);
    return () => controller.abort();
  }, [isAuthenticated, loadMyPosts, myPostsLoaded, user?.uid, view]);

  useEffect(() => {
    const query = postSearch.trim();
    if (view !== 'community' || query.length < 2) {
      setSearchedPosts([]);
      setSearchError('');
      setSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    setSearchLoading(true);
    setSearchError('');
    const timer = window.setTimeout(() => {
      fetch(`/api/community/forum?query=${encodeURIComponent(query)}&field=${postSearchField}`, { cache: 'no-store', signal: controller.signal })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok || !data.success) throw new Error(data.error || 'Forum search is temporarily unavailable.');
          setSearchedPosts(data.posts as ForumPostView[]);
        })
        .catch((reason: unknown) => {
          if (reason instanceof Error && reason.name !== 'AbortError') setSearchError(reason.message);
        })
        .finally(() => { if (!controller.signal.aborted) setSearchLoading(false); });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [postSearch, postSearchField, view]);

  useEffect(() => {
    if (view !== 'community') return;
    const targetPostId = new URLSearchParams(window.location.search).get('post');
    if (!targetPostId || loading) return;
    const target = posts.find((post) => post.id === targetPostId);
    if (target) {
      requestAnimationFrame(() => document.getElementById(`forum-post-${targetPostId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } else if (hasMore) {
      void loadPosts(undefined, nextOffset, true);
    }
  }, [hasMore, loadPosts, loading, nextOffset, posts, view]);

  const counts = useMemo(() => ({
    pending: myPosts.filter((post) => post.status === 'pending').length,
    published: myPosts.filter((post) => post.status === 'published').length,
    rejected: myPosts.filter((post) => post.status === 'rejected').length,
  }), [myPosts]);
  const visiblePosts = postSearch.trim().length >= 2 ? searchedPosts : posts;
  const popularTags = useMemo(
    () => Array.from(new Set(posts.flatMap((post) => post.tags))).slice(0, 12),
    [posts],
  );

  const handlePostCreated = (post: ForumPostView) => {
    setMyPosts((current) => [post, ...current.filter((item) => item.id !== post.id)]);
    if (post.status === 'published') setPosts((current) => [post, ...current.filter((item) => item.id !== post.id)]);
  };

  const updateMyPost = (updated: ForumPostView) => {
    setMyPosts((current) => current.map((item) => item.id === updated.id ? updated : item));
    setPosts((current) => updated.status === 'published'
      ? current.map((item) => item.id === updated.id ? updated : item)
      : current.filter((item) => item.id !== updated.id));
  };
  const deleteMyPost = (postId: string) => {
    setMyPosts((current) => current.filter((item) => item.id !== postId));
    setPosts((current) => current.filter((item) => item.id !== postId));
  };

  return (
    <PageFrame className="studio-reference studio-forum-page forum-page mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6">
      <StudioPageHero
        eyebrow="Vyrith community"
        title={<>Forum<br /><span className="studio-page-title-muted">Talk. Share. Build.</span></>}
        description="Share ideas, project updates, and questions. New posts and edits are reviewed before they appear publicly."
        artIcons={[MessageSquareText, Users, ShieldCheck]}
        badges={[
          <span key="moderated"><ShieldCheck /> Every post is moderated</span>,
          <span key="profiles"><Users /> Posts also show on author profiles</span>,
        ]}
      />

      <ForumComposer onCreated={handlePostCreated} />

      <div className="studio-forum-layout">
        <div className="studio-forum-main">
          <nav aria-label="Forum views" className="mb-5 inline-flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/[0.08] bg-[#121826]/60 p-1.5">
        <button
          type="button"
          onClick={() => setView('community')}
          aria-pressed={view === 'community'}
          className={`relative isolate rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${view === 'community' ? 'text-white' : 'text-slate-400 hover:text-white'}`}
        >
          {view === 'community' && (
            <motion.span
              layoutId="forum-view-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-xl bg-blue-600 shadow-[0_6px_18px_-6px_rgba(37,99,235,0.85)]"
            />
          )}
          Community posts
        </button>
        {isAuthenticated && (
          <button
            type="button"
            onClick={() => setView('mine')}
            aria-pressed={view === 'mine'}
            className={`relative isolate inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${view === 'mine' ? 'text-white' : 'text-slate-400 hover:text-white'}`}
          >
            {view === 'mine' && (
              <motion.span
                layoutId="forum-view-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 -z-10 rounded-xl bg-blue-600 shadow-[0_6px_18px_-6px_rgba(37,99,235,0.85)]"
              />
            )}
            <span>My posts</span>
            {myPostsLoaded && <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px]">{myPosts.length}</span>}
          </button>
        )}
          </nav>

          <AnimatePresence mode="wait">
        {view === 'community' ? (
          <motion.section
            key="community"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: STUDIO_EASE }}
            aria-label="Published forum posts"
            className="space-y-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div><h2 className="text-lg font-semibold text-white">Community posts</h2><p className="mt-0.5 text-xs text-slate-500">Filter by title, post text, tag, author name or ID.</p></div>
              <div className="flex w-full gap-2 sm:max-w-2xl">
                <select value={postSearchField} onChange={(event) => setPostSearchField(event.target.value as ForumSearchField)} aria-label="Search forum posts by" className="h-10 shrink-0 rounded-xl border border-white/10 bg-[#121826]/70 px-2.5 text-xs text-slate-300 outline-none focus:border-blue-400/30 sm:px-3"><option value="all">All fields</option><option value="title">Title</option><option value="content">Details</option><option value="tag">Tag</option><option value="author">Author</option></select>
                <label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><input type="search" value={postSearch} onChange={(event) => setPostSearch(event.target.value)} placeholder="Search title, details, tag, or author..." aria-label="Search forum posts" className="h-10 w-full rounded-xl border border-white/10 bg-[#121826]/70 pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-blue-400/30" /></label>
                <button type="button" onClick={() => void loadPosts()} disabled={loading || postSearch.trim().length >= 2} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
              </div>
            </div>
            {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-4 text-sm text-red-300">{error}</p>}
            {searchError && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-3 text-sm text-red-300">{searchError}</p>}
            {(loading && !posts.length && postSearch.trim().length < 2 || searchLoading) && <div className="rounded-2xl border border-white/10 bg-[#121826]/70 p-8 text-center text-sm text-slate-400">Searching forum...</div>}
            {!loading && !searchLoading && !searchError && visiblePosts.length === 0 && <div className="rounded-3xl border border-dashed border-white/10 bg-[#121826]/50 px-6 py-14 text-center"><MessageSquareText className="mx-auto h-8 w-8 text-slate-500" /><h3 className="mt-3 font-semibold text-white">{postSearch.trim().length >= 2 ? 'No matching posts' : 'No published posts yet'}</h3><p className="mt-1 text-sm text-slate-400">{postSearch.trim().length >= 2 ? 'Try another title, tag, author name, or ID.' : 'Be the first to share something. Your post will appear here after moderator review.'}</p></div>}
            <div className="space-y-4">
              {!searchLoading && visiblePosts.map((post, idx) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 46, scale: 0.97, filter: 'blur(8px)' }}
                  whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                  viewport={{ once: false, amount: 0.08, margin: '-6% 0px -6% 0px' }}
                  transition={{ duration: 0.8, delay: Math.min((idx % 3) * 0.1, 0.2), ease: STUDIO_EASE }}
                >
                  <ForumPostCard
                    initialPost={post}
                    onPostUpdate={(updated) => {
                      setPosts((current) => current.map((item) => item.id === updated.id ? updated : item));
                      setSearchedPosts((current) => current.map((item) => item.id === updated.id ? updated : item));
                    }}
                    onPostDelete={(postId) => {
                      setPosts((current) => current.filter((item) => item.id !== postId));
                      setSearchedPosts((current) => current.filter((item) => item.id !== postId));
                    }}
                  />
                </motion.div>
              ))}
            </div>
            {hasMore && postSearch.trim().length < 2 && <div className="flex justify-center py-2"><button type="button" disabled={loading} onClick={() => void loadPosts(undefined, nextOffset, true)} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-5 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white disabled:cursor-wait disabled:opacity-50">{loading ? 'Loading posts...' : 'Load older posts'}</button></div>}
          </motion.section>
        ) : (
          <motion.section
            key="mine"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: STUDIO_EASE }}
            aria-label="My forum posts"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><h2 className="text-lg font-semibold text-white">My posts</h2><p className="mt-0.5 text-xs text-slate-500">Review your submissions and their moderation status.</p></div>
              <button type="button" onClick={() => void loadMyPosts()} disabled={myPostsLoading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${myPostsLoading ? 'animate-spin' : ''}`} /> Refresh</button>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-2xl border border-amber-400/15 bg-amber-400/[0.04] p-3 sm:p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-amber-200">Waiting</p><p className="mt-1 text-xl font-bold text-white">{counts.pending}</p></div>
              <div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.04] p-3 sm:p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-200">Approved</p><p className="mt-1 text-xl font-bold text-white">{counts.published}</p></div>
              <div className="rounded-2xl border border-red-400/15 bg-red-400/[0.04] p-3 sm:p-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-red-200">Cancelled</p><p className="mt-1 text-xl font-bold text-white">{counts.rejected}</p></div>
            </div>
            {myPostsError && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-4 text-sm text-red-300">{myPostsError}</p>}
            {myPostsLoading && !myPosts.length && <div className="rounded-2xl border border-white/10 bg-[#121826]/70 p-8 text-center text-sm text-slate-400">Loading your posts...</div>}
            {!myPostsLoading && !myPostsError && myPosts.length === 0 && <div className="rounded-3xl border border-dashed border-white/10 bg-[#121826]/50 px-6 py-14 text-center"><Clock3 className="mx-auto h-8 w-8 text-slate-500" /><h3 className="mt-3 font-semibold text-white">No posts yet</h3><p className="mt-1 text-sm text-slate-400">Posts you create will appear here with their review status.</p></div>}
            <div className="space-y-4">
              {myPosts.map((post, idx) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 46, scale: 0.97, filter: 'blur(8px)' }}
                  whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                  viewport={{ once: false, amount: 0.08, margin: '-6% 0px -6% 0px' }}
                  transition={{ duration: 0.8, delay: Math.min((idx % 3) * 0.1, 0.2), ease: STUDIO_EASE }}
                >
                  <ForumPostCard initialPost={post} onPostUpdate={updateMyPost} onPostDelete={deleteMyPost} />
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}
          </AnimatePresence>
        </div>

        <aside className="studio-forum-sidebar" aria-label="Forum information and tag filters">
          <section>
            <h2>How the forum works</h2>
            <ul className="mt-4">
              <li><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /><span><strong className="block text-[var(--studio-text)]">Reviewed first</strong>New posts and edits are checked before they appear publicly.</span></li>
              <li><Users className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" /><span><strong className="block text-[var(--studio-text)]">On your profile</strong>Approved posts also appear on author profiles.</span></li>
              <li><FileText className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" /><span><strong className="block text-[var(--studio-text)]">Keep it useful</strong>Share questions, updates, and project learnings.</span></li>
            </ul>
          </section>
          <section>
            <h3 className="mb-3">Browse by tag</h3>
            {popularTags.length > 0 ? (
              <div className="studio-forum-tag-list mt-3">
                {popularTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={postSearchField === 'tag' && postSearch === tag}
                    onClick={() => {
                      setView('community');
                      setPostSearchField('tag');
                      setPostSearch(tag);
                    }}
                  >
                    <Tag className="mr-1 inline h-3 w-3" />
                    {tag}
                  </button>
                ))}
              </div>
            ) : <p className="mt-2">Tags from published posts will appear here.</p>}
          </section>
          {!isAuthLoading && !isAuthenticated && (
            <Link href="/login?redirect=%2Fforum" className="inline-flex min-h-10 items-center justify-center rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-500">
              Sign in to post
            </Link>
          )}
        </aside>
      </div>
    </PageFrame>
  );
}
