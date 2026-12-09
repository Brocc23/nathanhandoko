'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Row,
  Col,
  Card,
  Typography,
  Button,
  Progress,
  Table,
  Tag,
  Space,
  Alert,
  Spin,
  Empty,
  Grid,
} from 'antd';
import {
  UploadOutlined,
  DownloadOutlined,
  ArrowRightOutlined,
  BarChartOutlined,
  StarOutlined,
  AimOutlined,
  WalletOutlined,
  CalculatorOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import {
  apiFetch,
  type PityState,
  type PullRecord,
  type CurrencyLedger,
  type Notification,
} from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';
import { GAME_CATALOG, GAME_LIST, getPityZone } from '@/lib/games';
import { GameIcon, UnitThumb } from '@/components/AssetPlaceholders';
import { LiveBannerTracker } from '@/components/LiveBannerTracker';

const { Title, Text } = Typography;

export default function WorkspacePage() {
  const router = useRouter();
  const { user, authLoading, activeProfile, themeMode, setImportModalOpen, setExportModalOpen, setAddGameModalOpen } = useApp();
  const { t } = useI18n();
  const screens = Grid.useBreakpoint();
  const isMobile = Object.keys(screens).length > 0 && !screens.md;

  const [pityList, setPityList] = useState<PityState[]>([]);
  const [pulls, setPulls] = useState<PullRecord[]>([]);
  const [ledger, setLedger] = useState<CurrencyLedger | null>(null);
  const [summary, setSummary] = useState<{
    totalPulls?: number;
    fiveStarCount?: number;
    avgFiveStarPity?: number;
    fiftyFiftyWinRate?: number;
  } | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadData = useCallback(async () => {
    const reqId = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    setPityList([]);
    setPulls([]);
    setLedger(null);
    setSummary(null);
    try {
      if (user && activeProfile) {
        const [pityRes, pullsRes, ledgerRes, notifRes, summaryRes] = await Promise.all([
          apiFetch<PityState[]>(`/api/v1/profiles/${activeProfile.id}/pity`, { skipAuthRedirect: true }),
          apiFetch<{ items: PullRecord[] }>(`/api/v1/profiles/${activeProfile.id}/pulls?limit=5`, { skipAuthRedirect: true }),
          apiFetch<CurrencyLedger>(`/api/v1/profiles/${activeProfile.id}/ledger`, { skipAuthRedirect: true }),
          apiFetch<Notification[]>('/api/v1/notifications', { skipAuthRedirect: true }),
          apiFetch<{
            totalPulls?: number;
            fiveStarCount?: number;
            avgFiveStarPity?: number;
            fiftyFiftyWinRate?: number;
          }>(`/api/v1/profiles/${activeProfile.id}/summary`, { skipAuthRedirect: true }).catch(() => null),
        ]);
        if (reqId !== requestSeqRef.current) return;
        setPityList(pityRes);
        setPulls(pullsRes.items || []);
        setLedger(ledgerRes);
        setNotifications(notifRes.slice(0, 3));
        setSummary(summaryRes);
      } else {
        setNotifications([]);
      }
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load workspace');
    } finally {
      if (reqId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [user, activeProfile]);

  useEffect(() => {
    if (!authLoading) {
      void loadData();
    }
  }, [authLoading, loadData]);

  if (authLoading || loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        title="Workspace Error"
        description={error}
        action={<Button size="small" onClick={loadData}>{t('retry')}</Button>}
        showIcon
      />
    );
  }

  // Unauthenticated Guest Preview Mode
  if (!user) {
    return (
      <div className="page-stack">
        <div className="gg-page-header">
          <div>
            <Title level={1} className="page-title">{t('navOverview')}</Title>
            <Text type="secondary">Multi-game gacha pity telemetry, ledger tracking, and pull planning.</Text>
          </div>
        </div>
        <Alert
          type="info"
          showIcon
          title={t('guestBannerTitle')}
          description={t('guestBannerSub')}
          action={
            <Space wrap>
              <Button type="primary" style={isMobile ? { minHeight: 44 } : undefined} onClick={() => router.push('/login')}>{t('signIn')}</Button>
              <Button style={isMobile ? { minHeight: 44 } : undefined} onClick={() => router.push('/register')}>{t('createAccount')}</Button>
            </Space>
          }
        />

        <Row gutter={[16, 16]}>
          {[
            { label: t('totalPulls'), icon: <BarChartOutlined />, accent: 'var(--gg-active-fg)' },
            { label: t('fiveStarCount'), icon: <StarOutlined />, accent: 'var(--gg-tone-soft-fg)' },
            { label: t('avgFiveStarPity'), icon: <AimOutlined />, accent: 'var(--gg-chart-proj)' },
            { label: t('winRate5050'), icon: <WalletOutlined />, accent: 'var(--gg-tone-early-fg)' },
          ].map((kpi) => (
            <Col xs={24} sm={12} lg={6} key={kpi.label}>
              <Card
                className="gg-kpi-card"
                style={{ height: '100%', ['--gg-kpi-accent' as string]: kpi.accent }}
                styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}
              >
                <div className="gg-kpi-top">
                  <Text className="kpi-label" type="secondary">{kpi.label}</Text>
                  <span className="gg-kpi-icon" aria-hidden="true">{kpi.icon}</span>
                </div>
                <div className="kpi-card-value tabular-nums">--</div>
                <Text type="secondary" style={{ fontSize: 12 }}>Sign in to sync</Text>
              </Card>
            </Col>
          ))}
        </Row>

        <LiveBannerTracker variant="compact" />

        {!isMobile && (
          <Card size="small" title="Supported Games & Pity Reference">
            <Row gutter={[12, 12]}>
              {GAME_LIST.map((g) => (
                <Col md={12} lg={8} xl={4} flex="1 1 180px" key={g.gameKey}>
                  <div className="gg-rule-tile">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <GameIcon gameKey={g.gameKey} size={24} decorative />
                      <Text strong style={{ fontSize: 13 }}>{g.shortName}</Text>
                    </div>
                    <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                      Soft {g.softPityStart} / Hard {g.hardPity}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                      {g.pullCost} {g.currencyName}
                    </Text>
                  </div>
                </Col>
              ))}
            </Row>
          </Card>
        )}
      </div>
    );
  }

  // Logged-in user with 0 game profiles
  if (!activeProfile) {
    return (
      <div className="page-stack">
        <div className="gg-page-header">
          <div>
            <Title level={1} className="page-title">{t('heroTitle')}</Title>
            <Text type="secondary">Welcome, {user.displayName}. Pick your first game to start tracking pity and currency.</Text>
          </div>
        </div>
        <Card>
          <Empty
            description="No game profiles yet. Add a game (Honkai: Star Rail, Genshin Impact, Wuthering Waves, ZZZ, or Reverse: 1999) to unlock pity tracking and pull planning."
          >
            <Button type="primary" onClick={() => setAddGameModalOpen(true)}>
              Add Game Profile
            </Button>
          </Empty>
        </Card>
      </div>
    );
  }

  const gameMeta = GAME_CATALOG[activeProfile.gameKey];
  const gameAccent = themeMode === 'dark' ? gameMeta.accentDark : gameMeta.accentLight;
  const fiveStars = pulls.filter((p) => p.rarity === 5);
  const totalPulls = summary?.totalPulls ?? pulls.length;
  const fiveStarCount = summary?.fiveStarCount ?? fiveStars.length;
  const avgPity =
    summary?.avgFiveStarPity !== undefined
      ? summary.avgFiveStarPity.toFixed(1)
      : fiveStars.length
        ? (fiveStars.reduce((acc, p) => acc + p.pityAtPull, 0) / fiveStars.length).toFixed(1)
        : '0.0';

  const availablePulls = ledger
    ? Math.floor((ledger.premiumCurrency + ledger.eventBonus) / gameMeta.pullCost) + ledger.pullTickets
    : 0;

  return (
    <div className="page-stack">
      <div className="gg-page-header">
        <div>
          <Space size={8} align="center" style={{ marginBottom: 4 }}>
            <GameIcon gameKey={gameMeta.gameKey} size={22} decorative />
            <Text type="secondary" style={{ fontSize: 12, fontWeight: 600 }}>
              {gameMeta.name} · {activeProfile?.serverRegion || 'Asia'} · UID {activeProfile?.uidLabel || '-'}
            </Text>
          </Space>
          <Title level={1} className="page-title" style={{ margin: 0 }}>{t('heroTitle')}</Title>
        </div>
        <Space wrap>
          <Button type="primary" icon={<UploadOutlined />} style={isMobile ? { minHeight: 44 } : undefined} onClick={() => setImportModalOpen(true)}>
            {t('importHistory').replace(/^\+\s*/, '')}
          </Button>
          <Button icon={<DownloadOutlined />} style={isMobile ? { minHeight: 44 } : undefined} onClick={() => setExportModalOpen(true)}>
            {t('exportData')}
          </Button>
        </Space>
      </div>

      {/* 4 KPI Cards */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card
            className="gg-kpi-card"
            style={{ height: '100%', ['--gg-kpi-accent' as string]: gameAccent }}
            styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}
          >
            <div className="gg-kpi-top">
              <Text className="kpi-label" type="secondary">{t('totalPulls')}</Text>
              <span className="gg-kpi-icon" style={{ color: gameAccent }} aria-hidden="true"><BarChartOutlined /></span>
            </div>
            <div className="kpi-card-value tabular-nums">{totalPulls}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>Tracked in {gameMeta.shortName}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            className="gg-kpi-card"
            style={{ height: '100%', ['--gg-kpi-accent' as string]: 'var(--gg-tone-soft-fg)' }}
            styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}
          >
            <div className="gg-kpi-top">
              <Text className="kpi-label" type="secondary">{t('fiveStarCount')}</Text>
              <span className="gg-kpi-icon" style={{ color: 'var(--gg-tone-soft-fg)' }} aria-hidden="true"><StarOutlined /></span>
            </div>
            <div className="kpi-card-value tabular-nums">{fiveStarCount}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {summary?.fiftyFiftyWinRate !== undefined ? `50/50 win rate: ${Math.round(summary.fiftyFiftyWinRate)}%` : '5★ rate telemetry'}
            </Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            className="gg-kpi-card"
            style={{ height: '100%', ['--gg-kpi-accent' as string]: 'var(--gg-chart-proj)' }}
            styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}
          >
            <div className="gg-kpi-top">
              <Text className="kpi-label" type="secondary">{t('avgFiveStarPity')}</Text>
              <span className="gg-kpi-icon" style={{ color: 'var(--gg-chart-proj)' }} aria-hidden="true"><AimOutlined /></span>
            </div>
            <div className="kpi-card-value tabular-nums">{avgPity}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>Soft pity @ {gameMeta.softPityStart} / {gameMeta.hardPity}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            className="gg-kpi-card"
            style={{ height: '100%', ['--gg-kpi-accent' as string]: 'var(--gg-tone-early-fg)' }}
            styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}
          >
            <div className="gg-kpi-top">
              <Text className="kpi-label" type="secondary">Available Pulls</Text>
              <span className="gg-kpi-icon" style={{ color: 'var(--gg-tone-early-fg)' }} aria-hidden="true"><WalletOutlined /></span>
            </div>
            <div className="kpi-card-value tabular-nums">{availablePulls}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {(ledger?.premiumCurrency ?? 0).toLocaleString()} {gameMeta.currencyName} + {ledger?.pullTickets ?? 0} {gameMeta.ticketName}
              </Text>
              <Link href="/planner#ledger" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                Update Balance
              </Link>
            </div>
          </Card>
        </Col>
      </Row>

      {/* 3 Pity Banner Cards */}
      <Card
        title={t('pityTrackerTitle')}
        extra={
          <Space size={12}>
            <Button size="small" onClick={() => router.push('/history?add=1')}>
              Log Pull
            </Button>
            <Link href="/banners">{t('navBanners')} <ArrowRightOutlined /></Link>
          </Space>
        }
      >
        <Row gutter={[16, 16]}>
          {(['featured_character', 'featured_weapon', 'standard'] as const).map((bType) => {
            const state = pityList.find((p) => p.bannerType === bType);
            const current = state?.currentPity ?? 0;
            const hard = state?.hardPity ?? (bType === 'featured_weapon' ? gameMeta.weaponHardPity : gameMeta.hardPity);
            const softStart =
              state?.softPityStart ??
              (bType === 'featured_weapon' ? gameMeta.weaponSoftPityStart : gameMeta.softPityStart);
            const pct = Math.min(100, Math.round((current / hard) * 100));
            const zone = getPityZone(current, softStart, hard);
            const barStroke =
              zone.tone === 'late'
                ? 'var(--gg-tone-late-fg)'
                : zone.tone === 'soft'
                  ? 'var(--gg-tone-soft-fg)'
                  : 'var(--gg-tone-early-fg)';
            const label =
              bType === 'featured_character'
                ? gameMeta.charBannerName
                : bType === 'featured_weapon'
                  ? gameMeta.weaponBannerName
                  : t('standardBanner');
            const statusTag = (() => {
              if (bType === 'standard') return <Tag>{t('permanentBanner')}</Tag>;
              if (bType === 'featured_weapon') {
                if (gameMeta.weaponMaxFails === 0) return <Tag color="green">100% Guaranteed</Tag>;
                if (state?.guaranteedNext) return <Tag color="green">{t('guaranteed')}</Tag>;
                return <Tag>{`${Math.round(gameMeta.weaponRateUpChance * 100)}% Rate-Up`}</Tag>;
              }
              return state?.guaranteedNext ? (
                <Tag color="green">{t('guaranteed')}</Tag>
              ) : (
                <Tag>{t('notGuaranteed')}</Tag>
              );
            })();
            return (
              <Col xs={24} md={8} key={bType}>
                <Card
                  size="small"
                  title={label}
                  extra={statusTag}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
                    <Title level={3} className="tabular-nums" style={{ margin: 0 }}>
                      {current} / {hard}
                    </Title>
                    <span className="gg-tone-pill" data-tone={zone.tone}>
                      {zone.label}
                    </span>
                  </div>
                  <Progress
                    percent={pct}
                    showInfo={false}
                    strokeColor={barStroke}
                    status={current >= softStart ? 'active' : 'normal'}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {Math.max(0, hard - current)} {t('pullsToHardPity')}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }} className="tabular-nums">
                      Soft @ {softStart}
                    </Text>
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      </Card>

      {/* 1 Game · 1 Live Character Banner */}
      <LiveBannerTracker variant="compact" />

      {/* Recent Pulls + Notifications / Game Rules */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Card
            title={t('recentPulls')}
            extra={<Link href="/history">{t('viewAllHistory')} <ArrowRightOutlined /></Link>}
          >
            {isMobile ? (
              pulls.length === 0 ? (
                <Empty description={`No pulls recorded in ${gameMeta.shortName} yet.`}>
                  <Space wrap>
                    <Button type="primary" icon={<UploadOutlined />} onClick={() => setImportModalOpen(true)}>
                      {t('importHistory').replace(/^\+\s*/, '')}
                    </Button>
                    <Button onClick={() => router.push('/history?add=1')}>Log Pull</Button>
                  </Space>
                </Empty>
              ) : (
                <Space orientation="vertical" size="small" style={{ width: '100%' }}>
                  {pulls.map((p) => (
                    <Card key={p.id} size="small">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div style={{ minWidth: 0 }}>
                          <Space size={6} align="center">
                            <UnitThumb unitName={p.itemName} gameKey={gameMeta.gameKey} bannerType={p.bannerType} size={22} />
                            <Text strong>{p.itemName}</Text>
                          </Space>
                          <div style={{ marginTop: 4 }}>
                            <Space size={4} wrap>
                              <Tag color={p.rarity === 5 ? 'gold' : p.rarity === 4 ? 'purple' : 'default'}>{p.rarity}★</Tag>
                              {p.isFeatured && <Tag color="blue">Featured</Tag>}
                              <Text type="secondary" style={{ fontSize: 12 }}>
                                {p.bannerType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                              </Text>
                            </Space>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <Text strong className="tabular-nums">#{p.pityAtPull}</Text>
                          {p.pulledAt && (
                            <div>
                              <Text type="secondary" style={{ fontSize: 11 }}>
                                {new Date(p.pulledAt).toLocaleDateString()}
                              </Text>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </Space>
              )
            ) : pulls.length === 0 ? (
              <Empty description={t('noData')}>
                <Button type="primary" icon={<UploadOutlined />} onClick={() => setImportModalOpen(true)}>
                  {t('importHistory').replace(/^\+\s*/, '')}
                </Button>
              </Empty>
            ) : (
              <Table
                dataSource={pulls}
                rowKey="id"
                pagination={false}
                size="small"
                scroll={{ x: 'max-content' }}
                columns={[
                  {
                    title: 'Item',
                    dataIndex: 'itemName',
                    key: 'itemName',
                    render: (name: string, rec: PullRecord) => (
                      <Space size={6}>
                        <UnitThumb unitName={name} gameKey={gameMeta.gameKey} bannerType={rec.bannerType} size={22} />
                        <Text strong>{name}</Text>
                        {rec.isFeatured && <Tag color="blue">Featured</Tag>}
                      </Space>
                    ),
                  },
                  {
                    title: 'Rarity',
                    dataIndex: 'rarity',
                    key: 'rarity',
                    render: (r: number) => <Tag color={r === 5 ? 'gold' : r === 4 ? 'purple' : 'default'}>{r}★</Tag>,
                  },
                  {
                    title: 'Banner',
                    dataIndex: 'bannerType',
                    key: 'bannerType',
                    render: (b: string) => b.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
                  },
                  {
                    title: 'Pity',
                    dataIndex: 'pityAtPull',
                    key: 'pityAtPull',
                    className: 'tabular-nums',
                    render: (v: number) => `#${v}`,
                  },
                  {
                    title: 'Source',
                    dataIndex: 'source',
                    key: 'source',
                    render: (s?: string) => <Tag>{s || 'manual'}</Tag>,
                  },
                ]}
              />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={9}>
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <Card
              title={`${t('notifications')} (${notifications.length})`}
              extra={<Link href="/notifications">View all</Link>}
            >
              {notifications.length === 0 ? (
                <Empty description="No alerts right now. Soft-pity and banner-ending reminders appear here." />
              ) : (
                <Space orientation="vertical" style={{ width: '100%' }}>
                  {notifications.map((n) => (
                    <div key={n.id} style={{ paddingBottom: 8, borderBottom: '1px solid var(--gg-border)' }}>
                      <Text strong>{n.title}</Text>
                      <br />
                      <Text type="secondary" style={{ fontSize: 12 }}>{n.message}</Text>
                    </div>
                  ))}
                </Space>
              )}
            </Card>

            <Card
              size="small"
              title={`${gameMeta.shortName} Rules & Quick Links`}
              extra={<Link href="/sync-logs">Sync Logs</Link>}
            >
              <Row gutter={[8, 8]} style={{ marginBottom: 12 }}>
                <Col span={12}>
                  <div className="gg-rule-tile">
                    <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Character Pity</Text>
                    <Text strong className="tabular-nums">Soft {gameMeta.softPityStart} / {gameMeta.hardPity}</Text>
                  </div>
                </Col>
                <Col span={12}>
                  <div className="gg-rule-tile">
                    <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Cost per Pull</Text>
                    <Text strong className="tabular-nums">{gameMeta.pullCost} {gameMeta.currencyName}</Text>
                  </div>
                </Col>
              </Row>
              <Space wrap>
                <Button size={isMobile ? 'middle' : 'small'} style={isMobile ? { minHeight: 44 } : undefined} icon={<CalculatorOutlined />} onClick={() => router.push('/planner')}>
                  Pull Planner
                </Button>
                <Button size={isMobile ? 'middle' : 'small'} style={isMobile ? { minHeight: 44 } : undefined} icon={<BarChartOutlined />} onClick={() => router.push('/stats')}>
                  Statistics
                </Button>
                <Button size={isMobile ? 'middle' : 'small'} style={isMobile ? { minHeight: 44 } : undefined} icon={<SyncOutlined />} onClick={() => router.push('/sync-logs')}>
                  Sync Audit
                </Button>
              </Space>
            </Card>
          </Space>
        </Col>
      </Row>
    </div>
  );
}
