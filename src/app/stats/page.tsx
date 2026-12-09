'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Card, Row, Col, Typography, Progress, Spin, Alert, Button, Empty, Tag, Table, Space, theme } from 'antd';
import { BarChartOutlined, StarOutlined, AimOutlined, TrophyOutlined, UploadOutlined } from '@ant-design/icons';
import { apiFetch, type PullRecord } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { GAME_CATALOG, formatBannerType, getPityZone } from '@/lib/games';
import { GameIcon, UnitThumb } from '@/components/AssetPlaceholders';
import { useI18n } from '@/lib/i18n';

const { Title, Text } = Typography;

export default function StatsPage() {
  const { token } = theme.useToken();
  const { user, authLoading, activeProfile, themeMode, setAddGameModalOpen } = useApp();
  const { t } = useI18n();
  const [pulls, setPulls] = useState<PullRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const gameMeta = GAME_CATALOG[activeProfile?.gameKey ?? 'wuwa'];

  const load = useCallback(async () => {
    const reqId = ++requestSeqRef.current;
    setPulls([]);
    if (!activeProfile) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: PullRecord[] }>(`/api/v1/profiles/${activeProfile.id}/pulls?limit=5000`);
      if (reqId !== requestSeqRef.current) return;
      setPulls(res.items || []);
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load statistics');
    } finally {
      if (reqId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [activeProfile]);

  useEffect(() => {
    if (!authLoading) {
      void load();
    }
  }, [authLoading, load]);

  if (authLoading || loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-stack">
        <Title level={1} className="page-title">{t('navStats')}</Title>
        <Card>
          <Empty description="Sign in to view pity statistics and 50/50 telemetry.">
            <Space wrap>
              <Link href="/login"><Button type="primary">{t('signIn')}</Button></Link>
              <Link href="/register"><Button>{t('createAccount')}</Button></Link>
            </Space>
          </Empty>
        </Card>
      </div>
    );
  }

  if (!activeProfile) {
    return (
      <div className="page-stack">
        <Title level={1} className="page-title">{t('navStats')}</Title>
        <Card>
          <Empty description="Add a game profile to track pull statistics.">
            <Button type="primary" onClick={() => setAddGameModalOpen(true)}>Add Game Profile</Button>
          </Empty>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        title="Statistics Error"
        description={error}
        action={<Button size="small" onClick={load}>{t('retry')}</Button>}
        showIcon
      />
    );
  }

  if (pulls.length === 0) {
    return (
      <div className="page-stack">
        <div className="gg-page-header">
          <div>
            <Title level={1} className="page-title" style={{ margin: 0 }}>{t('navStats')}</Title>
            <Text type="secondary">
              {gameMeta.name} · {activeProfile.serverRegion} · UID {activeProfile.uidLabel}
            </Text>
          </div>
        </div>
        <Card>
          <Empty description={`No pull history found in ${gameMeta.name} yet.`}>
            <Space wrap>
              <Link href="/import-export">
                <Button type="primary" icon={<UploadOutlined />}>{t('importHistory').replace(/^\+\s*/, '')}</Button>
              </Link>
              <Link href="/history?add=1">
                <Button>Log Manual Pull</Button>
              </Link>
            </Space>
          </Empty>
        </Card>
      </div>
    );
  }

  const total = pulls.length;
  const fiveStars = pulls.filter((p) => p.rarity === 5);
  const fourStars = pulls.filter((p) => p.rarity === 4);
  const threeStars = pulls.filter((p) => p.rarity === 3);

  const fiveStarRate = ((fiveStars.length / total) * 100).toFixed(2);
  const avgPity = fiveStars.length
    ? (fiveStars.reduce((sum, p) => sum + p.pityAtPull, 0) / fiveStars.length).toFixed(1)
    : '0.0';

  // Walk featured_character 5★ chronologically; guaranteed pulls after a loss are not 50/50 attempts.
  const featuredCharChrono = [...fiveStars]
    .filter((p) => p.bannerType === 'featured_character')
    .sort((a, b) => new Date(a.pulledAt || 0).getTime() - new Date(b.pulledAt || 0).getTime());

  let fiftyFiftyAttempts = 0;
  let fiftyFiftyWins = 0;
  let isGuaranteed = false;
  for (const p of featuredCharChrono) {
    if (isGuaranteed) {
      isGuaranteed = false;
      continue;
    }
    fiftyFiftyAttempts++;
    if (p.isFeatured) {
      fiftyFiftyWins++;
    } else {
      isGuaranteed = true;
    }
  }
  const winRate = fiftyFiftyAttempts ? Math.round((fiftyFiftyWins / fiftyFiftyAttempts) * 100) : 0;

  const threeStarColor = themeMode === 'dark' ? '#94A3B8' : '#64748B';

  const bannerRows = (['featured_character', 'featured_weapon', 'standard'] as const).map((bType) => {
    const subset = pulls.filter((p) => p.bannerType === bType);
    const s5 = subset.filter((p) => p.rarity === 5);
    const s4 = subset.filter((p) => p.rarity === 4);
    const bAvg = s5.length ? (s5.reduce((sum, p) => sum + p.pityAtPull, 0) / s5.length).toFixed(1) : '-';
    return {
      bannerType: bType,
      label: formatBannerType(bType, gameMeta.gameKey),
      total: subset.length,
      fiveStars: s5.length,
      fourStars: s4.length,
      avgPity: bAvg,
    };
  });

  return (
    <div className="page-stack">
      <div className="gg-page-header">
        <div>
          <Title level={1} className="page-title" style={{ margin: 0 }}>{t('navStats')}</Title>
          <Space size={8} align="center" style={{ marginTop: 4 }}>
            <GameIcon gameKey={gameMeta.gameKey} size={20} decorative />
            <Text type="secondary">
              {gameMeta.name} · {activeProfile.serverRegion} · UID {activeProfile.uidLabel} · Hard pity {gameMeta.hardPity}
            </Text>
          </Space>
        </div>
        <Link href="/history">
          <Button>{t('navHistory')}</Button>
        </Link>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card
            className="gg-kpi-card"
            style={{ height: '100%', ['--gg-kpi-accent' as string]: 'var(--gg-active-fg)' }}
            styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}
          >
            <div className="gg-kpi-top">
              <Text className="kpi-label" type="secondary">{t('totalPulls')}</Text>
              <span className="gg-kpi-icon" aria-hidden="true"><BarChartOutlined /></span>
            </div>
            <div className="kpi-card-value tabular-nums">{total}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {fiveStars.length} 5★ · {fourStars.length} 4★ · {threeStars.length} 3★
            </Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            className="gg-kpi-card"
            style={{ height: '100%', ['--gg-kpi-accent' as string]: 'var(--gg-tone-soft-fg)' }}
            styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}
          >
            <div className="gg-kpi-top">
              <Text className="kpi-label" type="secondary">5★ Rate</Text>
              <span className="gg-kpi-icon" style={{ color: 'var(--gg-tone-soft-fg)' }} aria-hidden="true"><StarOutlined /></span>
            </div>
            <div className="kpi-card-value tabular-nums">{fiveStarRate}%</div>
            <Text type="secondary" style={{ fontSize: 12 }}>{fiveStars.length} five-star pulls</Text>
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
            <Text type="secondary" style={{ fontSize: 12 }}>Soft pity @ {gameMeta.softPityStart}</Text>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            className="gg-kpi-card"
            style={{ height: '100%', ['--gg-kpi-accent' as string]: 'var(--gg-tone-early-fg)' }}
            styles={{ body: { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } }}
          >
            <div className="gg-kpi-top">
              <Text className="kpi-label" type="secondary">{t('winRate5050')}</Text>
              <span className="gg-kpi-icon" style={{ color: 'var(--gg-tone-early-fg)' }} aria-hidden="true"><TrophyOutlined /></span>
            </div>
            <div className="kpi-card-value tabular-nums">{winRate}%</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {fiftyFiftyAttempts > 0 ? `${fiftyFiftyWins} / ${fiftyFiftyAttempts} 50/50s won` : 'No 50/50 attempts yet'}
            </Text>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card
            title={`5★ Pity History (${fiveStars.length})`}
            extra={<Text type="secondary" style={{ fontSize: 12 }}>Early &lt; {gameMeta.softPityStart}</Text>}
          >
            {fiveStars.length === 0 ? (
              <Empty description="No 5★ pulls recorded yet" />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 400, overflowY: 'auto', paddingRight: 4 }}>
                {fiveStars.slice(0, 20).map((p) => {
                  const hard = p.bannerType === 'featured_weapon' ? gameMeta.weaponHardPity : gameMeta.hardPity;
                  const soft = p.bannerType === 'featured_weapon' ? gameMeta.weaponSoftPityStart : gameMeta.softPityStart;
                  const pct = Math.min(100, Math.round((p.pityAtPull / hard) * 100));
                  const zone = getPityZone(p.pityAtPull, soft, hard);
                  const strokeColor =
                    zone.tone === 'late'
                      ? 'var(--gg-tone-late-fg)'
                      : zone.tone === 'soft'
                        ? 'var(--gg-tone-soft-fg)'
                        : 'var(--gg-tone-early-fg)';
                  return (
                    <div key={p.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 8 }}>
                        <Space size={6} wrap>
                          <UnitThumb unitName={p.itemName} gameKey={gameMeta.gameKey} bannerType={p.bannerType} size={22} />
                          <Text strong>{p.itemName}</Text>
                          <Tag color="blue">{formatBannerType(p.bannerType, gameMeta.gameKey)}</Tag>
                          {p.isFeatured && <Tag color="green">Featured</Tag>}
                        </Space>
                        <span className="gg-tone-pill" data-tone={zone.tone}>
                          #{p.pityAtPull}
                        </span>
                      </div>
                      <Progress percent={pct} showInfo={false} strokeColor={strokeColor} size="small" />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <Card title="Rarity Breakdown">
              <div
                style={{
                  display: 'flex',
                  height: 12,
                  borderRadius: 6,
                  overflow: 'hidden',
                  marginBottom: 16,
                  background: 'var(--gg-surface-muted)',
                }}
                aria-label="Rarity share distribution"
              >
                {fiveStars.length > 0 && (
                  <div style={{ width: `${(fiveStars.length / total) * 100}%`, background: token.colorWarning }} />
                )}
                {fourStars.length > 0 && (
                  <div style={{ width: `${(fourStars.length / total) * 100}%`, background: token.colorPrimary }} />
                )}
                {threeStars.length > 0 && (
                  <div style={{ width: `${(threeStars.length / total) * 100}%`, background: threeStarColor }} />
                )}
              </div>
              <Space orientation="vertical" size={10} style={{ width: '100%' }}>
                <div>
                  <Text strong>5★ ({fiveStars.length})</Text>
                  <Progress percent={Math.round((fiveStars.length / total) * 100)} status="normal" format={(p) => `${p ?? 0}%`} strokeColor={token.colorWarning} />
                </div>
                <div>
                  <Text strong>4★ ({fourStars.length})</Text>
                  <Progress percent={Math.round((fourStars.length / total) * 100)} status="normal" format={(p) => `${p ?? 0}%`} strokeColor={token.colorPrimary} />
                </div>
                <div>
                  <Text strong>3★ ({threeStars.length})</Text>
                  <Progress percent={Math.round((threeStars.length / total) * 100)} status="normal" format={(p) => `${p ?? 0}%`} strokeColor={threeStarColor} />
                </div>
              </Space>
            </Card>

            <Card title="Per-Banner Summary">
              <Table
                size="small"
                pagination={false}
                scroll={{ x: 'max-content' }}
                dataSource={bannerRows}
                rowKey="bannerType"
                columns={[
                  { title: 'Banner', dataIndex: 'label', key: 'label' },
                  { title: 'Pulls', dataIndex: 'total', key: 'total', className: 'tabular-nums' },
                  { title: '5★', dataIndex: 'fiveStars', key: 'fiveStars', className: 'tabular-nums' },
                  { title: '4★', dataIndex: 'fourStars', key: 'fourStars', className: 'tabular-nums' },
                  { title: 'Avg Pity', dataIndex: 'avgPity', key: 'avgPity', className: 'tabular-nums' },
                ]}
              />
            </Card>
          </Space>
        </Col>
      </Row>
    </div>
  );
}
