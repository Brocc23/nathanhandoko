'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  App,
  Card,
  Row,
  Col,
  Form,
  Input,
  Select,
  Button,
  Typography,
  Avatar,
  Tag,
  Switch,
  Divider,
  Popconfirm,
  Spin,
  Space,
} from 'antd';
import { UserOutlined } from '@ant-design/icons';
import { apiFetch } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';

const { Title, Text } = Typography;

export default function ProfileEditPage() {
  const { message } = App.useApp();
  const router = useRouter();
  const { user, authLoading, refreshAuth, logout } = useApp();
  const { t } = useI18n();
  const [profileForm] = Form.useForm();
  const [pwForm] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [prefSaving, setPrefSaving] = useState(false);
  const initializedUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!authLoading && user && initializedUserIdRef.current !== user.id) {
      initializedUserIdRef.current = user.id;
      profileForm.setFieldsValue({
        displayName: user.displayName || '',
        birthdate: user.birthdate || '',
        defaultRegion: user.defaultRegion || 'Asia',
        bio: user.bio || '',
      });
    }
  }, [authLoading, user, profileForm]);

  if (authLoading && !user) {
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

  const handleSaveProfile = async (values: {
    displayName: string;
    birthdate?: string;
    defaultRegion?: string;
    bio?: string;
  }) => {
    setSaving(true);
    try {
      await apiFetch('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      await refreshAuth();
      message.success('Profile updated.');
      router.push('/profile');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePref = async (patch: Record<string, unknown>) => {
    setPrefSaving(true);
    try {
      await apiFetch('/api/v1/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await refreshAuth();
      message.success('Preference updated.');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to update preference');
    } finally {
      setPrefSaving(false);
    }
  };

  const handleChangePassword = async (values: {
    currentPassword: string;
    newPassword: string;
    confirmNewPassword: string;
  }) => {
    setPwSaving(true);
    try {
      await apiFetch('/api/v1/profile/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      });
      message.success('Password updated.');
      pwForm.resetFields();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setPwSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await apiFetch('/api/v1/profile', { method: 'DELETE' });
      await logout();
      message.success('Account deleted.');
      router.push('/login');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to delete account');
    }
  };

  return (
    <div className="page-stack">
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <Space size="middle">
            <Avatar size={64} icon={<UserOutlined />} />
            <div>
              <Space align="center" wrap>
                <Title level={1} className="page-title">Edit Profile</Title>
                <Tag color="blue">{user.role || 'Member'}</Tag>
              </Space>
              <div style={{ marginTop: 2 }}>
                <Text type="secondary">{user.email || ''}</Text>
              </div>
            </div>
          </Space>
          <Space>
            <Button onClick={() => router.push('/profile')}>Back to Profile</Button>
            <Button type="primary" loading={saving} onClick={() => profileForm.submit()}>
              {t('save')}
            </Button>
          </Space>
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card
            title="Profile Information"
            extra={<Text type="secondary">Account Details</Text>}
          >
            <Form
              form={profileForm}
              layout="vertical"
              onFinish={handleSaveProfile}
              initialValues={{
                displayName: user.displayName || '',
                birthdate: user.birthdate || '',
                defaultRegion: user.defaultRegion || 'Asia',
                bio: user.bio || '',
              }}
            >
              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item label="Display Name" name="displayName" rules={[{ required: true }]}>
                    <Input />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item label="Birthdate (YYYY-MM-DD)" name="birthdate">
                    <Input placeholder="2000-01-01" />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item label="Default Server Region" name="defaultRegion">
                <Select
                  options={[
                    { value: 'Asia', label: 'Asia' },
                    { value: 'SEA', label: 'SEA' },
                    { value: 'America', label: 'America' },
                    { value: 'Europe', label: 'Europe' },
                  ]}
                />
              </Form.Item>
              <Form.Item label="Bio" name="bio">
                <Input.TextArea rows={5} />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={saving} block>
                Save Profile Details
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title="Preferences & Security"
            extra={<Button type="link" onClick={() => router.push('/settings')}>Backup &amp; Theme</Button>}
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
                  loading={prefSaving}
                  onChange={(v) => handleTogglePref({ reducedMotion: v })}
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
                  loading={prefSaving}
                  onChange={(v) => handleTogglePref({ compactMode: v })}
                />
              </div>
            </Space>

            <Divider />

            <Form form={pwForm} layout="vertical" onFinish={handleChangePassword}>
              <Form.Item label="Current Password" name="currentPassword" rules={[{ required: true }]}>
                <Input.Password autoComplete="current-password" />
              </Form.Item>
              <Form.Item label="New Password" name="newPassword" rules={[{ required: true, min: 8 }]}>
                <Input.Password autoComplete="new-password" />
              </Form.Item>
              <Form.Item
                label="Confirm New Password"
                name="confirmNewPassword"
                dependencies={['newPassword']}
                rules={[
                  { required: true, message: 'Please confirm your new password' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('newPassword') === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('Passwords do not match'));
                    },
                  }),
                ]}
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={pwSaving} block>
                Update Password
              </Button>
            </Form>

            <Divider />

            <Popconfirm
              title="Delete your account permanently?"
              onConfirm={handleDeleteAccount}
              okText="Delete"
              okButtonProps={{ danger: true }}
            >
              <Button danger type="text" block>
                Delete Account
              </Button>
            </Popconfirm>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
