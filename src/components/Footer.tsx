'use client';

import React from 'react';
import Link from 'next/link';

const FOOTER_LINKS = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Forum', href: '/forum' },
  { label: 'App Store', href: '/appstore' },
  { label: 'Projects', href: '/project' },
  { label: 'About Us', href: '/aboutus' },
];

export default function Footer() {
  return (
    <footer className="studio-site-footer">
      <div className="studio-footer-inner">
        <div className="studio-footer-copy">
          <Link href="/dashboard" className="studio-footer-logo">
            <span className="studio-footer-mark"><img src="/icons/logo.png" alt="" /></span>
            <span>VYRITH STUDIO</span>
            <span className="studio-footer-subtitle">R&amp;D Hub</span>
          </Link>
          <span>Software, systems &amp; interactive worlds • © 2026 Vyrith Studio. All rights reserved.</span>
        </div>

        <nav aria-label="Footer navigation" className="studio-footer-nav">
          {FOOTER_LINKS.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
