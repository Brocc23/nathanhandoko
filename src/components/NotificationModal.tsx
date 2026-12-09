'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { App, Modal, Tabs, Button, Tag, Typography, Empty, Spin, Alert, theme } from 'antd';
import { CheckOutlined } from '@ant-design/icons';
import { apiFetch, type Notification } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';

const { Text } = Typography;

export function NotificationList({
  items,
  onMarkRead,
  buttonMinHeight = 44,
}: {
  items: Notification[];
  onMarkRead: (id: string) => void;
  buttonMinHeight?: number;
}) {
  const { token } = theme.useToken();

  return (
    <div role="list">
      {items.map((item, idx) => (
        <div
          key={item.id}
          role="listitem"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            padding: '12px 0',
            borderBottom: idx < items.length - 1 ? `1px solid ${token.colorBorderSecondary}` : 'none',
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ marginBottom: 4 }}>
              {(() => {
                const cat = item.category || 'system';
                return (
                  <Tag color={cat === 'deficit' ? 'red' : cat === 'pity' ? 'orange' : 'blue'}>
                    {cat.toUpperCase()}
                  </Tag>
                );
              })()}
              <Text strong={!item.isRead}>{item.title}</Text>
            </div>
            <Text type="secondary" style={{ fontSize: 13 }}>
              {item.message}
            </Text>
          </div>
          <div>
            {!item.isRead ? (
              <Button
                style={{ minHeight: buttonMinHeight }}
                aria-label={`Mark "${item.title}" as read`}
                onClick={() => onMarkRead(item.id)}
              >
                Mark read
              </Button>
            ) : (
              <Tag>Read</Tag>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { message } = App.useApp();
  const { user, refreshNotifications } = useApp();
  const { t } = useI18n();
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('all');

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Notification[]>('/api/v1/notifications', { skipAuthRedirect: true });
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const markRead = async (id: string) => {
    try {
      await apiFetch(`/api/v1/notifications/${id}/read`, { method: 'POST' });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      await refreshNotifications();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to mark as read');
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await apiFetch('/api/v1/notifications/read-all', { method: 'POST' });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await refreshNotifications();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to mark all as read');
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = items.filter((n) => !n.isRead).length;
  const filtered = tab === 'all' ? items : items.filter((n) => n.category === tab);

  return (
    <Modal
      title={t('notifications')}
      open={open}
      onCancel={onClose}
      width={600}
      footer={[
        <Link key="viewall" href="/notifications" onClick={onClose} style={{ float: 'left', lineHeight: '32px' }}>
          View all
        </Link>,
        <Button
          key="markall"
          icon={<CheckOutlined />}
          onClick={markAllRead}
          loading={markingAll}
          disabled={!user || unreadCount === 0}
        >
          {t('markAllRead')}
        </Button>,
        <Button key="close" type="primary" onClick={onClose}>
          Close
        </Button>,
      ]}
    >
      {!user ? (
        <Empty description="Sign in to view your notifications." />
      ) : (
        <>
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
          {error ? (
            <Alert
              type="error"
              showIcon
              title="Unable to load notifications"
              description={error}
              action={<Button size="small" onClick={load}>{t('retry')}</Button>}
            />
          ) : loading ? (
            <div style={{ textAlign: 'center', padding: 32 }}>
              <Spin />
            </div>
          ) : filtered.length === 0 ? (
            <Empty description="No notifications in this category yet." />
          ) : (
            <NotificationList items={filtered} onMarkRead={markRead} buttonMinHeight={44} />
          )}
        </>
      )}
    </Modal>
  );
}
