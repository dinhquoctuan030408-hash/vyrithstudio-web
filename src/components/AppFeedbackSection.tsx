'use client';

import React, { useEffect, useState } from 'react';
import { LoaderCircle, MessageSquareText, Star } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface AppReview {
  id: string;
  appId: string;
  authorId: string;
  authorName: string;
  rating: number;
  content: string;
  createdAt: number;
}

interface ReviewData {
  reviews: AppReview[];
  count: number;
  average: number;
}

export default function AppFeedbackSection({ appId, appName }: { appId: string; appName: string }) {
  const { isAuthenticated } = useAuth();
  const [data, setData] = useState<ReviewData>({ reviews: [], count: 0, average: 0 });
  const [rating, setRating] = useState(0);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/apps/${encodeURIComponent(appId)}/feedback`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || 'Could not load app feedback.');
        setData({ reviews: result.reviews, count: result.count, average: result.average });
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError') setError(reason.message);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [appId]);

  const submitFeedback = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (!rating) {
      setError('Choose a star rating before submitting.');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/apps/${encodeURIComponent(appId)}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, content }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Your feedback could not be submitted.');
      setData({ reviews: result.reviews, count: result.count, average: result.average });
      setContent('');
      setRating(0);
      setSuccess('Thank you for sharing your feedback.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your feedback could not be submitted.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="catalog-section rounded-[2rem] border border-white/10 bg-[#121826]/75 p-5 sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400/10 text-amber-300"><MessageSquareText size={19} /></div>
          <div>
            <h2 className="text-xl font-bold text-white sm:text-2xl">App feedback</h2>
            <p className="mt-1 text-sm text-[#94A3B8]">Share a rating or comment about {appName}.</p>
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white">
          <span className="text-amber-300">★</span> {data.count ? data.average.toFixed(1) : '—'}
          <span className="ml-1 text-xs text-[#94A3B8]">({data.count} {data.count === 1 ? 'review' : 'reviews'})</span>
        </div>
      </div>

      <form onSubmit={submitFeedback} className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#090D16]/45 p-4">
        <fieldset>
          <legend className="text-xs font-semibold text-slate-300">Your rating</legend>
          <div className="mt-2 flex gap-1" role="radiogroup" aria-label="App rating">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={rating === value}
                aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                onClick={() => setRating(value)}
                className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-amber-400/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <Star className={`h-6 w-6 ${value <= rating ? 'fill-amber-300 text-amber-300' : 'text-slate-500'}`} />
              </button>
            ))}
          </div>
        </fieldset>
        <label className="sr-only" htmlFor={`app-feedback-${appId}`}>Your feedback</label>
        <textarea
          id={`app-feedback-${appId}`}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={2000}
          rows={3}
          required
          placeholder="What did you think of this app?"
          className="w-full resize-y rounded-xl border border-white/10 bg-[#090D16] px-3.5 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-500 focus:border-blue-500/50"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">{isAuthenticated ? 'Your account name will be shown.' : 'You can post without signing in; a guest name will be assigned.'}</p>
          <button type="submit" disabled={saving || !content.trim()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <MessageSquareText className="h-4 w-4" />}
            {saving ? 'Submitting...' : 'Submit feedback'}
          </button>
        </div>
        {error && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/[0.06] px-3 py-2 text-sm text-red-300">{error}</p>}
        {success && <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-2 text-sm text-emerald-300">{success}</p>}
      </form>

      <div className="mt-5 divide-y divide-white/[0.07]">
        {loading ? <div className="flex items-center gap-2 py-5 text-sm text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading feedback...</div>
          : data.reviews.length ? data.reviews.map((review) => (
            <article key={review.id} className="py-4 first:pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">{review.authorName}</p>
                <time className="text-xs text-slate-500" dateTime={new Date(review.createdAt).toISOString()}>{new Date(review.createdAt).toLocaleDateString()}</time>
              </div>
              <div className="mt-1 flex gap-0.5" aria-label={`${review.rating} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((value) => <Star key={value} className={`h-3.5 w-3.5 ${value <= review.rating ? 'fill-amber-300 text-amber-300' : 'text-slate-600'}`} />)}
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">{review.content}</p>
            </article>
          ))
          : !error && <p className="py-4 text-sm text-slate-500">No feedback yet. Be the first to share your experience.</p>}
      </div>
    </section>
  );
}
