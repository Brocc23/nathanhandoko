'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ConfigProvider, App as AntdApp, theme as antdTheme } from 'antd';
import { daylightLedgerTheme, nightTelemetryTheme } from './theme';
import { apiFetch, type UserAccount, type GameProfile, type Notification } from './api-client';
import { type GameKey } from './games';
import { useI18n } from './i18n';

interface AppContextValue {
  user: UserAccount | null;
  authLoading: boolean;
  profiles: GameProfile[];
  activeProfile: GameProfile | null;
  setActiveProfileId: (id: string) => void;
  activeGameKey: GameKey;
  setActiveGameKey: (gameKey: GameKey) => void;
  refreshAuth: () => Promise<void>;
  refreshProfiles: (preferredProfileId?: string) => Promise<void>;
  logout: () => Promise<void>;
  themeMode: 'light' | 'dark';
  toggleTheme: () => void;
  setThemeMode: (mode: 'light' | 'dark') => void;
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  importModalOpen: boolean;
  setImportModalOpen: (open: boolean) => void;
  exportModalOpen: boolean;
  setExportModalOpen: (open: boolean) => void;
  addGameModalOpen: boolean;
  setAddGameModalOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { setLang } = useI18n();
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profiles, setProfiles] = useState<GameProfile[]>([]);
  const [activeProfileId, setActiveProfileIdState] = useState<string | null>(null);
  const [activeGameKeyState, setActiveGameKeyState] = useState<GameKey>('wuwa');
  const [themeMode, setThemeModeState] = useState<'light' | 'dark'>('light');
  const [unreadCount, setUnreadCount] = useState(0);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [addGameModalOpen, setAddGameModalOpen] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    const savedTheme = typeof window !== 'undefined' ? localStorage.getItem('tg_theme') : null;
    if (savedTheme === 'light' || savedTheme === 'dark') {
      setThemeModeState(savedTheme);
    }
    const savedGame = typeof window !== 'undefined' ? localStorage.getItem('tg_active_game') : null;
    if (savedGame === 'wuwa' || savedGame === 'hsr' || savedGame === 'genshin' || savedGame === 'zzz' || savedGame === 'r1999') {
      setActiveGameKeyState(savedGame);
    }
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReducedMotion(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', themeMode);
      document.documentElement.style.colorScheme = themeMode;
      if (user?.reducedMotion) {
        document.documentElement.setAttribute('data-reduced-motion', 'true');
      } else {
        document.documentElement.removeAttribute('data-reduced-motion');
      }
      if (user?.compactMode) {
        document.documentElement.setAttribute('data-compact', 'true');
      } else {
        document.documentElement.removeAttribute('data-compact');
      }
    }
  }, [themeMode, user?.reducedMotion, user?.compactMode]);

  const setThemeMode = useCallback((mode: 'light' | 'dark') => {
    setThemeModeState(mode);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', mode);
      document.documentElement.style.colorScheme = mode;
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('tg_theme', mode);
    }
    if (user && user.role !== 'Visitor') {
      setUser((prev) => (prev ? { ...prev, theme: mode } : prev));
      void apiFetch('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({ theme: mode }),
        skipAuthRedirect: true,
      }).catch(() => {});
    }
  }, [user]);

  const toggleTheme = useCallback(() => {
    setThemeMode(themeMode === 'light' ? 'dark' : 'light');
  }, [themeMode, setThemeMode]);

  const setActiveProfileId = useCallback((id: string) => {
    setActiveProfileIdState(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem('tg_active_profile', id);
    }
    const matched = profiles.find((p) => p.id === id);
    if (matched) {
      setActiveGameKeyState(matched.gameKey);
      if (typeof window !== 'undefined') {
        localStorage.setItem('tg_active_game', matched.gameKey);
      }
    }
  }, [profiles]);

  const setActiveGameKey = useCallback((gameKey: GameKey) => {
    setActiveGameKeyState(gameKey);
    if (typeof window !== 'undefined') {
      localStorage.setItem('tg_active_game', gameKey);
    }
    const matchedProfile = profiles.find((p) => p.gameKey === gameKey);
    if (matchedProfile) {
      setActiveProfileIdState(matchedProfile.id);
      if (typeof window !== 'undefined') {
        localStorage.setItem('tg_active_profile', matchedProfile.id);
      }
    }
  }, [profiles]);

  const refreshNotifications = useCallback(async () => {
    try {
      const list = await apiFetch<Notification[]>('/api/v1/notifications', { skipAuthRedirect: true });
      setUnreadCount(list.filter((n) => !n.isRead).length);
    } catch {
      setUnreadCount(0);
    }
  }, []);

  const refreshProfiles = useCallback(async (preferredProfileId?: string) => {
    try {
      const list = await apiFetch<GameProfile[]>('/api/v1/profiles', { skipAuthRedirect: true });
      setProfiles(list);
      const savedId = typeof window !== 'undefined' ? localStorage.getItem('tg_active_profile') : null;
      const found =
        (preferredProfileId ? list.find((p) => p.id === preferredProfileId) : undefined) ||
        list.find((p) => p.id === savedId) ||
        list.find((p) => p.isActive) ||
        list[0];
      if (found) {
        setActiveProfileIdState(found.id);
        setActiveGameKeyState(found.gameKey);
        if (typeof window !== 'undefined') {
          localStorage.setItem('tg_active_profile', found.id);
          localStorage.setItem('tg_active_game', found.gameKey);
        }
      } else {
        setActiveProfileIdState(null);
      }
    } catch {
      setProfiles([]);
      setActiveProfileIdState(null);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    if (!userIdRef.current) {
      setAuthLoading(true);
    }
    try {
      const me = await apiFetch<UserAccount>('/api/v1/auth/me', { skipAuthRedirect: true });
      const switchedAccount = userIdRef.current !== null && userIdRef.current !== me.id;
      userIdRef.current = me.id;
      if (switchedAccount) {
        setProfiles([]);
        setActiveProfileIdState(null);
        if (typeof window !== 'undefined') {
          localStorage.removeItem('tg_active_profile');
          localStorage.removeItem('tg_active_game');
        }
      }
      setUser(me);
      if (me.role !== 'Visitor') {
        if (me.language === 'en' || me.language === 'id') {
          setLang(me.language);
        }
        if (me.theme === 'light' || me.theme === 'dark') {
          setThemeModeState(me.theme);
          if (typeof window !== 'undefined') {
            localStorage.setItem('tg_theme', me.theme);
          }
        }
      }
      await Promise.all([refreshProfiles(), refreshNotifications()]);
    } catch {
      userIdRef.current = null;
      setUser(null);
      setProfiles([]);
      setActiveProfileIdState(null);
      setUnreadCount(0);
    } finally {
      setAuthLoading(false);
    }
  }, [refreshProfiles, refreshNotifications, setLang]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST', skipAuthRedirect: true });
    } catch {
      // ignore
    }
    setUser(null);
    setProfiles([]);
    setActiveProfileIdState(null);
    setUnreadCount(0);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('tg_active_profile');
      localStorage.removeItem('tg_active_game');
    }
  }, []);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0] || null;
  const activeGameKey = activeGameKeyState;

  const activeTheme = useMemo(() => {
    const base = themeMode === 'dark' ? nightTelemetryTheme : daylightLedgerTheme;
    const baseAlg = themeMode === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm;
    const reduceMotion = Boolean(user?.reducedMotion || prefersReducedMotion);
    return {
      ...base,
      token: {
        ...base.token,
        motion: !reduceMotion,
      },
      cssVar: { key: themeMode === 'dark' ? 'gg-dark' : 'gg-light' },
      algorithm: user?.compactMode ? [baseAlg, antdTheme.compactAlgorithm] : baseAlg,
    };
  }, [themeMode, user?.compactMode, user?.reducedMotion, prefersReducedMotion]);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        profiles,
        activeProfile,
        setActiveProfileId,
        activeGameKey,
        setActiveGameKey,
        refreshAuth,
        refreshProfiles,
        logout,
        themeMode,
        toggleTheme,
        setThemeMode,
        unreadCount,
        refreshNotifications,
        importModalOpen,
        setImportModalOpen,
        exportModalOpen,
        setExportModalOpen,
        addGameModalOpen,
        setAddGameModalOpen,
      }}
    >
      <ConfigProvider theme={activeTheme}>
        <AntdApp>{children}</AntdApp>
      </ConfigProvider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
