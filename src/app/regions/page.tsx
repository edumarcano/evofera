import { Suspense } from 'react';
import { RegionsDirectoryView } from '@/components/collection/RegionsDirectoryView';

export default function RegionsPage() {
  return (
    <Suspense fallback={<div className="route-skeleton" aria-hidden="true" />}>
      <RegionsDirectoryView />
    </Suspense>
  );
}
