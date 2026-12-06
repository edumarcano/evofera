import { Suspense } from 'react';
import AncientEarthMap from '@/components/map/AncientEarthMap';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex h-dvh w-screen items-center justify-center bg-[#08181a] text-sm text-[#a9cac6]">
          Loading Maastrichtian paleomap...
        </main>
      }
    >
      <AncientEarthMap />
    </Suspense>
  );
}
