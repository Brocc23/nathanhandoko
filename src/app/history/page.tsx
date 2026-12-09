'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  App,
  Card,
  Table,
  Input,
  Select,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  InputNumber,
  Switch,
  Alert,
  Popconfirm,
  Typography,
  Grid,
  Row,
  Col,
  Empty,
  Spin,
} from 'antd';
import { PlusOutlined, DeleteOutlined, UploadOutlined } from '@ant-design/icons';
import { apiFetch, type PullRecord } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { GAME_CATALOG, formatBannerType, getPityZone } from '@/lib/games';
import { GameIcon, UnitThumb } from '@/components/AssetPlaceholders';
import { getGameSampleMeta } from '@/lib/pull-import';
import { useI18n } from '@/lib/i18n';

const { Title, Text } = Typography;

export default function HistoryPage() {
  const { message } = App.useApp();
  const { user, authLoading, activeProfile, setAddGameModalOpen, setImportModalOpen } = useApp();
  const { t } = useI18n();
  const screens = Grid.useBreakpoint();
  const isMobile = Object.keys(screens).length > 0 && !screens.md;
  const [pulls, setPulls] = useState<PullRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<string>('all');
  const [bannerFilter, setBannerFilter] = useState<string>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const loadSeqRef = useRef(0);

  const gameMeta = GAME_CATALOG[activeProfile?.gameKey ?? 'wuwa'];
  const sampleMeta = getGameSampleMeta(activeProfile?.gameKey);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const activeProfileId = activeProfile?.id;
  useEffect(() => {
    setPulls([]);
    setRarityFilter('all');
    setBannerFilter('all');
    setSearch('');
    setDebouncedSearch('');
    form.resetFields();
    const shouldOpenAdd =
      typeof window !== 'undefined' &&
      Boolean(activeProfileId) &&
      new URLSearchParams(window.location.search).get('add') === '1';
    setAddOpen(shouldOpenAdd);
  }, [activeProfileId, form]);

  const load = useCallback(async () => {
    const reqId = ++loadSeqRef.current;
    if (!activeProfile) {
      setPulls([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '500' });
      if (rarityFilter !== 'all') params.set('rarity', rarityFilter);
      if (bannerFilter !== 'all') params.set('bannerType', bannerFilter);
      if (debouncedSearch.trim()) params.set('q', debouncedSearch.trim());
      const res = await apiFetch<{ items: PullRecord[]; total?: number }>(`/api/v1/profiles/${activeProfile.id}/pulls?${params}`);
      if (reqId !== loadSeqRef.current) return;
      const items = res.items || [];
      setPulls(items);
      setTotal(res.total ?? items.length);
    } catch (err) {
      if (reqId !== loadSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load pull history');
    } finally {
      if (reqId === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [activeProfile, rarityFilter, bannerFilter, debouncedSearch]);

  useEffect(() => {
    if (!authLoading) {
      void load();
    }
  }, [authLoading, load]);

  const handleAdd = async (values: {
    bannerType: string;
    itemName: string;
    rarity: number;
    isFeatured?: boolean;
    pityAtPull: number;
  }) => {
    if (!activeProfile) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/v1/profiles/${activeProfile.id}/pulls`, {
        method: 'POST',
        body: JSON.stringify({
          ...values,
          isFeatured: Boolean(values.isFeatured),
          source: 'manual',
        }),
      });
      message.success(`Pull recorded in ${gameMeta.name}.`);
      setAddOpen(false);
      form.resetFields();
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to add pull');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (pullId: string) => {
    if (!activeProfile) return;
    try {
      await apiFetch(`/api/v1/profiles/${activeProfile.id}/pulls/${pullId}`, { method: 'DELETE' });
      message.success('Pull deleted and pity recalculated.');
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to delete pull');
    }
  };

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
        <Title level={1} className="page-title">{t('navHistory')}</Title>
        <Card>
          <Empty description="Sign in to view, filter, and record your pull history.">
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
        <Title level={1} className="page-title">{t('navHistory')}</Title>
        <Card>
          <Empty description="Add a game profile before logging or importing pulls.">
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
        title="Error"
        description={error}
        action={<Button size="small" onClick={load}>{t('retry')}</Button>}
        showIcon
      />
    );
  }

  const fiveStarHits = pulls.filter((p) => p.rarity === 5).length;
  const fourStarHits = pulls.filter((p) => p.rarity === 4).length;
  const featuredHits = pulls.filter((p) => p.isFeatured).length;

  return (
    <div className="page-stack">
      <div className="gg-page-header">
        <div>
          <Title level={1} className="page-title" style={{ margin: 0 }}>{t('navHistory')}</Title>
          <Space size={8} align="center" style={{ marginTop: 4 }}>
            <GameIcon gameKey={gameMeta.gameKey} size={20} decorative />
            <Text type="secondary">
              {gameMeta.name} · {activeProfile.serverRegion} · UID {activeProfile.uidLabel}
            </Text>
          </Space>
        </div>
        <Space wrap>
          <Button icon={<UploadOutlined />} onClick={() => setImportModalOpen(true)}>
            Import
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
            Add Manual Pull
          </Button>
        </Space>
      </div>

      {!isMobile && (
        <Row gutter={[12, 12]}>
          <Col span={6}>
            <div className="gg-rule-tile">
              <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Matching Pulls</Text>
              <Text strong className="tabular-nums" style={{ fontSize: 18 }}>{total}</Text>
            </div>
          </Col>
          <Col span={6}>
            <div className="gg-rule-tile">
              <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>5★ Hits</Text>
              <Text strong className="tabular-nums" style={{ fontSize: 18 }}>{fiveStarHits}</Text>
            </div>
          </Col>
          <Col span={6}>
            <div className="gg-rule-tile">
              <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>4★ Hits</Text>
              <Text strong className="tabular-nums" style={{ fontSize: 18 }}>{fourStarHits}</Text>
            </div>
          </Col>
          <Col span={6}>
            <div className="gg-rule-tile">
              <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Featured Units</Text>
              <Text strong className="tabular-nums" style={{ fontSize: 18 }}>{featuredHits}</Text>
            </div>
          </Col>
        </Row>
      )}

      <Card>
        <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
          <Col xs={24} sm={12} md={8}>
            <Input.Search
              aria-label="Search pulls"
              placeholder="Search item..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onSearch={(val) => {
                setDebouncedSearch(val);
                void load();
              }}
              style={{ width: '100%' }}
              allowClear
            />
          </Col>
          <Col xs={24} sm={6} md={6}>
            <Select
              aria-label="Filter by rarity"
              value={rarityFilter}
              onChange={setRarityFilter}
              style={{ width: '100%' }}
              options={[
                { value: 'all', label: 'All Rarities' },
                { value: '5', label: '5★ Only' },
                { value: '4', label: '4★ Only' },
                { value: '3', label: '3★ Only' },
              ]}
            />
          </Col>
          <Col xs={24} sm={6} md={6}>
            <Select
              aria-label="Filter by banner type"
              value={bannerFilter}
              onChange={setBannerFilter}
              style={{ width: '100%' }}
              options={[
                { value: 'all', label: 'All Banners' },
                { value: 'featured_character', label: gameMeta.charBannerName },
                { value: 'featured_weapon', label: gameMeta.weaponBannerName },
                { value: 'standard', label: 'Standard' },
              ]}
            />
          </Col>
        </Row>

        {isMobile ? (
          loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
              <Spin />
            </div>
          ) : pulls.length === 0 ? (
            <Empty description="No pulls match your current filters.">
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
                Add Manual Pull
              </Button>
            </Empty>
          ) : (
            <Space orientation="vertical" size="small" style={{ width: '100%' }}>
              {pulls.map((record) => (
                <Card key={record.id} size="small">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <Space size={6} align="center">
                        <UnitThumb unitName={record.itemName} gameKey={gameMeta.gameKey} bannerType={record.bannerType} size={24} />
                        <Text strong>{record.itemName}</Text>
                      </Space>
                      <div style={{ marginTop: 4 }}>
                        <Space size={4} wrap>
                          <Tag color={record.rarity === 5 ? 'gold' : record.rarity === 4 ? 'purple' : 'default'}>{record.rarity}★</Tag>
                          {record.isFeatured && <Tag color="blue">Featured</Tag>}
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {formatBannerType(record.bannerType, gameMeta.gameKey)}
                          </Text>
                        </Space>
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <Text type="secondary" className="tabular-nums" style={{ fontSize: 12 }}>
                          Pity #{record.pityAtPull}
                          {record.pulledAt ? ` · ${new Date(record.pulledAt).toLocaleDateString()}` : ''}
                        </Text>
                      </div>
                    </div>
                    <Popconfirm title="Delete this pull?" onConfirm={() => handleDelete(record.id)}>
                      <Button danger icon={<DeleteOutlined />} aria-label={`Delete ${record.itemName}`} style={{ minWidth: 44, minHeight: 44, flexShrink: 0 }} />
                    </Popconfirm>
                  </div>
                </Card>
              ))}
            </Space>
          )
        ) : (
          <Table
            dataSource={pulls}
            rowKey="id"
            size="small"
            loading={loading}
            pagination={{ pageSize: 15 }}
            locale={{
              emptyText: (
                <Empty description="No pulls match your current filters.">
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
                    Add Manual Pull
                  </Button>
                </Empty>
              ),
            }}
            columns={[
              {
                title: 'Item',
                dataIndex: 'itemName',
                key: 'itemName',
                render: (name: string, rec: PullRecord) => (
                  <Space size={6}>
                    <UnitThumb unitName={name} gameKey={gameMeta.gameKey} bannerType={rec.bannerType} size={24} />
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
                render: (b: string) => formatBannerType(b, gameMeta.gameKey),
              },
              {
                title: 'Pity',
                dataIndex: 'pityAtPull',
                key: 'pityAtPull',
                className: 'tabular-nums',
                render: (v: number, rec: PullRecord) => {
                  if (rec.rarity === 5) {
                    const hard = rec.bannerType === 'featured_weapon' ? gameMeta.weaponHardPity : gameMeta.hardPity;
                    const soft = rec.bannerType === 'featured_weapon' ? gameMeta.weaponSoftPityStart : gameMeta.softPityStart;
                    const zone = getPityZone(v, soft, hard);
                    return (
                      <span className="gg-tone-pill" data-tone={zone.tone}>
                        #{v}
                      </span>
                    );
                  }
                  return `#${v}`;
                },
              },
              {
                title: 'Source',
                dataIndex: 'source',
                key: 'source',
                render: (s?: string) => <Tag>{s || 'manual'}</Tag>,
              },
              {
                title: 'Recorded',
                dataIndex: 'pulledAt',
                key: 'pulledAt',
                render: (v?: string) => (v ? new Date(v).toLocaleDateString() : '-'),
              },
              {
                title: 'Action',
                key: 'action',
                render: (_, record) => (
                  <Popconfirm title="Delete this pull?" onConfirm={() => handleDelete(record.id)}>
                    <Button danger icon={<DeleteOutlined />} aria-label={`Delete ${record.itemName}`} style={{ minWidth: 44, minHeight: 44 }} />
                  </Popconfirm>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Modal
        title={`Add Manual Pull (${gameMeta.shortName})`}
        open={addOpen}
        onCancel={() => setAddOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={submitting}
      >
        <div
          onKeyDownCapture={(e) => {
            if (
              e.key === 'Enter' &&
              (e.target as HTMLElement)?.closest('.ant-select, [role="combobox"]')
            ) {
              e.preventDefault();
            }
          }}
        >
          <Form
            form={form}
            layout="vertical"
            onFinish={handleAdd}
            initialValues={{ bannerType: 'featured_character', rarity: 5, pityAtPull: 1, isFeatured: true }}
          >
            <Form.Item label="Item Name" name="itemName" rules={[{ required: true }]}>
              <Input placeholder={`e.g. ${sampleMeta.fiveStarItem}`} />
            </Form.Item>
            <Form.Item label="Banner Type" name="bannerType" rules={[{ required: true }]}>
              <Select
                onInputKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
                options={[
                  { value: 'featured_character', label: gameMeta.charBannerName },
                  { value: 'featured_weapon', label: gameMeta.weaponBannerName },
                  { value: 'standard', label: 'Standard' },
                ]}
              />
            </Form.Item>
            <Form.Item label="Rarity" name="rarity" rules={[{ required: true }]}>
              <Select
                onInputKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
                options={[{ value: 5, label: '5★' }, { value: 4, label: '4★' }, { value: 3, label: '3★' }]}
              />
            </Form.Item>
            <Form.Item label="Pity at Pull" name="pityAtPull" rules={[{ required: true }]}>
              <InputNumber min={1} max={gameMeta.hardPity} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Featured Unit" name="isFeatured" valuePropName="checked">
              <Switch aria-label="Featured Unit" />
            </Form.Item>
          </Form>
        </div>
      </Modal>
    </div>
  );
}
