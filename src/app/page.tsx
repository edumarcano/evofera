import { Suspense } from 'react';
import AncientEarthMap from '@/components/map/AncientEarthMap';

export default function HomePage() {
  return (
    <Suspense fallback={<div className="route-skeleton" aria-hidden="true" />}>
      <AncientEarthMap />
    </Suspense>
  );
}
