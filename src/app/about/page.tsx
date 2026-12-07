import { Suspense } from 'react';
import { AboutDirectoryView } from '@/components/about/AboutDirectoryView';

export default function AboutPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#08181a] text-sm text-[#a9cac6]">
          Loading provenance directory...
        </main>
      }
    >
      <AboutDirectoryView />
    </Suspense>
  );
}
