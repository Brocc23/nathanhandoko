'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, Form, Input, Button, Typography, Divider, Alert, Space, Row, Col } from 'antd';
import { z } from 'zod';
import { apiFetch } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';
import { AuthFooter, AuthDesktopShowcase } from '@/components/AuthFooter';
import { SiteLogo } from '@/components/AssetPlaceholders';

const { Title, Text } = Typography;

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth } = useApp();
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFinish = async (values: { email: string; password: string }) => {
    setError(null);
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Invalid input');
      return;
    }
    setLoading(true);
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('tg_active_profile');
        localStorage.removeItem('tg_active_game');
      }
      await apiFetch('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
        skipAuthRedirect: true,
      });
      await refreshAuth();
      router.push('/workspace');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVisitorDemo = async () => {
    setError(null);
    setLoading(true);
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('tg_active_profile');
        localStorage.removeItem('tg_active_game');
      }
      await apiFetch('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'visitor@gachaguard.dev', password: 'password123' }),
        skipAuthRedirect: true,
      });
      await refreshAuth();
      router.push('/workspace');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '75vh' }}>
      <Row gutter={[24, 24]} align="stretch" className="gg-auth-wrap">
        <Col xs={0} lg={11}>
          <AuthDesktopShowcase />
        </Col>
        <Col xs={24} lg={13} style={{ display: 'flex', justifyContent: 'center' }}>
          <Card style={{ width: '100%', maxWidth: 480 }}>
            <Space orientation="vertical" style={{ width: '100%' }} size="middle">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <SiteLogo size={36} decorative />
                  <div>
                    <Title level={1} className="page-title" style={{ margin: 0 }}>{t('signIn')}</Title>
                    <Text type="secondary">TrackurGacha.Com - Pull & Pity Planner</Text>
                  </div>
                </div>
              </div>

              {error && <Alert type="error" title={error} showIcon />}

              <Form layout="vertical" onFinish={onFinish}>
                <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Email is required' }]}>
                  <Input type="email" placeholder="you@example.com" autoComplete="email" />
                </Form.Item>
                <Form.Item label="Password" name="password" rules={[{ required: true, message: 'Password is required' }]}>
                  <Input.Password placeholder="••••••••" autoComplete="current-password" />
                </Form.Item>
                <Button type="primary" htmlType="submit" block loading={loading}>
                  {t('signIn')}
                </Button>
              </Form>

              <Divider plain>or</Divider>

              <Row gutter={[12, 12]}>
                <Col xs={24} sm={12}>
                  <Button block onClick={handleVisitorDemo} loading={loading} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 44 }}>
                    {t('continueVisitor')}
                  </Button>
                </Col>
                <Col xs={24} sm={12}>
                  <Button block onClick={() => router.push('/register')} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 44 }}>
                    {t('createAccount')}
                  </Button>
                </Col>
              </Row>

              <Text type="secondary" style={{ textAlign: 'center', display: 'block' }}>
                New to TrackurGacha? <Link href="/register">{t('createAccount')}</Link>
              </Text>
            </Space>
          </Card>
        </Col>
      </Row>

      <AuthFooter />
    </div>
  );
}
