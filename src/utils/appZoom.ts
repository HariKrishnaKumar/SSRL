export const APP_ZOOM_KEY = 'ssrl_app_zoom';
export const MIN_APP_ZOOM = 90;
export const MAX_APP_ZOOM = 150;
export const DEFAULT_APP_ZOOM = 100;
export const APP_ZOOM_STEP = 10;

export function clampAppZoom(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_APP_ZOOM;
  const rounded = Math.round(value / APP_ZOOM_STEP) * APP_ZOOM_STEP;
  return Math.max(MIN_APP_ZOOM, Math.min(MAX_APP_ZOOM, rounded));
}

export function loadAppZoom(): number {
  try {
    const raw = localStorage.getItem(APP_ZOOM_KEY);
    if (!raw) return DEFAULT_APP_ZOOM;
    const parsed = Number(raw);
    return clampAppZoom(parsed);
  } catch {
    return DEFAULT_APP_ZOOM;
  }
}

export function saveAppZoom(percent: number): void {
  try {
    localStorage.setItem(APP_ZOOM_KEY, String(clampAppZoom(percent)));
  } catch {
    // localStorage may be unavailable; app continues working at current zoom
  }
}

export function applyAppZoom(percent: number): void {
  if (typeof document === 'undefined') return;
  const clamped = clampAppZoom(percent);
  document.documentElement.style.setProperty('--ssrl-app-zoom', String(clamped / 100));
  document.documentElement.dataset.appZoom = String(clamped);
}
