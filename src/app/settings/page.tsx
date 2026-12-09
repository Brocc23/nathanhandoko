'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { App, Card, Typography, Form, Select, Button, Row, Col, Space } from 'antd';
import { apiFetch } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n, type Lang } from '@/lib/i18n';

const { Title, Text } = Typography;

export default function SettingsPage() {
  const { message } = App.useApp();
  const router = useRouter();
  const { user, themeMode, setThemeMode, refreshAuth } = useApp();
  const { lang, setLang, t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    form.setFieldsValue({
      language: lang,
      theme: themeMode,
      backupFrequency: user?.backupFrequency || 'weekly',
      defaultRegion: user?.defaultRegion || 'Asia',
    });
  }, [form, lang, themeMode, user]);

  const handleSave = async (values: {
    language: Lang;
    theme: 'light' | 'dark';
    backupFrequency: string;
    defaultRegion: string;
  }) => {
    if (!user) {
      setLang(values.language);
      setThemeMode(values.theme);
      message.success('Local preferences updated.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      setLang(values.language);
      setThemeMode(values.theme);
      await refreshAuth();
      message.success('Settings saved.');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    const defaults = {
      language: 'en' as Lang,
      theme: 'light' as const,
      backupFrequency: 'weekly',
      defaultRegion: 'Asia',
    };
    form.setFieldsValue(defaults);
    await handleSave(defaults);
  };

  const sectionBoxStyle: React.CSSProperties = {
    background: 'var(--gg-surface-muted)',
    border: '1px solid var(--gg-border)',
    borderRadius: 10,
    padding: 16,
  };

  return (
    <div className="page-stack">
      <Card style={{ maxWidth: 760, width: '100%', margin: '0 auto' }}>
        <Title level={1} className="page-title" style={{ marginBottom: 20 }}>
          {t('settings')}
        </Title>

        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <div style={sectionBoxStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <Text strong style={{ display: 'block', marginBottom: 4 }}>Session Summary</Text>
                  <Text style={{ display: 'block' }}>
                    Account: <strong>{user ? `${user.displayName} (${user.email})` : 'Guest Preview'}</strong>
                  </Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Role: {user?.role || 'Unauthenticated'}
                  </Text>
                </div>
                {user ? (
                  <Button onClick={() => router.push('/profile')}>Manage Account Profile</Button>
                ) : (
                  <Button type="primary" onClick={() => router.push('/login')}>{t('signIn')}</Button>
                )}
              </div>
            </div>

            <div style={sectionBoxStyle}>
              <Text strong style={{ display: 'block', marginBottom: 4 }}>Language &amp; Appearance</Text>
              <Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 13 }}>
                Switch between English (EN) and Bahasa Indonesia (ID), or Daylight Ledger and Tactical Night Telemetry themes.
              </Text>
              <Row gutter={[16, 16]}>
                <Col xs={24} sm={12}>
                  <Form.Item label="Language" name="language" style={{ marginBottom: 0 }}>
                    <Select
                      aria-label="Language"
                      options={[
                        { value: 'en', label: 'English (EN)' },
                        { value: 'id', label: 'Bahasa Indonesia (ID)' },
                      ]}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item label="Theme" name="theme" style={{ marginBottom: 0 }}>
                    <Select
                      aria-label="Theme"
                      options={[
                        { value: 'light', label: 'Daylight Ledger (Light)' },
                        { value: 'dark', label: 'Tactical Night Telemetry (Dark)' },
                      ]}
                    />
                  </Form.Item>
                </Col>
              </Row>
            </div>

            <div style={sectionBoxStyle}>
              <Text strong style={{ display: 'block', marginBottom: 4 }}>Backup &amp; Server Region</Text>
              <Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 13 }}>
                Configure pull history backup cadence and your default game server region.
              </Text>
              <Row gutter={[16, 16]}>
                <Col xs={24} sm={12}>
                  <Form.Item label="Backup Frequency" name="backupFrequency" style={{ marginBottom: 0 }}>
                    <Select
                      aria-label="Backup Frequency"
                      options={[
                        { value: 'manual', label: 'Manual' },
                        { value: 'weekly', label: 'Weekly' },
                        { value: 'monthly', label: 'Monthly' },
                      ]}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item label="Default Server Region" name="defaultRegion" style={{ marginBottom: 0 }}>
                    <Select
                      aria-label="Default Server Region"
                      options={[
                        { value: 'Asia', label: 'Asia' },
                        { value: 'SEA', label: 'SEA' },
                        { value: 'America', label: 'America' },
                        { value: 'Europe', label: 'Europe' },
                      ]}
                    />
                  </Form.Item>
                </Col>
              </Row>
            </div>

            <Row gutter={[12, 12]}>
              <Col xs={24} sm={8}>
                <Button block onClick={handleResetDefaults} disabled={saving}>
                  Reset Defaults
                </Button>
              </Col>
              <Col xs={24} sm={16}>
                <Button type="primary" htmlType="submit" block loading={saving}>
                  Save Preferences
                </Button>
              </Col>
            </Row>
          </Space>
        </Form>

        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--gg-border)' }}>
          <Space wrap>
            <Button size="small" onClick={() => router.push('/import-export')}>Import &amp; Export</Button>
            <Button size="small" onClick={() => router.push('/sync-logs')}>View Sync Logs</Button>
          </Space>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {user ? 'Synced with your TrackurGacha profile.' : 'Guest preferences save locally in your browser.'}
          </Text>
        </div>
      </Card>
    </div>
  );
}
