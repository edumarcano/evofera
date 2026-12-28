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
import KeyboardPan from 'ol/interaction/KeyboardPan';
import KeyboardZoom from 'ol/interaction/KeyboardZoom';
import { defaults as defaultControls } from 'ol/control';
import { get as getProjection } from 'ol/proj';
import { register } from 'ol/proj/proj4';
import proj4 from 'proj4';
import { MapPin } from 'lucide-react';
import { useJourney } from '@/components/layout/JourneyProvider';
import { mapPadding, markerVisible, readCamera, visiblePicker, type Camera } from './earth-camera';
import { mapHref, resolveMapContext } from '@/lib/state/destinations';
import { parseExploreState } from '@/lib/state/explore-url';
import { prefersReducedMotion } from '@/lib/ui/motion';
import {
  CONTENT_REGISTRY,
  getRegionsForSnapshot,
  getSpeciesForRegion,
} from '@/content/registry';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ProvenanceModal } from '@/components/map/ProvenanceModal';
import { useSidePicker } from '@/components/ui/sheet-snaps';
import { EarthControls } from '@/components/map/EarthControls';
import { RegionCollectionDesktop } from '@/components/collection/RegionCollectionDesktop';
import {
  RegionCollectionMobile,
  type MobileSheetState,
} from '@/components/collection/RegionCollectionMobile';

import { EQEARTH_PROJ4, X_MAX } from '@/lib/equal-earth';

const EQEARTH_CODE = 'EPSG:8857';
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

type CameraAction =
  | { kind: 'open'; before: Camera; opener?: string }
  | { kind: 'close'; before?: Camera; opener?: string }
  | { kind: 'world' };

export default function AncientEarthMap() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const exploreState = useMemo(() => parseExploreState(searchParams), [searchParams]);
  const locale = exploreState.locale ?? 'en';
  const copy = getUiCopy(locale);

  const { snapshot, region: selectedRegion } = resolveMapContext(searchParams);
  const regions = useMemo(() => getRegionsForSnapshot(snapshot.id), [snapshot.id]);
  const selectedSlug = selectedRegion?.slug ?? null;
  const sidePicker = useSidePicker();
  const { mapVisit } = useJourney();
  const selectedSpecies = useMemo(
    () => (selectedRegion ? getSpeciesForRegion(selectedRegion.slug) : []),
    [selectedRegion]
  );

  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const regionLayerRef = useRef<VectorLayer | null>(null);
  const labelsSourceRef = useRef<VectorSource | null>(null);
  const pending = useRef<{ from: typeof mapVisit; action: CameraAction } | null>(null);

  const [markerHosts, setMarkerHosts] = useState<Record<string, HTMLDivElement>>({});
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ visit: typeof mapVisit; state: MobileSheetState }>();
  const mobileSheetState = sheet?.visit === mapVisit ? sheet.state : mapVisit.current?.sheet ?? 'half';
  const [provenanceOpen, setProvenanceOpen] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const selectedRef = useRef<string | null>(null);
  const hoveredRef = useRef<string | null>(null);
  selectedRef.current = selectedSlug;
  hoveredRef.current = hoveredSlug;

  const selectRegion = useCallback(
    (slug: string | null, opener?: string) => {
      const view = mapRef.current?.getView();
      if (!view || slug === selectedSlug) return;
      const saved = mapVisit.current;
      pending.current = {
        from: mapVisit,
        action: slug
          ? { kind: 'open', before: saved?.before ?? readCamera(view),
              opener: opener ?? document.querySelector<HTMLElement>('[data-earth-dock] button')?.dataset.testid }
          : { kind: 'close', before: saved?.before, opener: saved?.opener },
      };
      router.push(mapHref({ ma: snapshot.plateModelAgeMa, region: slug ?? undefined, locale }), { scroll: false });
    },
    [router, selectedSlug, snapshot.plateModelAgeMa, locale, mapVisit]
  );

  const clearSelection = useCallback(() => selectRegion(null), [selectRegion]);

  const world = () => {
    if (selectedSlug) {
      pending.current = { from: mapVisit, action: { kind: 'world' } };
      router.push(mapHref({ ma: snapshot.plateModelAgeMa, locale }), { scroll: false });
    } else if (mapRef.current) {
      const map = mapRef.current;
      map.getView().cancelAnimations();
      map.getView().fit(TILE_EXTENT, { padding: mapPadding(map) });
    }
  };

  const adjustZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    const view = map.getView();
    const marker = selectedRegion && lonLatToEqEarth(...selectedRegion.markerPaleoLonLat);
    view.cancelAnimations();
    view.animate({
      zoom: view.getZoom()! + delta,
      anchor: marker && markerVisible(map, marker, mapPadding(map)) ? marker : undefined,
      duration: prefersReducedMotion() ? 0 : 240,
    });
  };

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
        transition: prefersReducedMotion() ? 0 : 180,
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

    const markers = regions.map(region => lonLatToEqEarth(...region.markerPaleoLonLat));
    const labelsLayer = new VectorLayer({
      source: labelsSource,
      declutter: true,
      style: (feature, resolution) => {
        const minZoom = feature.get('minZoom') as number;
        const currentZoom = Math.log2((2 * X_MAX) / (512 * resolution));
        if (currentZoom < minZoom) return undefined;

        const kind = feature.get('labelKind') as 'landmass' | 'ocean';
        const text = feature.get('labelText') as string;
        const [x, y] = (feature.getGeometry() as Point).getCoordinates();
        if (markers.some(([mx, my]) =>
          Math.abs(x - mx) / resolution < 32 + text.length * 6 &&
          Math.abs(y - my) / resolution < 40)) return undefined;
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
      maxResolution: (2 * X_MAX) / 128,
      minResolution: RESOLUTIONS[4] * 0.45,
      extent: [-X_MAX * 1.08, -HALF_H * 1.15, X_MAX * 1.08, HALF_H * 1.15],
      constrainOnlyCenter: true,
      smoothExtentConstraint: true,
    });

    const duration = prefersReducedMotion() ? 0 : 120;
    const map = new Map({
      target: mapHostRef.current,
      layers: [rasterLayer, baseVectorsLayer, regionLayer, labelsLayer],
      view,
      controls: defaultControls({ zoom: false, attribution: false, rotate: false }),
      interactions: defaultInteractions({
        altShiftDragRotate: false,
        pinchRotate: false,
        keyboard: false,
        zoomDuration: duration,
      }).extend([
        new KeyboardPan({ duration, pixelDelta: 64 }),
        new KeyboardZoom({ duration }),
      ]),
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
        selectRegionRef.current(clickedSlug, 'paleomap-canvas');
      }
    });

    return () => {
      view.cancelAnimations();
      setMarkerHosts({});
      labelsSourceRef.current = null;
      map.setTarget(undefined);
      mapRef.current = null;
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
    const map = mapRef.current;
    if (!map || pending.current?.from === mapVisit) return;
    const view = map.getView();
    regionLayerRef.current?.changed();
    let observer: ResizeObserver | undefined;
    let save: (() => void) | undefined;

    // JourneyObserver publishes the visit after the route commits. Measure the
    // rendered picker and dock on the next frame, independent of tile loading.
    const frame = requestAnimationFrame(() => {
      const saved = mapVisit.current?.snapshotId === snapshot.id ? mapVisit.current : undefined;
      const action = pending.current?.action;
      pending.current = null;
      map.updateSize();
      view.cancelAnimations();
      const marker = selectedRegion && lonLatToEqEarth(...selectedRegion.markerPaleoLonLat);
      const fit = () => {
        const padding = mapPadding(map);
        if (selectedRegion && marker) {
          view.fit(projectBoundsToEqEarth(selectedRegion.focusBoundsPaleoLonLat), { padding, maxZoom: 4.2 });
          // The southern limit can clip the Triassic marker above a tall sheet.
          if (!markerVisible(map, marker, padding)) {
            const size = map.getSize()!;
            view.adjustZoom(1);
            view.centerOn(marker, size, [
              (size[0] + padding[3] - padding[1]) / 2,
              (size[1] + padding[0] - padding[2]) / 2,
            ]);
          }
        } else {
          view.fit(TILE_EXTENT, { padding });
          if (!action && regions.length === 1 && map.getSize()![0] < 768) {
            view.adjustZoom(1.15, lonLatToEqEarth(...regions[0].markerPaleoLonLat));
          }
        }
      };
      const restore = saved ?? (action?.kind === 'close' ? action.before : undefined);
      if (restore) {
        view.setZoom(restore.zoom);
        view.setCenter(restore.center);
        if (saved && marker && saved.sidePicker !== sidePicker &&
            !markerVisible(map, marker, mapPadding(map))) fit();
      } else {
        fit();
      }

      const opened = action?.kind === 'open' ? action : undefined;
      mapVisit.current = saved ?? {
        snapshotId: snapshot.id, ...readCamera(view), sheet: 'half',
        before: opened?.before, opener: opened?.opener,
      };
      Object.assign(mapVisit.current, readCamera(view), { sidePicker });
      save = () => Object.assign(mapVisit.current!, readCamera(view));
      view.on(['change:center', 'change:resolution'], save);
      setMapReady(true);

      if (opened) {
        visiblePicker()?.querySelector<HTMLElement>('a[href^="/species/"]')?.focus({ preventScroll: true });
      } else if (action?.kind === 'close') {
        const opener = action.opener && document.querySelector<HTMLElement>(
          '[data-testid="' + CSS.escape(action.opener) + '"]'
        );
        (opener || mapHostRef.current)?.focus({ preventScroll: true });
      }

      let size = map.getSize()!.slice();
      let padding = mapPadding(map);
      observer = new ResizeObserver(() => {
        map.updateSize();
        const next = map.getSize()!;
        const nextPadding = mapPadding(map);
        if (size[0] === next[0] && size[1] === next[1] &&
            padding.every((value, i) => value === nextPadding[i])) return;
        padding = nextPadding;
        size = next.slice();
        if (marker && !markerVisible(map, marker, mapPadding(map))) fit();
      });
      observer.observe(map.getTargetElement()!);
      const picker = visiblePicker();
      if (picker) observer.observe(picker);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      if (save) view.un(['change:center', 'change:resolution'], save);
    };
  }, [mapVisit, snapshot.id, selectedRegion, regions, sidePicker]);

  useEffect(() => {
    regionLayerRef.current?.changed();
  }, [hoveredSlug]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
      if (selectedSlug) clearSelection();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSlug, clearSelection]);

  return (
    <main className="ancient-earth relative h-dvh w-screen overflow-hidden bg-[#08181a] text-[#F5F1E9] select-none">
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
            onClick={() => selectRegion(isSelected ? null : region.slug, `marker-${region.slug}`)}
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
      <SiteHeader locale={locale} homeMa={snapshot.plateModelAgeMa} />

      <EarthControls
        {...{ snapshot, regions, locale, selectedRegion, selectRegion, adjustZoom }}
        onWorld={world}
        onSources={() => setProvenanceOpen(true)}
        onEpoch={(ma) => {
          pending.current = null;
          router.push(mapHref({ ma, locale }), { scroll: false });
        }}
      />

      {/* Desktop Regional Collection Drawer */}
      {selectedRegion && (
        <RegionCollectionDesktop
          region={selectedRegion}
          species={selectedSpecies}
          mediaAssets={CONTENT_REGISTRY.mediaAssets}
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
          locale={locale}
          onClose={clearSelection}
          state={mobileSheetState}
          onStateChange={(state) => {
            if (mapVisit.current) mapVisit.current.sheet = state;
            setSheet({ visit: mapVisit, state });
          }}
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
