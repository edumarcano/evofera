import { Suspense } from 'react';
import { AboutDirectoryView } from '@/components/about/AboutDirectoryView';

export default function AboutPage() {
  return (
    <Suspense fallback={<div className="route-skeleton" aria-hidden="true" />}>
      <AboutDirectoryView />
    </Suspense>
  );
}
