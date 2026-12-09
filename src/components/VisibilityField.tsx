'use client';

import React from 'react';
import type { VisibilityStatus } from '@/data/config';

const descriptions: Record<VisibilityStatus, string> = {
  everyone: 'Visible in the App Store or Projects catalog.',
  none: 'Hidden from everyone, including direct links.',
  link: 'Hidden from catalogs; anyone with the direct link can view it.',
};

export default function VisibilityField({
  value,
  onChange,
  className,
}: {
  value?: VisibilityStatus;
  onChange: (value: VisibilityStatus) => void;
  className?: string;
}) {
  const visibility = value || 'everyone';

  return (
    <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-[#94A3B8]">
      Visibility
      <select
        value={visibility}
        onChange={(event) => onChange(event.target.value as VisibilityStatus)}
        className={className || 'mt-1.5 w-full rounded-xl border border-white/10 bg-[#090D16] px-3.5 py-3 text-sm text-white outline-none focus:border-blue-500/60'}
      >
        <option value="everyone">Everyone</option>
        <option value="none">None</option>
        <option value="link">Only link</option>
      </select>
      <span className="mt-1 block normal-case tracking-normal text-[#94A3B8]">
        {descriptions[visibility]}
      </span>
    </label>
  );
}
