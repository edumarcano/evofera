import { Suspense } from 'react';
import { CONTENT_REGISTRY } from '@/content/registry';
import { RegionalExhibitionView } from '@/components/collection/RegionalExhibitionView';

export function generateStaticParams() {
  return CONTENT_REGISTRY.regions.map((region) => ({
    slug: region.slug,
  }));
}

export default async function EcosystemCollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <Suspense fallback={<div className="route-skeleton" aria-hidden="true" />}>
      <RegionalExhibitionView slug={slug} />
    </Suspense>
  );
}
