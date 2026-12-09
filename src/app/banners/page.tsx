'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  App,
  Row,
  Col,
  Typography,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Switch,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { apiFetch, type Banner } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { GAME_CATALOG, GAME_LIST } from '@/lib/games';
import { LiveBannerTracker } from '@/components/LiveBannerTracker';

const { Title, Text } = Typography;

export default function BannersPage() {
  const { message } = App.useApp();
  const router = useRouter();
  const { user, profiles, activeProfile, setActiveProfileId, setAddGameModalOpen } = useApp();
  const [createOpen, setCreateOpen] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [form] = Form.useForm();

  const isAdmin = user?.role === 'Admin';

  const handleSetTarget = async (banner: Banner) => {
    if (!user) {
      message.warning('Sign in to save a banner target.');
      router.push('/login');
      return;
    }
    let targetProfile = activeProfile;
    if (!targetProfile || targetProfile.gameKey !== banner.gameKey) {
      const matching = profiles.find((p) => p.gameKey === banner.gameKey);
      if (matching) {
        setActiveProfileId(matching.id);
        targetProfile = matching;
      } else {
        message.info(`Add a ${GAME_CATALOG[banner.gameKey]?.name || banner.gameKey} profile first to set this target.`);
        setAddGameModalOpen(true);
        return;
      }
    }
    try {
      const isWeapon = banner.bannerType === 'featured_weapon';
      await apiFetch(`/api/v1/profiles/${targetProfile.id}/forecasts`, {
        method: 'POST',
        body: JSON.stringify(
          isWeapon
            ? { bannerId: banner.id, weaponBannerId: banner.id, targetCopies: 0, targetWeaponCopies: 1, plannedPulls: 0 }
            : { bannerId: banner.id, targetCopies: 1, targetWeaponCopies: 0, plannedPulls: 0 }
        ),
      });
      message.success(
        <span>
          Target set to <strong>{banner.featuredUnit}</strong>.{' '}
          <Button type="link" size="small" style={{ padding: 0 }} onClick={() => router.push('/planner')}>
            Open Planner
          </Button>
        </span>
      );
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to set target');
    }
  };

  const handleSetReminder = async (banner: Banner) => {
    if (!user) {
      message.warning('Sign in to save banner reminders.');
      return;
    }
    try {
      const res = await apiFetch<{ emitted?: number }>('/api/v1/notifications/reminders', {
        method: 'POST',
        body: JSON.stringify({ bannerId: banner.id, title: `Banner reminder: ${banner.featuredUnit}` }),
      });
      if ((res?.emitted ?? 0) > 0) {
        message.success(`Reminder created for ${banner.featuredUnit}.`);
      } else {
        message.info(`Ending-soon reminder is sent automatically when a banner has under 48 hours left.`);
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to evaluate reminders');
    }
  };

  const handleCreateBanner = async (values: {
    gameKey: string;
    bannerType: string;
    title: string;
    featuredUnit: string;
    version?: string;
    phase?: string;
    featuredFourStarsText?: string;
    isRerun?: boolean;
    status: string;
    startsAt?: string;
    endsAt?: string;
  }) => {
    try {
      const featuredFourStars = (values.featuredFourStarsText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const startIso = values.startsAt ? new Date(values.startsAt).toISOString() : new Date().toISOString();
      const endIso = values.endsAt
        ? new Date(values.endsAt).toISOString()
        : new Date(new Date(startIso).getTime() + 14 * 86400000).toISOString();

      await apiFetch('/api/v1/banners', {
        method: 'POST',
        body: JSON.stringify({
          gameKey: values.gameKey,
          bannerType: values.bannerType,
          title: values.title,
          featuredUnit: values.featuredUnit,
          version: values.version || '',
          phase: values.phase || '',
          featuredFourStars,
          isRerun: Boolean(values.isRerun),
          rerunCount: values.isRerun ? 1 : 0,
          status: values.status,
          startsAt: startIso,
          endsAt: endIso,
        }),
      });
      message.success('Banner created.');
      setCreateOpen(false);
      form.resetFields();
      setRefreshToken((n) => n + 1);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to create banner');
    }
  };

  const handleDeleteBanner = async (id: string) => {
    try {
      await apiFetch(`/api/v1/banners/${id}`, { method: 'DELETE' });
      message.success('Banner deleted.');
      setRefreshToken((n) => n + 1);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to delete banner');
    }
  };

  return (
    <div className="page-stack">
      <div className="gg-page-header">
        <div>
          <Title level={1} className="page-title" style={{ margin: 0 }}>
            Live Character &amp; Weapon Banner Tracker
          </Title>
          <Text type="secondary">
            Live countdowns, regional reset offsets, weapon/equivalent banners, and phase history for the active game.
          </Text>
        </div>
        {isAdmin && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              const now = Date.now();
              form.setFieldsValue({
                gameKey: 'wuwa',
                bannerType: 'featured_character',
                status: 'active',
                isRerun: false,
                startsAt: new Date(now).toISOString().slice(0, 16),
                endsAt: new Date(now + 14 * 86400000).toISOString().slice(0, 16),
              });
              setCreateOpen(true);
            }}
          >
            Create Banner (Admin)
          </Button>
        )}
      </div>

      <LiveBannerTracker
        variant="full"
        isAdmin={isAdmin}
        onSetTarget={handleSetTarget}
        onSetReminder={handleSetReminder}
        onDeleteBanner={handleDeleteBanner}
        refreshToken={refreshToken}
      />

      <Modal
        title="Create Banner"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreateBanner}
          initialValues={{
            gameKey: 'wuwa',
            bannerType: 'featured_character',
            status: 'active',
            isRerun: false,
          }}
        >
          <Form.Item label="Game" name="gameKey" rules={[{ required: true }]}>
            <Select options={GAME_LIST.map((g) => ({ value: g.gameKey, label: g.name }))} />
          </Form.Item>
          <Form.Item label="Banner Type" name="bannerType" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'featured_character', label: 'Featured Character / Resonator' },
                { value: 'featured_weapon', label: 'Featured Weapon / Light Cone / W-Engine / Psychube' },
                { value: 'standard', label: 'Standard' },
              ]}
            />
          </Form.Item>
          <Form.Item label="Title" name="title" rules={[{ required: true }]}>
            <Input placeholder="e.g. Bloom of Yesterday's Dreamsoil" />
          </Form.Item>
          <Form.Item label="Featured Unit" name="featuredUnit" rules={[{ required: true }]}>
            <Input placeholder="e.g. Lily" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Starts At" name="startsAt" rules={[{ required: true }]}>
                <Input type="datetime-local" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Ends At" name="endsAt" rules={[{ required: true }]}>
                <Input type="datetime-local" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Version" name="version">
                <Input placeholder="e.g. 3.8" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Phase" name="phase">
                <Input placeholder="e.g. Phase 1" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="Featured 4★ / A-Rank Units (comma separated)" name="featuredFourStarsText">
            <Input placeholder="e.g. Aalto, Youhu, Yangyang" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Status" name="status" rules={[{ required: true }]}>
                <Select options={[{ value: 'active', label: 'Active' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'ended', label: 'Ended' }]} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Rerun Banner" name="isRerun" valuePropName="checked">
                <Switch aria-label="Rerun Banner" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
