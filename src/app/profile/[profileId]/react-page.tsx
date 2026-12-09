'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import ForumPostCard from '@/components/ForumPostCard';
import ProjectShowcase from '@/components/ProjectShowcase';
import type { ForumPostView } from '@/lib/forumTypes';
import { ArrowLeft, Ban, Heart, LoaderCircle, MessageSquareText, ShieldCheck, UserRoundPlus, Users, UserRoundCheck, PencilLine } from 'lucide-react';
import { AnimatedCount, PageFrame, RevealSection, STUDIO_EASE } from '@/components/MotionPrimitives';
import { motion } from 'framer-motion';

interface PublicProfile {
  uid: string;
  name: string;
  avatar: string;
  background: string;
  bio: string;
  role: string;
  followers: number;
  likes: number;
  isFollowing: boolean;
  isLiked: boolean;
}

const actionButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-60';

export default function PublicProfilePage() {
  const params = useParams<{ profileId: string }>();
  const profileId = params.profileId || '';
  const { user, isAuthenticated, isAuthLoading } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'posts' | 'projects' | 'about'>('posts');
  const [loading, setLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState('');
  const [error, setError] = useState('');
  const [forumPosts, setForumPosts] = useState<ForumPostView[]>([]);
  const [forumLoading, setForumLoading] = useState(false);
  const [forumError, setForumError] = useState('');
  const isOwnProfile = user?.uid.toUpperCase() === profile?.uid.toUpperCase();

  const loadProfile = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/community/profile/${encodeURIComponent(profileId)}`, {
        cache: 'no-store',
        signal,
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Profile not found.');
      setProfile(data.profile);
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      setError(reason instanceof Error ? reason.message : 'Profile is temporarily unavailable.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    document.title = 'Profile - Vyrith Studio';
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    if (requestedTab === 'posts' || requestedTab === 'projects' || requestedTab === 'about') setActiveTab(requestedTab);
    const controller = new AbortController();
    void loadProfile(controller.signal);
    return () => controller.abort();
  }, [loadProfile]);

  useEffect(() => {
    if (!profile?.uid || activeTab !== 'posts') return;
    const controller = new AbortController();
    setForumLoading(true);
    setForumError('');
    fetch(`/api/community/forum?authorUid=${encodeURIComponent(profile.uid)}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Could not load forum posts.');
        setForumPosts(data.posts as ForumPostView[]);
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError') setForumError(reason.message);
      })
      .finally(() => { if (!controller.signal.aborted) setForumLoading(false); });
    return () => controller.abort();
  }, [activeTab, profile?.uid]);

  const handleAction = async (action: 'follow' | 'unfollow' | 'like' | 'unlike' | 'block' | 'unblock') => {
    if (!profile) return;
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(`/profile/${profile.uid}`)}`);
      return;
    }
    if (action === 'block' && !window.confirm(`Block ${profile.name}? They will no longer be able to view or interact with your profile.`)) return;

    setPendingAction(action);
    setError('');
    try {
      const response = await fetch(`/api/community/profile/${encodeURIComponent(profile.uid)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not update this profile.');
      if (action === 'block') {
        router.push('/profile');
        return;
      }
      setProfile(data.profile);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update this profile.');
    } finally {
      setPendingAction('');
    }
  };

  if (loading || isAuthLoading) {
    return <div className="flex w-full flex-1 items-center justify-center py-24"><LoaderCircle className="h-8 w-8 animate-spin text-blue-400" /></div>;
  }

  if (error && !profile) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
        <div className="rounded-2xl border border-white/10 bg-[#121826]/80 p-8">
          <Users className="mx-auto h-8 w-8 text-slate-500" />
          <h1 className="mt-4 text-xl font-bold text-white">Profile unavailable</h1>
          <p className="mt-2 text-sm text-slate-400">{error}</p>
          <Link href="/dashboard" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-blue-300"><ArrowLeft className="h-4 w-4" /> Back to Vyrith Studio</Link>
        </div>
      </div>
    );
  }
  if (!profile) return null;

  return (
    <PageFrame className="studio-reference studio-profile-page profile-page mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/dashboard" className="mb-5 inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white"><ArrowLeft className="h-4 w-4" /> Home</Link>
      <RevealSection className="studio-profile-reveal">
      <section className="studio-profile-card overflow-hidden rounded-[2rem] border border-white/10 bg-[#111827]/90 shadow-2xl">
        <div
          className="studio-profile-cover relative h-44 bg-gradient-to-br from-blue-600/50 via-[#18253a] to-indigo-600/40 sm:h-64"
          style={profile.background ? { backgroundImage: `linear-gradient(90deg,rgba(9,13,22,.4),rgba(9,13,22,.05)),url("${profile.background.replace(/["\\]/g, '')}")`, backgroundPosition: 'center', backgroundSize: 'cover' } : undefined}
        >
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#111827] to-transparent" />
        </div>
        <div className="studio-profile-header relative -mt-14 flex flex-col gap-5 px-5 pb-6 sm:-mt-16 sm:flex-row sm:items-end sm:px-9">
          <img src={profile.avatar || '/icons/avatar-founder.jpg'} alt="" className="h-28 w-28 rounded-[1.7rem] border-4 border-[#111827] bg-[#090D16] object-cover shadow-xl sm:h-36 sm:w-36" />
          <div className="min-w-0 flex-1 pb-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="break-words text-2xl font-bold text-white sm:text-3xl">{profile.name}</h1>
              {profile.role === 'FOUNDER' && <ShieldCheck className="h-5 w-5 text-amber-300" aria-label="Founder" />}
            </div>
            <p className="mt-1 font-mono text-xs text-slate-400">{profile.uid}</p>
            {profile.bio && <p className="mt-3 line-clamp-2 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-slate-300">{profile.bio}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {isOwnProfile ? (
              <Link href="/profile?edit=1" className={`${actionButton} bg-blue-600 text-white hover:bg-blue-500`}><PencilLine className="h-4 w-4" /> Edit profile</Link>
            ) : isAuthenticated && (
              <>
                <button type="button" disabled={!!pendingAction} onClick={() => void handleAction(profile.isFollowing ? 'unfollow' : 'follow')} className={`${actionButton} ${profile.isFollowing ? 'border border-white/10 bg-white/5 text-white hover:bg-white/10' : 'bg-blue-600 text-white hover:bg-blue-500'}`}>
                  {pendingAction === 'follow' || pendingAction === 'unfollow' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : profile.isFollowing ? <UserRoundCheck className="h-4 w-4" /> : <UserRoundPlus className="h-4 w-4" />}
                  {profile.isFollowing ? 'Unfollow' : 'Follow'}
                </button>
                <button type="button" disabled={!!pendingAction} onClick={() => void handleAction(profile.isLiked ? 'unlike' : 'like')} aria-pressed={profile.isLiked} className={`${actionButton} border border-pink-400/20 ${profile.isLiked ? 'bg-pink-500/15 text-pink-300' : 'bg-white/5 text-slate-200 hover:bg-pink-500/10 hover:text-pink-300'}`}>
                  {pendingAction === 'like' || pendingAction === 'unlike' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Heart className={`h-4 w-4 ${profile.isLiked ? 'fill-current' : ''}`} />}
                  {profile.isLiked ? 'Liked' : 'Like'}
                </button>
                <button type="button" title="Block this person" disabled={!!pendingAction} onClick={() => void handleAction('block')} className={`${actionButton} border border-white/10 bg-white/5 text-slate-300 hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-300`}><Ban className="h-4 w-4" /> Block</button>
              </>
            )}
          </div>
        </div>

        <div className="studio-profile-stats grid grid-cols-2 gap-3 border-y border-white/[0.08] px-5 py-4 sm:px-9">
          <div className="rounded-xl bg-white/[0.035] px-4 py-3"><p className="text-lg font-bold text-white"><AnimatedCount value={profile.followers} /></p><p className="mt-0.5 text-xs text-slate-400">Followers</p></div>
          <div className="rounded-xl bg-white/[0.035] px-4 py-3"><p className="text-lg font-bold text-white"><AnimatedCount value={profile.likes} /></p><p className="mt-0.5 text-xs text-slate-400">Likes</p></div>
        </div>

        <nav aria-label="Profile sections" role="tablist" className="studio-profile-tabs">
          {(['posts', 'projects', 'about'] as const).map((tab) => (
            <button key={tab} id={`profile-tab-${tab}`} type="button" role="tab" aria-controls={`profile-tabpanel-${tab}`} aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`studio-profile-tab-button ${activeTab === tab ? 'is-active' : ''}`}>
              {activeTab === tab && <motion.span layoutId="studio-profile-tab-pill" className="studio-profile-tab-pill" transition={{ duration: 0.34, ease: STUDIO_EASE }} aria-hidden="true" />}
              <span className="studio-profile-tab-label">{tab === 'posts' ? 'Forum posts' : tab}</span>
            </button>
          ))}
        </nav>
        <div id={`profile-tabpanel-${activeTab}`} role="tabpanel" aria-labelledby={`profile-tab-${activeTab}`} className="min-h-56 p-5 sm:p-9">
          {error && <p role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
          {activeTab === 'about' ? (
            <div className="max-w-2xl">
              <h2 className="text-lg font-semibold text-white">About {profile.name}</h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-300">{profile.bio || 'This member has not added a bio yet.'}</p>
              <p className="mt-5 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" /> Vyrith Studio {profile.role === 'FOUNDER' ? 'Founder' : 'Member'}</p>
            </div>
          ) : activeTab === 'projects' ? (
            <ProjectShowcase uid={profile.uid} isOwnProfile={Boolean(isOwnProfile)} />
          ) : (
            <div className="space-y-4">
              {forumError && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{forumError}</p>}
              {forumLoading && <p className="py-6 text-center text-sm text-slate-400">Loading forum posts...</p>}
              {!forumLoading && !forumError && forumPosts.length === 0 && (
                <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
                  <MessageSquareText className="mx-auto h-7 w-7 text-slate-500" />
                  <h2 className="mt-3 font-semibold text-white">No forum posts yet</h2>
                  <p className="mt-1 text-sm text-slate-400">Approved posts from this member will appear here.</p>
                  {isOwnProfile && <Link href="/forum" className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500">Create a forum post</Link>}
                </div>
              )}
              {forumPosts.map((post) => <ForumPostCard key={post.id} initialPost={post} onPostUpdate={(updated) => setForumPosts((current) => current.map((item) => item.id === updated.id ? updated : item))} onPostDelete={(postId) => setForumPosts((current) => current.filter((item) => item.id !== postId))} />)}
            </div>
          )}
        </div>
      </section>
      </RevealSection>
      {!isAuthenticated && !isOwnProfile && <p className="mt-4 text-center text-xs text-slate-500">Sign in to follow, like, or block this profile.</p>}
    </PageFrame>
  );
}
