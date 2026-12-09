'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { App, Card, Row, Col, Typography, Button, Space, Tabs, Input, Select, Tag, Alert, Spin } from 'antd';
import { UploadOutlined, DownloadOutlined } from '@ant-design/icons';
import { apiFetch } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';
import { GAME_CATALOG, GAME_LIST } from '@/lib/games';
import { GAME_CACHE_GUIDES, getSampleImport, parsePullImport } from '@/lib/pull-import';
import { PullCacheDropzone } from '@/components/PullCacheDropzone';
import { downloadAuthenticatedExport } from '@/components/ImportExportModals';
import { GameIcon } from '@/components/AssetPlaceholders';

const { Title, Text } = Typography;
const { TextArea } = Input;

export default function ImportExportPage() {
  const { message } = App.useApp();
  const { user, authLoading, activeProfile, activeGameKey, refreshProfiles, refreshNotifications, setAddGameModalOpen } = useApp();
  const { t } = useI18n();
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [payload, setPayload] = useState('');
  const [exportFormat, setExportFormat] = useState<'json' | 'csv'>('json');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const gameKey = activeProfile?.gameKey ?? activeGameKey ?? 'wuwa';
  const gameMeta = GAME_CATALOG[gameKey];

  useEffect(() => {
    setPayload('');
  }, [activeProfile?.id]);

  const handleImport = async () => {
    if (!activeProfile) {
      message.warning('Select or create a game profile first.');
      return;
    }
    if (!payload.trim()) {
      message.warning('Paste JSON or CSV data first.');
      return;
    }
    setLoading(true);
    try {
      const records = parsePullImport(format, payload);
      await apiFetch(`/api/v1/profiles/${activeProfile.id}/pulls/import`, {
        method: 'POST',
        body: JSON.stringify({ format, records }),
      });
      await Promise.all([refreshProfiles(), refreshNotifications()]);
      message.success(`Imported ${records.length} pull(s) into ${gameMeta.name}.`);
      setPayload('');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    if (!activeProfile) {
      message.warning('Select or create a game profile first.');
      return;
    }
    setExporting(true);
    try {
      await downloadAuthenticatedExport(activeProfile.id, exportFormat);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  if (authLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div>
        <Title level={1} className="page-title" style={{ margin: 0 }}>{t('navImportExport')}</Title>
        <Space size={8} align="center" style={{ marginTop: 4 }}>
          <GameIcon gameKey={gameKey} size={20} decorative />
          <Text type="secondary">
            Target profile: <strong>{activeProfile ? `${gameMeta.name} (${activeProfile.serverRegion} · UID ${activeProfile.uidLabel})` : 'None selected'}</strong>
          </Text>
        </Space>
      </div>

      {!user ? (
        <Alert
          type="info"
          showIcon
          title="Sign in to import or export pull history."
          action={
            <Space wrap>
              <Link href="/login"><Button size="small" type="primary">{t('signIn')}</Button></Link>
              <Link href="/register"><Button size="small">{t('createAccount')}</Button></Link>
            </Space>
          }
        />
      ) : !activeProfile ? (
        <Alert
          type="info"
          showIcon
          title="Add a game profile to import or export pull history."
          action={
            <Button size="small" type="primary" onClick={() => setAddGameModalOpen(true)}>
              Add Game Profile
            </Button>
          }
        />
      ) : null}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Space orientation="vertical" style={{ width: '100%' }} size={16}>
            <Card title="Auto-Import Game Cache (data_2 / Client.log)">
              <PullCacheDropzone />
            </Card>

            <Card
              title="Manual Import (JSON / CSV Fallback)"
              extra={
                <Button onClick={() => setPayload(getSampleImport(gameKey, format))}>
                  Load Sample {format.toUpperCase()}
                </Button>
              }
            >
              <Space orientation="vertical" style={{ width: '100%' }} size="middle">
                <Tabs
                  activeKey={format}
                  onChange={(k) => setFormat(k as 'json' | 'csv')}
                  items={[
                    { key: 'json', label: 'JSON' },
                    { key: 'csv', label: 'CSV' },
                  ]}
                />
                <TextArea
                  rows={8}
                  aria-label="Manual pull history payload"
                  value={payload}
                  onChange={(e) => setPayload(e.target.value)}
                  placeholder="Paste JSON array or CSV lines..."
                  style={{ fontFamily: 'var(--font-mono)' }}
                />
                <Button
                  type="primary"
                  icon={<UploadOutlined />}
                  loading={loading}
                  disabled={!activeProfile}
                  onClick={handleImport}
                >
                  Import to Active Profile
                </Button>
              </Space>
            </Card>
          </Space>
        </Col>

        <Col xs={24} lg={10}>
          <Space orientation="vertical" style={{ width: '100%' }} size={16}>
            <Card title="Export Pull History">
              <Space orientation="vertical" style={{ width: '100%' }} size="middle">
                <Text type="secondary">
                  Download your active profile&apos;s pull history as JSON or CSV.
                </Text>
                <div>
                  <label htmlFor="page-export-format" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                    Export Format
                  </label>
                  <Select
                    id="page-export-format"
                    aria-label="Export format"
                    value={exportFormat}
                    onChange={(v) => setExportFormat(v)}
                    style={{ width: '100%' }}
                    options={[
                      { value: 'json', label: 'JSON (.json)' },
                      { value: 'csv', label: 'CSV (.csv)' },
                    ]}
                  />
                </div>
                <Button
                  type="primary"
                  icon={<DownloadOutlined />}
                  loading={exporting}
                  disabled={!activeProfile}
                  onClick={handleExport}
                  block
                >
                  Download {exportFormat.toUpperCase()}
                </Button>
              </Space>
            </Card>

            <Card size="small" title="Supported Games & Cache Sources">
              <Space orientation="vertical" size={10} style={{ width: '100%' }}>
                {GAME_LIST.map((g) => {
                  const gGuide = GAME_CACHE_GUIDES[g.gameKey];
                  const isActive = activeProfile?.gameKey === g.gameKey;
                  return (
                    <div
                      key={g.gameKey}
                      className="gg-rule-tile"
                      style={isActive ? { borderColor: 'var(--gg-active-fg)' } : undefined}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <Space size={8}>
                          <GameIcon gameKey={g.gameKey} size={22} decorative />
                          <Text strong style={{ fontSize: 13 }}>{g.name}</Text>
                        </Space>
                        <Tag color={isActive ? 'blue' : 'default'}>{gGuide.fileName}</Tag>
                      </div>
                      <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 2 }}>
                        Menu: {gGuide.historyMenu}
                      </Text>
                    </div>
                  );
                })}
              </Space>
            </Card>
          </Space>
        </Col>
      </Row>
    </div>
  );
}
