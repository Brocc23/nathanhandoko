'use client';

import { useState, useEffect } from 'react';

const MOBILE_MEDIA_QUERY = '(max-width: 991px), (pointer: coarse) and (max-width: 1024px)';

export function useIsMobileView(): { isMobile: boolean; mounted: boolean } {
  const [isMobile, setIsMobile] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
    setIsMobile(mql.matches);
    setMounted(true);

    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
    };

    mql.addEventListener('change', handleChange);
    return () => {
      mql.removeEventListener('change', handleChange);
    };
  }, []);

  return { isMobile, mounted };
}
