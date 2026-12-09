'use client';

import React from 'react';
import { AppProjectStatus } from '@/data/config';
import { CheckCircle2, Hammer, Wrench, Ban, Sparkles } from 'lucide-react';

interface StatusBadgeProps {
  status: AppProjectStatus | string;
  size?: 'sm' | 'md';
}

export default function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const normStatus = (status || 'Ready').toUpperCase();

  let badgeStyle = 'border-emerald-200 bg-emerald-50 text-emerald-950 shadow-sm';
  let iconStyle = 'text-emerald-700';
  let Icon = CheckCircle2;
  let label = status;

  if (normStatus.includes('DEV') || normStatus === 'IN DEVELOPMENT') {
    badgeStyle = 'border-blue-200 bg-blue-50 text-blue-950 shadow-sm';
    iconStyle = 'text-blue-800';
    Icon = Hammer;
    label = 'In Development';
  } else if (normStatus.includes('MAINT') || normStatus === 'MAINTENANCE') {
    badgeStyle = 'border-amber-200 bg-amber-50 text-amber-950 shadow-sm';
    iconStyle = 'text-amber-800';
    Icon = Wrench;
    label = 'Maintenance';
  } else if (normStatus.includes('DISCONT') || normStatus === 'DISCONTINUED') {
    badgeStyle = 'border-rose-200 bg-rose-50 text-rose-950 shadow-sm';
    iconStyle = 'text-rose-800';
    Icon = Ban;
    label = 'Discontinued';
  } else if (normStatus.includes('ALPHA') || normStatus.includes('BETA')) {
    badgeStyle = 'border-violet-200 bg-violet-50 text-violet-950 shadow-sm';
    iconStyle = 'text-violet-800';
    Icon = Sparkles;
    label = status;
  }

  const sizeClasses = size === 'sm' ? 'px-3 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs';

  return (
    <span
      className={`studio-status-badge inline-flex items-center gap-1.5 rounded-full border font-sans font-bold tracking-wide ${sizeClasses} ${badgeStyle}`}
      data-status={normStatus.toLowerCase().replace(/\s+/g, '-')}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${iconStyle}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
