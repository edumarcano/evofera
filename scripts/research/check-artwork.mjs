import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createJiti } from 'jiti';

const jiti = createJiti(import.meta.url, { alias: { '@': path.resolve('src') } });
const { PUBLISHED_SPECIES_BUNDLES } = await jiti.import('@/content/bundles/index.ts');
const { profiles } = await jiti.import('@/content/species-scale.ts');
const { mediaOrigin, paintedStegosaurus } = await jiti.import('@/content/media-origin.ts');
const { SpeciesBundleSchema } = await jiti.import('@/lib/schemas/science.ts');
const { computeLocalizedBundleDigest } = await jiti.import('./integrate/promoter.ts');

const staged = process.argv[2];
if (process.argv.length > 3) throw new Error('Usage: npm run research:artwork -- [bundle.json]');
const bundles = staged ? [JSON.parse(fs.readFileSync(staged, 'utf8'))] : PUBLISHED_SPECIES_BUNDLES;
const style = PUBLISHED_SPECIES_BUNDLES.flatMap(b => b.mediaAssets).find(a => a.src === paintedStegosaurus);
const publicDir = path.resolve('public');

function check(raw) {
  const bundle = SpeciesBundleSchema.parse(raw);
  const { speciesSlug: slug, summary, mediaAssets } = bundle;
  const problems = [];
  const hero = mediaAssets.find(a => a.id === summary.heroMediaId);
  const silhouette = mediaAssets.find(a => a.id === summary.silhouetteMediaId);
  const profile = profiles[slug];

  function bilingual(label, text) {
    if (!text?.en?.trim() || !text?.es?.trim()) problems.push(`Missing EN/ES ${label}`);
  }

  function file(src) {
    const local = path.resolve(publicDir, '.' + src);
    const stat = src.startsWith('/media/') && local.startsWith(publicDir + path.sep)
      ? fs.statSync(local, { throwIfNoEntry: false }) : undefined;
    if (!stat?.isFile() || !stat.size) {
      problems.push(`Expected a local media file at ${src}`);
      return;
    }
    return local;
  }

  if (computeLocalizedBundleDigest(bundle) !== bundle.localizedBundleDigest) problems.push('Stale bundle digest');
  if (summary.heroMediaId && !hero) problems.push('Missing hero record');
  if (summary.silhouetteMediaId && !silhouette) problems.push('Missing silhouette record');
  for (const asset of [hero, silhouette].filter(Boolean)) {
    const { legalRights, scientificEvaluation, id } = asset;
    if (asset.src.startsWith('/') && (asset !== silhouette || !profile)) file(asset.src);
    bilingual(id + ' alt', asset.alt);
    bilingual(id + ' attribution', legalRights.attributionText);
    bilingual(id + ' evidence', scientificEvaluation.evidenceBasis);
    if (mediaOrigin(asset).needsReview) problems.push(`Review disclosure for ${id} in media-origin.ts`);
    if (/^(PhyloPic|Wikimedia Commons) contributor$/i.test(legalRights.creator)) {
      problems.push(`Identify the artist for ${id}`);
    }
  }

  if (hero) {
    const source = hero.paleoartSource;
    const origin = mediaOrigin(hero).kind;
    if (origin === 'ai-generated' && !source) problems.push('Missing original paleoart');
    if (source) {
      if (origin !== 'ai-generated' || !hero.isConceptIllustration) problems.push('Missing adaptation disclosure');
      if (hero.src === source.src) problems.push('Scene and original share a file');
      if (!hero.src.startsWith('/media/')) problems.push('Expected a local adaptation');
      file(source.src);
      bilingual('original alt', source.alt);
      bilingual('adaptation changes', hero.legalRights.rightsNotes);
      bilingual('scene caption', hero.caption);
      if (source.styleSourceUrl && (!style || source.styleSourceUrl !== style.legalRights.sourceUrl)) {
        problems.push('Review the Stegosaurus style credit');
      }
    }
  }

  if (silhouette && (silhouette.kind !== 'silhouette' || mediaOrigin(silhouette).kind !== 'silhouette')) {
    problems.push('Incorrect silhouette role or disclosure');
  }
  if (profile) {
    const allowed = [`/media/silhouettes/${slug}.svg`, `/media/silhouettes/${slug}.webp`];
    if (!silhouette || !allowed.includes(silhouette.src)) {
      problems.push('Calibration has no matching local silhouette');
    } else {
      const local = file(silhouette.src);
      if (local) {
        const content = silhouette.src.endsWith('.svg')
          ? fs.readFileSync(local, 'utf8').replaceAll('\r\n', '\n')
          : fs.readFileSync(local);
        const hash = createHash('sha256').update(content).digest('hex');
        if (hash !== profile.sha256) problems.push(`Review changed silhouette and recalibrate before using ${hash}`);
      }
    }
    const [left, right, ground, height] = profile.bounds;
    if (!(profile.span > 0 && left >= 0 && left < right && right < 2000 && ground >= 0 && ground < height)) {
      problems.push('Invalid span or profile bounds');
    }
    bilingual('scale note', profile.note);
  }

  console.log(`${slug} | hero: ${hero?.id ?? 'none'} | silhouette: ${silhouette?.id ?? 'none'} | span: ${profile ? profile.span + ' m' : 'unscaled'}`);
  if (problems.length) {
    console.error(problems.map(p => '  - ' + p).join('\n'));
    process.exitCode = 1;
  }
}

for (const bundle of bundles) check(bundle);
if (!staged) {
  for (const slug of Object.keys(profiles)) {
    if (!bundles.some(b => b.speciesSlug === slug)) throw new Error(`Orphan scale record: ${slug}`);
  }
}
