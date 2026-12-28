import { Suspense } from 'react';
import { FossilRecordView } from '@/components/fossil/FossilRecordView';

export default function FossilRecordPage() {
  return (
    <Suspense fallback={<div className="route-skeleton" aria-hidden="true" />}>
      <FossilRecordView />
    </Suspense>
  );
}
