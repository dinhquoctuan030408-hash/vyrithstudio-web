import { useEffect, useRef, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { AnimatedCount } from '@/components/MotionPrimitives';

interface StudioPageHeroProps {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  artIcons: readonly LucideIcon[];
  metric?: {
    value: ReactNode;
    label: string;
  };
  badges?: ReactNode[];
  actions?: ReactNode;
  className?: string;
}

export function StudioPageHero({
  eyebrow,
  title,
  description,
  artIcons,
  metric,
  badges,
  actions,
  className = '',
}: StudioPageHeroProps) {
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;

    let frame = 0;
    const updateScrollProgress = () => {
      frame = 0;
      const progress = Math.min(1, window.scrollY / Math.max(1, window.innerHeight * 0.6));
      hero.style.setProperty('--studio-scroll', progress.toFixed(3));
    };
    const handleScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateScrollProgress);
    };

    updateScrollProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header ref={heroRef} className={`studio-page-hero ${className}`}>
      <div aria-hidden="true" className="studio-page-hero-blob" />
      <div className="studio-page-hero-inner">
        <div className="studio-page-hero-copy">
          <span className="studio-page-eyebrow">
            <span className="studio-page-live-dot" />
            {eyebrow}
          </span>
          <h1><span className="studio-page-title-reveal">{title}</span></h1>
          <p className="studio-page-lead">{description}</p>
          {metric && (
            <div className="studio-page-metric">
              <strong>
                {typeof metric.value === 'number' ? <AnimatedCount value={metric.value} /> : metric.value}
              </strong>
              <span>{metric.label}</span>
            </div>
          )}
          {badges && badges.length > 0 && (
            <div className="studio-page-badges">{badges.map((badge, index) => <span key={index}>{badge}</span>)}</div>
          )}
          {actions && <div className="studio-page-actions">{actions}</div>}
        </div>
        <div className="studio-page-hero-art" aria-hidden="true">
          <span className="studio-page-orbit" />
          <span className="studio-page-orbit studio-page-orbit-inner" />
          {artIcons.slice(0, 3).map((Icon, index) => (
            <span className={`studio-page-art-tile studio-page-art-tile-${index + 1}`} key={index}>
              <Icon />
            </span>
          ))}
        </div>
      </div>
    </header>
  );
}

export interface StudioFeature {
  icon: LucideIcon;
  title: string;
  description?: string;
}

export function StudioFeatureGrid({ items }: { items: readonly StudioFeature[] }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      className="studio-feature-grid"
      initial={shouldReduceMotion ? false : 'hidden'}
      whileInView="visible"
      viewport={{ once: false, amount: 0.1, margin: '-6% 0px -6% 0px' }}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }}
    >
      {items.map(({ icon: Icon, title, description }) => (
        <motion.article
          className="studio-feature-card"
          key={title}
          variants={{
            hidden: shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 46, scale: 0.97, filter: 'blur(8px)' },
            visible: { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' },
          }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          whileHover={shouldReduceMotion ? undefined : { y: -4 }}
        >
          <span className="studio-feature-icon"><Icon /></span>
          <strong>{title}</strong>
          {description && <p>{description}</p>}
        </motion.article>
      ))}
    </motion.div>
  );
}
