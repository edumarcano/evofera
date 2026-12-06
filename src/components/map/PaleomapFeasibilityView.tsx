'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import {
  BookOpen,
  Compass,
  Info,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  FEASIBILITY_REGION_WNA,
  MAASTRICHTIAN_LABELS,
  MAASTRICHTIAN_SNAPSHOT,
} from '@/content/paleomap/maastrichtian';
import { resolveText, uiCopyEn } from '@/content/locales/en';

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

function getWorldFitPadding(): [number, number, number, number] {
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    return [118, 10, 96, 10];
  }
  return [88, 36, 72, 36];
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function PaleomapFeasibilityView() {
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const regionLayerRef = useRef<VectorLayer | null>(null);
  const [markerHostEl, setMarkerHostEl] = useState<HTMLDivElement | null>(null);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);
  const [provenanceOpen, setProvenanceOpen] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  const selectedRef = useRef<string | null>(null);
  const hoveredRef = useRef<string | null>(null);
  selectedRef.current = selectedSlug;
  hoveredRef.current = hoveredSlug;

  const wnaProjectedExtent = useMemo(() => {
    const [minLon, minLat, maxLon, maxLat] = FEASIBILITY_REGION_WNA.focusBoundsPaleoLonLat;
    const sw = lonLatToEqEarth(minLon, minLat);
    const ne = lonLatToEqEarth(maxLon, maxLat);
    const nw = lonLatToEqEarth(minLon, maxLat);
    const se = lonLatToEqEarth(maxLon, minLat);
    return [
      Math.min(sw[0], nw[0]),
      Math.min(sw[1], se[1]),
      Math.max(ne[0], se[0]),
      Math.max(nw[1], ne[1]),
    ] as [number, number, number, number];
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

  const focusLaramidia = useCallback(() => {
    const map = mapRef.current;
    setSelectedSlug(FEASIBILITY_REGION_WNA.slug);
    setMobileSheetExpanded(false);
    if (!map) return;
    const duration = prefersReducedMotion() ? 0 : 650;
    const isMobile = window.innerWidth < 768;
    map.getView().fit(wnaProjectedExtent, {
      padding: isMobile ? [88, 24, 210, 24] : [96, 420, 80, 64],
      duration,
      maxZoom: 3.1,
    });
  }, [wnaProjectedExtent]);

  const clearSelection = useCallback(() => {
    setSelectedSlug(null);
    setMobileSheetExpanded(false);
    fitWorldView(true);
  }, [fitWorldView]);

  const adjustZoom = useCallback((delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    const view = map.getView();
    const current = view.getZoom() ?? 1;
    const duration = prefersReducedMotion() ? 0 : 240;
    view.animate({ zoom: current + delta, duration });
  }, []);

  useEffect(() => {
    if (!mapHostRef.current) return;
    ensureEqualEarthRegistered();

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
        url: '/tiles/maastrichtian-70ma/{z}/{x}/{y}.webp',
        wrapX: false,
        transition: 180,
      }),
    });

    const overlaySource = new VectorSource({
      url: '/data/paleomap/maastrichtian-70ma-overlays.json',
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

    const labelFeatures = MAASTRICHTIAN_LABELS.map((item) => {
      const [x, y] = lonLatToEqEarth(item.paleoLonLat[0], item.paleoLonLat[1]);
      const f = new Feature({
        geometry: new Point([x, y]),
        labelKind: item.kind,
        labelText: resolveText(item.text).toUpperCase(),
        minZoom: item.minZoom ?? -1,
      });
      return f;
    });

    const computedRoot = getComputedStyle(document.documentElement);
    const displayFont = computedRoot.getPropertyValue('--font-display').trim() || 'Georgia, serif';
    const sansFont = computedRoot.getPropertyValue('--font-sans').trim() || 'system-ui, sans-serif';

    const labelsLayer = new VectorLayer({
      source: new VectorSource({ features: labelFeatures }),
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

    const markerPos = lonLatToEqEarth(
      FEASIBILITY_REGION_WNA.markerPaleoLonLat[0],
      FEASIBILITY_REGION_WNA.markerPaleoLonLat[1]
    );
    const hostEl = document.createElement('div');
    const markerOverlay = new Overlay({
      element: hostEl,
      position: markerPos,
      positioning: 'center-center',
      stopEvent: true,
    });
    map.addOverlay(markerOverlay);
    setMarkerHostEl(hostEl);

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
      let clickedRegion = false;
      map.forEachFeatureAtPixel(
        evt.pixel,
        (feature) => {
          if (feature.get('layer') === 'region_highlight') {
            clickedRegion = true;
            return true;
          }
          return false;
        },
        { hitTolerance: 6 }
      );
      if (clickedRegion) {
        focusLaramidia();
      }
    });

    view.on('change:resolution', () => {
      const z = view.getZoom();
      if (typeof z === 'number') setZoomLevel(Number(z.toFixed(1)));
    });

    map.once('rendercomplete', () => {
      setMapReady(true);
    });

    // Fit full Equal Earth world cleanly on initial mount
    view.fit(TILE_EXTENT, { padding: getWorldFitPadding(), duration: 0 });

    const onResize = () => {
      map.updateSize();
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      setMarkerHostEl(null);
      map.setTarget(undefined);
      mapRef.current = null;
    };
  }, [focusLaramidia]);

  useEffect(() => {
    regionLayerRef.current?.changed();
  }, [selectedSlug, hoveredSlug]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (provenanceOpen) setProvenanceOpen(false);
        else if (selectedSlug) clearSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [provenanceOpen, selectedSlug, clearSelection]);

  const isWnaSelected = selectedSlug === FEASIBILITY_REGION_WNA.slug;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#08181a] text-[#F5F1E9] select-none">
      {/* OpenLayers 2D Equal Earth Canvas */}
      <div
        ref={mapHostRef}
        className="evo-map-surface h-full w-full"
        role="region"
        aria-label={uiCopyEn.a11y.mapRegionLabel}
        data-testid="paleomap-canvas"
        data-map-ready={mapReady ? 'true' : 'false'}
      />

      {/* Subtle corner vignette for natural-history atlas depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(5,16,18,0.52)_100%)]"
      />

      {/* Accessible Region Marker Overlay (portaled into OpenLayers Overlay container) */}
      {markerHostEl &&
        createPortal(
          <button
            type="button"
            onClick={() => (isWnaSelected ? clearSelection() : focusLaramidia())}
            aria-pressed={isWnaSelected}
            aria-label={`${uiCopyEn.a11y.selectRegionPrefix} ${resolveText(FEASIBILITY_REGION_WNA.name)} (${resolveText(FEASIBILITY_REGION_WNA.paleoLandmass)})`}
            className={`group relative flex h-11 w-11 items-center justify-center rounded-full transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d2b27b] ${
              isWnaSelected ? 'scale-110' : 'hover:scale-105'
            }`}
            data-testid="marker-western-north-america"
          >
            <span
              className={`absolute h-9 w-9 rounded-full border transition-all ${
                isWnaSelected
                  ? 'border-[#e8c688] bg-[#B58C4F]/35 shadow-[0_0_24px_rgba(181,140,79,0.75)]'
                  : 'border-[#B58C4F]/75 bg-[#113536]/85 shadow-[0_0_16px_rgba(8,24,26,0.9)] group-hover:border-[#e8c688] group-hover:bg-[#B58C4F]/30'
              }`}
            />
            <MapPin
              className={`relative h-4 w-4 ${
                isWnaSelected ? 'text-[#F5F1E9]' : 'text-[#d2b27b]'
              }`}
              aria-hidden="true"
            />
          </button>,
          markerHostEl
        )}

      {/* Top Navigation & Curated Time Context Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 rounded-full border border-[#275653]/80 bg-[#0d2829]/88 px-3.5 py-2 backdrop-blur-md">
            <Compass className="h-5 w-5 shrink-0 text-[#B58C4F]" aria-hidden="true" />
            <div className="leading-tight">
              <span className="font-display text-lg font-semibold tracking-wide text-[#F5F1E9] sm:text-xl">
                {uiCopyEn.brand.name}
              </span>
              <span className="hidden text-[11px] uppercase tracking-[0.14em] text-[#9ec2be] sm:ml-2.5 sm:inline">
                {uiCopyEn.brand.subtitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-[#B58C4F]/45 bg-[#113536]/88 px-3.5 py-2 text-xs backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-[#B58C4F]" aria-hidden="true" />
            <span className="font-medium text-[#F5F1E9]">{uiCopyEn.snapshot.eraBadge}</span>
            <span className="hidden text-[#b8d4d1] md:inline">
              · {uiCopyEn.snapshot.modelAgePill}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setProvenanceOpen(true)}
          className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-full border border-[#275653] bg-[#0d2829]/88 px-3.5 py-2 text-xs font-medium text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] hover:bg-[#113536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
          data-testid="open-provenance-btn"
        >
          <Info className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
          <span className="hidden sm:inline">{uiCopyEn.controls.openProvenance}</span>
          <span className="sm:hidden">Sources</span>
        </button>
      </header>

      {/* Subtle Bottom-Left Telemetry / Model Reminder (Desktop) */}
      <div className="pointer-events-none fixed bottom-4 left-4 z-10 hidden items-center gap-2 rounded-full border border-[#275653]/70 bg-[#0b2324]/80 px-3.5 py-1.5 text-[11px] text-[#a9cac6] backdrop-blur-sm md:flex">
        <span>Equal Earth (EPSG:8857)</span>
        <span aria-hidden="true">·</span>
        <span>PALEOMAP 70 Ma + PBDB Coastlines</span>
        <span aria-hidden="true">·</span>
        <span>Zoom {zoomLevel}</span>
      </div>

      {/* Map Navigation Controls (44x44+ touch targets; cleanly hidden under expanded mobile sheet) */}
      <div
        className={`fixed right-3 z-20 flex flex-col gap-2 transition-all sm:right-5 ${
          isWnaSelected && mobileSheetExpanded
            ? 'pointer-events-none opacity-0 md:pointer-events-auto md:opacity-100 md:bottom-6'
            : isWnaSelected
              ? 'bottom-48 md:bottom-6'
              : 'bottom-20 md:bottom-6'
        }`}
      >
        <button
          type="button"
          onClick={focusLaramidia}
          aria-label={uiCopyEn.controls.focusLaramidia}
          title={uiCopyEn.controls.focusLaramidia}
          className={`flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
            isWnaSelected
              ? 'border-[#B58C4F] bg-[#B58C4F]/25 text-[#F5F1E9]'
              : 'border-[#275653] bg-[#0d2829]/90 text-[#d2b27b] hover:border-[#B58C4F]'
          }`}
          data-testid="focus-laramidia-btn"
        >
          <MapPin className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(0.8)}
          aria-label={uiCopyEn.controls.zoomIn}
          title={uiCopyEn.controls.zoomIn}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
          data-testid="zoom-in-btn"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(-0.8)}
          aria-label={uiCopyEn.controls.zoomOut}
          title={uiCopyEn.controls.zoomOut}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
          data-testid="zoom-out-btn"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => clearSelection()}
          aria-label={uiCopyEn.controls.resetView}
          title={uiCopyEn.controls.resetView}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
          data-testid="reset-view-btn"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Unselected Prompt Pill (Mobile & Desktop) */}
      {!isWnaSelected && (
        <div className="pointer-events-none fixed inset-x-3 bottom-4 z-10 flex justify-center md:bottom-5">
          <button
            type="button"
            onClick={focusLaramidia}
            className="pointer-events-auto flex min-h-11 items-center gap-2.5 rounded-full border border-[#B58C4F]/55 bg-[#113536]/92 px-4 py-2 text-xs font-medium text-[#F5F1E9] shadow-lg backdrop-blur-md transition-colors hover:border-[#d2b27b] hover:bg-[#164546] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="explore-laramidia-pill"
          >
            <MapPin className="h-3.5 w-3.5 text-[#d2b27b]" aria-hidden="true" />
            <span>
              Select <strong className="font-semibold text-[#ebd2a4]">Western North America</strong> ·{' '}
              {uiCopyEn.snapshot.collectionContextNote}
            </span>
          </button>
        </div>
      )}

      {/* Desktop Region Preview Overlay */}
      {isWnaSelected && (
        <aside
          aria-label="Region preview"
          className="fixed right-20 bottom-6 z-20 hidden w-[370px] rounded-2xl border border-[#275653] bg-[#113536]/94 p-5 shadow-2xl backdrop-blur-md md:block"
          data-testid="region-preview-desktop"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d2b27b]">
                {uiCopyEn.regionPreview.eyebrow}
              </p>
              <h2 className="font-display mt-1 text-2xl font-semibold text-[#F5F1E9]">
                {resolveText(FEASIBILITY_REGION_WNA.name)}
              </h2>
              <p className="text-xs text-[#a9cac6]">
                Paleolandmass: {resolveText(FEASIBILITY_REGION_WNA.paleoLandmass)}
              </p>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              aria-label={uiCopyEn.controls.closePanel}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#275653] text-[#c7dedb] hover:border-[#B58C4F] hover:text-[#F5F1E9]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#e6e1d7]">
            {resolveText(FEASIBILITY_REGION_WNA.hook)}
          </p>

          <dl className="mt-4 space-y-2 rounded-xl border border-[#275653]/80 bg-[#0b2324]/70 p-3 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[#9ec2be]">{uiCopyEn.regionPreview.mapModelLabel}</dt>
              <dd className="text-right font-medium text-[#F5F1E9]">
                {resolveText(FEASIBILITY_REGION_WNA.mapReconstructionLabel)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#9ec2be]">{uiCopyEn.regionPreview.fossilWindowLabel}</dt>
              <dd className="text-right font-medium text-[#ebd2a4]">
                {resolveText(FEASIBILITY_REGION_WNA.fossilWindowLabel)}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-xs leading-relaxed text-[#b5d0cd]">
            {resolveText(FEASIBILITY_REGION_WNA.caveat)}
          </p>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#275653]/80 pt-3 text-[11px] text-[#d2b27b]">
            <span>{uiCopyEn.regionPreview.phaseNotice}</span>
            <button
              type="button"
              onClick={() => setProvenanceOpen(true)}
              className="shrink-0 underline underline-offset-4 hover:text-[#F5F1E9]"
            >
              Sources
            </button>
          </div>
        </aside>
      )}

      {/* Mobile Non-Modal Bottom Preview Sheet (Peek -> Expanded, keeps map accessible above) */}
      {isWnaSelected && (
        <aside
          aria-label="Mobile region preview"
          className="fixed inset-x-0 bottom-0 z-20 rounded-t-2xl border-t border-[#275653] bg-[#113536]/96 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-md md:hidden"
          data-testid="region-preview-mobile"
        >
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[#3f7571]" aria-hidden="true" />
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d2b27b]">
                {resolveText(FEASIBILITY_REGION_WNA.paleoLandmass)} ·{' '}
                {resolveText(FEASIBILITY_REGION_WNA.mapReconstructionLabel)}
              </p>
              <h2 className="font-display text-xl font-semibold text-[#F5F1E9]">
                {resolveText(FEASIBILITY_REGION_WNA.name)}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMobileSheetExpanded((v) => !v)}
                className="min-h-11 rounded-full border border-[#275653] px-3 text-xs font-medium text-[#d2b27b]"
                data-testid="mobile-sheet-toggle"
              >
                {mobileSheetExpanded ? 'Less' : 'Details'}
              </button>
              <button
                type="button"
                onClick={clearSelection}
                aria-label={uiCopyEn.controls.closePanel}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] text-[#F5F1E9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="mt-1.5 text-sm leading-snug text-[#e6e1d7]">
            {resolveText(FEASIBILITY_REGION_WNA.hook)}
          </p>

          {mobileSheetExpanded && (
            <div className="mt-3 space-y-2.5 border-t border-[#275653]/80 pt-3 text-xs">
              <div className="rounded-lg bg-[#0b2324]/75 p-2.5">
                <p className="text-[#9ec2be]">{uiCopyEn.regionPreview.fossilWindowLabel}</p>
                <p className="mt-0.5 font-medium text-[#ebd2a4]">
                  {resolveText(FEASIBILITY_REGION_WNA.fossilWindowLabel)}
                </p>
              </div>
              <p className="leading-relaxed text-[#b5d0cd]">
                {resolveText(FEASIBILITY_REGION_WNA.caveat)}
              </p>
              <p className="text-[11px] text-[#d2b27b]">{uiCopyEn.regionPreview.phaseNotice}</p>
            </div>
          )}
        </aside>
      )}

      {/* Scientific Provenance & Licensing Modal (Separating Legal Rights from Reliability) */}
      {provenanceOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="provenance-title"
          data-testid="provenance-dialog"
        >
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[#275653] bg-[#F5F1E9] p-5 text-[#182E2C] shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#182E2C]/15 pb-4">
              <div>
                <h2 id="provenance-title" className="font-display text-2xl font-semibold text-[#113536]">
                  {uiCopyEn.provenance.title}
                </h2>
                <p className="mt-1 text-sm text-[#275653]">{uiCopyEn.provenance.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setProvenanceOpen(false)}
                aria-label={uiCopyEn.controls.closePanel}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#182E2C]/20 text-[#113536] hover:bg-[#113536]/10"
                data-testid="close-provenance-btn"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <section className="mt-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
                <ShieldCheck className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
                {uiCopyEn.provenance.scientificHeading}
              </h3>

              <dl className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#182E2C]/12 bg-white/60 p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[#275653]">{uiCopyEn.provenance.modelAgeField}</dt>
                  <dd className="font-semibold text-[#113536]">
                    {MAASTRICHTIAN_SNAPSHOT.plateModelAgeMa} Ma (PALEOMAP)
                  </dd>
                </div>
                <div>
                  <dt className="text-[#275653]">{uiCopyEn.provenance.projectionField}</dt>
                  <dd className="font-semibold text-[#113536]">Equal Earth (EPSG:8857)</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[#275653]">{uiCopyEn.provenance.stratigraphicField}</dt>
                  <dd className="font-medium text-[#182E2C]">
                    {resolveText(MAASTRICHTIAN_SNAPSHOT.stratigraphicAgeNote)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[#275653]">{uiCopyEn.provenance.collectionField}</dt>
                  <dd className="font-medium text-[#182E2C]">
                    {resolveText(MAASTRICHTIAN_SNAPSHOT.intendedCollectionWindow)}
                  </dd>
                </div>
              </dl>

              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[#182E2C]">
                {MAASTRICHTIAN_SNAPSHOT.limitations.map((item, idx) => (
                  <li key={idx}>{resolveText(item)}</li>
                ))}
              </ul>
            </section>

            <section className="mt-5 border-t border-[#182E2C]/15 pt-4">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
                <BookOpen className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
                {uiCopyEn.provenance.legalHeading}
              </h3>

              <div className="mt-3 space-y-3">
                {MAASTRICHTIAN_SNAPSHOT.datasets.map((ds) => (
                  <article
                    key={ds.id}
                    className="rounded-xl border border-[#182E2C]/12 bg-white/65 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="font-semibold text-[#113536]">{ds.title}</h4>
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-[#113536] px-2.5 py-0.5 text-[11px] font-medium text-[#F5F1E9]">
                          {uiCopyEn.provenance.licenseLabel}: {ds.legalRights.license}
                        </span>
                        <span className="rounded-full border border-[#B58C4F] bg-[#B58C4F]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#70501f]">
                          {uiCopyEn.provenance.statusLabel}: {ds.scientificEvaluation.status}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[#275653]">{ds.citation}</p>
                    <p className="mt-1.5 leading-relaxed text-[#182E2C]">
                      {resolveText(ds.scientificEvaluation.notes)}
                    </p>
                    <a
                      href={ds.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block font-medium text-[#113536] underline underline-offset-4 hover:text-[#B58C4F]"
                    >
                      Source record ({ds.sourceUrl})
                    </a>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
