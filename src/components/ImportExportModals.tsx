'use client';

import React, { useEffect, useState } from 'react';
import { App, Modal, Tabs, Input, Select, Button, Space, Typography } from 'antd';
import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { apiFetch } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { GAME_CATALOG, GAME_LIST, type GameKey } from '@/lib/games';
import { getSampleImport, getSampleImportPlaceholder, parsePullImport } from '@/lib/pull-import';
import { PullCacheDropzone } from './PullCacheDropzone';

const { TextArea } = Input;
const { Text } = Typography;

export async function downloadAuthenticatedExport(profileId: string, format: 'json' | 'csv'): Promise<void> {
  const res = await fetch(`/api/v1/profiles/${profileId}/pulls/export?format=${format}`, {
    credentials: 'include',
  });
  if (!res.ok) {
    let msg = `Export failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: { message?: string } };
      if (data?.error?.message) msg = data.error.message;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pulls.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ImportModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const { message } = App.useApp();
  const { activeProfile } = useApp();
  const [format, setFormat] = useState<'cache' | 'json' | 'csv'>('cache');
  const [payload, setPayload] = useState('');
  const [loading, setLoading] = useState(false);

  const gameKey = activeProfile?.gameKey ?? 'wuwa';
  const gameMeta = GAME_CATALOG[gameKey];

  useEffect(() => {
    setPayload('');
  }, [activeProfile?.id]);

  const handleImport = async () => {
    if (!activeProfile) {
      message.warning('Select or create a game profile first.');
      return;
    }
    if (format === 'cache') {
      message.info('Drop your data_2 / Client.log file into the upload box.');
      return;
    }
    if (!payload.trim()) {
      message.warning('Paste JSON or CSV data to import.');
      return;
    }
    setLoading(true);
    try {
      const records = parsePullImport(format, payload);
      await apiFetch(`/api/v1/profiles/${activeProfile.id}/pulls/import`, {
        method: 'POST',
        body: JSON.stringify({ format, records }),
      });
      message.success(`Imported ${records.length} pull(s) into ${gameMeta.name} successfully.`);
      setPayload('');
      onClose();
      onSuccess?.();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="Import Pull History"
      open={open}
      onCancel={onClose}
      footer={
        format === 'cache'
          ? [
              <Button key="close" onClick={onClose}>
                Close
              </Button>,
            ]
          : [
              <Button
                key="sample"
                onClick={() => setPayload(getSampleImport(gameKey, format === 'csv' ? 'csv' : 'json'))}
              >
                Load Sample
              </Button>,
              <Button key="cancel" onClick={onClose}>
                Cancel
              </Button>,
              <Button key="submit" type="primary" icon={<UploadOutlined />} loading={loading} onClick={handleImport}>
                Import
              </Button>,
            ]
      }
    >
      <Space orientation="vertical" style={{ width: '100%' }} size="middle">
        <Text type="secondary">
          Target profile: <strong>{activeProfile ? `${gameMeta.name} (${activeProfile.uidLabel})` : 'None'}</strong>
        </Text>
        <Tabs
          activeKey={format}
          onChange={(k) => setFormat(k as 'cache' | 'json' | 'csv')}
          items={[
            { key: 'cache', label: 'Upload data_2 / File' },
            { key: 'json', label: 'JSON Array' },
            { key: 'csv', label: 'CSV' },
          ]}
        />
        {format === 'cache' ? (
          <PullCacheDropzone
            compact
            onImported={() => {
              onClose();
              onSuccess?.();
            }}
          />
        ) : (
          <TextArea
            rows={7}
            aria-label="Pull history import payload"
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            placeholder={getSampleImportPlaceholder(gameKey, format === 'csv' ? 'csv' : 'json')}
            style={{ fontFamily: 'var(--font-mono)' }}
          />
        )}
      </Space>
    </Modal>
  );
}

export function ExportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { message } = App.useApp();
  const { activeProfile } = useApp();
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!activeProfile) {
      message.warning('Select a game profile first.');
      return;
    }
    setDownloading(true);
    try {
      await downloadAuthenticatedExport(activeProfile.id, format);
      onClose();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal
      title="Export Pull History"
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="download" type="primary" icon={<DownloadOutlined />} loading={downloading} onClick={handleDownload}>
          Download {format.toUpperCase()}
        </Button>,
      ]}
    >
      <Space orientation="vertical" style={{ width: '100%' }} size="middle">
        <Text type="secondary">
          Exporting profile: <strong>{activeProfile ? `${GAME_CATALOG[activeProfile.gameKey].name} (${activeProfile.uidLabel})` : 'None'}</strong>
        </Text>
        <div>
          <label htmlFor="export-modal-format" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
            Export Format
          </label>
          <Select
            id="export-modal-format"
            aria-label="Export format"
            value={format}
            onChange={(v) => setFormat(v)}
            style={{ width: '100%' }}
            options={[
              { value: 'json', label: 'JSON (.json)' },
              { value: 'csv', label: 'CSV (.csv)' },
            ]}
          />
        </div>
      </Space>
    </Modal>
  );
}

export function AddGameModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { message } = App.useApp();
  const { refreshProfiles } = useApp();
  const [gameKey, setGameKey] = useState<GameKey>('hsr');
  const [serverRegion, setServerRegion] = useState(GAME_CATALOG.hsr.regions[0]);
  const [uidLabel, setUidLabel] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGameChange = (nextKey: GameKey) => {
    setGameKey(nextKey);
    const regions = GAME_CATALOG[nextKey]?.regions || ['Asia'];
    if (!regions.includes(serverRegion)) {
      setServerRegion(regions[0]);
    }
  };

  const handleCreate = async () => {
    if (!uidLabel.trim()) {
      message.warning('Please enter your UID or profile label.');
      return;
    }
    setLoading(true);
    try {
      const created = await apiFetch<{ id: string }>('/api/v1/profiles', {
        method: 'POST',
        body: JSON.stringify({ gameKey, serverRegion, uidLabel: uidLabel.trim(), isActive: true }),
      });
      await refreshProfiles(created?.id);
      message.success(`${GAME_CATALOG[gameKey].name} profile added.`);
      setUidLabel('');
      onClose();
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to add game profile');
    } finally {
      setLoading(false);
    }
  };

  const availableRegions = GAME_CATALOG[gameKey]?.regions || ['Asia'];

  return (
    <Modal
      title="Add Game Profile"
      open={open}
      onCancel={onClose}
      onOk={handleCreate}
      confirmLoading={loading}
      okText="Add Game"
    >
      <Space orientation="vertical" style={{ width: '100%' }} size="middle">
        <div>
          <label htmlFor="add-game-select" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
            Game
          </label>
          <Select
            id="add-game-select"
            aria-label="Game"
            value={gameKey}
            onChange={handleGameChange}
            style={{ width: '100%' }}
            options={GAME_LIST.map((g) => ({ value: g.gameKey, label: g.name }))}
          />
        </div>
        <div>
          <label htmlFor="add-game-region" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
            Server Region
          </label>
          <Select
            id="add-game-region"
            aria-label="Server Region"
            value={serverRegion}
            onChange={(val) => setServerRegion(val)}
            style={{ width: '100%' }}
            options={availableRegions.map((r) => ({ value: r, label: r }))}
          />
        </div>
        <div>
          <label htmlFor="add-game-uid" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
            UID Label
          </label>
          <Input
            id="add-game-uid"
            value={uidLabel}
            onChange={(e) => setUidLabel(e.target.value)}
            placeholder="e.g. 800142857 or Main"
          />
        </div>
      </Space>
    </Modal>
  );
}
