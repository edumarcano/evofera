import { Suspense } from 'react';
import { FossilRecordView } from '@/components/fossil/FossilRecordView';

export default function FossilRecordPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#08181a] text-sm text-[#a9cac6]">
          Loading fossil record explorer...
        </main>
      }
    >
      <FossilRecordView />
    </Suspense>
  );
}
