'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Cpu, FolderKanban, MessageSquareText, Search, Users } from 'lucide-react';

interface SearchUser {
  uid: string;
  name: string;
  avatar: string;
}

interface SearchApp {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  version: string;
}

interface SearchProject {
  id: string;
  name: string;
  tagline: string;
  overview?: string;
  icon: string;
  status: string;
}

interface SearchResults {
  users: SearchUser[];
  apps: SearchApp[];
  projects: SearchProject[];
  showcaseProjects: Array<{ id: string; ownerUid: string; ownerName: string; name: string; tagline: string; description: string; websiteUrl: string; coverImageUrl: string; tags: string[] }>;
  forum: Array<{ id: string; title: string; body: string; tags: string[]; authorUid: string; authorName: string; createdAt: number; likeCount: number; commentCount: number; showcaseProject?: { id: string; name: string; websiteUrl: string } }>;
}

const cardClass = 'rounded-2xl border border-white/10 bg-[#121826]/75 p-4 transition-colors hover:border-blue-500/30 hover:bg-white/[0.05]';

function decodeSearchKeyword(value: string): string {
  try { return decodeURIComponent(value); } catch { return value; }
}

export default function SearchPage() {
  const params = useParams<{ keyword: string }>();
  const keyword = decodeSearchKeyword(params.keyword || '').trim();
  const [results, setResults] = useState<SearchResults | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = `Search: ${keyword} - Vyrith Studio`;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(`/api/search/${encodeURIComponent(keyword)}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Search is temporarily unavailable.');
        setResults(data);
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === 'AbortError') return;
        setError(reason instanceof Error ? reason.message : 'Search is temporarily unavailable.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [keyword]);

  const hasResults = Boolean(results && (
    results.users.length || results.apps.length || results.projects.length || results.showcaseProjects.length || results.forum.length
  ));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 sm:py-16">
      <header className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-blue-500/10 via-[#121826]/90 to-indigo-500/10 p-6 sm:p-10">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-blue-300"><Search className="h-4 w-4" /> Search Vyrith Studio</div>
        <h1 className="mt-4 break-words text-3xl font-bold text-white sm:text-5xl">{keyword}</h1>
        <p className="mt-3 text-sm text-slate-400">Search people, apps, projects, and forum posts.</p>
      </header>

      {loading && <div className="rounded-2xl border border-white/10 bg-[#121826]/70 p-8 text-center text-sm text-slate-400">Searching...</div>}
      {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</p>}
      {!loading && !error && !hasResults && (
        <div className="rounded-2xl border border-white/10 bg-[#121826]/70 p-10 text-center">
          <Search className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 font-semibold text-white">No results found</p>
          <p className="mt-1 text-sm text-slate-400">Try another name, ID, post title, tag, author, app, or project keyword.</p>
        </div>
      )}

      {!loading && !error && results && (
        <div className="space-y-8">
          <section>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"><Users className="h-5 w-5 text-blue-300" /> People <span className="text-sm font-normal text-slate-500">{results.users.length}</span></h2>
            {results.users.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.users.map((person) => (
                  <Link key={person.uid} href={`/profile/${encodeURIComponent(person.uid)}`} className={`${cardClass} flex items-center gap-3`}>
                    <img src={person.avatar} alt="" className="h-12 w-12 rounded-2xl border border-white/10 object-cover" />
                    <span className="min-w-0"><span className="block truncate font-semibold text-white">{person.name}</span><span className="mt-1 block font-mono text-xs text-slate-400">{person.uid}</span></span>
                  </Link>
                ))}
              </div>
            ) : <p className="text-sm text-slate-500">No matching people.</p>}
          </section>

          <section>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"><FolderKanban className="h-5 w-5 text-indigo-300" /> Projects <span className="text-sm font-normal text-slate-500">{results.projects.length}</span></h2>
            {results.projects.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {results.projects.map((project) => (
                  <Link key={project.id} href={`/project/${project.id}`} className={cardClass}>
                    <p className="font-semibold text-white">{project.name}</p><p className="mt-1 text-xs text-indigo-300">{project.tagline} · {project.status}</p><p className="mt-2 line-clamp-2 text-sm text-slate-400">{project.overview || project.tagline}</p>
                  </Link>
                ))}
              </div>
            ) : <p className="text-sm text-slate-500">No matching projects.</p>}
          </section>

          <section>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"><FolderKanban className="h-5 w-5 text-violet-300" /> Community projects <span className="text-sm font-normal text-slate-500">{results.showcaseProjects.length}</span></h2>
            {results.showcaseProjects.length ? <div className="grid gap-3 sm:grid-cols-2">
              {results.showcaseProjects.map((project) => <article key={project.id} className={`${cardClass} overflow-hidden p-0`}>
                {project.coverImageUrl && <img src={project.coverImageUrl} alt={`${project.name} cover`} loading="lazy" decoding="async" className="h-36 w-full border-b border-white/[0.08] object-cover" />}
                <div className="p-4"><p className="font-semibold text-white">{project.name}</p><p className="mt-1 text-xs text-violet-200">{project.tagline}</p><p className="mt-2 line-clamp-2 text-sm text-slate-400">{project.description}</p>{project.tags.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{project.tags.map((tag) => <span key={tag} className="rounded-full border border-violet-400/15 bg-violet-500/[0.07] px-2 py-1 text-[10px] text-violet-200">#{tag}</span>)}</div>}<Link href={`/profile/${encodeURIComponent(project.ownerUid)}?tab=projects#showcase-${encodeURIComponent(project.id)}`} className="mt-4 inline-flex text-xs font-semibold text-blue-300 hover:text-blue-200">{project.ownerName}'s showcase</Link></div>
              </article>)}
            </div> : <p className="text-sm text-slate-500">No matching community projects.</p>}
          </section>

          <section>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"><Cpu className="h-5 w-5 text-cyan-300" /> Apps <span className="text-sm font-normal text-slate-500">{results.apps.length}</span></h2>
            {results.apps.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {results.apps.map((app) => (
                  <Link key={app.id} href={`/app/${app.id}`} className={cardClass}>
                    <p className="font-semibold text-white">{app.name}</p><p className="mt-1 text-xs text-cyan-300">{app.category} · {app.version}</p><p className="mt-2 line-clamp-2 text-sm text-slate-400">{app.description}</p>
                  </Link>
                ))}
              </div>
            ) : <p className="text-sm text-slate-500">No matching apps.</p>}
          </section>

          <section>
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white"><MessageSquareText className="h-5 w-5 text-violet-300" /> Forum <span className="text-sm font-normal text-slate-500">{results.forum.length}</span></h2>
            {results.forum.length ? <div className="grid gap-3 sm:grid-cols-2">
              {results.forum.map((post) => <Link key={post.id} href={`/forum?post=${encodeURIComponent(post.id)}#forum-post-${post.id}`} className={`${cardClass} block`}>
                <p className="font-semibold text-white">{post.title}</p>
                <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm text-slate-400">{post.body}</p>
                {!!post.tags.length && <div className="mt-2 flex flex-wrap gap-1.5">{post.tags.map((tag) => <span key={tag} className="rounded-full border border-blue-400/15 bg-blue-500/[0.07] px-2 py-1 text-[10px] text-blue-200">#{tag}</span>)}</div>}
                {post.showcaseProject && <p className="mt-2 text-[10px] font-semibold text-indigo-200">Project: {post.showcaseProject.name}</p>}
                <p className="mt-3 text-[11px] text-slate-500">{post.authorName} · {post.likeCount} likes · {post.commentCount} comments</p>
              </Link>)}
            </div> : <p className="text-sm text-slate-500">No matching approved forum posts.</p>}
          </section>
        </div>
      )}
    </div>
  );
}
