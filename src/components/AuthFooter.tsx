'use client';

import React from 'react';
import Link from 'next/link';
import { Space, Typography, theme } from 'antd';
import { SafetyCertificateOutlined, LineChartOutlined, SyncOutlined } from '@ant-design/icons';
import { GAME_LIST } from '@/lib/games';
import { SiteLogo } from './AssetPlaceholders';

const { Title, Text } = Typography;

export function AuthDesktopShowcase() {
  return (
    <div className="gg-auth-showcase">
      <Space orientation="vertical" size={16} style={{ width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><SiteLogo size={36} decorative /><Text strong style={{ fontSize: 16 }}>TrackurGacha.Com</Text></div>
        <div>
          <Title level={2} style={{ margin: '0 0 8px', fontSize: 22, lineHeight: 1.3 }}>
            Every pull, recorded. Every target, planned.
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Track pity counters separately across featured character, weapon, and standard banners with local browser cache parsing.
          </Text>
        </div>

        <Space orientation="vertical" size={10} style={{ width: '100%' }}>
          <div className="gg-rule-tile">
            <Space size={8}>
              <SyncOutlined style={{ color: 'var(--gg-active-fg)' }} />
              <Text strong style={{ fontSize: 13 }}>Local Cache Sync</Text>
            </Space>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
              Extract history URLs locally from data_2 or Client.log without saving auth tokens in the database.
            </Text>
          </div>
          <div className="gg-rule-tile">
            <Space size={8}>
              <LineChartOutlined style={{ color: 'var(--gg-tone-early-fg)' }} />
              <Text strong style={{ fontSize: 13 }}>14-Day Currency Forecaster</Text>
            </Space>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
              Project hard pity readiness per game using native pull cost and daily income rates.
            </Text>
          </div>
          <div className="gg-rule-tile">
            <Space size={8}>
              <SafetyCertificateOutlined style={{ color: 'var(--gg-tone-soft-fg)' }} />
              <Text strong style={{ fontSize: 13 }}>Strict Per-Profile Isolation</Text>
            </Space>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
              Separate UID profiles for {GAME_LIST.map((g) => g.shortName).join(', ')}.
            </Text>
          </div>
        </Space>
      </Space>

      <Text type="secondary" style={{ fontSize: 12, marginTop: 20 }}>
        Multi-game ledger & telemetry workbench
      </Text>
    </div>
  );
}

export function AuthFooter() {
  const { token } = theme.useToken();

  return (
    <footer
      style={{
        width: '100%',
        maxWidth: 960,
        marginTop: 24,
        padding: '14px 20px',
        background: token.colorBgContainer,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 12,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
      }}
    >
      <Space orientation="vertical" size={2}>
        <Text strong style={{ fontSize: 13 }}>TrackurGacha.Com - Pull & Pity Planner</Text>
        <Text type="secondary" style={{ fontSize: 12 }}>Track smarter. Pull wiser.</Text>
      </Space>

      <Space size="middle">
        <Link href="/workspace">Workspace</Link>
        <Link href="/banners">Banners</Link>
        <Link href="/settings">Settings</Link>
      </Space>
    </footer>
  );
}
