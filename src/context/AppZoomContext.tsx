import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  APP_ZOOM_STEP,
  DEFAULT_APP_ZOOM,
  MAX_APP_ZOOM,
  MIN_APP_ZOOM,
  applyAppZoom,
  clampAppZoom,
  loadAppZoom,
  saveAppZoom,
} from '../utils/appZoom';

interface AppZoomContextValue {
  appZoom: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
}

const AppZoomContext = createContext<AppZoomContextValue>({
  appZoom: DEFAULT_APP_ZOOM,
  canZoomIn: true,
  canZoomOut: true,
  zoomIn: () => {},
  zoomOut: () => {},
  resetZoom: () => {},
});

export const AppZoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [appZoom, setAppZoom] = useState<number>(() => {
    const initial = loadAppZoom();
    applyAppZoom(initial);
    return initial;
  });

  useEffect(() => {
    applyAppZoom(appZoom);
    saveAppZoom(appZoom);
  }, [appZoom]);

  const zoomIn = useCallback(() => {
    setAppZoom((prev) => clampAppZoom(prev + APP_ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setAppZoom((prev) => clampAppZoom(prev - APP_ZOOM_STEP));
  }, []);

  const resetZoom = useCallback(() => {
    setAppZoom(DEFAULT_APP_ZOOM);
  }, []);

  return (
    <AppZoomContext.Provider
      value={{
        appZoom,
        canZoomIn: appZoom < MAX_APP_ZOOM,
        canZoomOut: appZoom > MIN_APP_ZOOM,
        zoomIn,
        zoomOut,
        resetZoom,
      }}
    >
      {children}
    </AppZoomContext.Provider>
  );
};

export function useAppZoom(): AppZoomContextValue {
  return useContext(AppZoomContext);
}
