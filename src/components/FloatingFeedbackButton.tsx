'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { getFeedbackThreads, sendUserFeedback } from '@/data/projectManager';
import { FeedbackMessage } from '@/data/config';
import { MessageSquare, X, Send, Lock, Sparkles } from 'lucide-react';
import { STUDIO_EASE } from '@/components/MotionPrimitives';

export default function FloatingFeedbackButton() {
  const { user, isAuthenticated } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isReferencePage = pathname === '/profile'
    || pathname.startsWith('/profile/')
    || /^\/(app|project)\/[^/]+$/.test(pathname);

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<FeedbackMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [inputVal, setInputVal] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (!user || !isAuthenticated) {
      setMessages([]);
      return;
    }
    const controller = new AbortController();
    setLoadingMessages(true);
    fetch('/api/studio/feedback?scope=mine', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Could not load your conversation.');
        setMessages(Array.isArray(data.thread?.messages) ? data.thread.messages as FeedbackMessage[] : []);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name !== 'AbortError') {
          const currentThread = getFeedbackThreads().find((thread) => thread.userId === user.id);
          setMessages(currentThread?.messages || []);
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoadingMessages(false); });
    return () => controller.abort();
  }, [isAuthenticated, isOpen, user?.id]);

  useEffect(() => {
    if (isOpen) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim() || !user || sending) return;

    setSending(true);
    setSendError('');
    try {
      const newMsg = await sendUserFeedback(inputVal);
      setMessages((previous) => [...previous, newMsg]);
      setInputVal('');
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'Could not send feedback.');
    } finally {
      setSending(false);
    }
  };

  const handleRequireLogin = () => {
    setIsOpen(false);
    router.push('/login?redirect=/dashboard');
  };

  if (isReferencePage) return null;

  return (
    <div className="feedback-widget fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 z-50 flex flex-col items-end sm:bottom-5 sm:right-5">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="feedback-chat-panel"
            initial={{ opacity: 0, y: 16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ duration: 0.24, ease: STUDIO_EASE }}
            style={{ transformOrigin: 'bottom right' }}
            className="feedback-chat-window mb-2.5 flex flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#090D16]/95 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.58)] backdrop-blur-2xl sm:mb-3"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#121826]/80 px-3.5 py-3 sm:px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-600/15 text-blue-400">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold tracking-wide text-white">Studio feedback</h3>
                  <span className="flex items-center gap-1.5 text-[10px] text-[#94A3B8]">
                    Questions, ideas, or a bug report
                  </span>
                </div>
              </div>

              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close feedback chat"
                className="rounded-lg p-2 text-[#94A3B8] transition-colors hover:bg-white/5 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Chat Messages Body */}
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-3.5 scrollbar-thin sm:p-4">
              {!isAuthenticated ? (
                <div className="flex h-full flex-col items-center justify-center space-y-3 px-4 py-5 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-white">Sign in to send a message</h4>
                    <p className="text-xs leading-relaxed text-[#94A3B8]">
                      Reach the Vyrith Studio team with feedback or questions.
                    </p>
                  </div>
                  <button
                    onClick={handleRequireLogin}
                    className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition-all hover:bg-blue-500"
                  >
                    Sign in
                  </button>
                </div>
              ) : loadingMessages ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">Loading your conversation...</div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center space-y-2 p-4 text-center text-[#94A3B8]">
                  <Sparkles className="w-8 h-8 text-blue-400/60" />
                  <p className="text-xs">Have any suggestions, bugs, or questions for Vyrith Studio? Send us a message!</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.sender === 'user';
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, ease: STUDIO_EASE }}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} space-y-1`}
                    >
                      <span className="text-[10px] text-[#94A3B8] font-mono px-1">
                        {isMe ? 'You' : 'Studio team'} • {new Date(msg.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <div
                        className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                          isMe
                            ? 'bg-blue-600 text-white rounded-tr-none shadow-[0_0_15px_-3px_rgba(59,130,246,0.4)] whitespace-pre-wrap'
                            : 'bg-[#182234] border border-white/10 text-slate-200 rounded-tl-none whitespace-pre-wrap'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </motion.div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Input Footer */}
            {isAuthenticated && (
              <div className="shrink-0 border-t border-white/10 bg-[#121826]/60">
                {sendError && <p role="alert" className="px-3 pt-2 text-[11px] text-red-400">{sendError}</p>}
                <form onSubmit={handleSendMessage} className="flex items-end gap-2 p-2.5 sm:p-3">
                  <textarea
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}
                    rows={2}
                    placeholder="Share a question, bug, or idea..."
                    maxLength={5000}
                    aria-label="Feedback message"
                    className="min-h-10 min-w-0 flex-1 resize-none rounded-xl border border-white/10 bg-[#090D16] px-3 py-2.5 text-xs leading-5 text-white placeholder-[#94A3B8]/60 transition-colors focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!inputVal.trim() || sending}
                    aria-label={sending ? 'Sending feedback' : 'Send feedback'}
                    className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white shadow-glow transition-all"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Action Trigger Button */}
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.06, y: -2 }}
        whileTap={{ scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        type="button"
        aria-label={isOpen ? 'Close feedback chat' : 'Open feedback chat'}
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'feedback-chat-panel' : undefined}
        title={isOpen ? 'Close chat' : 'Feedback'}
        className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-blue-600 text-white shadow-[0_10px_28px_-8px_rgba(37,99,235,0.8)] transition-colors hover:bg-blue-500 sm:h-[52px] sm:w-[52px]"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={isOpen ? 'close' : 'open'}
            initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-center"
          >
            {isOpen ? <X className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </div>
  );
}
