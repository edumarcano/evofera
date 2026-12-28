import { Suspense } from 'react';
import { CONTENT_REGISTRY } from '@/content/registry';
import { SpeciesStoryView } from '@/components/story/SpeciesStoryView';

export function generateStaticParams() {
  return CONTENT_REGISTRY.speciesSummaries.map((species) => ({
    slug: species.slug,
  }));
}

export default async function SpeciesStoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <Suspense fallback={<div className="route-skeleton" aria-hidden="true" />}>
      <SpeciesStoryView slug={slug} />
    </Suspense>
  );
}
