"use client";

import { useServerInsertedHTML } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

import { syncThemeFromPreference } from "@/lib/theme/dom";
import {
  PREFERS_DARK_QUERY,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
} from "@/lib/theme/theme";

export function ThemeScript() {
  const inserted = useRef(false);

  useServerInsertedHTML(() => {
    if (inserted.current) {
      return null;
    }
    inserted.current = true;
    return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
  });

  useLayoutEffect(() => {
    syncThemeFromPreference();

    const media = window.matchMedia(PREFERS_DARK_QUERY);
    const handleMediaChange = () => {
      syncThemeFromPreference();
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) {
        syncThemeFromPreference();
      }
    };

    media.addEventListener("change", handleMediaChange);
    window.addEventListener("storage", handleStorage);

    return () => {
      media.removeEventListener("change", handleMediaChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return null;
}
