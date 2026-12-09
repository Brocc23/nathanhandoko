'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type Lang = 'en' | 'id';

const translations = {
  en: {
    brandSubtitle: 'Tracker + Pull Planner',
    searchGame: 'Search game...',
    myGames: 'MY GAMES',
    addGame: '+ Add Game',
    mainMenu: 'MAIN MENU',
    navOverview: 'Overview',
    navHistory: 'Pull History',
    navStats: 'Statistics',
    navPlanner: 'Pull Planner',
    navBanners: 'Banners & Profiles',
    navImportExport: 'Import & Export',
    navSyncLogs: 'Sync Logs',
    activeAccount: 'ACTIVE ACCOUNT',
    switchAccount: 'Switch account',
    login: 'Login',
    logout: 'Logout',
    helpSupport: 'Help & Support',
    tagline: 'Track smarter. Pull wiser.',
    notifications: 'Notifications',
    settings: 'Settings',
    profile: 'Profile',
    importHistory: '+ Import History',
    exportData: 'Export',
    heroTitle: 'Every pull, recorded. Every target, planned.',
    totalPulls: 'Total Pulls',
    fiveStarCount: '5★ Characters & Weapons',
    avgFiveStarPity: 'Avg 5★ Pity',
    winRate5050: '50/50 Win Rate',
    pityTrackerTitle: 'Track Your Pity',
    pityTrackerSub: 'Pity is tracked separately per banner type.',
    featuredCharacter: 'Featured Character',
    featuredWeapon: 'Featured Weapon',
    standardBanner: 'Standard Banner',
    guaranteed: 'Guaranteed Featured',
    notGuaranteed: '50/50 Active',
    permanentBanner: 'Permanent Banner',
    pullsToHardPity: 'pulls to hard pity',
    recentPulls: 'Recent Pull History',
    viewAllHistory: 'View all history',
    safeImportTitle: 'Import History Safely',
    safeImportSub: 'Select game and server, then add your account data.',
    crossGamePlanner: 'Cross-Game Pull Planner',
    targetBanners: 'Target Banners',
    syncStatusTitle: 'Profile & Sync Logs',
    guestBannerTitle: 'Preview Mode: Sign in to track pulls and save pity',
    guestBannerSub: 'Browse live banner catalogs or sign in / continue as Visitor (Demo) to track your pulls.',
    continueVisitor: 'Continue as Visitor (Demo)',
    signIn: 'Sign In',
    createAccount: 'Create Account',
    retry: 'Retry',
    loading: 'Loading...',
    noData: 'No records found',
    markAllRead: 'Mark all as read',
    languageTitle: 'Select Language',
    logoutConfirmTitle: 'Confirm Logout',
    logoutConfirmDesc: 'Are you sure you want to sign out of your current session?',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save',
    delete: 'Delete',
    edit: 'Edit',
    add: 'Add',
    more: 'More',
    mobileNav: 'Mobile Navigation',
    quickActions: 'Quick Actions',
    tabOverview: 'Overview',
    tabHistory: 'History',
    tabPlanner: 'Planner',
    tabStats: 'Stats',
  },
  id: {
    brandSubtitle: 'Pelacak & Perencana Pull',
    searchGame: 'Cari game...',
    myGames: 'GAME SAYA',
    addGame: '+ Tambah Game',
    mainMenu: 'MENU UTAMA',
    navOverview: 'Ringkasan',
    navHistory: 'Riwayat Pull',
    navStats: 'Statistik',
    navPlanner: 'Perencana Pull',
    navBanners: 'Banner & Profil',
    navImportExport: 'Impor & Ekspor',
    navSyncLogs: 'Log Sinkronisasi',
    activeAccount: 'AKUN AKTIF',
    switchAccount: 'Ganti akun',
    login: 'Masuk',
    logout: 'Keluar',
    helpSupport: 'Bantuan & Masukan',
    tagline: 'Track smarter. Pull wiser.',
    notifications: 'Notifikasi',
    settings: 'Pengaturan',
    profile: 'Profil',
    importHistory: '+ Impor Riwayat',
    exportData: 'Ekspor',
    heroTitle: 'Setiap pull, tercatat. Setiap target, terencana.',
    totalPulls: 'Total Pull',
    fiveStarCount: 'Karakter & Senjata 5★',
    avgFiveStarPity: 'Rata-rata Pity 5★',
    winRate5050: 'Menang 50/50',
    pityTrackerTitle: 'Pantau Pity-mu',
    pityTrackerSub: 'Pity dihitung terpisah untuk setiap jenis banner.',
    featuredCharacter: 'Karakter Event',
    featuredWeapon: 'Senjata Event',
    standardBanner: 'Banner Standar',
    guaranteed: 'Dijamin Featured',
    notGuaranteed: 'Belum Dijamin (50/50)',
    permanentBanner: 'Banner Permanen',
    pullsToHardPity: 'pull lagi menuju hard pity',
    recentPulls: 'Riwayat Pull Terbaru',
    viewAllHistory: 'Lihat semua riwayat',
    safeImportTitle: 'Impor Riwayat dengan Aman',
    safeImportSub: 'Pilih game dan server, lalu tambahkan data akunmu.',
    crossGamePlanner: 'Perencana Pull Lintas Game',
    targetBanners: 'Banner Incaran',
    syncStatusTitle: 'Profil & Log Sinkronisasi',
    guestBannerTitle: 'Mode Pratinjau: Masuk untuk melacak pull dan pity pribadimu',
    guestBannerSub: 'Jelajahi katalog banner atau masuk / lanjutkan sebagai Visitor (Demo).',
    continueVisitor: 'Lanjut sebagai Visitor (Demo)',
    signIn: 'Masuk',
    createAccount: 'Buat Akun',
    retry: 'Coba Lagi',
    loading: 'Memuat...',
    noData: 'Belum ada data',
    markAllRead: 'Tandai semua dibaca',
    languageTitle: 'Pilih Bahasa',
    logoutConfirmTitle: 'Konfirmasi Keluar',
    logoutConfirmDesc: 'Apakah kamu yakin ingin keluar dari sesi saat ini?',
    cancel: 'Batal',
    confirm: 'Konfirmasi',
    save: 'Simpan',
    delete: 'Hapus',
    edit: 'Ubah',
    add: 'Tambah',
    more: 'Lainnya',
    mobileNav: 'Navigasi Seluler',
    quickActions: 'Aksi Cepat',
    tabOverview: 'Ringkasan',
    tabHistory: 'Riwayat',
    tabPlanner: 'Rencana',
    tabStats: 'Statistik',
  },
} as const;

export type TranslationKey = keyof typeof translations.en;

interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('tg_lang') : null;
    if (saved === 'en' || saved === 'id') {
      setLangState(saved);
    }
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('tg_lang', next);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey) => translations[lang][key] ?? translations.en[key],
    [lang]
  );

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
