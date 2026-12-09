'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  App,
  Card,
  Row,
  Col,
  Typography,
  Button,
  Avatar,
  Tag,
  Switch,
  Space,
  Spin,
  Modal,
  Input,
  Select,
  Popconfirm,
  Empty,
  theme,
} from 'antd';
import { UserOutlined, EditOutlined, SettingOutlined, PlusOutlined } from '@ant-design/icons';
import { apiFetch, type GameProfile } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';
import { GAME_CATALOG } from '@/lib/games';
import { GameIcon } from '@/components/AssetPlaceholders';

const { Title, Text } = Typography;

export default function ProfilePage() {
  const { message } = App.useApp();
  const router = useRouter();
  const { token } = theme.useToken();
  const {
    user,
    authLoading,
    profiles,
    activeProfile,
    setActiveProfileId,
    refreshAuth,
    refreshProfiles,
    setAddGameModalOpen,
  } = useApp();
  const { t } = useI18n();
  const [updating, setUpdating] = useState(false);
  const [editingProfile, setEditingProfile] = useState<GameProfile | null>(null);
  const [editRegion, setEditRegion] = useState('Asia');
  const [editUid, setEditUid] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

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
        <Card>
          <Space orientation="vertical" size="middle">
            <Title level={1} className="page-title">Not signed in</Title>
            <Button type="primary" onClick={() => router.push('/login')}>
              {t('signIn')}
            </Button>
          </Space>
        </Card>
      </div>
    );
  }

  const togglePref = async (field: 'reducedMotion' | 'compactMode', value: boolean) => {
    setUpdating(true);
    try {
      await apiFetch('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify({ [field]: value }),
      });
      await refreshAuth();
      message.success('Preference updated.');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteProfile = async (id: string) => {
    try {
      await apiFetch(`/api/v1/profiles/${id}`, { method: 'DELETE' });
      await refreshProfiles();
      message.success('Game profile deleted.');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to delete game profile');
    }
  };

  const openEditProfile = (p: GameProfile) => {
    setEditingProfile(p);
    setEditRegion(p.serverRegion);
    setEditUid(p.uidLabel);
  };

  const handleSaveEditProfile = async () => {
    if (!editingProfile) return;
    if (!editUid.trim()) {
      message.warning('UID label cannot be empty.');
      return;
    }
    setSavingProfile(true);
    try {
      await apiFetch(`/api/v1/profiles/${editingProfile.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ serverRegion: editRegion, uidLabel: editUid.trim() }),
      });
      await refreshProfiles(editingProfile.id);
      message.success('Game profile updated.');
      setEditingProfile(null);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to update game profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const accountRows = [
    { label: 'Display Name', value: user.displayName },
    { label: 'Email', value: user.email },
    { label: 'Default Region', value: user.defaultRegion || 'Asia' },
    { label: 'Birthdate', value: user.birthdate || 'Not set' },
    { label: 'Bio', value: user.bio || 'No bio added' },
  ];

  const editRegions = editingProfile
    ? GAME_CATALOG[editingProfile.gameKey]?.regions || ['Asia', 'SEA', 'America', 'Europe']
    : [];

  return (
    <div className="page-stack">
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <Space size="middle">
            <Avatar size={64} icon={<UserOutlined />} />
            <div>
              <Space align="center" wrap>
                <Title level={1} className="page-title">{user.displayName}</Title>
                <Tag color="blue">{user.role}</Tag>
              </Space>
              <div style={{ marginTop: 2 }}>
                <Text type="secondary">{user.email}</Text>
              </div>
              {user.bio && (
                <div style={{ marginTop: 4 }}>
                  <Text>{user.bio}</Text>
                </div>
              )}
            </div>
          </Space>
          <Space>
            <Button type="primary" icon={<EditOutlined />} onClick={() => router.push('/profile/edit')}>
              Edit Profile
            </Button>
            <Button
              icon={<SettingOutlined />}
              aria-label={t('settings')}
              onClick={() => router.push('/settings')}
            >
              {t('settings')}
            </Button>
          </Space>
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}>
          <Card size="small">
            <div className="kpi-label">Linked Games</div>
            <div className="kpi-card-value tabular-nums">{profiles.length}</div>
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small">
            <div className="kpi-label">Default Region</div>
            <div className="kpi-card-value">{user.defaultRegion}</div>
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small">
            <div className="kpi-label">Backup Schedule</div>
            <div className="kpi-card-value" style={{ textTransform: 'capitalize' }}>{user.backupFrequency}</div>
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card size="small">
            <div className="kpi-label">Language</div>
            <div className="kpi-card-value">{user.language.toUpperCase()}</div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <Card
              title="Account Details"
              extra={<Button type="link" onClick={() => router.push('/profile/edit')}>Edit Details</Button>}
            >
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {accountRows.map((row, idx) => (
                  <div
                    key={row.label}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 16,
                      padding: '12px 0',
                      borderBottom: idx < accountRows.length - 1 ? '1px solid var(--gg-border)' : 'none',
                    }}
                  >
                    <Text type="secondary" style={{ minWidth: 110 }}>{row.label}</Text>
                    <Text strong style={{ textAlign: 'right', wordBreak: 'break-word' }}>{row.value}</Text>
                  </div>
                ))}
              </div>
            </Card>

            <Card
              title="Linked Game Accounts"
              extra={
                <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setAddGameModalOpen(true)}>
                  Add Game
                </Button>
              }
            >
              {profiles.length === 0 ? (
                <Empty description="No linked game accounts yet.">
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddGameModalOpen(true)}>
                    Add Your First Game
                  </Button>
                </Empty>
              ) : (
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                  {profiles.map((p) => {
                    const isActive = activeProfile?.id === p.id;
                    const gameName = GAME_CATALOG[p.gameKey]?.name || p.gameKey;
                    return (
                      <div
                        key={p.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 12,
                          padding: 12,
                          borderRadius: token.borderRadiusLG,
                          border: `1px solid ${isActive ? token.colorPrimary : 'var(--gg-border)'}`,
                          background: 'var(--gg-surface-muted)',
                        }}
                      >
                        <Space size={10} align="center">
                          <GameIcon gameKey={p.gameKey} size={28} decorative />
                          <div>
                            <Text strong>{gameName}</Text>
                            <div>
                              <Text type="secondary" style={{ fontSize: 12 }}>
                                {p.serverRegion} · UID {p.uidLabel}
                              </Text>
                            </div>
                          </div>
                        </Space>
                        <Space wrap>
                          <Button
                            type={isActive ? 'primary' : 'default'}
                            onClick={() => setActiveProfileId(p.id)}
                          >
                            {isActive ? 'Active' : 'Switch'}
                          </Button>
                          <Button onClick={() => openEditProfile(p)}>Edit</Button>
                          <Popconfirm
                            title={`Delete ${gameName} (${p.uidLabel}) profile?`}
                            onConfirm={() => handleDeleteProfile(p.id)}
                            okText="Delete"
                            okButtonProps={{ danger: true }}
                          >
                            <Button danger>Delete</Button>
                          </Popconfirm>
                        </Space>
                      </div>
                    );
                  })}
                </Space>
              )}
            </Card>
          </Space>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title="Display & Accessibility"
            extra={
              <Button type="link" onClick={() => router.push('/settings')}>
                All Settings
              </Button>
            }
          >
            <Space orientation="vertical" size={16} style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <Text strong>Reduced Motion</Text>
                  <div>
                    <Text type="secondary" style={{ fontSize: 12 }}>Minimize animations across the workspace</Text>
                  </div>
                </div>
                <Switch
                  aria-label="Reduced Motion"
                  checked={user.reducedMotion}
                  loading={updating}
                  onChange={(v) => togglePref('reducedMotion', v)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <Text strong>Compact Mode</Text>
                  <div>
                    <Text type="secondary" style={{ fontSize: 12 }}>Use tighter table and card spacing</Text>
                  </div>
                </div>
                <Switch
                  aria-label="Compact Mode"
                  checked={user.compactMode}
                  loading={updating}
                  onChange={(v) => togglePref('compactMode', v)}
                />
              </div>
            </Space>
          </Card>
        </Col>
      </Row>

      <Modal
        title={`Edit ${editingProfile ? GAME_CATALOG[editingProfile.gameKey]?.name || editingProfile.gameKey : 'Game'} Profile`}
        open={Boolean(editingProfile)}
        onCancel={() => setEditingProfile(null)}
        onOk={handleSaveEditProfile}
        confirmLoading={savingProfile}
        okText="Save Changes"
      >
        <Space orientation="vertical" style={{ width: '100%' }} size="middle">
          <div>
            <label htmlFor="edit-profile-region" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
              Server Region
            </label>
            <Select
              id="edit-profile-region"
              aria-label="Server Region"
              value={editRegion}
              onChange={setEditRegion}
              style={{ width: '100%' }}
              options={editRegions.map((r) => ({ value: r, label: r }))}
            />
          </div>
          <div>
            <label htmlFor="edit-profile-uid" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
              UID Label
            </label>
            <Input
              id="edit-profile-uid"
              value={editUid}
              onChange={(e) => setEditUid(e.target.value)}
              placeholder="e.g. 800142857"
            />
          </div>
        </Space>
      </Modal>
    </div>
  );
}
