'use client';

import React, { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import {
  App,
  Card,
  Row,
  Col,
  Typography,
  Button,
  Tag,
  Space,
  Progress,
  Segmented,
  Select,
  Empty,
  Spin,
  Alert,
  Popconfirm,
  Tooltip,
} from 'antd';
import {
  SyncOutlined,
  FolderOpenOutlined,
  ClockCircleOutlined,
  AimOutlined,
  BellOutlined,
  DeleteOutlined,
  ArrowRightOutlined,
  HistoryOutlined,
  CalendarOutlined,
  LeftOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { useApp } from '@/lib/app-context';
import { GAME_CATALOG, GAME_LIST, formatBannerType, type GameKey } from '@/lib/games';
import { type Banner } from '@/lib/api-client';
import {
  useLiveBannerTracker,
  evaluateBannerWindow,
  formatCountdown,
  normalizeServerRegion,
  SERVER_REGION_OPTIONS,
  type ServerRegionKey,
  type LiveBannerWindow,
} from '@/lib/banner-tracker';
import { GameIcon, BannerSplash, UnitThumb } from './AssetPlaceholders';

const { Title, Text } = Typography;

interface LiveBannerTrackerProps {
  variant?: 'full' | 'compact';
  isAdmin?: boolean;
  onSetTarget?: (banner: Banner) => void | Promise<void>;
  onSetReminder?: (banner: Banner) => void | Promise<void>;
  onDeleteBanner?: (id: string) => void | Promise<void>;
  refreshToken?: number;
}

function sourceLabel(src?: string): string {
  if (src === 'local_folder') return 'Local Folder';
  if (src === 'fetched') return 'Live Fetch';
  return 'Manual';
}

function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LiveBannerTracker({
  variant = 'full',
  isAdmin = false,
  onSetTarget,
  onSetReminder,
  onDeleteBanner,
  refreshToken = 0,
}: LiveBannerTrackerProps) {
  const { message } = App.useApp();
  const { activeProfile, activeGameKey, setActiveGameKey, themeMode, user } = useApp();
  const {
    banners,
    loading,
    error,
    nowMs,
    connectionState,
    lastSyncedAt,
    reload,
    syncUpcoming,
    syncFolder,
  } = useLiveBannerTracker();

  const [region, setRegion] = useState<ServerRegionKey>(() =>
    normalizeServerRegion(activeProfile?.serverRegion || user?.defaultRegion)
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [bannerTypeFilter, setBannerTypeFilter] = useState<'all' | 'featured_character' | 'featured_weapon'>('all');
  const [syncingUpcoming, setSyncingUpcoming] = useState(false);
  const [syncingFolder, setSyncingFolder] = useState(false);

  // Sync default region when user switches game profile or user preferences load.
  useEffect(() => {
    const next = activeProfile?.serverRegion || user?.defaultRegion;
    if (next) {
      setRegion(normalizeServerRegion(next));
    }
  }, [activeProfile?.id, activeProfile?.serverRegion, user?.defaultRegion]);

  // Reset spotlight index when switching between games or banner categories.
  useEffect(() => {
    setActiveIndex(0);
  }, [activeGameKey, bannerTypeFilter]);

  // Allow parent (e.g. Admin Create modal) to trigger a refresh.
  useEffect(() => {
    if (refreshToken > 0) {
      void reload();
    }
  }, [refreshToken, reload]);

  const gameMeta = GAME_CATALOG[activeGameKey] || GAME_CATALOG.wuwa;
  const gameAccent = themeMode === 'dark' ? gameMeta.accentDark : gameMeta.accentLight;

  const evaluatedForGame = useMemo(() => {
    return banners
      .filter((b) => {
        if (b.gameKey !== activeGameKey) return false;
        if (bannerTypeFilter !== 'all' && b.bannerType !== bannerTypeFilter) return false;
        return true;
      })
      .map((b) => evaluateBannerWindow(b, nowMs, region));
  }, [banners, activeGameKey, bannerTypeFilter, nowMs, region]);

  const activeList = useMemo(
    () =>
      evaluatedForGame
        .filter((w) => w.effectiveStatus === 'active')
        .sort((a, b) => a.endsAtMs - b.endsAtMs),
    [evaluatedForGame]
  );

  const upcomingList = useMemo(
    () =>
      evaluatedForGame
        .filter((w) => w.effectiveStatus === 'upcoming')
        .sort((a, b) => a.startsAtMs - b.startsAtMs),
    [evaluatedForGame]
  );

  const historyList = useMemo(
    () =>
      evaluatedForGame
        .filter((w) => w.effectiveStatus === 'ended')
        .sort((a, b) => b.endsAtMs - a.endsAtMs),
    [evaluatedForGame]
  );

  // 1 game, 1 live banner spotlight: prioritize active banner; fall back to next upcoming if in downtime.
  const spotlightPool = activeList.length > 0 ? activeList : upcomingList.slice(0, 1);
  const safeIndex = spotlightPool.length > 0 ? activeIndex % spotlightPool.length : 0;
  const spotlight: LiveBannerWindow | null = spotlightPool[safeIndex] ?? null;

  const handleSyncUpcoming = async () => {
    setSyncingUpcoming(true);
    try {
      const res = await syncUpcoming(activeGameKey);
      const count = res.perGame?.[activeGameKey] ?? res.synced ?? 0;
      const errMsg = res.errors?.[activeGameKey];
      if (errMsg) {
        message.warning(`${gameMeta.shortName}: ${errMsg}`);
      } else if (count > 0) {
        message.success(`Fetched ${count} upcoming ${gameMeta.shortName} banner(s).`);
      } else {
        message.info(`No new upcoming ${gameMeta.shortName} character banners published yet.`);
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to fetch upcoming banners');
    } finally {
      setSyncingUpcoming(false);
    }
  };

  const handleSyncFolder = async () => {
    setSyncingFolder(true);
    try {
      const res = await syncFolder();
      message.success(`Reloaded ${res.synced} banner(s) from data/banners folder.`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to reload banner folder');
    } finally {
      setSyncingFolder(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <div style={{ display: 'flex', justifyContent: 'center', padding: 36 }}>
          <Spin />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        title="Banner Tracker Error"
        description={error}
        action={<Button size="small" onClick={reload}>Retry</Button>}
        showIcon
      />
    );
  }

  if (variant === 'compact') {
    return (
      <Card
        size="small"
        className="gg-kpi-card"
        style={{ ['--gg-kpi-accent' as string]: gameAccent }}
        title={
          <Space size={8} wrap>
            <span className="gg-live-dot" aria-hidden="true" />
            <GameIcon gameKey={activeGameKey} size={20} decorative />
            <span>
              Live {gameMeta.shortName}{' '}
              {spotlight?.banner.bannerType === 'featured_weapon'
                ? `${gameMeta.weaponTerm} Banner`
                : spotlight
                  ? 'Character Banner'
                  : 'Banner'}
            </span>
            <Tag color={connectionState === 'live' ? 'green' : 'default'}>
              {connectionState === 'live' ? 'LIVE' : 'POLLING'}
            </Tag>
          </Space>
        }
        extra={
          <Space size={8} wrap>
            <Select
              size="small"
              aria-label="Server Region"
              value={region}
              onChange={(v) => setRegion(v as ServerRegionKey)}
              style={{ width: 120 }}
              options={SERVER_REGION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
            />
            <Link href="/banners">
              Full Tracker <ArrowRightOutlined />
            </Link>
          </Space>
        }
      >
        {!spotlight ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={`No live banner scheduled for ${gameMeta.name} yet.`}
          >
            {isAdmin && (
              <Button size="small" onClick={() => void handleSyncUpcoming()} loading={syncingUpcoming}>
                Sync Upcoming
              </Button>
            )}
          </Empty>
        ) : (
          <Row gutter={[16, 12]} align="middle">
            <Col xs={24} sm={9} md={8}>
              <BannerSplash
                featuredUnit={spotlight.banner.featuredUnit}
                gameKey={spotlight.banner.gameKey}
                bannerType={spotlight.banner.bannerType}
                compact
                priority
              />
            </Col>
            <Col xs={24} sm={15} md={16}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                <div>
                  <Space size={6} wrap style={{ marginBottom: 4 }}>
                    <Tag color={spotlight.effectiveStatus === 'active' ? 'green' : 'blue'}>
                      {spotlight.effectiveStatus === 'active' ? 'ACTIVE NOW' : 'UPCOMING'}
                    </Tag>
                    <Tag color={spotlight.banner.bannerType === 'featured_weapon' ? 'magenta' : 'geekblue'}>
                      {formatBannerType(spotlight.banner.bannerType, activeGameKey)}
                    </Tag>
                    {spotlight.banner.version && (
                      <Tag>{`v${spotlight.banner.version}${spotlight.banner.phase ? ` · ${spotlight.banner.phase}` : ''}`}</Tag>
                    )}
                    <Tag color={spotlight.banner.isRerun ? 'gold' : 'cyan'}>
                      {spotlight.banner.isRerun ? `Rerun${spotlight.banner.rerunCount ? ` #${spotlight.banner.rerunCount}` : ''}` : 'Debut'}
                    </Tag>
                  </Space>
                  <Title level={4} style={{ margin: 0 }}>{spotlight.banner.featuredUnit}</Title>
                  <Text type="secondary" style={{ fontSize: 12 }}>{spotlight.banner.title}</Text>
                </div>

                {spotlightPool.length > 1 && (
                  <Space size={4}>
                    <Button
                      size="small"
                      aria-label="Previous active banner"
                      icon={<LeftOutlined />}
                      onClick={() => setActiveIndex((i) => (i - 1 + spotlightPool.length) % spotlightPool.length)}
                    />
                    <Text className="tabular-nums" style={{ fontSize: 12 }}>
                      {safeIndex + 1}/{spotlightPool.length}
                    </Text>
                    <Button
                      size="small"
                      aria-label="Next active banner"
                      icon={<RightOutlined />}
                      onClick={() => setActiveIndex((i) => (i + 1) % spotlightPool.length)}
                    />
                  </Space>
                )}
              </div>

              <div className="gg-countdown-box" style={{ marginTop: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    <ClockCircleOutlined />{' '}
                    {spotlight.effectiveStatus === 'upcoming' ? 'Starts in' : 'Ends in'} ({region})
                  </Text>
                  <Text
                    strong
                    className="tabular-nums"
                    style={{
                      fontSize: 18,
                      color: spotlight.isUrgent ? 'var(--gg-tone-soft-fg)' : 'var(--gg-text)',
                    }}
                  >
                    {formatCountdown(spotlight.remainingMs)}
                  </Text>
                </div>
                {spotlight.effectiveStatus === 'active' && (
                  <Progress
                    percent={spotlight.progressPct}
                    showInfo={false}
                    size="small"
                    strokeColor={spotlight.isUrgent ? 'var(--gg-tone-soft-fg)' : gameAccent}
                    style={{ marginTop: 6, marginBottom: 4 }}
                  />
                )}
                <Text type="secondary" style={{ fontSize: 11 }}>
                  Ends {formatDateTime(spotlight.endsAtMs)}
                  {activeGameKey === 'r1999' ? ' (Global UTC-5)' : ''}
                </Text>
              </div>

              {spotlight.banner.featuredFourStars && spotlight.banner.featuredFourStars.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <Text type="secondary" style={{ fontSize: 11, marginRight: 6 }}>
                    {activeGameKey === 'zzz' ? 'A-Rank Rate-Up:' : activeGameKey === 'r1999' ? '5★ Rate-Up:' : '4★ Rate-Up:'}
                  </Text>
                  <Space size={4} wrap>
                    {spotlight.banner.featuredFourStars.map((u) => (
                      <Tag key={u} style={{ marginInlineEnd: 0 }}>{u}</Tag>
                    ))}
                  </Space>
                </div>
              )}
            </Col>
          </Row>
        )}
      </Card>
    );
  }

  return (
    <div className="page-stack">
      {/* Real-time Control Bar */}
      <Card size="small">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ maxWidth: '100%', overflowX: 'auto' }}>
            <Segmented
              value={activeGameKey}
              onChange={(val) => setActiveGameKey(val as GameKey)}
              options={GAME_LIST.map((g) => ({
                value: g.gameKey,
                label: (
                  <Space size={6}>
                    <GameIcon gameKey={g.gameKey} size={16} decorative />
                    <span>{g.shortName}</span>
                  </Space>
                ),
              }))}
            />
          </div>

          <Space wrap size="small">
            <Select
              aria-label="Server Region"
              value={region}
              onChange={(val) => setRegion(val as ServerRegionKey)}
              style={{ width: 165 }}
              options={SERVER_REGION_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.tzLabel})`,
              }))}
            />
            <Select
              aria-label="Banner Category"
              value={bannerTypeFilter}
              onChange={(val) => setBannerTypeFilter(val)}
              style={{ width: 185 }}
              options={[
                { value: 'all', label: 'Character + Weapon' },
                { value: 'featured_character', label: gameMeta.charBannerName },
                { value: 'featured_weapon', label: gameMeta.weaponBannerName },
              ]}
            />
            <Tooltip title={lastSyncedAt ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}` : 'Real-time stream'}>
              <Tag color={connectionState === 'live' ? 'green' : connectionState === 'polling' ? 'gold' : 'blue'}>
                <Space size={6}>
                  {connectionState === 'live' && <span className="gg-live-dot" aria-hidden="true" />}
                  <span>{connectionState === 'live' ? 'LIVE · SSE' : connectionState === 'polling' ? 'POLLING' : 'CONNECTING'}</span>
                </Space>
              </Tag>
            </Tooltip>
            {isAdmin && (
              <>
                <Button
                  icon={<SyncOutlined spin={syncingUpcoming} />}
                  loading={syncingUpcoming}
                  onClick={() => void handleSyncUpcoming()}
                >
                  Sync Upcoming
                </Button>
                <Button
                  icon={<FolderOpenOutlined />}
                  loading={syncingFolder}
                  onClick={() => void handleSyncFolder()}
                >
                  Reload Folder
                </Button>
              </>
            )}
          </Space>
        </div>
      </Card>

      {/* 1 Game · Live Banner Spotlight */}
      <Card
        className="gg-kpi-card"
        style={{ ['--gg-kpi-accent' as string]: gameAccent }}
        title={
          <Space size={8} wrap>
            <GameIcon gameKey={activeGameKey} size={22} decorative />
            <span>{gameMeta.name} Live Banner</span>
            {spotlight && (
              <Tag color={spotlight.effectiveStatus === 'active' ? 'green' : 'blue'}>
                {spotlight.effectiveStatus.toUpperCase()}
              </Tag>
            )}
          </Space>
        }
        extra={
          spotlightPool.length > 1 ? (
            <Space size={6}>
              <Text type="secondary" style={{ fontSize: 12 }}>Concurrent banners:</Text>
              <Button
                size="small"
                aria-label="Previous concurrent banner"
                icon={<LeftOutlined />}
                onClick={() => setActiveIndex((i) => (i - 1 + spotlightPool.length) % spotlightPool.length)}
              />
              <Text strong className="tabular-nums" style={{ fontSize: 12 }}>
                {safeIndex + 1} / {spotlightPool.length}
              </Text>
              <Button
                size="small"
                aria-label="Next concurrent banner"
                icon={<RightOutlined />}
                onClick={() => setActiveIndex((i) => (i + 1) % spotlightPool.length)}
              />
            </Space>
          ) : null
        }
      >
        {!spotlight ? (
          <Empty description={`No active or upcoming banner scheduled for ${gameMeta.name} yet.`}>
            {isAdmin && (
              <Space>
                <Button type="primary" icon={<SyncOutlined />} onClick={() => void handleSyncUpcoming()} loading={syncingUpcoming}>
                  Sync Upcoming
                </Button>
                <Button icon={<FolderOpenOutlined />} onClick={() => void handleSyncFolder()} loading={syncingFolder}>
                  Reload Folder
                </Button>
              </Space>
            )}
          </Empty>
        ) : (
          <Row gutter={[20, 16]} align="middle">
            <Col xs={24} md={10} lg={9}>
              <BannerSplash
                featuredUnit={spotlight.banner.featuredUnit}
                gameKey={spotlight.banner.gameKey}
                bannerType={spotlight.banner.bannerType}
                priority
              />
            </Col>
            <Col xs={24} md={14} lg={15}>
              <Space size={6} wrap style={{ marginBottom: 6 }}>
                {spotlight.banner.version && (
                  <Tag color="blue">
                    {`v${spotlight.banner.version}${spotlight.banner.phase ? ` · ${spotlight.banner.phase}` : ''}`}
                  </Tag>
                )}
                <Tag color={spotlight.banner.isRerun ? 'gold' : 'cyan'}>
                  {spotlight.banner.isRerun
                    ? `Rerun${spotlight.banner.rerunCount ? ` #${spotlight.banner.rerunCount}` : ''}`
                    : 'Debut Banner'}
                </Tag>
                <Tag color={spotlight.banner.bannerType === 'featured_weapon' ? 'magenta' : 'geekblue'}>
                  {formatBannerType(spotlight.banner.bannerType, activeGameKey)}
                </Tag>
                <Tag>{sourceLabel(spotlight.banner.source)}</Tag>
              </Space>

              <Title level={2} style={{ margin: '2px 0 0' }}>{spotlight.banner.featuredUnit}</Title>
              <Text type="secondary" style={{ fontSize: 14, display: 'block', marginBottom: 12 }}>
                {spotlight.banner.title}
              </Text>

              <div className="gg-countdown-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    <ClockCircleOutlined />{' '}
                    {spotlight.effectiveStatus === 'upcoming' ? 'Banner starts in' : 'Time remaining'} ({region})
                  </Text>
                  <Text
                    strong
                    className="tabular-nums"
                    style={{
                      fontSize: 24,
                      color: spotlight.isUrgent ? 'var(--gg-tone-soft-fg)' : 'var(--gg-text)',
                    }}
                  >
                    {formatCountdown(spotlight.remainingMs)}
                  </Text>
                </div>

                {spotlight.effectiveStatus === 'active' && (
                  <Progress
                    percent={spotlight.progressPct}
                    showInfo={false}
                    strokeColor={spotlight.isUrgent ? 'var(--gg-tone-soft-fg)' : gameAccent}
                    status={spotlight.isUrgent ? 'active' : 'normal'}
                    style={{ marginTop: 8, marginBottom: 6 }}
                  />
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
                    Starts: {formatDateTime(spotlight.startsAtMs)}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
                    Ends: {formatDateTime(spotlight.endsAtMs)}
                  </Text>
                </div>
              </div>

              {spotlight.banner.featuredFourStars && spotlight.banner.featuredFourStars.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    {activeGameKey === 'zzz'
                      ? 'Featured A-Rank Rate-Ups'
                      : activeGameKey === 'r1999'
                        ? 'Featured 5★ Rate-Ups'
                        : 'Featured 4★ Rate-Ups'}
                  </Text>
                  <Space size={6} wrap>
                    {spotlight.banner.featuredFourStars.map((unit) => (
                      <Tag key={unit} color="purple" style={{ marginInlineEnd: 0 }}>
                        {unit}
                      </Tag>
                    ))}
                  </Space>
                </div>
              )}

              <Space wrap style={{ marginTop: 14 }}>
                {onSetTarget && (
                  <Button type="primary" icon={<AimOutlined />} onClick={() => void onSetTarget(spotlight.banner)}>
                    Set Target
                  </Button>
                )}
                <Link href="/planner">
                  <Button>Open Planner <ArrowRightOutlined /></Button>
                </Link>
                {onSetReminder && (
                  <Button icon={<BellOutlined />} onClick={() => void onSetReminder(spotlight.banner)}>
                    Set Reminder
                  </Button>
                )}
                {isAdmin && onDeleteBanner && (
                  <Popconfirm title="Delete banner?" onConfirm={() => void onDeleteBanner(spotlight.banner.id)}>
                    <Button danger icon={<DeleteOutlined />}>Delete</Button>
                  </Popconfirm>
                )}
              </Space>
            </Col>
          </Row>
        )}
      </Card>

      {/* Upcoming Queue + Phase & Rerun History */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card
            title={
              <Space size={8}>
                <CalendarOutlined />
                <span>Upcoming {gameMeta.shortName} Banners ({upcomingList.length})</span>
              </Space>
            }
            extra={
              isAdmin ? (
                <Button size="small" icon={<SyncOutlined spin={syncingUpcoming} />} onClick={() => void handleSyncUpcoming()}>
                  Sync
                </Button>
              ) : null
            }
          >
            {upcomingList.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={`No upcoming ${gameMeta.shortName} banners queued yet.`}
              />
            ) : (
              <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                {upcomingList.map((w) => (
                  <Card key={w.banner.id} size="small">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <Space size={6} wrap align="center">
                          <UnitThumb
                            unitName={w.banner.featuredUnit}
                            gameKey={activeGameKey}
                            bannerType={w.banner.bannerType}
                            size={24}
                          />
                          <Text strong>{w.banner.featuredUnit}</Text>
                          <Tag color={w.banner.bannerType === 'featured_weapon' ? 'magenta' : 'geekblue'}>
                            {formatBannerType(w.banner.bannerType, activeGameKey)}
                          </Tag>
                          {w.banner.version && <Tag>{`v${w.banner.version}`}</Tag>}
                          <Tag color={w.banner.isRerun ? 'gold' : 'cyan'}>
                            {w.banner.isRerun ? 'Rerun' : 'Debut'}
                          </Tag>
                        </Space>
                        <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                          {w.banner.title}
                        </Text>
                      </div>
                      <Tag color="blue" className="tabular-nums">
                        {formatCountdown(w.remainingMs)}
                      </Tag>
                    </div>
                    {w.banner.featuredFourStars && w.banner.featuredFourStars.length > 0 && (
                      <div style={{ marginTop: 6 }}>
                        <Space size={4} wrap>
                          {w.banner.featuredFourStars.map((u) => (
                            <Tag key={u} style={{ fontSize: 11 }}>{u}</Tag>
                          ))}
                        </Space>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 8, flexWrap: 'wrap' }}>
                      <Text type="secondary" style={{ fontSize: 11 }} className="tabular-nums">
                        Starts {formatDateTime(w.startsAtMs)}
                      </Text>
                      <Space size={4}>
                        {onSetTarget && (
                          <Button size="small" type="link" icon={<AimOutlined />} onClick={() => void onSetTarget(w.banner)}>
                            Target
                          </Button>
                        )}
                        {onSetReminder && (
                          <Button size="small" type="link" icon={<BellOutlined />} onClick={() => void onSetReminder(w.banner)}>
                            Remind
                          </Button>
                        )}
                      </Space>
                    </div>
                  </Card>
                ))}
              </Space>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card
            title={
              <Space size={8}>
                <HistoryOutlined />
                <span>{gameMeta.shortName} Phase &amp; Rerun History ({activeList.length + historyList.length})</span>
              </Space>
            }
          >
            {activeList.length + historyList.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={`No past or current banners loaded for ${gameMeta.shortName}.`}
              />
            ) : (
              <Space orientation="vertical" size={10} style={{ width: '100%' }}>
                {[...activeList, ...historyList].map((w) => (
                  <div
                    key={w.banner.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--gg-border)',
                      background: w.effectiveStatus === 'active' ? 'var(--gg-active-bg)' : 'var(--gg-surface-muted)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Space size={6} wrap align="center">
                        <UnitThumb
                          unitName={w.banner.featuredUnit}
                          gameKey={activeGameKey}
                          bannerType={w.banner.bannerType}
                          size={22}
                        />
                        <Tag color={w.effectiveStatus === 'active' ? 'green' : 'default'}>
                          {w.effectiveStatus.toUpperCase()}
                        </Tag>
                        <Tag color={w.banner.bannerType === 'featured_weapon' ? 'magenta' : 'geekblue'}>
                          {formatBannerType(w.banner.bannerType, activeGameKey)}
                        </Tag>
                        <Text strong>{w.banner.featuredUnit}</Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>· {w.banner.title}</Text>
                      </Space>
                      <Space size={4} wrap>
                        {w.banner.version && (
                          <Tag>{`v${w.banner.version}${w.banner.phase ? ` · ${w.banner.phase}` : ''}`}</Tag>
                        )}
                        <Tag color={w.banner.isRerun ? 'gold' : 'cyan'}>
                          {w.banner.isRerun ? `Rerun${w.banner.rerunCount ? ` #${w.banner.rerunCount}` : ''}` : 'Debut'}
                        </Tag>
                      </Space>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 8, flexWrap: 'wrap' }}>
                      <Space size={4} wrap>
                        {w.banner.featuredFourStars?.map((u) => (
                          <Tag key={u} style={{ fontSize: 11 }}>{u}</Tag>
                        ))}
                      </Space>
                      <Text type="secondary" style={{ fontSize: 11 }} className="tabular-nums">
                        {formatDateTime(w.startsAtMs)} → {formatDateTime(w.endsAtMs)} · {sourceLabel(w.banner.source)}
                      </Text>
                    </div>
                  </div>
                ))}
              </Space>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
