'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import XYZ from 'ol/source/XYZ';
import VectorSource from 'ol/source/Vector';
import TileGrid from 'ol/tilegrid/TileGrid';
import GeoJSON from 'ol/format/GeoJSON';
import Feature from 'ol/Feature';
import Point from 'ol/geom/Point';
import Overlay from 'ol/Overlay';
import { Fill, Stroke, Style, Text } from 'ol/style';
import { defaults as defaultInteractions } from 'ol/interaction';
import { defaults as defaultControls } from 'ol/control';
import { get as getProjection } from 'ol/proj';
import { register } from 'ol/proj/proj4';
import proj4 from 'proj4';
import { MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import type { AncientRegionRecord } from '@/lib/schemas/science';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import { prefersReducedMotion } from '@/lib/ui/motion';
import {
  CONTENT_REGISTRY,
  getRegionsForSnapshot,
  getSnapshotById,
  getSnapshotByMa,
  getSpeciesForRegion,
} from '@/content/registry';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { SiteHeader, type NavLinkItem } from '@/components/layout/SiteHeader';
import { ProvenanceModal } from '@/components/map/ProvenanceModal';
import { TimelineBar } from '@/components/map/TimelineBar';
import { RegionCollectionDesktop } from '@/components/collection/RegionCollectionDesktop';
import {
  RegionCollectionMobile,
  type MobileSheetState,
} from '@/components/collection/RegionCollectionMobile';

const EQEARTH_CODE = 'EPSG:8857';
const EQEARTH_PROJ4 =
  '+proj=eqearth +lon_0=0 +x_0=0 +y_0=0 +R=6371008.7714 +units=m +no_defs +type=crs';
const X_MAX = 17243963.367;
const HALF_H = 8621981.684;
const TILE_EXTENT: [number, number, number, number] = [-X_MAX, -HALF_H, X_MAX, HALF_H];
const RESOLUTIONS = [0, 1, 2, 3, 4].map((z) => (2 * X_MAX) / (512 * 2 ** z));

let projRegistered = false;
function ensureEqualEarthRegistered() {
  if (!projRegistered) {
    proj4.defs(EQEARTH_CODE, EQEARTH_PROJ4);
    register(proj4);
    const proj = getProjection(EQEARTH_CODE);
    if (proj) {
      proj.setExtent(TILE_EXTENT);
      proj.setWorldExtent([-180, -90, 180, 90]);
    }
    projRegistered = true;
  }
}

function lonLatToEqEarth(lon: number, lat: number): [number, number] {
  ensureEqualEarthRegistered();
  return proj4('EPSG:4326', EQEARTH_CODE, [lon, lat]) as [number, number];
}

function projectBoundsToEqEarth(
  bounds: readonly [number, number, number, number]
): [number, number, number, number] {
  const [minLon, minLat, maxLon, maxLat] = bounds;
  const sw = lonLatToEqEarth(minLon, minLat);
  const ne = lonLatToEqEarth(maxLon, maxLat);
  const nw = lonLatToEqEarth(minLon, maxLat);
  const se = lonLatToEqEarth(maxLon, minLat);
  return [
    Math.min(sw[0], nw[0]),
    Math.min(sw[1], se[1]),
    Math.max(ne[0], se[0]),
    Math.max(nw[1], ne[1]),
  ];
}

function getWorldFitPadding(): [number, number, number, number] {
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return [118, 10, 96, 10];
  }
  return [88, 36, 72, 36];
}

function getRegionFitPadding(): [number, number, number, number] {
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return [112, 24, 236, 24];
  }
  return [96, 560, 80, 64];
}

export default function AncientEarthMap() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const exploreState = useMemo(() => parseExploreState(searchParams), [searchParams]);
  const locale = exploreState.locale ?? 'en';
  const copy = getUiCopy(locale);

  const snapshot = useMemo(
    () =>
      (exploreState.ma ? getSnapshotByMa(exploreState.ma) : undefined) ??
      getSnapshotById('maastrichtian-70ma') ??
      CONTENT_REGISTRY.snapshots[0],
    [exploreState.ma]
  );

  const regions = useMemo(() => getRegionsForSnapshot(snapshot.id), [snapshot.id]);
  const selectedRegion = useMemo(
    () => regions.find((r) => r.slug === exploreState.region) ?? null,
    [regions, exploreState.region]
  );
  const selectedSlug = selectedRegion?.slug ?? null;
  const primaryRegion = regions[0] ?? null;
  const selectedSpecies = useMemo(
    () => (selectedRegion ? getSpeciesForRegion(selectedRegion.slug) : []),
    [selectedRegion]
  );

  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const regionLayerRef = useRef<VectorLayer | null>(null);
  const labelsSourceRef = useRef<VectorSource | null>(null);
  const lastCameraSlugRef = useRef<string | null | undefined>(undefined);

  const [markerHosts, setMarkerHosts] = useState<Record<string, HTMLDivElement>>({});
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [mobileSheetState, setMobileSheetState] = useState<MobileSheetState>('peek');
  const [provenanceOpen, setProvenanceOpen] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  const selectedRef = useRef<string | null>(null);
  const hoveredRef = useRef<string | null>(null);
  selectedRef.current = selectedSlug;
  hoveredRef.current = hoveredSlug;

  const navLinks: NavLinkItem[] = useMemo(() => {
    const items: NavLinkItem[] = [
      {
        id: 'explore',
        label: copy.nav.explore,
        href: buildExploreUrl('/', {
          ma: snapshot.plateModelAgeMa,
          region: selectedSlug ?? undefined,
          locale,
        }),
        active: true,
      },
    ];
    if (primaryRegion) {
      items.push({
        id: 'ecosystems',
        label: copy.nav.ecosystems,
        href: buildExploreUrl(
          `/ecosystems/${selectedSlug ?? primaryRegion.slug}`,
          {
            ma: snapshot.plateModelAgeMa,
            region: selectedSlug ?? primaryRegion.slug,
            locale,
          },
          { asOriginContext: true }
        ),
      });
    }
    const featuredSpeciesSlug =
      selectedSpecies[0]?.slug ??
      primaryRegion?.featuredSpeciesSlugs[0] ??
      CONTENT_REGISTRY.speciesSummaries[0]?.slug;
    if (featuredSpeciesSlug) {
      items.push({
        id: 'species',
        label: copy.nav.species,
        href: buildExploreUrl(
          `/species/${featuredSpeciesSlug}`,
          {
            ma: snapshot.plateModelAgeMa,
            region: selectedSlug ?? primaryRegion?.slug,
            locale,
          },
          { asOriginContext: true }
        ),
      });
    }
    items.push({
      id: 'fossil-record',
      label: copy.nav.fossilRecord,
      href: buildExploreUrl(
        '/fossil-record',
        {
          ma: snapshot.plateModelAgeMa,
          region: selectedSlug ?? primaryRegion?.slug,
          species: selectedSlug ? featuredSpeciesSlug : undefined,
          locale,
        },
        { asOriginContext: true }
      ),
    });
    items.push({
      id: 'about',
      label: copy.nav.about,
      href: buildExploreUrl('/about', {
        ma: snapshot.plateModelAgeMa,
        region: selectedSlug ?? primaryRegion?.slug,
        locale,
      }),
    });
    return items;
  }, [snapshot.plateModelAgeMa, selectedSlug, selectedSpecies, primaryRegion, locale, copy.nav]);

  const selectRegion = useCallback(
    (slug: string | null) => {
      if (slug === selectedSlug) return;
      const targetUrl = slug
        ? buildExploreUrl('/', { ma: snapshot.plateModelAgeMa, region: slug, locale })
        : buildExploreUrl('/', { ma: snapshot.plateModelAgeMa, locale });
      router.push(targetUrl, { scroll: false });
    },
    [router, selectedSlug, snapshot.plateModelAgeMa, locale]
  );

  const fitRegion = useCallback((region: AncientRegionRecord, animate: boolean) => {
    const map = mapRef.current;
    if (!map) return;
    const duration = animate && !prefersReducedMotion() ? 650 : 0;
    map.getView().fit(projectBoundsToEqEarth(region.focusBoundsPaleoLonLat), {
      padding: getRegionFitPadding(),
      duration,
      maxZoom: 3.1,
    });
  }, []);

  const fitWorldView = useCallback((animate = true) => {
    const map = mapRef.current;
    if (!map) return;
    const duration = animate && !prefersReducedMotion() ? 550 : 0;
    map.getView().fit(TILE_EXTENT, {
      padding: getWorldFitPadding(),
      duration,
    });
  }, []);

  const clearSelection = useCallback(() => {
    setMobileSheetState('peek');
    if (selectedSlug) {
      selectRegion(null);
    } else {
      fitWorldView(true);
    }
  }, [selectedSlug, selectRegion, fitWorldView]);

  const adjustZoom = useCallback((delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    const view = map.getView();
    const current = view.getZoom() ?? 1;
    const duration = prefersReducedMotion() ? 0 : 240;
    view.animate({ zoom: current + delta, duration });
  }, []);

  const selectRegionRef = useRef(selectRegion);
  selectRegionRef.current = selectRegion;

  useEffect(() => {
    if (!mapHostRef.current) return;
    ensureEqualEarthRegistered();
    setMapReady(false);

    const tileGrid = new TileGrid({
      extent: TILE_EXTENT,
      origin: [-X_MAX, HALF_H],
      resolutions: RESOLUTIONS,
      tileSize: [256, 256],
    });

    const rasterLayer = new TileLayer({
      source: new XYZ({
        projection: EQEARTH_CODE,
        tileGrid,
        url: snapshot.tileUrlTemplate,
        wrapX: false,
        transition: 180,
      }),
    });

    const overlaySource = new VectorSource({
      url: snapshot.overlaysPath,
      format: new GeoJSON({
        dataProjection: EQEARTH_CODE,
        featureProjection: EQEARTH_CODE,
      }),
    });

    const baseVectorsLayer = new VectorLayer({
      source: overlaySource,
      style: (feature) => {
        const layer = feature.get('layer');
        if (layer === 'graticule') {
          return new Style({
            stroke: new Stroke({ color: 'rgba(154, 203, 196, 0.14)', width: 1 }),
          });
        }
        if (layer === 'continental_margin') {
          return new Style({
            stroke: new Stroke({
              color: 'rgba(84, 178, 172, 0.24)',
              width: 1,
              lineDash: [4, 4],
            }),
          });
        }
        if (layer === 'coastline') {
          return new Style({
            stroke: new Stroke({ color: 'rgba(226, 203, 152, 0.56)', width: 1.15 }),
          });
        }
        if (layer === 'sphere_rim') {
          return new Style({
            stroke: new Stroke({ color: 'rgba(181, 140, 79, 0.36)', width: 1.6 }),
          });
        }
        return undefined;
      },
    });

    const regionLayer = new VectorLayer({
      source: overlaySource,
      style: (feature) => {
        if (feature.get('layer') !== 'region_highlight') return undefined;
        const slug = feature.get('slug') as string;
        const isSelected = selectedRef.current === slug;
        const isHovered = hoveredRef.current === slug;
        return new Style({
          fill: new Fill({
            color: isSelected
              ? 'rgba(181, 140, 79, 0.24)'
              : isHovered
                ? 'rgba(181, 140, 79, 0.15)'
                : 'rgba(181, 140, 79, 0.06)',
          }),
          stroke: new Stroke({
            color: isSelected
              ? 'rgba(229, 192, 128, 0.92)'
              : isHovered
                ? 'rgba(210, 178, 123, 0.72)'
                : 'rgba(181, 140, 79, 0.38)',
            width: isSelected ? 2.2 : 1.4,
            lineDash: isSelected ? undefined : [6, 4],
          }),
        });
      },
    });
    regionLayerRef.current = regionLayer;

    const labelsSource = new VectorSource();
    labelsSourceRef.current = labelsSource;

    const computedRoot = getComputedStyle(document.documentElement);
    const displayFont = computedRoot.getPropertyValue('--font-display').trim() || 'Georgia, serif';
    const sansFont = computedRoot.getPropertyValue('--font-sans').trim() || 'system-ui, sans-serif';

    const labelsLayer = new VectorLayer({
      source: labelsSource,
      declutter: true,
      style: (feature, resolution) => {
        const minZoom = feature.get('minZoom') as number;
        const currentZoom = Math.log2((2 * X_MAX) / (512 * resolution));
        if (currentZoom < minZoom) return undefined;

        const kind = feature.get('labelKind') as 'landmass' | 'ocean';
        const text = feature.get('labelText') as string;
        const isOcean = kind === 'ocean';
        return new Style({
          text: new Text({
            text,
            font: isOcean
              ? `italic 500 12px ${displayFont}`
              : `600 10.5px ${sansFont}`,
            fill: new Fill({
              color: isOcean ? 'rgba(173, 217, 213, 0.68)' : 'rgba(245, 241, 233, 0.78)',
            }),
            stroke: new Stroke({
              color: 'rgba(8, 24, 26, 0.85)',
              width: 3,
            }),
            overflow: true,
          }),
        });
      },
    });

    const view = new View({
      projection: EQEARTH_CODE,
      center: [0, 0],
      zoom: 1.3,
      maxResolution: (2 * X_MAX) / 280,
      minResolution: RESOLUTIONS[4] * 0.45,
      extent: [-X_MAX * 1.08, -HALF_H * 1.15, X_MAX * 1.08, HALF_H * 1.15],
      constrainOnlyCenter: true,
      smoothExtentConstraint: true,
    });

    const map = new Map({
      target: mapHostRef.current,
      layers: [rasterLayer, baseVectorsLayer, regionLayer, labelsLayer],
      view,
      controls: defaultControls({ zoom: false, attribution: false, rotate: false }),
      interactions: defaultInteractions({
        altShiftDragRotate: false,
        pinchRotate: false,
      }),
    });
    mapRef.current = map;

    const nextHosts: Record<string, HTMLDivElement> = {};
    for (const region of regions) {
      const markerPos = lonLatToEqEarth(
        region.markerPaleoLonLat[0],
        region.markerPaleoLonLat[1]
      );
      const hostEl = document.createElement('div');
      map.addOverlay(
        new Overlay({
          element: hostEl,
          position: markerPos,
          positioning: 'center-center',
          stopEvent: true,
        })
      );
      nextHosts[region.slug] = hostEl;
    }
    setMarkerHosts(nextHosts);

    map.on('pointermove', (evt) => {
      if (evt.dragging) return;
      let hitSlug: string | null = null;
      map.forEachFeatureAtPixel(
        evt.pixel,
        (feature) => {
          if (feature.get('layer') === 'region_highlight') {
            hitSlug = feature.get('slug') as string;
            return true;
          }
          return false;
        },
        { hitTolerance: 6 }
      );
      if (hitSlug !== hoveredRef.current) {
        setHoveredSlug(hitSlug);
      }
      if (mapHostRef.current) {
        mapHostRef.current.style.cursor = hitSlug ? 'pointer' : 'grab';
      }
    });

    map.on('singleclick', (evt) => {
      let clickedSlug: string | null = null;
      map.forEachFeatureAtPixel(
        evt.pixel,
        (feature) => {
          if (feature.get('layer') === 'region_highlight') {
            clickedSlug = feature.get('slug') as string;
            return true;
          }
          return false;
        },
        { hitTolerance: 6 }
      );
      if (clickedSlug) {
        selectRegionRef.current(clickedSlug);
      }
    });

    view.on('change:resolution', () => {
      const z = view.getZoom();
      if (typeof z === 'number') setZoomLevel(Number(z.toFixed(1)));
    });

    map.once('rendercomplete', () => {
      setMapReady(true);
    });

    lastCameraSlugRef.current = undefined;
    const onResize = () => {
      map.updateSize();
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      setMarkerHosts({});
      labelsSourceRef.current = null;
      map.setTarget(undefined);
      mapRef.current = null;
      lastCameraSlugRef.current = undefined;
    };
  }, [snapshot, regions]);

  useEffect(() => {
    const source = labelsSourceRef.current;
    if (!source) return;
    source.clear();
    source.addFeatures(
      snapshot.labels.map((item) => {
        const [x, y] = lonLatToEqEarth(item.paleoLonLat[0], item.paleoLonLat[1]);
        return new Feature({
          geometry: new Point([x, y]),
          labelKind: item.kind,
          labelText: resolveText(item.text, locale).toUpperCase(),
          minZoom: item.minZoom ?? -1,
        });
      })
    );
  }, [snapshot, locale]);

  useEffect(() => {
    if (!mapRef.current) return;
    if (lastCameraSlugRef.current === selectedSlug) return;
    const isInitialFit = lastCameraSlugRef.current === undefined;
    lastCameraSlugRef.current = selectedSlug;
    setMobileSheetState('peek');

    if (selectedRegion) {
      fitRegion(selectedRegion, !isInitialFit);
    } else {
      fitWorldView(!isInitialFit);
    }
    regionLayerRef.current?.changed();
  }, [snapshot.id, selectedSlug, selectedRegion, fitRegion, fitWorldView]);

  useEffect(() => {
    regionLayerRef.current?.changed();
  }, [hoveredSlug]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') {
        if (provenanceOpen) setProvenanceOpen(false);
        else if (selectedSlug) clearSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [provenanceOpen, selectedSlug, clearSelection]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#08181a] text-[#F5F1E9] select-none">
      {/* OpenLayers 2D Equal Earth Canvas */}
      <div
        ref={mapHostRef}
        tabIndex={0}
        className="evo-map-surface h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#B58C4F]"
        role="region"
        aria-label={`${copy.a11y.mapRegionLabelPrefix} ${resolveText(snapshot.title, locale)}`}
        data-testid="paleomap-canvas"
        data-map-ready={mapReady ? 'true' : 'false'}
        data-selected-region={selectedSlug ?? ''}
      />

      {/* Subtle corner vignette for natural-history atlas depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(5,16,18,0.52)_100%)]"
      />

      {/* Accessible Region Marker Overlays */}
      {regions.map((region) => {
        const hostEl = markerHosts[region.slug];
        if (!hostEl) return null;
        const isSelected = selectedSlug === region.slug;
        return createPortal(
          <button
            type="button"
            onClick={() => selectRegion(isSelected ? null : region.slug)}
            aria-pressed={isSelected}
            aria-label={`${copy.a11y.selectRegionPrefix} ${resolveText(region.name, locale)} (${resolveText(region.paleoLandmass, locale)})`}
            className={`group relative flex h-12 w-12 items-center justify-center rounded-full transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d2b27b] ${
              isSelected ? 'scale-110' : 'hover:scale-105'
            }`}
            data-testid={`marker-${region.slug}`}
          >
            <span
              className={`absolute h-9 w-9 rounded-full border transition-all ${
                isSelected
                  ? 'border-[#e8c688] bg-[#B58C4F]/35 shadow-[0_0_24px_rgba(181,140,79,0.75)]'
                  : 'border-[#B58C4F]/75 bg-[#113536]/85 shadow-[0_0_16px_rgba(8,24,26,0.9)] group-hover:border-[#e8c688] group-hover:bg-[#B58C4F]/30'
              }`}
            />
            <MapPin
              className={`relative h-4 w-4 ${
                isSelected ? 'text-[#F5F1E9]' : 'text-[#d2b27b]'
              }`}
              aria-hidden="true"
            />
          </button>,
          hostEl,
          region.slug
        );
      })}

      {/* Shared Responsive Top Bar */}
      <SiteHeader
        locale={locale}
        eraBadge={resolveText(snapshot.eraLabel, locale)}
        modelAgePill={`~${snapshot.plateModelAgeMa} ${copy.snapshot.modelReconstructionSuffix}`}
        navLinks={navLinks}
        onOpenSources={() => setProvenanceOpen(true)}
        sourcesLabel={copy.controls.openProvenance}
        originMa={snapshot.plateModelAgeMa}
        originRegion={selectedSlug ?? primaryRegion?.slug}
      />

      {/* Desktop Telemetry / Model Reminder */}
      <div className="pointer-events-none fixed bottom-20 left-4 z-10 hidden items-center gap-2 rounded-full border border-[#275653]/70 bg-[#0b2324]/80 px-3.5 py-1.5 text-[11px] text-[#a9cac6] backdrop-blur-sm lg:flex">
        <span>{copy.map.projectionBadge}</span>
        <span aria-hidden="true">·</span>
        <span>
          PALEOMAP {snapshot.plateModelAgeMa} {copy.map.modelCoastlinesSuffix}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {copy.map.zoomLabel} {zoomLevel}
        </span>
      </div>

      {/* Multi-Epoch Chronological Timeline Bar (230 Ma -> 150 Ma -> 70 Ma) */}
      <TimelineBar
        snapshots={CONTENT_REGISTRY.snapshots}
        activeMa={snapshot.plateModelAgeMa}
        onSelectEpoch={(ma) => {
          setMobileSheetState('peek');
          router.push(buildExploreUrl('/', { ma, locale }), { scroll: false });
        }}
        hiddenOnMobile={Boolean(selectedRegion)}
        locale={locale}
      />

      {/* Map Controls (44x44+ touch targets) */}
      <div
        className={`fixed right-3 z-20 flex-col gap-2 transition-all sm:right-5 ${
          selectedRegion && mobileSheetState !== 'peek'
            ? 'hidden md:flex md:bottom-6'
            : selectedRegion
              ? 'flex bottom-56 md:bottom-6'
              : 'flex bottom-36 md:bottom-6'
        }`}
      >
        {primaryRegion && (
          <button
            type="button"
            onClick={() => selectRegion(primaryRegion.slug)}
            aria-label={`${copy.regionPreview.focusRegionAction} ${resolveText(primaryRegion.name, locale)} (${resolveText(primaryRegion.paleoLandmass, locale)})`}
            title={`${copy.regionPreview.focusRegionAction} ${resolveText(primaryRegion.name, locale)}`}
            className={`flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
              selectedSlug === primaryRegion.slug
                ? 'border-[#B58C4F] bg-[#B58C4F]/25 text-[#F5F1E9]'
                : 'border-[#275653] bg-[#0d2829]/90 text-[#d2b27b] hover:border-[#B58C4F]'
            }`}
            data-testid={
              primaryRegion.slug === 'western-north-america'
                ? 'focus-laramidia-btn'
                : 'focus-region-btn'
            }
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={() => adjustZoom(0.8)}
          aria-label={copy.controls.zoomIn}
          title={copy.controls.zoomIn}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
          data-testid="zoom-in-btn"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(-0.8)}
          aria-label={copy.controls.zoomOut}
          title={copy.controls.zoomOut}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
          data-testid="zoom-out-btn"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={clearSelection}
          aria-label={copy.controls.resetView}
          title={copy.controls.resetView}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
          data-testid="reset-view-btn"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Unselected Prompt Pill */}
      {!selectedRegion && primaryRegion && (
        <div className="pointer-events-none fixed inset-x-3 bottom-20 z-10 flex justify-center md:bottom-20">
          <button
            type="button"
            onClick={() => selectRegion(primaryRegion.slug)}
            className="pointer-events-auto flex min-h-11 items-center gap-2.5 rounded-full border border-[#B58C4F]/55 bg-[#113536]/92 px-4 py-2 text-xs font-medium text-[#F5F1E9] shadow-lg backdrop-blur-md transition-colors hover:border-[#d2b27b] hover:bg-[#164546] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid={
              primaryRegion.slug === 'western-north-america'
                ? 'explore-laramidia-pill'
                : 'explore-region-pill'
            }
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#d2b27b]" aria-hidden="true" />
            <span>
              {copy.regionPreview.selectRegionAction}{' '}
              <strong className="font-semibold text-[#ebd2a4]">
                {resolveText(primaryRegion.name, locale)}
              </strong>{' '}
              · {resolveText(snapshot.intendedCollectionWindow, locale)}
            </span>
          </button>
        </div>
      )}

      {/* Desktop Regional Collection Drawer */}
      {selectedRegion && (
        <RegionCollectionDesktop
          region={selectedRegion}
          species={selectedSpecies}
          mediaAssets={CONTENT_REGISTRY.mediaAssets}
          snapshotMa={snapshot.plateModelAgeMa}
          locale={locale}
          onClose={clearSelection}
          onOpenSources={() => setProvenanceOpen(true)}
        />
      )}

      {/* Mobile Non-Modal 3-State Bottom Collection Sheet */}
      {selectedRegion && (
        <RegionCollectionMobile
          region={selectedRegion}
          species={selectedSpecies}
          mediaAssets={CONTENT_REGISTRY.mediaAssets}
          snapshotMa={snapshot.plateModelAgeMa}
          locale={locale}
          onClose={clearSelection}
          onSheetStateChange={setMobileSheetState}
        />
      )}

      <ProvenanceModal
        open={provenanceOpen}
        onClose={() => setProvenanceOpen(false)}
        snapshot={snapshot}
        locale={locale}
      />
    </main>
  );
}
