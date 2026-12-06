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
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#08181a] text-sm text-[#a9cac6]">
          Loading regional exhibition...
        </main>
      }
    >
      <RegionalExhibitionView slug={slug} />
    </Suspense>
  );
}
