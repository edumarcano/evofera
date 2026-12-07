export type MobileSheetState = 'peek' | 'half' | 'expanded';

export const SNAP_PEEK = '210px';
export const SNAP_HALF = 0.56;
export const SNAP_EXPANDED = 0.85;
export const SNAP_POINTS: (string | number)[] = [SNAP_PEEK, SNAP_HALF, SNAP_EXPANDED];

export function snapToState(snap: string | number | null): MobileSheetState {
  if (snap === SNAP_EXPANDED) return 'expanded';
  if (snap === SNAP_HALF) return 'half';
  return 'peek';
}

export function sheetHeightClass(state: MobileSheetState): string {
  if (state === 'half') return 'h-[56dvh]';
  if (state === 'expanded') return 'h-[85dvh]';
  return 'h-[210px]';
}
