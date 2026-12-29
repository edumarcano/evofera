import type Map from 'ol/Map';
import type View from 'ol/View';
import type { EarthSnapshot } from '@/lib/state/journey';

export type Camera = Pick<EarthSnapshot, 'center' | 'zoom'>;

export function readCamera(view: View): Camera {
  return { center: view.getCenter()!.slice(), zoom: view.getZoom()! };
}

export function visiblePicker() {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-earth-picker]'))
    .find(element => element.getClientRects().length);
}

export function mapPadding(map: Map) {
  const [width, height] = map.getSize()!;
  const header = document.querySelector('.site-header')?.getBoundingClientRect();
  const tools = document.querySelector('[data-earth-tools]')?.getBoundingClientRect();
  const dock = document.querySelector('[data-earth-dock]')?.getBoundingClientRect();
  const picker = visiblePicker()?.getBoundingClientRect();
  const side = picker && picker.width < width / 2;
  const right = side ? width - picker.left : 0;
  const bottom = height - Math.min(dock?.top ?? height, !side && picker ? picker.top : height);
  const top = tools?.bottom ?? header?.bottom ?? 0;
  const gap = Math.max(0, Math.min(16, (height - top - bottom - 56) / 2));
  return [top + gap, right + gap, bottom + gap, gap];
}

// Test in projected units so resizing does not depend on a stale rendered frame.
export function markerVisible(map: Map, marker: number[], padding: number[]) {
  const [width, height] = map.getSize()!;
  const view = map.getView();
  const center = view.getCenter()!;
  const resolution = view.getResolution()!;
  const x = width / 2 + (marker[0] - center[0]) / resolution;
  const y = height / 2 - (marker[1] - center[1]) / resolution;
  return x >= padding[3] + 26 && x <= width - padding[1] - 26 &&
    y >= padding[0] + 26 && y <= height - padding[2] - 26;
}
