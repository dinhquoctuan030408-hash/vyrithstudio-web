'use client';

import React, { useEffect, useRef } from 'react';
import {
  motion,
  MotionConfig,
  useMotionValue,
  useInView,
  useReducedMotion,
  useSpring,
  useTransform,
  type HTMLMotionProps,
} from 'framer-motion';
import { ArrowUp } from 'lucide-react';

export const STUDIO_EASE = [0.22, 1, 0.36, 1] as const;

export function MotionRoot({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      {children}
      <StudioScrollEffects />
    </MotionConfig>
  );
}

function StudioScrollEffects() {
  const progressRef = useRef<HTMLDivElement>(null);
  const backToTopRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let frame = 0;
    const updateScrollProgress = () => {
      frame = 0;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${progress})`;
      if (backToTopRef.current) {
        backToTopRef.current.style.setProperty('--studio-scroll-progress', String(progress));
        backToTopRef.current.toggleAttribute('data-visible', window.scrollY > window.innerHeight * 0.7);
      }
    };
    const handleScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateScrollProgress);
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (!(event.target instanceof Element)) return;
      const control = event.target.closest<HTMLElement>(
        '.studio-reference button, .studio-reference a, .studio-reference .studio-catalog-card, .studio-reference .studio-detail-hero, .studio-reference .catalog-section, .studio-reference .studio-detail-metric, .studio-reference .studio-profile-card, .studio-reference .studio-profile-stats > div, .studio-reference .profile-editor-form, .studio-reference .profile-edit-preview, .studio-reference .profile-edit-preview-stats > div',
      );
      if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;

      if (!control.querySelector('.studio-ripple')) {
        control.dataset.studioRipplePosition = control.style.position;
        control.dataset.studioRippleOverflow = control.style.overflow;
        if (getComputedStyle(control).position === 'static') control.style.position = 'relative';
        control.style.overflow = 'hidden';
      }

      const rect = control.getBoundingClientRect();
      const diameter = Math.max(rect.width, rect.height) * 2;
      const ripple = document.createElement('span');
      ripple.className = 'studio-ripple';
      ripple.style.width = `${diameter}px`;
      ripple.style.height = `${diameter}px`;
      ripple.style.left = `${event.clientX - rect.left - diameter / 2}px`;
      ripple.style.top = `${event.clientY - rect.top - diameter / 2}px`;
      ripple.addEventListener('animationend', () => {
        ripple.remove();
        if (!control.querySelector('.studio-ripple')) {
          control.style.position = control.dataset.studioRipplePosition || '';
          control.style.overflow = control.dataset.studioRippleOverflow || '';
          delete control.dataset.studioRipplePosition;
          delete control.dataset.studioRippleOverflow;
        }
      }, { once: true });
      control.appendChild(ripple);
    };

    updateScrollProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      document.removeEventListener('pointerdown', handlePointerDown);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };

  return (
    <>
      <div ref={progressRef} className="studio-scroll-progress" aria-hidden="true" />
      <button ref={backToTopRef} type="button" className="studio-back-to-top" onClick={scrollToTop} aria-label="Back to top">
        <svg viewBox="0 0 52 52" aria-hidden="true">
          <circle className="studio-back-to-top-track" cx="26" cy="26" r="24" />
          <circle className="studio-back-to-top-progress" cx="26" cy="26" r="24" />
        </svg>
        <ArrowUp aria-hidden="true" />
      </button>
    </>
  );
}

export function AnimatedCount({ value, suffix = '', className = '' }: { value: number; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: false, amount: 0.6 });
  const shouldReduceMotion = useReducedMotion();
  const [count, setCount] = React.useState(0);

  useEffect(() => {
    if (!isInView) {
      setCount(0);
      return;
    }

    if (shouldReduceMotion) {
      setCount(value);
      return;
    }

    let frame = 0;
    const startedAt = performance.now();
    const duration = 1400;
    const updateCount = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - (1 - progress) ** 4;
      setCount(Math.floor(value * eased));
      if (progress < 1) frame = window.requestAnimationFrame(updateCount);
    };

    frame = window.requestAnimationFrame(updateCount);
    return () => window.cancelAnimationFrame(frame);
  }, [isInView, shouldReduceMotion, value]);

  return <motion.span ref={ref} className={className}>{count}{suffix}</motion.span>;
}

interface PageFrameProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
}

export function PageFrame({ children, className = '', ...props }: PageFrameProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 18, filter: 'blur(10px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.8, ease: STUDIO_EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

interface RevealSectionProps extends HTMLMotionProps<'section'> {
  children: React.ReactNode;
  delay?: number;
}

export function RevealSection({ children, delay = 0, className = '', ...props }: RevealSectionProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 46, scale: 0.97, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      viewport={{ once: false, amount: 0.08, margin: '-6% 0px -6% 0px' }}
      transition={{ duration: 0.8, delay, ease: STUDIO_EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.section>
  );
}

interface SpotlightCardProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  index?: number;
  hoverLift?: boolean;
  tilt?: boolean;
}

export function SpotlightCard({
  children,
  index = 0,
  hoverLift = true,
  tilt = false,
  className = '',
  onMouseMove,
  onMouseLeave,
  style,
  ...props
}: SpotlightCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [2.5, -2.5]), { stiffness: 280, damping: 24 });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-3, 3]), { stiffness: 280, damping: 24 });

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      el.style.setProperty('--my', `${event.clientY - rect.top}px`);
      if (tilt && !shouldReduceMotion) {
        pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
        pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
      }
    }
    onMouseMove?.(event);
  };

  const handleMouseLeave = (event: React.MouseEvent<HTMLDivElement>) => {
    pointerX.set(0);
    pointerY.set(0);
    onMouseLeave?.(event);
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 46, scale: 0.97, filter: 'blur(8px)' }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      whileHover={shouldReduceMotion || !hoverLift ? undefined : { y: tilt ? -6 : -4 }}
      viewport={{ once: false, amount: 0.06, margin: '-6% 0px -6% 0px' }}
      transition={{
        duration: 0.8,
        delay: Math.min((index % 3) * 0.1, 0.2),
        ease: STUDIO_EASE,
      }}
      style={{
        ...style,
        ...(tilt && !shouldReduceMotion
          ? { rotateX, rotateY, transformPerspective: 1000 }
          : {}),
      }}
      className={`spotlight-card ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedProgressBar({
  value,
  className = '',
  barClassName = '',
}: {
  value: number;
  className?: string;
  barClassName?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className={`w-full h-2 bg-[#090D16] rounded-full overflow-hidden border border-white/10 ${className}`}>
      <motion.div
        initial={shouldReduceMotion ? { width: `${clamped}%` } : { width: 0 }}
        whileInView={{ width: `${clamped}%` }}
        viewport={{ once: false, amount: 0.2 }}
        transition={{ duration: 0.95, ease: STUDIO_EASE }}
        className={`h-full bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-500 rounded-full shadow-[0_0_12px_rgba(59,130,246,0.55)] ${barClassName}`}
      />
    </div>
  );
}
