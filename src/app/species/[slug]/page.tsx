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
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#08181a] text-sm text-[#a9cac6]">
          Loading species dossier...
        </main>
      }
    >
      <SpeciesStoryView slug={slug} />
    </Suspense>
  );
}
