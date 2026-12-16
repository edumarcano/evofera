'use client';

import { useEffect, useRef, useState } from 'react';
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
  const lastCenteredIdRef = useRef<string | undefined>(undefined);

  const specimensRef = useRef(specimens);
  const selectedIdRef = useRef(selectedSpecimenId);
  const showMacrostratRef = useRef(showMacrostrat);
  const onSelectRef = useRef(onSelectSpecimen);

  specimensRef.current = specimens;
  selectedIdRef.current = selectedSpecimenId;
  showMacrostratRef.current = showMacrostrat;
  onSelectRef.current = onSelectSpecimen;

  const [mapReady, setMapReady] = useState(false);
  const [mapFallbackMode, setMapFallbackMode] = useState(false);

  const syncSpecimenAndGeologyLayers = (map: MapLibreMap) => {
    if (!map.getSource('macrostrat-geology')) {
      map.addSource('macrostrat-geology', {
        type: 'raster',
        tiles: [MACROSTRAT_TILE_URL],
        tileSize: 256,
        attribution: 'Geology © Macrostrat (CC BY 4.0)',
      });
    }

    if (!map.getLayer('macrostrat-geology-layer')) {
      map.addLayer({
        id: 'macrostrat-geology-layer',
        type: 'raster',
        source: 'macrostrat-geology',
        paint: {
          'raster-opacity': 0.45,
        },
        layout: {
          visibility: showMacrostratRef.current ? 'visible' : 'none',
        },
      });
    }

    const geojson = specimensToGeoJson(specimensRef.current);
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
            ['==', ['get', 'id'], selectedIdRef.current ?? ''],
            '#B58C4F',
            '#113536',
          ],
          'circle-radius': [
            'case',
            ['==', ['get', 'id'], selectedIdRef.current ?? ''],
            10,
            7.5,
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#F5F1E9',
        },
      });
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
        });
        mapInstance = map;
        mapRef.current = map;

        map.on('style.load', () => {
          if (cancelled) return;
          styleReadyRef.current = true;
          syncSpecimenAndGeologyLayers(map);
          const initialId = selectedIdRef.current;
          if (initialId && lastCenteredIdRef.current !== initialId) {
            const target = specimensRef.current.find((s) => s.id === initialId);
            if (target?.coordinatesLonLat) {
              lastCenteredIdRef.current = initialId;
              map.easeTo({
                center: target.coordinatesLonLat,
                zoom: Math.max(map.getZoom(), 5.5),
                duration: prefersReducedMotion() ? 0 : 450,
              });
            }
          }
          setMapReady(true);
        });

        map.on('error', (evt: MapLibreErrorEvent) => {
          if (cancelled) return;
          const status = (evt as { error?: { status?: number } }).error?.status;
          const isStyleError =
            !styleReadyRef.current && (status === undefined || status === 0 || status >= 400);
          if (isStyleError && !fallbackAppliedRef.current) {
            fallbackAppliedRef.current = true;
            setMapFallbackMode(true);
            try {
              map.setStyle(FALLBACK_VECTOR_STYLE);
            } catch {
              // Keep graceful fallback UI if style swap fails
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
          if (typeof id === 'string') {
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
  }, []);

  // Sync filtered specimen data & selected marker highlight
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const source = map.getSource('specimens') as GeoJSONSource | undefined;
    if (source) {
      source.setData(specimensToGeoJson(specimens));
    }
    if (map.getLayer('specimen-points')) {
      map.setPaintProperty('specimen-points', 'circle-color', [
        'case',
        ['==', ['get', 'id'], selectedSpecimenId ?? ''],
        '#B58C4F',
        '#113536',
      ]);
      map.setPaintProperty('specimen-points', 'circle-radius', [
        'case',
        ['==', ['get', 'id'], selectedSpecimenId ?? ''],
        10,
        7.5,
      ]);
    }
  }, [specimens, selectedSpecimenId]);

  // Center map smoothly when selected specimen changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current || !selectedSpecimenId) return;
    if (lastCenteredIdRef.current === selectedSpecimenId) return;
    const target = specimens.find((s) => s.id === selectedSpecimenId);
    if (!target?.coordinatesLonLat) return;
    lastCenteredIdRef.current = selectedSpecimenId;
    map.easeTo({
      center: target.coordinatesLonLat,
      zoom: Math.max(map.getZoom(), 5.5),
      duration: prefersReducedMotion() ? 0 : 500,
    });
  }, [selectedSpecimenId, specimens]);

  // Toggle Macrostrat geological overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    if (map.getLayer('macrostrat-geology-layer')) {
      map.setLayoutProperty(
        'macrostrat-geology-layer',
        'visibility',
        showMacrostrat ? 'visible' : 'none'
      );
    }
  }, [showMacrostrat]);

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
    map.easeTo({
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      duration: prefersReducedMotion() ? 0 : 450,
    });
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

      {mapFallbackMode && (
        <div
          className="pointer-events-none absolute top-24 left-1/2 z-10 -translate-x-1/2 rounded-full border border-[#275653] bg-[#0d2829]/90 px-3.5 py-1.5 text-[11px] text-[#c7dedb] backdrop-blur-sm"
          data-testid="fossil-map-fallback-notice"
        >
          {copy.fossilRecord.mapFallbackNotice}
        </div>
      )}

      {/* Map Controls & Macrostrat Toggle */}
      <div
        className={`absolute right-3 z-20 flex-col items-end gap-2 sm:right-5 ${
          hideMobileControls ? 'hidden md:flex md:bottom-6' : 'flex bottom-56 md:bottom-6'
        }`}
      >
        <button
          type="button"
          onClick={onToggleMacrostrat}
          aria-pressed={showMacrostrat}
          aria-label={copy.fossilRecord.macrostratLabel}
          title={copy.fossilRecord.macrostratLabel}
          className={`flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
            showMacrostrat
              ? 'border-[#B58C4F] bg-[#113536]/95 text-[#F5F1E9]'
              : 'border-[#275653] bg-[#0d2829]/90 text-[#c7dedb] hover:border-[#B58C4F]'
          }`}
          data-testid="toggle-macrostrat-btn"
        >
          <Layers className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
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

      {/* Attribution Bar */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden rounded-full border border-[#275653]/70 bg-[#0b2324]/85 px-3.5 py-1.5 text-[11px] text-[#c7dedb] backdrop-blur-sm lg:block">
        {copy.fossilRecord.macrostratAttribution}
      </div>
    </div>
  );
}
