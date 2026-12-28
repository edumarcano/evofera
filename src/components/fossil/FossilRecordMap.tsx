'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Minus, Plus, RotateCcw } from 'lucide-react';
import type {
  ErrorEvent as MapLibreErrorEvent,
  GeoJSONSource,
  Map as MapLibreMap,
  MapLayerMouseEvent,
  StyleSpecification,
} from 'maplibre-gl';
import type { FossilSpecimenRecord, LocaleCode } from '@/lib/schemas/science';
import { prefersReducedMotion } from '@/lib/ui/motion';
import { getUiCopy } from '@/content/locales/en';
import { fossilMapCopy } from '@/content/locales/fossil-map';
import { specimensToGeoJson } from '@/components/fossil/specimen-geo';

const OPENFREEMAP_POSITRON_STYLE = 'https://tiles.openfreemap.org/styles/positron';
const MACROSTRAT_TILE_URL = 'https://tiles.macrostrat.org/carto/{z}/{x}/{y}.png';
const DEFAULT_CENTER: [number, number] = [-84, 10];
const DEFAULT_ZOOM = 2.0;

const FALLBACK_VECTOR_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'evo-fossil-fallback-bg',
      type: 'background',
      paint: {
        'background-color': '#0b2324',
      },
    },
  ],
};

export function FossilRecordMap({
  specimens,
  selectedSpecimenId,
  onSelectSpecimen,
  showMacrostrat,
  onToggleMacrostrat,
  hideMobileControls = false,
  locale = 'en',
}: {
  specimens: FossilSpecimenRecord[];
  selectedSpecimenId?: string;
  onSelectSpecimen: (specimenId: string) => void;
  showMacrostrat: boolean;
  onToggleMacrostrat: () => void;
  hideMobileControls?: boolean;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const styleReadyRef = useRef(false);
  const fallbackAppliedRef = useRef(false);

  const geojson = useMemo(() => specimensToGeoJson(specimens), [specimens]);
  const selected = geojson.features.find((feature) => feature.properties.id === selectedSpecimenId);
  const geojsonRef = useRef(geojson);
  const selectedRef = useRef(selected);
  const requestedRef = useRef(selectedSpecimenId);
  const showMacrostratRef = useRef(showMacrostrat);
  const onSelectRef = useRef(onSelectSpecimen);

  geojsonRef.current = geojson;
  selectedRef.current = selected;
  requestedRef.current = selectedSpecimenId;
  showMacrostratRef.current = showMacrostrat;
  onSelectRef.current = onSelectSpecimen;

  const [mapReady, setMapReady] = useState(false);
  const [mapFallbackMode, setMapFallbackMode] = useState(false);
  const [overlayFailed, setOverlayFailed] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const updateConnection = () => setOffline(!navigator.onLine);
    updateConnection();
    window.addEventListener('offline', updateConnection);
    window.addEventListener('online', updateConnection);
    return () => {
      window.removeEventListener('offline', updateConnection);
      window.removeEventListener('online', updateConnection);
    };
  }, []);

  const syncSpecimenLayers = (map: MapLibreMap) => {
    const geojson = geojsonRef.current;
    const existingSource = map.getSource('specimens') as GeoJSONSource | undefined;
    if (existingSource) {
      existingSource.setData(geojson);
    } else {
      map.addSource('specimens', {
        type: 'geojson',
        data: geojson,
        cluster: true,
        clusterMaxZoom: 8,
        clusterRadius: 46,
      });
    }

    if (!map.getLayer('specimen-clusters')) {
      map.addLayer({
        id: 'specimen-clusters',
        type: 'circle',
        source: 'specimens',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#113536',
          'circle-radius': ['step', ['get', 'point_count'], 18, 4, 22, 10, 26],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#B58C4F',
        },
      });
    }

    if (!map.getLayer('specimen-cluster-count') && map.getStyle()?.glyphs) {
      map.addLayer({
        id: 'specimen-cluster-count',
        type: 'symbol',
        source: 'specimens',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 12,
        },
        paint: {
          'text-color': '#F5F1E9',
        },
      });
    }

    if (!map.getLayer('specimen-points')) {
      map.addLayer({
        id: 'specimen-points',
        type: 'circle',
        source: 'specimens',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': [
            'case',
            ['==', ['get', 'id'], selectedRef.current?.properties.id ?? ''],
            '#B58C4F',
            '#113536',
          ],
          'circle-radius': [
            'case',
            ['==', ['get', 'id'], selectedRef.current?.properties.id ?? ''],
            10,
            7.5,
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#F5F1E9',
        },
      });
    }
  };

  const centerSelection = (map: MapLibreMap) => {
    // Only directory views fit the filtered set. An unsupported selection
    // must never center a different record in its place.
    if (requestedRef.current && !selectedRef.current) return;
    const points = geojsonRef.current.features;
    const target = selectedRef.current ?? (points.length === 1 ? points[0] : undefined);
    const duration = prefersReducedMotion() ? 0 : 450;
    if (target) {
      map.easeTo({ center: target.geometry.coordinates, zoom: 5.5, duration });
    } else if (points.length) {
      const xs = points.map(point => point.geometry.coordinates[0]);
      const ys = points.map(point => point.geometry.coordinates[1]);
      map.fitBounds(
        [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]],
        { padding: 72, maxZoom: 5.5, duration }
      );
    }
  };

  useEffect(() => {
    let cancelled = false;
    let mapInstance: MapLibreMap | null = null;

    async function initMap() {
      if (!hostRef.current) return;
      try {
        const maplibreModule = await import('maplibre-gl');
        await import('maplibre-gl/dist/maplibre-gl.css');
        if (cancelled || !hostRef.current) return;

        // Point MapLibre's module worker explicitly to the self-hosted static worker script
        // because Next.js static export chunks do not resolve import.meta.url relative workers.
        maplibreModule.setWorkerUrl('/workers/maplibre-gl-worker.js');

        const map = new maplibreModule.Map({
          container: hostRef.current,
          style: OPENFREEMAP_POSITRON_STYLE,
          center: DEFAULT_CENTER,
          zoom: DEFAULT_ZOOM,
          attributionControl: false,
          cooperativeGestures: true,
          locale: {
            'Map.Title': getUiCopy(locale).fossilRecord.mapCanvasAriaLabel,
            'CooperativeGesturesHandler.WindowsHelpText': fossilMapCopy.windows[locale],
            'CooperativeGesturesHandler.MacHelpText': fossilMapCopy.mac[locale],
            'CooperativeGesturesHandler.MobileHelpText': fossilMapCopy.touch[locale],
          },
        });
        mapInstance = map;
        mapRef.current = map;

        map.on('style.load', () => {
          if (cancelled) return;
          styleReadyRef.current = true;
          syncSpecimenLayers(map);
          centerSelection(map);
          setMapReady(true);
        });

        map.on('error', (evt: MapLibreErrorEvent) => {
          if (cancelled) return;
          const { sourceId } = evt as MapLibreErrorEvent & { sourceId?: string };
          if (sourceId === 'macrostrat-geology') {
            if (showMacrostratRef.current) setOverlayFailed(true);
            return;
          }
          if (styleReadyRef.current) {
            if (sourceId && sourceId !== 'specimens') setMapFallbackMode(true);
            return;
          }
          if (!fallbackAppliedRef.current) {
            fallbackAppliedRef.current = true;
            setMapFallbackMode(true);
            try {
              map.setStyle(FALLBACK_VECTOR_STYLE);
            } catch {
              setMapReady(true);
            }
          }
        });

        map.on('click', 'specimen-clusters', async (e: MapLayerMouseEvent) => {
          const features = map.queryRenderedFeatures(e.point, { layers: ['specimen-clusters'] });
          const cluster = features[0];
          const clusterId = cluster?.properties?.cluster_id;
          if (clusterId === undefined) return;
          const source = map.getSource('specimens') as GeoJSONSource | undefined;
          if (!source) return;
          try {
            const zoom = await source.getClusterExpansionZoom(Number(clusterId));
            if (cancelled) return;
            const geom = cluster.geometry;
            if (geom.type === 'Point') {
              map.easeTo({
                center: geom.coordinates as [number, number],
                zoom,
                duration: prefersReducedMotion() ? 0 : 450,
              });
            }
          } catch {
            // Ignore transient cluster zoom failures
          }
        });

        map.on('click', 'specimen-points', (e: MapLayerMouseEvent) => {
          const feature = e.features?.[0];
          const id = feature?.properties?.id;
          if (typeof id === 'string' && geojsonRef.current.features.some((f) => f.properties.id === id)) {
            onSelectRef.current(id);
          }
        });

        map.on('mouseenter', 'specimen-clusters', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'specimen-clusters', () => {
          map.getCanvas().style.cursor = '';
        });
        map.on('mouseenter', 'specimen-points', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'specimen-points', () => {
          map.getCanvas().style.cursor = '';
        });
      } catch {
        if (!cancelled) {
          setMapFallbackMode(true);
          setMapReady(true);
        }
      }
    }

    setMapReady(false);
    setMapFallbackMode(false);
    setOverlayFailed(false);
    initMap();

    return () => {
      cancelled = true;
      styleReadyRef.current = false;
      fallbackAppliedRef.current = false;
      if (mapInstance) {
        try {
          mapInstance.remove();
        } catch {
          // Safe teardown
        }
      }
      mapRef.current = null;
    };
  }, [locale]);

  // Sync filtered specimen data & selected marker highlight
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const source = map.getSource('specimens') as GeoJSONSource | undefined;
    if (source) {
      source.setData(geojson);
    }
    if (map.getLayer('specimen-points')) {
      map.setPaintProperty('specimen-points', 'circle-color', [
        'case',
        ['==', ['get', 'id'], selected?.properties.id ?? ''],
        '#B58C4F',
        '#113536',
      ]);
      map.setPaintProperty('specimen-points', 'circle-radius', [
        'case',
        ['==', ['get', 'id'], selected?.properties.id ?? ''],
        10,
        7.5,
      ]);
    }
    if (selectedSpecimenId && !selected) map.stop();
    else centerSelection(map);
  }, [geojson, selected, selectedSpecimenId]);

  // Register the raster source only while requested, below every specimen layer.
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !styleReadyRef.current) return;
    if (!showMacrostrat) {
      if (map.getLayer('macrostrat-geology-layer')) map.removeLayer('macrostrat-geology-layer');
      if (map.getSource('macrostrat-geology')) map.removeSource('macrostrat-geology');
      setOverlayFailed(false);
      return;
    }
    if (!map.getSource('macrostrat-geology')) {
      map.addSource('macrostrat-geology', {
        type: 'raster',
        tiles: [MACROSTRAT_TILE_URL],
        tileSize: 256,
      });
    }
    if (!map.getLayer('macrostrat-geology-layer')) {
      map.addLayer({
        id: 'macrostrat-geology-layer',
        type: 'raster',
        source: 'macrostrat-geology',
        paint: { 'raster-opacity': 0.45 },
      }, 'specimen-clusters');
    }
  }, [mapReady, showMacrostrat]);

  const adjustZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      zoom: map.getZoom() + delta,
      duration: prefersReducedMotion() ? 0 : 250,
    });
  };

  const resetView = () => {
    const map = mapRef.current;
    if (!map) return;
    centerSelection(map);
  };

  return (
    <div className="relative h-full w-full bg-[#0b2324]">
      <div
        ref={hostRef}
        className="h-full w-full"
        role="region"
        aria-label={copy.fossilRecord.mapCanvasAriaLabel}
        data-testid="fossil-map-canvas"
        data-map-ready={mapReady ? 'true' : 'false'}
        data-macrostrat-visible={showMacrostrat ? 'true' : 'false'}
      />

      <div
        role="status"
        className="pointer-events-none absolute left-2 right-16 top-16 z-10 space-y-1 text-xs text-[#F5F1E9]"
      >
        {(mapFallbackMode || offline) && (
          <p className="rounded-md bg-[#0d2829]/95 p-2" data-testid="fossil-map-fallback-notice">
            {offline ? fossilMapCopy.offline[locale] : copy.fossilRecord.mapFallbackNotice}
          </p>
        )}
        {showMacrostrat && overlayFailed && (
          <p className="rounded-md bg-[#0d2829]/95 p-2" data-testid="fossil-overlay-fallback-notice">
            {fossilMapCopy.overlayError[locale]}
          </p>
        )}
      </div>

      {/* Map Controls & Macrostrat Toggle */}
      <div
        className={`absolute inset-x-2 top-2 z-20 items-start justify-between gap-2 pointer-events-none [&>*]:pointer-events-auto ${
          hideMobileControls ? 'hidden md:flex' : 'flex'
        }`}
      >
        <button
          type="button"
          onClick={onToggleMacrostrat}
          aria-pressed={showMacrostrat}
          aria-label={copy.fossilRecord.macrostratLabel}
          title={copy.fossilRecord.macrostratLabel}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-full border px-3 text-sm font-semibold backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
            showMacrostrat
              ? 'border-[#B58C4F] bg-[#113536]/95 text-[#F5F1E9]'
              : 'border-[#275653] bg-[#0d2829]/90 text-[#c7dedb] hover:border-[#B58C4F]'
          }`}
          data-testid="toggle-macrostrat-btn"
        >
          <Layers className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
          {fossilMapCopy.geology[locale]}
        </button>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => adjustZoom(1)}
            aria-label={copy.fossilRecord.zoomIn}
            title={copy.fossilRecord.zoomIn}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="fossil-zoom-in-btn"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => adjustZoom(-1)}
            aria-label={copy.fossilRecord.zoomOut}
            title={copy.fossilRecord.zoomOut}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="fossil-zoom-out-btn"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label={copy.fossilRecord.resetView}
            title={copy.fossilRecord.resetView}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="fossil-reset-view-btn"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <details className="absolute bottom-2 left-2 z-30 max-h-[90%] max-w-[calc(100%-1rem)] overflow-y-auto rounded-lg bg-[#0b2324]/95 text-xs text-[#F5F1E9] open:w-80">
        <summary className="min-h-11 cursor-pointer px-3 py-3.5 font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2">
          {fossilMapCopy.credits[locale]}
        </summary>
        <div className="space-y-2 px-3 pb-2 leading-relaxed">
          <p>{fossilMapCopy.explanation[locale]}</p>
          <div className="flex flex-wrap gap-x-4 underline underline-offset-2 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center">
            <a href="https://openfreemap.org/">OpenFreeMap</a>
            <a href="https://openmaptiles.org/">OpenMapTiles</a>
            <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>
            <a href="https://macrostrat.org/map/">Macrostrat</a>
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
          </div>
        </div>
      </details>
    </div>
  );
}
