'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface LiteModeContextValue {
  liteMode: boolean;
  autoDetected: boolean;
  toggleLiteMode: () => void;
}

const LiteModeContext = createContext<LiteModeContextValue | undefined>(undefined);

/**
 * Provides Lite Mode state with automatic detection for reduced motion or low-spec devices.
 */
export function LiteModeProvider({ children }: { children: React.ReactNode }) {
  const [liteMode, setLiteMode] = useState(false);
  const [autoDetected, setAutoDetected] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('otaku_lite_mode');
      if (saved === 'true' || saved === 'false') {
        setLiteMode(saved === 'true');
        return;
      }
    } catch {
      // Ignore storage errors
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const nav = navigator as Navigator & { deviceMemory?: number };
    const lowMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4;
    const lowCpu =
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4;

    if (prefersReducedMotion || lowMemory || lowCpu) {
      setLiteMode(true);
      setAutoDetected(true);
    }
  }, []);

  const toggleLiteMode = useCallback(() => {
    setLiteMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('otaku_lite_mode', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  return (
    <LiteModeContext.Provider value={{ liteMode, autoDetected, toggleLiteMode }}>
      {children}
    </LiteModeContext.Provider>
  );
}

export function useLiteMode() {
  const ctx = useContext(LiteModeContext);
  if (!ctx) {
    throw new Error('useLiteMode must be used inside LiteModeProvider');
  }
  return ctx;
}
