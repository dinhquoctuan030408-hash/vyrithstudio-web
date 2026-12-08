'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { STUDIO_CONFIG } from '@/data/config';
import { getLiveProjects, getLiveApps } from '@/data/projectManager';
import { STUDIO_EASE } from '@/components/MotionPrimitives';
import { Search, ChevronDown, LogOut, User as UserIcon, Menu, X, Shield, Cpu, Sparkles, LayoutDashboard, Sun, Moon, ArrowRight, LogIn, UserPlus, House, Store, FolderKanban, Info, Bell, Heart, UserRoundPlus, MessageSquareText } from 'lucide-react';

interface ProfileNotification {
  id: string;
  type: 'follow' | 'like' | 'post_like';
  actorUid: string;
  actorName: string;
  actorAvatar: string;
  createdAt: number;
  postId?: string;
}

interface SearchPerson { uid: string; name: string; avatar: string; }
interface SearchForumPost { id: string; title: string; authorUid: string; authorName: string; }

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [notifications, setNotifications] = useState<ProfileNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notificationError, setNotificationError] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [searchPeople, setSearchPeople] = useState<SearchPerson[]>([]);
  const [searchForumPosts, setSearchForumPosts] = useState<SearchForumPost[]>([]);
  const [remoteSearchLoading, setRemoteSearchLoading] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  const navLinks = [
    { name: 'Dashboard', href: '/dashboard', icon: House },
    { name: 'Forum', href: '/forum', icon: MessageSquareText },
    { name: 'App Store', href: '/appstore', icon: Store },
    { name: 'Projects', href: '/project', icon: FolderKanban },
    { name: 'About Us', href: '/aboutus', icon: Info },
  ];

  const liveProjects = getLiveProjects();
  const liveApps = getLiveApps();

  const filteredApps = searchQuery.trim() === '' ? [] : liveApps.filter(
    app => app.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
           app.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
           app.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredProjects = searchQuery.trim() === '' ? [] : liveProjects.filter(
    proj => proj.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            proj.tagline.toLowerCase().includes(searchQuery.toLowerCase()) ||
            proj.techStack.some(tech => tech.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const hasSearchResults = filteredApps.length > 0 || filteredProjects.length > 0 || searchPeople.length > 0 || searchForumPosts.length > 0;

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      if (searchInputRef.current && window.innerWidth >= 768) {
        event.preventDefault();
        searchInputRef.current.focus();
        setIsSearchFocused(true);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!searchRef.current?.contains(target) && !mobileSearchRef.current?.contains(target)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('vyrith-theme');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      setTheme(savedTheme);
      document.documentElement.dataset.theme = savedTheme;
    }
  }, []);

  useEffect(() => {
    const query = searchQuery.trim();
    if (!isSearchFocused || query.length < 3) {
      setSearchPeople([]);
      setSearchForumPosts([]);
      setRemoteSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    setRemoteSearchLoading(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/search/${encodeURIComponent(query)}`, { cache: 'no-store', signal: controller.signal })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok || !data.success) throw new Error(data.error || 'Search suggestions are unavailable.');
          setSearchPeople(data.users as SearchPerson[]);
          setSearchForumPosts(data.forum as SearchForumPost[]);
        })
        .catch((error: unknown) => {
          if (error instanceof Error && error.name !== 'AbortError') {
            setSearchPeople([]);
            setSearchForumPosts([]);
          }
        })
        .finally(() => { if (!controller.signal.aborted) setRemoteSearchLoading(false); });
    }, 500);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isSearchFocused, searchQuery]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsUserMenuOpen(false);
    setIsNotificationsOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadNotifications(0);
      return;
    }

    let active = true;
    const loadNotifications = async () => {
      try {
        const response = await fetch('/api/community/notifications', { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Could not load notifications.');
        if (active) {
          setNotifications(data.items);
          setUnreadNotifications(data.unreadCount);
          setNotificationError('');
        }
      } catch (error) {
        if (active) setNotificationError(error instanceof Error ? error.message : 'Could not load notifications.');
      }
    };

    void loadNotifications();
    const interval = setInterval(loadNotifications, 30_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isAuthenticated, user?.uid]);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem('vyrith-theme', nextTheme);
  };

  const handleSearchResultClick = (targetHref: string) => {
    setIsSearchFocused(false);
    setIsMobileMenuOpen(false);
    setSearchQuery('');
    router.push(targetHref);
  };

  const submitSearch = () => {
    const keyword = searchQuery.trim();
    if (keyword.length < 2) return;
    setIsSearchFocused(false);
    setIsMobileMenuOpen(false);
    router.push(`/search/${encodeURIComponent(keyword)}`);
  };

  const handleSearchSubmit = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || searchQuery.trim().length < 2) return;
    event.preventDefault();
    submitSearch();
  };

  const markNotificationsRead = async () => {
    try {
      const readAt = notifications.reduce((latest, item) => Math.max(latest, item.createdAt), 0);
      const response = await fetch('/api/community/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ readAt }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not mark notifications as read.');
      setUnreadNotifications((current) => current > notifications.length ? current - notifications.length : 0);
      setNotificationError('');
    } catch (error) {
      setNotificationError(error instanceof Error ? error.message : 'Could not update notification status.');
    }
  };

  const searchResults = (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 5, scale: 0.98 }}
      transition={{ duration: 0.18, ease: STUDIO_EASE }}
      className="absolute left-0 z-50 mt-2 max-h-96 w-full space-y-3 overflow-y-auto rounded-2xl border border-white/15 bg-[#090D16]/95 p-3 shadow-2xl backdrop-blur-2xl"
    >
      {remoteSearchLoading && <div className="px-3 py-2 text-center text-[11px] text-slate-400">Searching people and forum posts...</div>}
      {!remoteSearchLoading && !hasSearchResults ? (
        <div className="p-4 text-center text-xs text-[#94A3B8]">
          Search people, forum posts, apps and projects.
        </div>
      ) : (
        <>
          {searchPeople.length > 0 && <div className="space-y-1">
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-400">People</div>
            {searchPeople.slice(0, 4).map((person) => <button key={person.uid} type="button" onClick={() => handleSearchResultClick(`/profile/${encodeURIComponent(person.uid)}`)} className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-white/[0.06]">
              <img src={person.avatar} alt="" className="h-8 w-8 rounded-lg object-cover" /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-white">{person.name}</span><span className="block truncate font-mono text-[10px] text-slate-500">{person.uid}</span></span>
            </button>)}
          </div>}

          {searchForumPosts.length > 0 && <div className="space-y-1">
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-400">Forum posts</div>
            {searchForumPosts.slice(0, 4).map((post) => <button key={post.id} type="button" onClick={() => handleSearchResultClick(`/forum?post=${encodeURIComponent(post.id)}#forum-post-${post.id}`)} className="flex w-full items-center gap-2 rounded-xl p-2 text-left transition-colors hover:bg-white/[0.06]"><MessageSquareText className="ml-1 h-4 w-4 shrink-0 text-violet-300" /><span className="min-w-0"><span className="block truncate text-xs font-semibold text-white">{post.title}</span><span className="block truncate text-[10px] text-slate-500">by {post.authorName}</span></span></button>)}
          </div>}

          {filteredApps.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-400">
                Applications
              </div>
              {filteredApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => handleSearchResultClick(`/app/${app.id}`)}
                  className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/[0.06]"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#121826]">
                    <Cpu className="h-4 w-4 text-blue-400" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="block truncate text-xs font-bold text-white">{app.name}</span>
                    <span className="block truncate text-[10px] text-[#94A3B8]">{app.category}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {filteredProjects.length > 0 && (
            <div className="space-y-1">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                Projects
              </div>
              {filteredProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => handleSearchResultClick(`/project/${project.id}`)}
                  className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/[0.06]"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#121826]">
                    <Sparkles className="h-4 w-4 text-indigo-400" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="block truncate text-xs font-bold text-white">{project.name}</span>
                    <span className="block truncate text-[10px] text-[#94A3B8]">{project.status}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <button
        type="button"
        onClick={submitSearch}
        className="w-full rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-2.5 text-left text-xs font-semibold text-blue-200 transition-colors hover:bg-blue-500/20"
      >
        Search people, apps, projects, and forum for “{searchQuery.trim()}” →
      </button>
    </motion.div>
  );

  const isFounder = user?.role === 'FOUNDER'
    || user?.role === 'ADMIN'
    || user?.email.toLowerCase() === STUDIO_CONFIG.founderAuth.email.toLowerCase();

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: STUDIO_EASE }}
      className={`site-navbar sticky top-0 z-50 w-full border-b backdrop-blur-2xl transition-all duration-300 ${
        isScrolled
          ? 'border-white/[0.12] bg-[#090D16]/90 shadow-[0_14px_38px_-24px_rgba(15,23,42,0.88)]'
          : 'border-white/[0.07] bg-[#090D16]/76 shadow-[0_8px_24px_-24px_rgba(15,23,42,0.4)]'
      }`}
    >
      <div className="mx-auto flex h-[4.5rem] w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:h-[5rem] sm:px-6 lg:px-8">

        {/* Logo */}
        <Link href="/dashboard" className="flex items-center gap-3 shrink-0 group">
          <motion.div whileHover={{ rotate: -5, scale: 1.06 }} transition={{ type: 'spring', stiffness: 360, damping: 18 }} className="relative flex h-9 w-9 items-center justify-center transition-[filter] group-hover:drop-shadow-[0_0_10px_rgba(56,189,248,0.35)] sm:h-10 sm:w-10">
            <img src="/icons/logo.png" alt="Vyrith Studio logo" className="h-full w-full object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.3)]" />
          </motion.div>
          <div className="flex flex-col">
            <span className="font-black tracking-[0.16em] text-sm text-white transition-colors group-hover:text-blue-400 sm:text-base">
              VYRITH<span className="text-blue-500">.</span>STUDIO
            </span>
            <span className="text-[9px] uppercase tracking-widest text-[#94A3B8] font-mono">vyrithstudio.id.vn</span>
          </div>
        </Link>

        {/* Search */}
        <div ref={searchRef} className="relative hidden min-w-0 flex-1 md:block md:max-w-[360px] xl:w-60 xl:flex-none xl:max-w-none">
          <div className="relative flex items-center">
            <button type="button" onClick={submitSearch} disabled={searchQuery.trim().length < 2} aria-label="Search all content" className="absolute left-3.5 flex items-center justify-center text-[#94A3B8] transition-colors hover:text-blue-300 disabled:cursor-not-allowed"><Search className="h-3.5 w-3.5" /></button>
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              placeholder="Search people, apps, projects..."
              maxLength={100}
              aria-label="Search apps, projects, and people"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setIsSearchFocused(false);
                  event.currentTarget.blur();
                }
                handleSearchSubmit(event);
              }}
              className="w-full rounded-full border border-white/10 bg-[#121826]/70 py-2 pl-9 pr-10 text-xs text-white placeholder-[#94A3B8]/60 transition-all focus:border-blue-500/60 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 text-xs text-[#94A3B8] hover:text-white"
              >
                ✕
              </button>
            ) : !isSearchFocused ? (
              <kbd aria-hidden="true" className="pointer-events-none absolute right-2.5 hidden rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-[#94A3B8] sm:inline-block">
                /
              </kbd>
            ) : null}
          </div>

          <AnimatePresence>
            {isSearchFocused && searchQuery.trim() !== '' && searchResults}
          </AnimatePresence>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.025] p-1 xl:flex">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== '/dashboard' && pathname?.startsWith(`${link.href}/`));
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative isolate flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors duration-200 xl:px-3.5 xl:text-[11px] ${
                  isActive
                    ? 'text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {isActive && <motion.span layoutId="navbar-active-link" className="absolute inset-0 -z-10 rounded-full border border-blue-400/25 bg-blue-500/15 shadow-[0_4px_16px_-10px_rgba(59,130,246,0.8)]" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                <Icon className={`h-3.5 w-3.5 transition-colors ${isActive ? 'text-blue-300' : 'text-[#94A3B8]'}`} />
                {link.name}
              </Link>
            );
          })}
        </nav>

        {/* Right Auth Section */}
        <div className="flex items-center gap-2 sm:gap-3">
          {isAuthenticated && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const nextOpen = !isNotificationsOpen;
                  setIsNotificationsOpen(nextOpen);
                  if (nextOpen && unreadNotifications > 0) void markNotificationsRead();
                }}
                aria-label={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : 'Notifications'}
                aria-expanded={isNotificationsOpen}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#121826]/60 text-[#94A3B8] transition-colors hover:border-blue-500/40 hover:text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 && <span aria-hidden="true" className="notification-heartbeat absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-[#090D16] bg-red-500" />}
              </button>
              <AnimatePresence>
                {isNotificationsOpen && (
                  <motion.div initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 5, scale: 0.97 }} transition={{ duration: 0.18, ease: STUDIO_EASE }} className="absolute right-0 z-50 mt-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/10 bg-[#0b111e]/95 p-2 shadow-2xl backdrop-blur-2xl">
                    <div className="flex items-center justify-between px-3 py-2">
                      <h2 className="text-sm font-semibold text-white">Notifications</h2>
                      {unreadNotifications > 0 && <span className="rounded-full bg-red-500/15 px-2 py-1 text-[10px] font-semibold text-red-300">{unreadNotifications} new</span>}
                    </div>
                    {notificationError && <p role="alert" className="m-2 rounded-lg bg-red-500/10 p-2 text-xs text-red-300">{notificationError}</p>}
                    {notifications.length ? (
                      <div className="max-h-80 space-y-1 overflow-y-auto">
                        {notifications.map((notification) => {
                          const Icon = notification.type === 'follow' ? UserRoundPlus : Heart;
                          const notificationHref = notification.type === 'post_like' && notification.postId
                            ? `/forum?post=${encodeURIComponent(notification.postId)}#forum-post-${notification.postId}`
                            : `/profile/${encodeURIComponent(notification.actorUid)}`;
                          return (
                            <Link key={notification.id} href={notificationHref} onClick={() => setIsNotificationsOpen(false)} className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-white/[0.06]">
                              <img src={notification.actorAvatar} alt="" className="h-9 w-9 rounded-xl object-cover" />
                              <span className="min-w-0 flex-1 text-xs leading-5 text-slate-300"><strong className="text-white">{notification.actorName}</strong>{notification.type === 'follow' ? ' started following you.' : notification.type === 'post_like' ? ' liked your forum post.' : ' liked your profile.'}<span className="mt-0.5 block text-[10px] text-slate-500">{new Date(notification.createdAt).toLocaleString()}</span></span>
                              <Icon className={`h-4 w-4 shrink-0 ${notification.type === 'follow' ? 'text-blue-300' : 'text-pink-400'}`} />
                            </Link>
                          );
                        })}
                      </div>
                    ) : <p className="px-3 py-6 text-center text-xs text-slate-400">You are all caught up.</p>}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#121826]/60 text-[#94A3B8] transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-500/40 hover:text-white"
          >
            <motion.span key={theme} initial={{ opacity: 0, rotate: -35, scale: 0.7 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} transition={{ duration: 0.24 }}>
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </motion.span>
          </button>
          {!isAuthenticated ? (
            <div className="hidden items-center gap-2 xl:flex">
              <Link
                href="/login"
                className="group inline-flex min-h-10 items-center gap-2 rounded-full border border-white/10 px-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8] transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-500/35 hover:bg-blue-500/[0.06] hover:text-white xl:text-[11px]"
              >
                <LogIn className="h-3.5 w-3.5 text-blue-400 transition-transform group-hover:translate-x-0.5" />
                Sign In
              </Link>
              <Link
                href="/signup"
                className="group inline-flex min-h-10 items-center gap-2 rounded-full bg-blue-600 px-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-white shadow-[0_8px_24px_-12px_rgba(59,130,246,0.85)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-blue-500 hover:shadow-[0_12px_28px_-12px_rgba(59,130,246,0.75)] xl:text-[11px]"
              >
                Sign Up
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          ) : (
            <div className="relative">
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                aria-expanded={isUserMenuOpen}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-[#121826]/40 p-1 transition-all hover:border-blue-500/40"
              >
                <img
                  src={user?.avatar}
                  alt={user?.name}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover border border-blue-500/40 bg-black/40"
                  onError={(e) => {
                    e.currentTarget.src = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user?.name || 'Vyrith')}`;
                  }}
                />
                <ChevronDown className={`mr-1 h-3.5 w-3.5 text-[#94A3B8] transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {isUserMenuOpen && (
                  <motion.div initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }} transition={{ duration: 0.2, ease: STUDIO_EASE }} className="absolute right-0 z-50 mt-3 w-64 overflow-hidden rounded-[1.4rem] border border-white/[0.12] bg-[#0b111e]/95 p-1.5 shadow-[0_24px_70px_-28px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
                    <div className="mb-1 rounded-xl border border-white/[0.06] bg-white/[0.035] px-3.5 py-3">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs text-white font-bold truncate">{user?.name}</p>
                        {isFounder && (
                          <Shield className="w-3 h-3 text-amber-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-[10px] text-[#94A3B8] truncate mt-0.5">{user?.email}</p>
                    </div>

                    <Link
                      href="/profile"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <UserIcon className="w-3.5 h-3.5 text-blue-400" />
                      <span>Profile</span>
                    </Link>

                    {/* Nút Founder Panel */}
                    {isFounder && (
                      <Link
                        href="/panel"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/10"
                      >
                        <LayoutDashboard className="w-3.5 h-3.5 text-amber-400" />
                        <span>{user?.role === 'ADMIN' ? 'Studio Admin Panel' : 'Studio Founder Panel'}</span>
                      </Link>
                    )}

                    <button
                      onClick={() => { setIsUserMenuOpen(false); logout(); }}
                      className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs text-red-400 transition-colors hover:bg-red-500/10"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileMenuOpen}
            className="rounded-xl border border-white/10 bg-[#121826]/60 p-2 text-[#94A3B8] transition-colors hover:text-white xl:hidden"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.26, ease: STUDIO_EASE }}
            className="overflow-hidden border-t border-white/[0.08] bg-[#090D16]/95 px-4 backdrop-blur-2xl xl:hidden"
          >
            <div className="mx-auto max-w-[1440px] space-y-2 py-4">
              <div ref={mobileSearchRef} className="relative mb-3 md:hidden">
                <button type="button" onClick={submitSearch} disabled={searchQuery.trim().length < 2} aria-label="Search all content" className="absolute left-3.5 top-1/2 flex -translate-y-1/2 items-center justify-center text-[#94A3B8] transition-colors hover:text-blue-300 disabled:cursor-not-allowed"><Search className="h-4 w-4" /></button>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  onFocus={() => setIsSearchFocused(true)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setIsSearchFocused(false);
                    handleSearchSubmit(event);
                  }}
                  placeholder="Search apps, projects, people..."
                  maxLength={100}
                  aria-label="Search apps, projects, and people"
                  className="w-full rounded-xl border border-white/10 bg-[#121826]/80 py-3 pl-10 pr-4 text-sm text-white placeholder:text-[#94A3B8]/70 focus:border-blue-500/60 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <AnimatePresence>
                  {isSearchFocused && searchQuery.trim() !== '' && searchResults}
                </AnimatePresence>
              </div>
              {navLinks.map((link, idx) => {
                const Icon = link.icon;
                const isActive = pathname === link.href;
                return (
                  <motion.div
                    key={link.href}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: idx * 0.035, ease: STUDIO_EASE }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`group flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-xs font-semibold uppercase tracking-wider transition-all ${
                        isActive ? 'border-blue-500/30 bg-blue-600/15 text-white shadow-[0_12px_28px_-22px_rgba(59,130,246,0.9)]' : 'border-white/[0.06] bg-white/[0.025] text-[#94A3B8] hover:border-white/15 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${isActive ? 'border-blue-500/25 bg-blue-500/10 text-blue-300' : 'border-white/[0.07] bg-[#121826]/70 text-[#94A3B8] group-hover:text-blue-300'}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="flex-1">{link.name}</span>
                      <ArrowRight className="h-3.5 w-3.5 opacity-50 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </motion.div>
                );
              })}
              {!isAuthenticated && (
                <div className="grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-3">
                  <Link
                    href="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#94A3B8] transition-colors hover:border-blue-500/35 hover:text-white"
                  >
                    <LogIn className="h-4 w-4" />
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-blue-500"
                  >
                    Sign Up
                    <UserPlus className="h-4 w-4" />
                  </Link>
                </div>
              )}
              {isFounder && (
                <Link
                  href="/panel"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30"
                >
                  <LayoutDashboard className="w-4 h-4 text-amber-400" />
                  <span>{user?.role === 'ADMIN' ? 'Studio Admin Panel' : 'Studio Founder Panel'}</span>
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
