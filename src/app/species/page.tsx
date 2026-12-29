import { Suspense } from 'react';
import { SpeciesDirectoryView } from '@/components/collection/SpeciesDirectoryView';

export default function SpeciesPage() {
  return (
    <Suspense fallback={<div className="route-skeleton" aria-hidden="true" />}>
      <SpeciesDirectoryView />
    </Suspense>
  );
}
