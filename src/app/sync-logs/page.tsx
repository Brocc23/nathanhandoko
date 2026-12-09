'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Card, Table, Tag, Typography, Alert, Button, Space, Grid, Empty, Spin, Select, Input, Row, Col } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { apiFetch, type SyncEvent } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';

const { Title, Text } = Typography;

export default function SyncLogsPage() {
  const { user, authLoading } = useApp();
  const { t } = useI18n();
  const screens = Grid.useBreakpoint();
  const isMobile = Object.keys(screens).length > 0 && !screens.md;
  const [logs, setLogs] = useState<SyncEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'ok' | 'error'>('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    if (!user) {
      setLogs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ items: SyncEvent[]; total?: number } | SyncEvent[]>('/api/v1/sync-logs');
      setLogs(Array.isArray(data) ? data : data.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sync logs');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      void load();
    }
  }, [authLoading, load]);

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (statusFilter !== 'all' && log.status !== statusFilter) return false;
      if (q && !log.syncName.toLowerCase().includes(q) && !JSON.stringify(log.payloadMeta || {}).toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [logs, statusFilter, query]);

  if (authLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-stack">
        <Title level={1} className="page-title">{t('navSyncLogs')}</Title>
        <Card>
          <Empty description="Sign in to view your import, sync, and ledger activity logs.">
            <Space wrap>
              <Link href="/login"><Button type="primary">{t('signIn')}</Button></Link>
              <Link href="/register"><Button>{t('createAccount')}</Button></Link>
            </Space>
          </Empty>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        title="Sync Logs Error"
        description={error}
        action={<Button onClick={load}>{t('retry')}</Button>}
        showIcon
      />
    );
  }

  return (
    <div className="page-stack">
      <div className="gg-page-header">
        <div>
          <Title level={1} className="page-title">{t('navSyncLogs')}</Title>
          <Text type="secondary">Activity trail for pull imports, cache syncs, and workspace updates.</Text>
        </div>
        <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>
          Refresh
        </Button>
      </div>

      <Card>
        <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
          <Col xs={24} sm={14} md={10}>
            <Input
              allowClear
              aria-label="Filter sync logs"
              placeholder="Search action or metadata..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </Col>
          <Col xs={24} sm={10} md={6}>
            <Select
              aria-label="Filter by sync status"
              value={statusFilter}
              onChange={(v) => setStatusFilter(v)}
              style={{ width: '100%' }}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'ok', label: 'OK Only' },
                { value: 'error', label: 'Errors Only' },
              ]}
            />
          </Col>
        </Row>

        {isMobile ? (
          loading ? (
            <div style={{ textAlign: 'center', padding: 32 }}>
              <Spin />
            </div>
          ) : filteredLogs.length === 0 ? (
            <Empty description="No matching sync events." />
          ) : (
            <Space orientation="vertical" size="small" style={{ width: '100%' }}>
              {filteredLogs.map((log) => (
                <Card key={log.id} size="small">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <Text strong style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{log.syncName}</Text>
                    <Tag color={log.status === 'ok' ? 'green' : 'red'} style={{ marginInlineEnd: 0 }}>
                      {log.status}
                    </Tag>
                  </div>
                  <Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: log.payloadMeta ? 6 : 0 }}>
                    {new Date(log.createdAt).toLocaleString()}
                  </Text>
                  {log.payloadMeta && (
                    <Text code style={{ display: 'block', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {JSON.stringify(log.payloadMeta)}
                    </Text>
                  )}
                </Card>
              ))}
            </Space>
          )
        ) : (
          <Table
            dataSource={filteredLogs}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 15 }}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <Empty description="No matching sync events." /> }}
            columns={[
              { title: 'Sync', dataIndex: 'syncName', key: 'syncName' },
              {
                title: 'Status',
                dataIndex: 'status',
                key: 'status',
                render: (s: string) => <Tag color={s === 'ok' ? 'green' : 'red'}>{s}</Tag>,
              },
              {
                title: 'Payload',
                dataIndex: 'payloadMeta',
                key: 'payloadMeta',
                render: (v: unknown) =>
                  v ? (
                    <Text code style={{ maxWidth: 240, display: 'inline-block', overflowWrap: 'anywhere' }}>
                      {JSON.stringify(v)}
                    </Text>
                  ) : (
                    '-'
                  ),
              },
              {
                title: 'Time',
                dataIndex: 'createdAt',
                key: 'createdAt',
                render: (v: string) => new Date(v).toLocaleString(),
              },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
