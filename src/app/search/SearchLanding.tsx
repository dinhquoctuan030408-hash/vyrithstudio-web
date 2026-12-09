'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Package, Search, Users } from 'lucide-react';
import { StudioPageHero } from '@/components/StudioPageElements';

export default function SearchLanding() {
  const router = useRouter();
  const [query, setQuery] = useState('');

  return (
    <div className="studio-reference catalog-page mx-auto w-full">
      <StudioPageHero
        eyebrow="Search Vyrith Studio"
        title={<>Find your next<br /><span className="studio-page-title-muted">idea, tool, or teammate.</span></>}
        description="Search people, apps, projects, and forum posts."
        artIcons={[Search, Users, Package]}
        actions={
          <form
            className="studio-page-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              const keyword = query.trim();
              if (keyword) router.push(`/search/${encodeURIComponent(keyword)}`);
            }}
          >
            <Search aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search Vyrith Studio"
              aria-label="Search Vyrith Studio"
            />
          </form>
        }
      />
    </div>
  );
}
