'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { App, Card, Tabs, Button, Typography, Empty, Spin, Alert, Space } from 'antd';
import { CheckOutlined } from '@ant-design/icons';
import { apiFetch, type Notification } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';
import { NotificationList } from '@/components/NotificationModal';

const { Title } = Typography;

export default function NotificationsPage() {
  const { message } = App.useApp();
  const { user, authLoading, refreshNotifications } = useApp();
  const { t } = useI18n();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('all');

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Notification[]>('/api/v1/notifications');
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) {
      void load();
    }
  }, [authLoading, load]);

  const markRead = async (id: string) => {
    try {
      await apiFetch(`/api/v1/notifications/${id}/read`, { method: 'POST' });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      await refreshNotifications();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to mark notification as read');
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await apiFetch('/api/v1/notifications/read-all', { method: 'POST' });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await refreshNotifications();
      message.success('All notifications marked as read.');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to mark all as read');
    } finally {
      setMarkingAll(false);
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
        <Title level={1} className="page-title">{t('notifications')}</Title>
        <Card>
          <Empty description="Sign in to view soft-pity alerts, banner reminders, and deficit warnings.">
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
        title="Notifications Error"
        description={error}
        action={<Button onClick={load}>{t('retry')}</Button>}
        showIcon
      />
    );
  }

  const unreadCount = items.filter((n) => !n.isRead).length;
  const filtered = tab === 'all' ? items : items.filter((n) => n.category === tab);

  return (
    <div className="page-stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <Title level={1} className="page-title">{t('notifications')}</Title>
        <Button
          icon={<CheckOutlined />}
          onClick={markAllRead}
          loading={markingAll}
          disabled={unreadCount === 0}
        >
          {t('markAllRead')}
        </Button>
      </div>

      <Card>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            { key: 'all', label: `All (${items.length})` },
            { key: 'pity', label: 'Pity' },
            { key: 'banner', label: 'Banner' },
            { key: 'deficit', label: 'Deficit' },
          ]}
        />
        {loading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin />
          </div>
        ) : filtered.length === 0 ? (
          <Empty description="No notifications in this category yet." />
        ) : (
          <NotificationList items={filtered} onMarkRead={markRead} buttonMinHeight={44} />
        )}
      </Card>
    </div>
  );
}
