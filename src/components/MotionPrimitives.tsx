'use client';

import React, { useRef } from 'react';
import { motion, MotionConfig, useReducedMotion, type HTMLMotionProps } from 'framer-motion';

export const STUDIO_EASE = [0.22, 1, 0.36, 1] as const;

export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

interface PageFrameProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
}

export function PageFrame({ children, className = '', ...props }: PageFrameProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: STUDIO_EASE }}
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
      initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.55, delay, ease: STUDIO_EASE }}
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
}

export function SpotlightCard({
  children,
  index = 0,
  hoverLift = true,
  className = '',
  onMouseMove,
  ...props
}: SpotlightCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      el.style.setProperty('--my', `${event.clientY - rect.top}px`);
    }
    onMouseMove?.(event);
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 16, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={shouldReduceMotion || !hoverLift ? undefined : { y: -4 }}
      viewport={{ once: true, amount: 0.06 }}
      transition={{
        duration: 0.48,
        delay: Math.min((index % 6) * 0.055, 0.25),
        ease: STUDIO_EASE,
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
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.85, ease: STUDIO_EASE }}
        className={`h-full bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-500 rounded-full shadow-[0_0_12px_rgba(59,130,246,0.55)] ${barClassName}`}
      />
    </div>
  );
}
