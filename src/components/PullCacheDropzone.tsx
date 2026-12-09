'use client';

import React, { useEffect, useState } from 'react';
import { App, Upload, Typography, Tag, Alert, Spin } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import { apiFetch } from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { GAME_CATALOG } from '@/lib/games';
import {
  GAME_CACHE_GUIDES,
  describeRedactedSourceUrl,
  extractGachaCandidatesWithStatus,
  parsePullImport,
} from '@/lib/pull-import';

const { Text } = Typography;
const { Dragger } = Upload;

export function PullCacheDropzone({
  compact = false,
  onImported,
}: {
  compact?: boolean;
  onImported?: () => void;
}) {
  const { message } = App.useApp();
  const { activeProfile, activeGameKey, authLoading, refreshProfiles, refreshNotifications } = useApp();
  const [detectedSummary, setDetectedSummary] = useState<string | null>(null);
  const [lastImportedCount, setLastImportedCount] = useState<number | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const gameKey = activeProfile?.gameKey || activeGameKey || 'wuwa';
  const gameMeta = GAME_CATALOG[gameKey];
  const guide = GAME_CACHE_GUIDES[gameKey];

  useEffect(() => {
    setDetectedSummary(null);
    setLastImportedCount(null);
    setStatusError(null);
  }, [activeProfile?.id]);

  const handleSelectedFile = async (file: File) => {
    const targetProfile = activeProfile;
    setStatusError(null);
    setDetectedSummary(null);
    setLastImportedCount(null);

    if (!targetProfile) {
      message.warning('Select or create a game profile first.');
      return false;
    }

    const targetGameMeta = GAME_CATALOG[targetProfile.gameKey];
    const targetGuide = GAME_CACHE_GUIDES[targetProfile.gameKey];

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.json') || lower.endsWith('.csv')) {
      setSyncing(true);
      try {
        const text = await file.text();
        const format = lower.endsWith('.csv') ? 'csv' : 'json';
        const records = parsePullImport(format, text);
        if (records.length === 0) {
          setStatusError(`No valid pull rows found in ${file.name}.`);
          return false;
        }
        const res = await apiFetch<{ imported: number }>(`/api/v1/profiles/${targetProfile.id}/pulls/import`, {
          method: 'POST',
          body: JSON.stringify({ format, records }),
        });
        await Promise.all([refreshProfiles(), refreshNotifications()]);
        setLastImportedCount(res.imported);
        message.success(`Imported ${res.imported} pull(s) from ${file.name} into ${targetGameMeta.name}.`);
        onImported?.();
      } catch (err) {
        setStatusError(err instanceof Error ? err.message : 'File import failed');
      } finally {
        setSyncing(false);
      }
      return false;
    }

    setSyncing(true);
    try {
      const buf = await file.arrayBuffer();
      const { candidates, detectedOtherGame } = extractGachaCandidatesWithStatus(buf, targetProfile.gameKey);
      if (candidates.length === 0) {
        if (detectedOtherGame) {
          const detectedMeta = GAME_CATALOG[detectedOtherGame];
          setStatusError(
            `This file contains ${detectedMeta.name} (${detectedMeta.shortName}) pull history, not ${targetGameMeta.name}. Switch to your ${detectedMeta.name} profile before importing it.`
          );
          return false;
        }
        setStatusError(
          `No ${targetGameMeta.name} pull history URL found inside "${file.name}". Open ${targetGuide.historyMenu} in-game first, pick the newest webCaches version folder, and re-drop ${targetGuide.fileName}.`
        );
        return false;
      }
      setDetectedSummary(`${describeRedactedSourceUrl(candidates[0])} (${candidates.length} token candidate(s))`);
      const res = await apiFetch<{ imported: number }>(`/api/v1/profiles/${targetProfile.id}/pulls/import-url`, {
        method: 'POST',
        body: JSON.stringify({ sourceUrls: candidates }),
      });
      await Promise.all([refreshProfiles(), refreshNotifications()]);
      setLastImportedCount(res.imported);
      message.success(`Synced ${res.imported} pull(s) into ${targetGameMeta.name}.`);
      onImported?.();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to fetch pull history from game API');
    } finally {
      setSyncing(false);
    }
    return false;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        style={{
          padding: compact ? 12 : 14,
          borderRadius: 10,
          border: '1px solid var(--gg-border)',
          background: 'var(--gg-surface-muted)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <Text strong>Auto-Import Guide ({gameMeta.name})</Text>
          <Tag color={guide.supportsFileDrop ? 'blue' : 'default'}>
            {guide.supportsFileDrop ? `Drop ${guide.fileName}` : 'JSON / CSV only'}
          </Tag>
        </div>

        <ol style={{ margin: '0 0 8px 18px', padding: 0, fontSize: 13, lineHeight: 1.65 }}>
          <li>
            Launch <strong>{gameMeta.name}</strong> on PC and open <strong>{guide.historyMenu}</strong> so the latest history URL is cached.
          </li>
          <li>
            Locate: <Text code style={{ fontSize: 12, overflowWrap: 'anywhere', wordBreak: 'break-word', whiteSpace: 'normal', display: 'inline-block', maxWidth: '100%' }}>{guide.windowsPath}</Text>
          </li>
          <li>
            Drop <Text code>{guide.fileName}</Text> (or an exported <Text code>.json</Text> / <Text code>.csv</Text>) into the upload box below.
          </li>
        </ol>
        {guide.note && (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {guide.note}
          </Text>
        )}
      </div>

      <Dragger
        name="cacheFile"
        multiple={false}
        showUploadList={false}
        disabled={syncing || authLoading}
        beforeUpload={(file) => {
          void handleSelectedFile(file);
          return false;
        }}
      >
        <div className="ant-upload-drag-icon" style={{ marginBottom: 8 }}>
          {syncing ? <Spin /> : <InboxOutlined />}
        </div>
        <div className="ant-upload-text" style={{ fontSize: 15, fontWeight: 600 }}>
          {syncing ? `Syncing ${gameMeta.shortName} pull history...` : `Upload ${guide.fileName} (or .json / .csv)`}
        </div>
        <div className="ant-upload-hint" style={{ fontSize: 12 }}>
          Parsed locally in your browser first; auth tokens are never stored in the database.
        </div>
      </Dragger>

      {lastImportedCount !== null && (
        <Alert
          type="success"
          showIcon
          title={`Synced ${lastImportedCount} pull(s) into ${gameMeta.name}`}
          description={detectedSummary ? <Text type="secondary" style={{ fontSize: 12 }}>Source: {detectedSummary}</Text> : undefined}
        />
      )}

      {statusError && <Alert type="error" showIcon title="Import Issue" description={statusError} />}
    </div>
  );
}
