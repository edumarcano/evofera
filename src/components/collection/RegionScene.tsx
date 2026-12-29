'use client';

import { useEffect, useRef, useState } from 'react';
import proj4 from 'proj4';
import { EQEARTH_PROJ4, X_MAX } from '@/lib/equal-earth';
import type { AncientRegionRecord, PaleoSnapshotRecord } from '@/lib/schemas/science';
import styles from './RegionScene.module.css';

type RegionSceneProps = {
  region: AncientRegionRecord;
  snapshot: PaleoSnapshotRecord;
  variant: 'card' | 'exhibition';
};

export function RegionScene({ region, snapshot, variant }: RegionSceneProps) {
  const scene = useRef<HTMLSpanElement>(null);
  const [frame, setFrame] = useState({ width: 0, height: 0, wide: false });

  useEffect(() => {
    const element = scene.current!;
    function measure() {
      setFrame({ width: element.clientWidth, height: element.clientHeight, wide: window.innerWidth >= 900 });
    }
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const { width, height, wide } = frame;
  const [scale, anchorX, anchorY] = variant === 'card'
    ? (wide ? [206, 0.52, 94] : [156, 0.84, 62])
    : (wide ? [296, 0.79, height * 0.45] : [205, 0.67, 52]);
  const left = Math.round(width * anchorX);
  const top = Math.round(anchorY);

  // At zoom 2 the Equal Earth extent spans eight columns and four rows.
  // Round the origin once so neighboring tiles always meet on pixel boundaries.
  const [x, y] = proj4('EPSG:4326', EQEARTH_PROJ4, region.markerPaleoLonLat);
  const originX = left - Math.round((1 + x / X_MAX) * 4 * scale);
  const originY = top - Math.round((0.5 - y / X_MAX) * 4 * scale);
  const layers: string[] = [];
  for (let row = 0; row < 4; row++) {
    const dy = originY + row * scale;
    if (dy >= height || dy + scale <= 0) continue;
    for (let column = 0; column < 8; column++) {
      const dx = originX + column * scale;
      if (dx >= width || dx + scale <= 0) continue;
      const tile = snapshot.tileUrlTemplate
        .replace('{z}', '2').replace('{x}', String(column)).replace('{y}', String(row));
      layers.push(`url("${tile}") ${dx}px ${dy}px / ${scale}px ${scale}px no-repeat`);
    }
  }

  return (
    <span
      ref={scene}
      aria-hidden="true"
      className={`${styles.scene} ${styles[variant]}`}
      style={{ background: width ? [...layers, '#092326'].join(', ') : '#092326' }}
    >
      {width > 0 && <span className={styles.marker} style={{ left, top }} />}
    </span>
  );
}
