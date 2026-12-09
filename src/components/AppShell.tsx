'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Layout,
  Input,
  Button,
  Badge,
  Breadcrumb,
  Drawer,
  Modal,
  Typography,
  Divider,
  Radio,
  Dropdown,
  Tooltip,
  theme,
} from 'antd';
import {
  BellOutlined,
  SettingOutlined,
  UserOutlined,
  SunOutlined,
  MoonOutlined,
  PlusOutlined,
  GlobalOutlined,
  LogoutOutlined,
  LoginOutlined,
  DashboardOutlined,
  HistoryOutlined,
  BarChartOutlined,
  CalculatorOutlined,
  FlagOutlined,
  SwapOutlined,
  SyncOutlined,
  SearchOutlined,
  AppstoreOutlined,
  UploadOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  DownOutlined,
  CheckOutlined,
} from '@ant-design/icons';
import { apiFetch } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n, type Lang } from '@/lib/i18n';
import { useIsMobileView } from '@/lib/use-mobile';
import { GAME_CATALOG, GAME_LIST } from '@/lib/games';
import { ImportModal, ExportModal, AddGameModal } from './ImportExportModals';
import { NotificationModal } from './NotificationModal';
import { SiteLogo, GameIcon } from './AssetPlaceholders';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { token } = theme.useToken();
  const {
    user,
    profiles,
    activeProfile,
    setActiveProfileId,
    activeGameKey,
    setActiveGameKey,
    logout,
    themeMode,
    toggleTheme,
    unreadCount,
    importModalOpen,
    setImportModalOpen,
    exportModalOpen,
    setExportModalOpen,
    addGameModalOpen,
    setAddGameModalOpen,
  } = useApp();
  const { lang, setLang, t } = useI18n();
  const { isMobile } = useIsMobileView();

  const [gameSearch, setGameSearch] = useState('');
  const [siderCollapsed, setSiderCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const navGroups = useMemo(
    () => [
      {
        title: 'TRACK',
        items: [
          { key: '/workspace', label: t('navOverview'), icon: <DashboardOutlined aria-hidden="true" /> },
          { key: '/history', label: t('navHistory'), icon: <HistoryOutlined aria-hidden="true" /> },
          { key: '/stats', label: t('navStats'), icon: <BarChartOutlined aria-hidden="true" /> },
        ],
      },
      {
        title: 'PLAN',
        items: [
          { key: '/planner', label: t('navPlanner'), icon: <CalculatorOutlined aria-hidden="true" /> },
          { key: '/banners', label: t('navBanners'), icon: <FlagOutlined aria-hidden="true" /> },
        ],
      },
      {
        title: 'DATA',
        items: [
          { key: '/import-export', label: t('navImportExport'), icon: <SwapOutlined aria-hidden="true" /> },
          { key: '/sync-logs', label: t('navSyncLogs'), icon: <SyncOutlined aria-hidden="true" /> },
        ],
      },
    ],
    [t]
  );

  const allNavItems = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);

  const filteredGames = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    if (user) {
      return profiles.filter((p) => {
        const meta = GAME_CATALOG[p.gameKey];
        return !q || meta.name.toLowerCase().includes(q) || p.gameKey.includes(q) || p.uidLabel.toLowerCase().includes(q);
      });
    }
    return GAME_LIST.filter((g) => !q || g.name.toLowerCase().includes(q) || g.gameKey.includes(q)).map((g) => ({
      id: g.gameKey,
      gameKey: g.gameKey,
      serverRegion: g.regions[0],
      uidLabel: 'Preview',
      isGuest: true as const,
    }));
  }, [user, profiles, gameSearch]);

  const currentNav = allNavItems.find((n) => pathname.startsWith(n.key));
  const breadcrumbTitle =
    currentNav?.label ||
    (pathname.startsWith('/profile')
      ? t('profile')
      : pathname.startsWith('/settings')
        ? t('settings')
        : pathname.startsWith('/notifications')
          ? t('notifications')
          : 'TrackurGacha');

  const profileDropdownItems = useMemo(() => {
    const items = (user ? profiles : GAME_LIST.map((g) => ({
      id: g.gameKey,
      gameKey: g.gameKey,
      serverRegion: g.regions[0],
      uidLabel: 'Preview',
      isGuest: true as const,
    }))).map((item) => {
      const meta = GAME_CATALOG[item.gameKey];
      const isSelected = activeProfile ? activeProfile.id === item.id : activeGameKey === item.gameKey;
      return {
        key: item.id,
        icon: <GameIcon gameKey={item.gameKey} size={18} decorative />,
        label: (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, minWidth: 180 }}>
            <div>
              <div style={{ fontWeight: isSelected ? 600 : 500 }}>{meta.name}</div>
              <div style={{ fontSize: 11, opacity: 0.72, fontFamily: 'var(--font-mono)' }}>
                {item.serverRegion} · {item.uidLabel}
              </div>
            </div>
            {isSelected && <CheckOutlined aria-hidden="true" style={{ color: 'var(--gg-active-fg)' }} />}
          </div>
        ),
        onClick: () => {
          if (!('isGuest' in item)) {
            setActiveProfileId(item.id);
          } else {
            setActiveGameKey(item.gameKey);
          }
        },
      };
    });

    if (user) {
      return [
        ...items,
        ...(items.length > 0 ? [{ type: 'divider' as const }] : []),
        {
          key: '__add_game__',
          icon: <PlusOutlined aria-hidden="true" />,
          label: 'Add Game Profile',
          onClick: () => setAddGameModalOpen(true),
        },
      ];
    }
    return items;
  }, [user, profiles, activeProfile, activeGameKey, setActiveProfileId, setActiveGameKey, setAddGameModalOpen]);

  const renderSidebarContent = (collapsed: boolean) => (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', padding: collapsed ? '10px 8px' : '10px 12px', gap: 8 }}>
      <div style={{ display: 'flex', flexDirection: collapsed ? 'column' : 'row', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', gap: 6 }}>
        <Link
          href="/workspace"
          style={{ textDecoration: 'none', color: 'inherit', display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}
          onClick={() => setMobileOpen(false)}
          aria-label="TrackurGacha Home"
        >
          <SiteLogo size={30} decorative />
          {!collapsed && (
            <div style={{ minWidth: 0 }}>
              <Text strong style={{ fontSize: 14, display: 'block', lineHeight: 1.2 }}>TrackurGacha.Com</Text>
              <Text type="secondary" style={{ fontSize: 11 }}>{t('brandSubtitle')}</Text>
            </div>
          )}
        </Link>
        {!mobileOpen && (
          <Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
            <button
              type="button"
              className="gg-header-btn gg-desktop-only"
              style={{ minWidth: 32, minHeight: 32, padding: 0 }}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setSiderCollapsed((c) => !c)}
            >
              {collapsed ? <MenuUnfoldOutlined aria-hidden="true" /> : <MenuFoldOutlined aria-hidden="true" />}
            </button>
          </Tooltip>
        )}
      </div>

      {!collapsed && (
        <Input
          allowClear
          prefix={<SearchOutlined aria-hidden="true" />}
          placeholder={t('searchGame')}
          value={gameSearch}
          onChange={(e) => setGameSearch(e.target.value)}
          aria-label={t('searchGame')}
        />
      )}

      <div>
        {!collapsed && <span className="gg-sidebar-label">{t('myGames')}</span>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: collapsed ? 0 : 4 }}>
          {user && profiles.length === 0 && !collapsed && (
            <Text type="secondary" style={{ fontSize: 12, padding: '4px 2px' }}>
              No games added yet.
            </Text>
          )}
          {filteredGames.map((item) => {
            const meta = GAME_CATALOG[item.gameKey];
            const isSelected = activeProfile
              ? activeProfile.id === item.id
              : activeGameKey === item.gameKey;
            const btn = (
              <button
                key={item.id}
                type="button"
                className="gg-game-btn"
                data-active={isSelected}
                aria-label={`${meta.name} (${item.serverRegion} · ${item.uidLabel})`}
                style={collapsed ? { justifyContent: 'center', padding: '6px 4px' } : undefined}
                onClick={() => {
                  if (!('isGuest' in item)) {
                    setActiveProfileId(item.id);
                  } else {
                    setActiveGameKey(item.gameKey);
                  }
                  setMobileOpen(false);
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <GameIcon gameKey={item.gameKey} size={22} decorative />
                  {!collapsed && (
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {meta.name}
                      {!('isGuest' in item) && (
                        <span style={{ display: 'block', fontSize: 10, opacity: 0.78, fontFamily: 'var(--font-mono)' }}>
                          {item.serverRegion} · {item.uidLabel}
                        </span>
                      )}
                    </span>
                  )}
                </span>
                {!collapsed && <span className="gg-game-code">{meta.shortName.toUpperCase()}</span>}
              </button>
            );
            return collapsed ? (
              <Tooltip key={item.id} title={`${meta.name} · ${item.uidLabel}`} placement="right">
                {btn}
              </Tooltip>
            ) : (
              btn
            );
          })}
          {collapsed ? (
            <Tooltip title="Add Game" placement="right">
              <Button
                type="dashed"
                icon={<PlusOutlined aria-hidden="true" />}
                aria-label="Add Game"
                onClick={() => {
                  if (!user) router.push('/login');
                  else setAddGameModalOpen(true);
                }}
              />
            </Tooltip>
          ) : (
            <Button
              type="dashed"
              block
              icon={<PlusOutlined aria-hidden="true" />}
              onClick={() => {
                if (!user) {
                  router.push('/login');
                } else {
                  setAddGameOpenSafe();
                }
                setMobileOpen(false);
              }}
            >
              {t('addGame').replace('+ ', '')}
            </Button>
          )}
        </div>
      </div>

      <Divider style={{ margin: '2px 0' }} />

      <nav aria-label="Main Navigation" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {navGroups.map((group) => (
          <div key={group.title}>
            {!collapsed && <span className="gg-sidebar-label" style={{ display: 'block', marginBottom: 3 }}>{group.title}</span>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {group.items.map((item) => {
                const active = pathname === item.key || (item.key !== '/workspace' && pathname.startsWith(item.key));
                const link = (
                  <Link
                    key={item.key}
                    href={item.key}
                    className="gg-nav-link"
                    aria-current={active ? 'page' : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    style={collapsed ? { justifyContent: 'center', padding: '8px 4px' } : undefined}
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.icon}
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
                return collapsed ? (
                  <Tooltip key={item.key} title={item.label} placement="right">
                    {link}
                  </Tooltip>
                ) : (
                  link
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <Divider style={{ margin: '2px 0' }} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {!collapsed && <span className="gg-sidebar-label">{t('activeAccount')}</span>}
        {user ? (
          <>
            {!collapsed ? (
              <Link
                href="/profile"
                onClick={() => setMobileOpen(false)}
                style={{
                  fontSize: 12,
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'var(--gg-surface-muted)',
                  border: '1px solid var(--gg-border-strong)',
                  textDecoration: 'none',
                  color: 'inherit',
                  display: 'block',
                }}
              >
                <Text strong style={{ display: 'block' }}>{user.displayName}</Text>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {activeProfile
                    ? `${GAME_CATALOG[activeProfile.gameKey].shortName} · ${activeProfile.serverRegion} · ${activeProfile.uidLabel}`
                    : user.role}
                </Text>
              </Link>
            ) : (
              <Tooltip title={`${user.displayName} (${t('profile')})`} placement="right">
                <Link href="/profile" className="gg-nav-link" style={{ justifyContent: 'center' }} aria-label={t('profile')}>
                  <UserOutlined aria-hidden="true" />
                </Link>
              </Tooltip>
            )}
            {collapsed ? (
              <Tooltip title={t('logout')} placement="right">
                <Button block icon={<LogoutOutlined aria-hidden="true" />} aria-label={t('logout')} onClick={() => setLogoutConfirmOpen(true)} />
              </Tooltip>
            ) : (
              <Button block icon={<LogoutOutlined aria-hidden="true" />} onClick={() => setLogoutConfirmOpen(true)}>
                {t('logout')}
              </Button>
            )}
          </>
        ) : (
          <Button block type="primary" icon={<LoginOutlined aria-hidden="true" />} aria-label={t('login')} onClick={() => router.push('/login')}>
            {!collapsed && t('login')}
          </Button>
        )}
        {!collapsed && <Text type="secondary" style={{ fontSize: 11 }}>{t('tagline')}</Text>}
      </div>
    </div>
  );

  function setAddGameOpenSafe() {
    setAddGameModalOpen(true);
  }

  return (
    <Layout style={{ minHeight: '100dvh' }}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <Sider
        width={256}
        collapsedWidth={68}
        collapsed={siderCollapsed}
        trigger={null}
        style={{
          background: token.colorBgContainer,
          color: token.colorText,
          borderRight: `1px solid ${token.colorBorderSecondary}`,
          position: 'sticky',
          top: 0,
          height: '100dvh',
          overflowY: 'auto',
        }}
        className="desktop-sider gg-desktop-only"
      >
        {renderSidebarContent(siderCollapsed)}
      </Sider>

      <Drawer
        title={isMobile ? t('more') : undefined}
        placement={isMobile ? 'bottom' : 'left'}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        size={isMobile ? '82dvh' : 256}
        styles={{ body: { padding: 0 } }}
      >
        {isMobile && (
          <div style={{ padding: '12px 12px 4px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
            <Text type="secondary" style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.5, display: 'block', marginBottom: 8 }}>
              {t('quickActions').toUpperCase()}
            </Text>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
              <Link
                href="/notifications"
                className="gg-header-link"
                onClick={() => setMobileOpen(false)}
                aria-label={t('notifications')}
                style={{ width: '100%' }}
              >
                <BellOutlined aria-hidden="true" />
              </Link>
              <Link
                href="/profile"
                className="gg-header-link"
                onClick={() => setMobileOpen(false)}
                aria-label={t('profile')}
                style={{ width: '100%' }}
              >
                <UserOutlined aria-hidden="true" />
              </Link>
              <Link
                href="/settings"
                className="gg-header-link"
                onClick={() => setMobileOpen(false)}
                aria-label={t('settings')}
                style={{ width: '100%' }}
              >
                <SettingOutlined aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="gg-header-btn"
                onClick={() => {
                  setMobileOpen(false);
                  setLangModalOpen(true);
                }}
                aria-label={t('languageTitle')}
                style={{ width: '100%' }}
              >
                <GlobalOutlined aria-hidden="true" />
                <span>{lang.toUpperCase()}</span>
              </button>
            </div>
          </div>
        )}
        {renderSidebarContent(false)}
      </Drawer>

      <Layout>
        <Header
          style={{
            background: token.colorBgContainer,
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            padding: isMobile ? '0 12px' : '0 20px',
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            position: 'sticky',
            top: 0,
            zIndex: 20,
          }}
        >
          <div className="gg-desktop-only" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Breadcrumb
              items={
                pathname === '/workspace'
                  ? [{ title: breadcrumbTitle }]
                  : [{ title: <Link href="/workspace">Overview</Link> }, { title: breadcrumbTitle }]
              }
            />
            <Dropdown menu={{ items: profileDropdownItems }} trigger={['click']}>
              <button
                type="button"
                className="gg-profile-pill"
                aria-label="Switch active game profile"
                style={{ cursor: 'pointer', background: 'var(--gg-surface-muted)', color: 'var(--gg-text)' }}
              >
                {activeProfile ? (
                  <>
                    <GameIcon gameKey={activeProfile.gameKey} size={18} decorative />
                    <span>{GAME_CATALOG[activeProfile.gameKey].name}</span>
                    <span style={{ opacity: 0.72, fontFamily: 'var(--font-mono)' }}>
                      {activeProfile.serverRegion} · {activeProfile.uidLabel}
                    </span>
                  </>
                ) : user ? (
                  <>
                    <PlusOutlined aria-hidden="true" />
                    <span>Add Game Profile</span>
                  </>
                ) : (
                  <>
                    <GameIcon gameKey={activeGameKey} size={18} decorative />
                    <span>{GAME_CATALOG[activeGameKey].name}</span>
                  </>
                )}
                <DownOutlined aria-hidden="true" style={{ fontSize: 10, opacity: 0.7 }} />
              </button>
            </Dropdown>
          </div>

          <div
            className="gg-mobile-only"
            style={{ alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}
          >
            <Link
              href="/workspace"
              aria-label="TrackurGacha Home"
              style={{
                minWidth: 44,
                minHeight: 44,
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                textDecoration: 'none',
              }}
            >
              <SiteLogo size={32} decorative />
            </Link>
            <span
              style={{
                fontWeight: 600,
                fontSize: 15,
                color: token.colorText,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {breadcrumbTitle}
            </span>
            <button
              type="button"
              onClick={() => (user && !activeProfile ? setAddGameModalOpen(true) : setMobileOpen(true))}
              aria-label={
                user && !activeProfile
                  ? 'Add Game Profile'
                  : `${GAME_CATALOG[activeProfile ? activeProfile.gameKey : activeGameKey].name} - ${t('myGames')}`
              }
              style={{
                flexShrink: 0,
                minHeight: 44,
                minWidth: 44,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: 'none',
                background: 'transparent',
                padding: 0,
                color: token.colorText,
              }}
            >
              {user && !activeProfile ? (
                <PlusOutlined aria-hidden="true" style={{ fontSize: 18 }} />
              ) : (
                <GameIcon gameKey={activeProfile ? activeProfile.gameKey : activeGameKey} size={24} decorative />
              )}
            </button>
          </div>

          <div className="gg-desktop-only" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {user && activeProfile && pathname !== '/import-export' && (
              <Button
                size="small"
                icon={<UploadOutlined aria-hidden="true" />}
                onClick={() => setImportModalOpen(true)}
                style={{ height: 36, fontWeight: 500 }}
              >
                Quick Import
              </Button>
            )}
            <button
              type="button"
              className="gg-header-btn"
              onClick={() => setLangModalOpen(true)}
              aria-label={t('languageTitle')}
            >
              <GlobalOutlined aria-hidden="true" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <Badge count={unreadCount} size="small" styles={{ indicator: { pointerEvents: 'none' } }}>
              <button
                type="button"
                className="gg-header-btn"
                onClick={() => setNotifModalOpen(true)}
                aria-label={t('notifications')}
              >
                <BellOutlined aria-hidden="true" />
              </button>
            </Badge>

            <Link href="/settings" className="gg-header-link" aria-label={t('settings')}>
              <SettingOutlined aria-hidden="true" />
            </Link>

            <Link href="/profile" className="gg-header-link" aria-label={t('profile')}>
              <UserOutlined aria-hidden="true" />
            </Link>

            <button
              type="button"
              className="gg-header-btn"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {themeMode === 'dark' ? <SunOutlined aria-hidden="true" /> : <MoonOutlined aria-hidden="true" />}
            </button>
          </div>

          <div className="gg-mobile-only" style={{ alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <Badge count={unreadCount} size="small" styles={{ indicator: { pointerEvents: 'none' } }}>
              <button
                type="button"
                className="gg-header-btn"
                onClick={() => setNotifModalOpen(true)}
                aria-label={t('notifications')}
              >
                <BellOutlined aria-hidden="true" />
              </button>
            </Badge>

            <button
              type="button"
              className="gg-header-btn"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {themeMode === 'dark' ? <SunOutlined aria-hidden="true" /> : <MoonOutlined aria-hidden="true" />}
            </button>
          </div>
        </Header>

        <Content
          id="main-content"
          tabIndex={-1}
          className="gg-mobile-content"
          style={{ padding: '24px 28px', maxWidth: 1400, width: '100%', margin: '0 auto' }}
        >
          {children}
        </Content>
      </Layout>

      <nav aria-label={t('mobileNav')} className="gg-mobile-bottom-nav gg-mobile-only">
        <Link
          href="/workspace"
          className="gg-mobile-tab"
          aria-current={pathname.startsWith('/workspace') ? 'page' : undefined}
        >
          <DashboardOutlined aria-hidden="true" style={{ fontSize: 18 }} />
          <span>{t('tabOverview')}</span>
        </Link>
        <Link
          href="/history"
          className="gg-mobile-tab"
          aria-current={pathname.startsWith('/history') ? 'page' : undefined}
        >
          <HistoryOutlined aria-hidden="true" style={{ fontSize: 18 }} />
          <span>{t('tabHistory')}</span>
        </Link>
        <Link
          href="/planner"
          className="gg-mobile-tab"
          aria-current={pathname.startsWith('/planner') ? 'page' : undefined}
        >
          <CalculatorOutlined aria-hidden="true" style={{ fontSize: 18 }} />
          <span>{t('tabPlanner')}</span>
        </Link>
        <Link
          href="/stats"
          className="gg-mobile-tab"
          aria-current={pathname.startsWith('/stats') ? 'page' : undefined}
        >
          <BarChartOutlined aria-hidden="true" style={{ fontSize: 18 }} />
          <span>{t('tabStats')}</span>
        </Link>
        <button
          type="button"
          className="gg-mobile-tab"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(true)}
        >
          <AppstoreOutlined aria-hidden="true" style={{ fontSize: 18 }} />
          <span>{t('more')}</span>
        </button>
      </nav>

      <Modal
        title={t('languageTitle')}
        open={langModalOpen}
        onCancel={() => setLangModalOpen(false)}
        footer={null}
      >
        <Radio.Group
          value={lang}
          onChange={(e) => {
            const next = e.target.value as Lang;
            setLang(next);
            if (user && user.role !== 'Visitor') {
              void apiFetch('/api/v1/profile', {
                method: 'PATCH',
                body: JSON.stringify({ language: next }),
                skipAuthRedirect: true,
              }).catch(() => {});
            }
            setLangModalOpen(false);
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <Radio value="en">English (EN)</Radio>
          <Radio value="id">Bahasa Indonesia (ID)</Radio>
        </Radio.Group>
      </Modal>

      <Modal
        title={t('logoutConfirmTitle')}
        open={logoutConfirmOpen}
        onCancel={() => setLogoutConfirmOpen(false)}
        onOk={async () => {
          await logout();
          setLogoutConfirmOpen(false);
          router.push('/login');
        }}
        okText={t('logout')}
        cancelText={t('cancel')}
      >
        <Text>{t('logoutConfirmDesc')}</Text>
      </Modal>

      <NotificationModal open={notifModalOpen} onClose={() => setNotifModalOpen(false)} />
      <ImportModal open={importModalOpen} onClose={() => setImportModalOpen(false)} />
      <ExportModal open={exportModalOpen} onClose={() => setExportModalOpen(false)} />
      <AddGameModal open={addGameModalOpen} onClose={() => setAddGameModalOpen(false)} />

      <style jsx global>{`
        @media (min-width: 992px) {
          .mobile-menu-btn {
            display: none !important;
          }
        }
        @media (max-width: 991px) {
          .desktop-sider {
            display: none !important;
          }
        }
      `}</style>
    </Layout>
  );
}
