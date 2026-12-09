'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Card,
  Form,
  Input,
  Button,
  Typography,
  Alert,
  Space,
  Divider,
  Row,
  Col,
  Steps,
  Select,
  Tag,
} from 'antd';
import { CheckOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { z } from 'zod';
import { apiFetch } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';
import { GAME_CATALOG, GAME_LIST, type GameKey } from '@/lib/games';
import { AuthFooter, AuthDesktopShowcase } from '@/components/AuthFooter';
import { SiteLogo, GameIcon } from '@/components/AssetPlaceholders';

const { Title, Text } = Typography;

const registerSchema = z
  .object({
    displayName: z.string().min(2, 'Display name must be at least 2 characters'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Confirm your password'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

interface SelectedGameConfig {
  gameKey: GameKey;
  serverRegion: string;
  uidLabel: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAuth } = useApp();
  const { t } = useI18n();
  const [form] = Form.useForm();
  const [step, setStep] = useState<0 | 1>(0);
  const [accountDraft, setAccountDraft] = useState<{
    displayName: string;
    email: string;
    password: string;
  } | null>(null);
  const [selectedGames, setSelectedGames] = useState<SelectedGameConfig[]>([
    { gameKey: 'hsr', serverRegion: GAME_CATALOG.hsr.regions[0], uidLabel: 'Main' },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStep1Next = async () => {
    setError(null);
    try {
      const values = await form.validateFields();
      const parsed = registerSchema.safeParse(values);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message || 'Invalid input');
        return;
      }
      setAccountDraft({
        displayName: parsed.data.displayName.trim(),
        email: parsed.data.email.trim(),
        password: parsed.data.password,
      });
      setStep(1);
    } catch {
      // Ant Design Form highlights invalid fields inline
    }
  };

  const toggleGame = (gameKey: GameKey) => {
    setError(null);
    setSelectedGames((prev) => {
      const exists = prev.some((g) => g.gameKey === gameKey);
      if (exists) {
        return prev.filter((g) => g.gameKey !== gameKey);
      }
      return [
        ...prev,
        {
          gameKey,
          serverRegion: GAME_CATALOG[gameKey].regions[0],
          uidLabel: 'Main',
        },
      ];
    });
  };

  const updateGameConfig = (gameKey: GameKey, patch: Partial<SelectedGameConfig>) => {
    setSelectedGames((prev) => prev.map((g) => (g.gameKey === gameKey ? { ...g, ...patch } : g)));
  };

  const handleSubmitRegister = async () => {
    if (!accountDraft) {
      setStep(0);
      return;
    }
    if (selectedGames.length === 0) {
      setError('Select at least one game to track.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('tg_active_profile');
        localStorage.removeItem('tg_active_game');
      }
      await apiFetch('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          displayName: accountDraft.displayName,
          email: accountDraft.email,
          password: accountDraft.password,
          games: selectedGames.map((g) => ({
            gameKey: g.gameKey,
            serverRegion: g.serverRegion,
            uidLabel: g.uidLabel.trim() || 'Main',
          })),
        }),
        skipAuthRedirect: true,
      });
      await refreshAuth();
      router.push('/workspace');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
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
          <Card style={{ width: '100%', maxWidth: 520 }}>
            <Space orientation="vertical" style={{ width: '100%' }} size="middle">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <SiteLogo size={36} decorative />
                <div>
                  <Title level={1} className="page-title" style={{ margin: 0 }}>{t('createAccount')}</Title>
                  <Text type="secondary">Set up your account and pick the games you play</Text>
                </div>
              </div>

              <Steps
                size="small"
                current={step}
                items={[
                  { title: 'Account' },
                  { title: 'Your Games' },
                ]}
              />

              {error && <Alert type="error" title={error} showIcon />}

              <Form
                form={form}
                layout="vertical"
                style={{ display: step === 0 ? 'block' : 'none' }}
                onFinish={handleStep1Next}
              >
                <Form.Item label="Display Name" name="displayName" rules={[{ required: true, message: 'Display name is required' }]}>
                  <Input placeholder="Rover / Trailblazer" />
                </Form.Item>
                <Form.Item label="Email" name="email" rules={[{ required: true, message: 'Email is required' }]}>
                  <Input type="email" placeholder="you@example.com" autoComplete="email" />
                </Form.Item>
                <Form.Item label="Password" name="password" rules={[{ required: true, message: 'Password is required' }]}>
                  <Input.Password placeholder="At least 8 characters" autoComplete="new-password" />
                </Form.Item>
                <Form.Item label="Confirm Password" name="confirmPassword" rules={[{ required: true, message: 'Confirm your password' }]}>
                  <Input.Password placeholder="Repeat your password" autoComplete="new-password" />
                </Form.Item>
                <Button type="primary" htmlType="submit" block>
                  Next: Choose Games
                </Button>
              </Form>

              {step === 1 && (
                <Space orientation="vertical" style={{ width: '100%' }} size="middle">
                  <div>
                    <Text strong style={{ display: 'block', marginBottom: 4 }}>
                      Which games do you want to track?
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Select one or more. Your first selected game becomes your active workspace; you can add or switch games anytime.
                    </Text>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {GAME_LIST.map((g) => {
                      const config = selectedGames.find((s) => s.gameKey === g.gameKey);
                      const isSelected = Boolean(config);
                      return (
                        <div
                          key={g.gameKey}
                          style={{
                            border: `1px solid ${isSelected ? 'var(--gg-active-fg)' : 'var(--gg-border-strong)'}`,
                            background: isSelected ? 'var(--gg-active-bg)' : 'var(--gg-surface-muted)',
                            borderRadius: 10,
                            padding: 10,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <button
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => toggleGame(g.gameKey)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                background: 'transparent',
                                border: 'none',
                                padding: 0,
                                textAlign: 'left',
                                flex: 1,
                                color: 'inherit',
                                minHeight: 36,
                              }}
                            >
                              <GameIcon gameKey={g.gameKey} size={28} decorative />
                              <div style={{ minWidth: 0 }}>
                                <Text strong style={{ display: 'block' }}>{g.name}</Text>
                                <Text type="secondary" style={{ fontSize: 11 }} className="tabular-nums">
                                  Soft {g.softPityStart} / Hard {g.hardPity} · {g.pullCost} {g.currencyName}
                                </Text>
                              </div>
                            </button>
                            <Tag.CheckableTag
                              checked={isSelected}
                              onChange={() => toggleGame(g.gameKey)}
                              style={{ margin: 0, padding: '3px 10px', fontSize: 12 }}
                            >
                              {isSelected ? (
                                <Space size={4}>
                                  <CheckOutlined aria-hidden="true" />
                                  <span>Selected</span>
                                </Space>
                              ) : (
                                'Select'
                              )}
                            </Tag.CheckableTag>
                          </div>

                          {isSelected && config && (
                            <Row gutter={[8, 8]} style={{ marginTop: 10 }}>
                              <Col xs={24} sm={11}>
                                <label
                                  htmlFor={`reg-region-${g.gameKey}`}
                                  style={{ display: 'block', fontSize: 11, marginBottom: 2, color: 'var(--gg-text-muted)' }}
                                >
                                  Server Region
                                </label>
                                <Select
                                  id={`reg-region-${g.gameKey}`}
                                  size="small"
                                  value={config.serverRegion}
                                  onChange={(val) => updateGameConfig(g.gameKey, { serverRegion: val })}
                                  style={{ width: '100%' }}
                                  options={g.regions.map((r) => ({ value: r, label: r }))}
                                />
                              </Col>
                              <Col xs={24} sm={13}>
                                <label
                                  htmlFor={`reg-uid-${g.gameKey}`}
                                  style={{ display: 'block', fontSize: 11, marginBottom: 2, color: 'var(--gg-text-muted)' }}
                                >
                                  UID / Profile Label
                                </label>
                                <Input
                                  id={`reg-uid-${g.gameKey}`}
                                  size="small"
                                  value={config.uidLabel}
                                  onChange={(e) => updateGameConfig(g.gameKey, { uidLabel: e.target.value })}
                                  placeholder="Main (optional)"
                                />
                              </Col>
                            </Row>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <Row gutter={[12, 12]}>
                    <Col xs={9}>
                      <Button block icon={<ArrowLeftOutlined />} onClick={() => setStep(0)} disabled={loading}>
                        Back
                      </Button>
                    </Col>
                    <Col xs={15}>
                      <Button
                        type="primary"
                        block
                        loading={loading}
                        disabled={selectedGames.length === 0}
                        onClick={handleSubmitRegister}
                      >
                        {t('createAccount')} ({selectedGames.length})
                      </Button>
                    </Col>
                  </Row>
                </Space>
              )}

              <Divider plain>or</Divider>

              <Row gutter={[12, 12]}>
                <Col xs={24} sm={12}>
                  <Button block onClick={handleVisitorDemo} loading={loading} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 44 }}>
                    Visitor Demo
                  </Button>
                </Col>
                <Col xs={24} sm={12}>
                  <Button block onClick={() => router.push('/login')} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 44 }}>
                    Back to Sign In
                  </Button>
                </Col>
              </Row>

              <Text type="secondary" style={{ textAlign: 'center', display: 'block' }}>
                Already have an account? <Link href="/login">{t('signIn')}</Link>
              </Text>
            </Space>
          </Card>
        </Col>
      </Row>

      <AuthFooter />
    </div>
  );
}
