'use client';

import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  App,
  Card,
  Row,
  Col,
  Typography,
  InputNumber,
  Button,
  Alert,
  Table,
  Spin,
  Form,
  Tooltip,
  Space,
  Select,
  Switch,
  Tag,
  Popconfirm,
  Empty,
  Checkbox,
  Collapse,
  Grid,
} from 'antd';
import { AimOutlined, DeleteOutlined, SaveOutlined } from '@ant-design/icons';
import {
  apiFetch,
  type Banner,
  type CurrencyLedger,
  type ForecastPlan,
  type PityState,
} from '@/lib/api-client';
import { useApp } from '@/lib/app-context';
import { useI18n } from '@/lib/i18n';
import { GAME_CATALOG } from '@/lib/games';
import {
  TARGET_PRESETS,
  calculateMultiTargetPulls,
  formatCharRank,
  formatGoalCode,
  formatWeaponRank,
} from '@/lib/planner-math';
import { BannerSplash, GameIcon, UnitThumb } from '@/components/AssetPlaceholders';

const { Title, Text } = Typography;

export default function PlannerPage() {
  const { message } = App.useApp();
  const { user, activeProfile, setAddGameModalOpen } = useApp();
  const { t } = useI18n();
  const screens = Grid.useBreakpoint();
  const isMobile = Object.keys(screens).length > 0 && !screens.md;

  const [ledger, setLedger] = useState<CurrencyLedger | null>(null);
  const [pityStates, setPityStates] = useState<PityState[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [forecasts, setForecasts] = useState<ForecastPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingLedger, setSavingLedger] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [syncPityOnSave, setSyncPityOnSave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form] = Form.useForm();
  const requestSeqRef = useRef(0);

  // Target & multi-copy planner controls
  const [selectedCharBannerId, setSelectedCharBannerId] = useState<string | undefined>(undefined);
  const [selectedWeaponBannerId, setSelectedWeaponBannerId] = useState<string | undefined>(undefined);
  const [targetCharCopies, setTargetCharCopies] = useState<number>(1);
  const [targetWeaponCopies, setTargetWeaponCopies] = useState<number>(0);
  const [ownedCharCopies, setOwnedCharCopies] = useState<number>(0);
  const [ownedWeaponCopies, setOwnedWeaponCopies] = useState<number>(0);

  // Local what-if pity overrides synced to loaded pity states
  const [charPityOverride, setCharPityOverride] = useState<number>(0);
  const [charGuaranteedOverride, setCharGuaranteedOverride] = useState<boolean>(false);
  const [weaponPityOverride, setWeaponPityOverride] = useState<number>(0);
  const [weaponGuaranteedOverride, setWeaponGuaranteedOverride] = useState<boolean>(false);

  const gameMeta = activeProfile ? GAME_CATALOG[activeProfile.gameKey] : GAME_CATALOG.wuwa;

  const load = useCallback(async () => {
    const reqId = ++requestSeqRef.current;
    setLedger(null);
    setPityStates([]);
    setForecasts([]);
    setSelectedCharBannerId(undefined);
    setSelectedWeaponBannerId(undefined);
    form.resetFields();

    setLoading(true);
    setError(null);
    try {
      const targetGameKey = activeProfile?.gameKey || 'wuwa';
      const [bannerRes, ledgerRes, pityRes, forecastRes] = await Promise.all([
        apiFetch<Banner[]>(`/api/v1/banners?gameKey=${targetGameKey}`, { skipAuthRedirect: true }),
        activeProfile
          ? apiFetch<CurrencyLedger>(`/api/v1/profiles/${activeProfile.id}/ledger`)
          : Promise.resolve(null),
        activeProfile
          ? apiFetch<PityState[]>(`/api/v1/profiles/${activeProfile.id}/pity`)
          : Promise.resolve([] as PityState[]),
        activeProfile
          ? apiFetch<ForecastPlan[]>(`/api/v1/profiles/${activeProfile.id}/forecasts`)
          : Promise.resolve([] as ForecastPlan[]),
      ]);
      if (reqId !== requestSeqRef.current) return;

      const gameBanners = Array.isArray(bannerRes) ? bannerRes : [];
      const safePity = Array.isArray(pityRes) ? pityRes : [];
      const safeForecasts = Array.isArray(forecastRes) ? forecastRes : [];
      setBanners(gameBanners);
      setLedger(ledgerRes);
      setPityStates(safePity);
      setForecasts(safeForecasts);

      const cp = safePity.find((p) => p.bannerType === 'featured_character');
      const wp = safePity.find((p) => p.bannerType === 'featured_weapon');
      setCharPityOverride(cp?.currentPity ?? 0);
      setCharGuaranteedOverride(Boolean(cp?.guaranteedNext));
      setWeaponPityOverride(wp?.currentPity ?? 0);
      setWeaponGuaranteedOverride(Boolean(wp?.guaranteedNext));

      const charList = gameBanners.filter((b) => b.bannerType === 'featured_character');
      const weaponList = gameBanners.filter((b) => b.bannerType === 'featured_weapon');
      const latestPlan = safeForecasts[0];

      if (latestPlan) {
        const matchPrimary = gameBanners.find((b) => b.id === latestPlan.bannerId);
        if (matchPrimary?.bannerType === 'featured_weapon') {
          setSelectedCharBannerId(charList[0]?.id);
          setSelectedWeaponBannerId(matchPrimary.id);
        } else {
          setSelectedCharBannerId(latestPlan.bannerId || charList[0]?.id);
          setSelectedWeaponBannerId(latestPlan.weaponBannerId || weaponList[0]?.id);
        }
        setTargetCharCopies(latestPlan.targetCopies);
        setTargetWeaponCopies(latestPlan.targetWeaponCopies ?? 0);
        setOwnedCharCopies(latestPlan.ownedCharCopies ?? 0);
        setOwnedWeaponCopies(latestPlan.ownedWeaponCopies ?? 0);
      } else {
        setSelectedCharBannerId(charList[0]?.id);
        setSelectedWeaponBannerId(weaponList[0]?.id);
        setTargetCharCopies(1);
        setTargetWeaponCopies(0);
        setOwnedCharCopies(0);
        setOwnedWeaponCopies(0);
      }
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load planner');
    } finally {
      if (reqId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [activeProfile, form]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!loading && ledger) {
      form.setFieldsValue(ledger);
    }
  }, [loading, ledger, form]);

  const charBanners = useMemo(
    () => banners.filter((b) => b.bannerType === 'featured_character'),
    [banners]
  );
  const weaponBanners = useMemo(
    () => banners.filter((b) => b.bannerType === 'featured_weapon'),
    [banners]
  );

  const handleSaveLedger = async (values: Partial<CurrencyLedger>) => {
    if (!activeProfile) return;
    setSavingLedger(true);
    try {
      const updated = await apiFetch<CurrencyLedger>(`/api/v1/profiles/${activeProfile.id}/ledger/adjust`, {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setLedger(updated);
      message.success('Currency ledger updated.');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to update ledger');
    } finally {
      setSavingLedger(false);
    }
  };

  const dailyIncome = ledger?.dailyIncome ?? 60;
  const currentPulls = ledger
    ? Math.floor((ledger.premiumCurrency + ledger.eventBonus) / gameMeta.pullCost) + ledger.pullTickets
    : 0;

  const projection = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const day = i + 1;
        const projectedCurrency = (ledger?.premiumCurrency ?? 0) + (ledger?.eventBonus ?? 0) + dailyIncome * day;
        const totalPulls = Math.floor(projectedCurrency / gameMeta.pullCost) + (ledger?.pullTickets ?? 0);
        return { day, projectedCurrency, totalPulls };
      }),
    [ledger, dailyIncome, gameMeta.pullCost]
  );

  const day14Pulls = projection[13]?.totalPulls ?? currentPulls;
  const plannedHorizonBonus = Math.max(0, day14Pulls - currentPulls);

  const goalCalc = useMemo(
    () =>
      calculateMultiTargetPulls({
        gameKey: gameMeta.gameKey,
        targetCharCopies,
        targetWeaponCopies,
        ownedCharCopies,
        ownedWeaponCopies,
        charCurrentPity: charPityOverride,
        charGuaranteed: charGuaranteedOverride,
        weaponCurrentPity: weaponPityOverride,
        weaponGuaranteed: weaponGuaranteedOverride,
        availablePulls: day14Pulls,
      }),
    [
      gameMeta.gameKey,
      targetCharCopies,
      targetWeaponCopies,
      ownedCharCopies,
      ownedWeaponCopies,
      charPityOverride,
      charGuaranteedOverride,
      weaponPityOverride,
      weaponGuaranteedOverride,
      day14Pulls,
    ]
  );

  const baselineE0 = useMemo(
    () =>
      calculateMultiTargetPulls({
        gameKey: gameMeta.gameKey,
        targetCharCopies: 1,
        targetWeaponCopies: 0,
        ownedCharCopies: 0,
        ownedWeaponCopies: 0,
        charCurrentPity: charPityOverride,
        charGuaranteed: charGuaranteedOverride,
        weaponCurrentPity: weaponPityOverride,
        weaponGuaranteed: weaponGuaranteedOverride,
        availablePulls: day14Pulls,
      }),
    [
      gameMeta.gameKey,
      charPityOverride,
      charGuaranteedOverride,
      weaponPityOverride,
      weaponGuaranteedOverride,
      day14Pulls,
    ]
  );

  const goalCode = formatGoalCode(gameMeta.gameKey, targetCharCopies, targetWeaponCopies);
  const baseE0Code = formatGoalCode(gameMeta.gameKey, 1, 0);
  const selectedCharBanner = charBanners.find((b) => b.id === selectedCharBannerId);
  const selectedWeaponBanner = weaponBanners.find((b) => b.id === selectedWeaponBannerId);

  const handleSaveTargetPlan = async () => {
    if (!activeProfile) {
      message.warning('Sign in to save a target forecast plan.');
      return;
    }
    const primaryBannerId =
      targetCharCopies > 0
        ? selectedCharBannerId || selectedWeaponBannerId
        : selectedWeaponBannerId || selectedCharBannerId;
    if (!primaryBannerId) {
      message.warning('No active or upcoming banner found for this game yet.');
      return;
    }
    if (targetCharCopies + targetWeaponCopies < 1) {
      message.warning('Select at least 1 character or weapon target copy.');
      return;
    }
    setSavingPlan(true);
    try {
      if (syncPityOnSave) {
        const [updatedCharPity, updatedWeaponPity] = await Promise.all([
          apiFetch<PityState>(`/api/v1/profiles/${activeProfile.id}/pity/featured_character`, {
            method: 'PUT',
            body: JSON.stringify({
              currentPity: charPityOverride,
              hardPity: gameMeta.hardPity,
              softPityStart: gameMeta.softPityStart,
              guaranteedNext: charGuaranteedOverride,
            }),
          }),
          apiFetch<PityState>(`/api/v1/profiles/${activeProfile.id}/pity/featured_weapon`, {
            method: 'PUT',
            body: JSON.stringify({
              currentPity: weaponPityOverride,
              hardPity: gameMeta.weaponHardPity,
              softPityStart: gameMeta.weaponSoftPityStart,
              guaranteedNext: gameMeta.weaponMaxFails === 0 ? true : weaponGuaranteedOverride,
            }),
          }),
        ]);
        setPityStates((prev) => {
          const others = prev.filter((p) => p.bannerType !== 'featured_character' && p.bannerType !== 'featured_weapon');
          return [...others, updatedCharPity, updatedWeaponPity];
        });
      }

      await apiFetch<ForecastPlan>(`/api/v1/profiles/${activeProfile.id}/forecasts`, {
        method: 'POST',
        body: JSON.stringify({
          bannerId: primaryBannerId,
          weaponBannerId: targetWeaponCopies > 0 ? selectedWeaponBannerId || null : null,
          targetCopies: targetCharCopies,
          targetWeaponCopies,
          ownedCharCopies,
          ownedWeaponCopies,
          plannedPulls: plannedHorizonBonus,
        }),
      });
      const updatedPlans = await apiFetch<ForecastPlan[]>(`/api/v1/profiles/${activeProfile.id}/forecasts`);
      setForecasts(updatedPlans || []);
      message.success(`Saved ${goalCode} plan.`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to save forecast plan');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleLoadPlan = (fp: ForecastPlan) => {
    const matchPrimary = banners.find((b) => b.id === fp.bannerId);
    if (matchPrimary?.bannerType === 'featured_weapon') {
      setSelectedWeaponBannerId(matchPrimary.id);
    } else {
      if (fp.bannerId) setSelectedCharBannerId(fp.bannerId);
      if (fp.weaponBannerId) setSelectedWeaponBannerId(fp.weaponBannerId);
    }
    setTargetCharCopies(fp.targetCopies);
    setTargetWeaponCopies(fp.targetWeaponCopies ?? 0);
    setOwnedCharCopies(fp.ownedCharCopies ?? 0);
    setOwnedWeaponCopies(fp.ownedWeaponCopies ?? 0);
    message.info(`Loaded ${formatGoalCode(gameMeta.gameKey, fp.targetCopies, fp.targetWeaponCopies)} into planner.`);
  };

  const handleDeletePlan = async (planId: string) => {
    try {
      await apiFetch(`/api/v1/forecasts/${planId}`, { method: 'DELETE' });
      setForecasts((prev) => prev.filter((p) => p.id !== planId));
      message.success('Forecast plan deleted.');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Failed to delete plan');
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        title="Planner Error"
        description={error}
        action={<Button size="small" onClick={load}>{t('retry')}</Button>}
        showIcon
      />
    );
  }

  const savedCharPity = pityStates.find((p) => p.bannerType === 'featured_character');
  const savedWeaponPity = pityStates.find((p) => p.bannerType === 'featured_weapon');
  const charHardPity = savedCharPity?.hardPity ?? gameMeta.hardPity;
  const weaponHardPity = savedWeaponPity?.hardPity ?? gameMeta.weaponHardPity;

  const expectedPulls = goalCalc.expectedPulls;
  const worstCasePulls = goalCalc.worstCasePulls;
  const worstDeficit = Math.max(0, worstCasePulls - day14Pulls);
  const expectedDeficit = Math.max(0, expectedPulls - day14Pulls);
  const expectedMilestoneDay = projection.find((d) => d.totalPulls >= expectedPulls)?.day;
  const worstMilestoneDay = projection.find((d) => d.totalPulls >= worstCasePulls)?.day;
  const maxChartPulls = Math.max(1, day14Pulls, worstCasePulls, expectedPulls);
  const expectedLinePct = Math.min(100, Math.round((expectedPulls / maxChartPulls) * 100));
  const worstLinePct = Math.min(100, Math.round((worstCasePulls / maxChartPulls) * 100));

  const extraVsE0Expected = expectedPulls - baselineE0.expectedPulls;
  const extraVsE0Worst = worstCasePulls - baselineE0.worstCasePulls;

  const charRankOptions = [
    { value: 0, label: 'Skip Character' },
    ...Array.from({ length: gameMeta.charMaxCopies }, (_, i) => {
      const copies = i + 1;
      return { value: copies, label: `${formatCharRank(gameMeta.gameKey, copies)} (${copies} ${copies === 1 ? 'copy' : 'copies'})` };
    }),
  ];

  const ownedCharOptions = [
    { value: 0, label: 'Not Owned Yet' },
    ...Array.from({ length: gameMeta.charMaxCopies }, (_, i) => {
      const copies = i + 1;
      return { value: copies, label: `Already ${formatCharRank(gameMeta.gameKey, copies)}` };
    }),
  ];

  const weaponRankOptions = [
    { value: 0, label: `No ${gameMeta.weaponTerm}` },
    ...Array.from({ length: gameMeta.weaponMaxCopies }, (_, i) => {
      const copies = i + 1;
      return { value: copies, label: `${formatWeaponRank(gameMeta.gameKey, copies)} (${copies} ${copies === 1 ? 'copy' : 'copies'})` };
    }),
  ];

  const ownedWeaponOptions = [
    { value: 0, label: 'Not Owned Yet' },
    ...Array.from({ length: gameMeta.weaponMaxCopies }, (_, i) => {
      const copies = i + 1;
      return { value: copies, label: `Already ${formatWeaponRank(gameMeta.gameKey, copies)}` };
    }),
  ];

  const bannerById = new Map(banners.map((b) => [b.id, b]));

  return (
    <div className="page-stack">
      <div className="gg-page-header">
        <div>
          <Title level={1} className="page-title" style={{ margin: 0 }}>{t('crossGamePlanner')}</Title>
          {activeProfile && (
            <Space size={8} align="center" style={{ marginTop: 4 }} wrap>
              <GameIcon gameKey={gameMeta.gameKey} size={20} decorative />
              <Text type="secondary">
                {gameMeta.name} · {activeProfile.serverRegion} · UID {activeProfile.uidLabel} · {gameMeta.pullCost} {gameMeta.currencyName} / pull
              </Text>
            </Space>
          )}
        </div>
      </div>

      <Alert
        type={goalCalc.verdict === 'safe' ? 'success' : goalCalc.verdict === 'caution' ? 'info' : 'warning'}
        showIcon
        title={
          goalCalc.verdict === 'safe'
            ? `SAFE TO PULL (${goalCode}): ${day14Pulls} projected pulls cover the ${worstCasePulls}-pull worst-case guarantee (${expectedPulls} expected avg)`
            : goalCalc.verdict === 'caution'
              ? day14Pulls >= expectedPulls
                ? `ON EXPECTED PACE (${goalCode}): ${day14Pulls} projected pulls cover ${expectedPulls} expected avg, ${worstDeficit} short of ${worstCasePulls} worst-case guarantee`
                : `WITHIN REACH (${goalCode}): ${day14Pulls} projected pulls are ${expectedDeficit} short of ${expectedPulls} expected avg (${worstDeficit} short of ${worstCasePulls} worst-case)`
              : `NEED TO SAVE (${goalCode}): ${expectedDeficit} short of ${expectedPulls} expected avg (${worstDeficit} short of ${worstCasePulls} worst-case guarantee)`
        }
      />

      {/* Multi-target & pity summary strip (responsive on both mobile and desktop) */}
      <Row gutter={[12, 12]}>
        <Col xs={12} md={6}>
          <Card size="small" className="gg-kpi-card" style={{ height: '100%', ['--gg-kpi-accent' as string]: 'var(--gg-chart-proj)' }}>
            <Text className="kpi-label" type="secondary">Saved Now</Text>
            <div className="kpi-card-value tabular-nums">{currentPulls}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>{day14Pulls} pulls in 14d</Text>
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" className="gg-kpi-card" style={{ height: '100%', ['--gg-kpi-accent' as string]: 'var(--gg-active-fg)' }}>
            <Text className="kpi-label" type="secondary">Expected ({goalCode})</Text>
            <div className="kpi-card-value tabular-nums">{expectedPulls}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {extraVsE0Expected >= 0 ? `+${extraVsE0Expected}` : extraVsE0Expected} vs {baseE0Code} ({baselineE0.expectedPulls})
            </Text>
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card size="small" className="gg-kpi-card" style={{ height: '100%', ['--gg-kpi-accent' as string]: 'var(--gg-tone-soft-fg)' }}>
            <Text className="kpi-label" type="secondary">Worst-Case ({goalCode})</Text>
            <div className="kpi-card-value tabular-nums">{worstCasePulls}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {extraVsE0Worst >= 0 ? `+${extraVsE0Worst}` : extraVsE0Worst} vs {baseE0Code} ({baselineE0.worstCasePulls})
            </Text>
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card
            size="small"
            className="gg-kpi-card"
            style={{ height: '100%', ['--gg-kpi-accent' as string]: worstDeficit === 0 ? 'var(--gg-tone-early-fg)' : 'var(--gg-tone-late-fg)' }}
          >
            <Text className="kpi-label" type="secondary">Guarantee Horizon</Text>
            <div className="kpi-card-value tabular-nums">{worstDeficit === 0 ? 'Covered' : `-${worstDeficit}`}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {worstMilestoneDay
                ? `Guarantee by Day ${worstMilestoneDay}`
                : expectedMilestoneDay
                  ? `Expected by Day ${expectedMilestoneDay}`
                  : `${expectedDeficit} short of avg`}
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Eidolon / Signature Target Builder */}
      <Card
        title={
          <Space size={8} wrap>
            <AimOutlined />
            <span>Target Copy &amp; Weapon Planner ({goalCode})</span>
            <Tag color="blue">{gameMeta.shortName} Rules</Tag>
          </Space>
        }
        extra={
          <Space size={12} wrap>
            <Checkbox checked={syncPityOnSave} onChange={(e) => setSyncPityOnSave(e.target.checked)}>
              Also update saved pity counters
            </Checkbox>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={savingPlan}
              disabled={!activeProfile}
              onClick={() => void handleSaveTargetPlan()}
              style={{ minHeight: 40 }}
            >
              Save Target Plan
            </Button>
          </Space>
        }
      >
        <Space size={8} wrap style={{ marginBottom: 16 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>Quick Presets:</Text>
          {TARGET_PRESETS.map((preset) => {
            const label = preset.getLabel(gameMeta.gameKey);
            const isSelected =
              targetCharCopies === preset.targetCharCopies &&
              targetWeaponCopies === preset.targetWeaponCopies;
            return (
              <Button
                key={preset.key}
                size={isMobile ? 'middle' : 'small'}
                type={isSelected ? 'primary' : 'default'}
                style={isMobile ? { minHeight: 44, minWidth: 56 } : undefined}
                onClick={() => {
                  setTargetCharCopies(preset.targetCharCopies);
                  setTargetWeaponCopies(preset.targetWeaponCopies);
                }}
              >
                {label}
              </Button>
            );
          })}
        </Space>

        <Row gutter={[16, 16]}>
          {/* Character Track */}
          <Col xs={24} lg={12}>
            <Card
              size="small"
              title={
                <Space size={6} wrap>
                  <span>{gameMeta.charBannerName}</span>
                  <Tag>{goalCalc.additionalCharCopies} needed</Tag>
                </Space>
              }
            >
              <Row gutter={[12, 12]}>
                {selectedCharBanner && (
                  <Col xs={24}>
                    <div style={{ maxWidth: 260 }}>
                      <BannerSplash
                        featuredUnit={selectedCharBanner.featuredUnit}
                        gameKey={gameMeta.gameKey}
                        bannerType="featured_character"
                        compact
                      />
                    </div>
                  </Col>
                )}
                <Col xs={24}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    Character Banner
                  </Text>
                  <Select
                    aria-label="Character Banner"
                    style={{ width: '100%' }}
                    placeholder="Select character banner"
                    value={selectedCharBannerId}
                    onChange={(v) => setSelectedCharBannerId(v)}
                    options={charBanners.map((b) => ({
                      value: b.id,
                      label: `${b.featuredUnit} (${b.title})`,
                    }))}
                  />
                </Col>
                <Col xs={12}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    Target Rank
                  </Text>
                  <Select
                    aria-label="Target Character Rank"
                    style={{ width: '100%' }}
                    value={targetCharCopies}
                    onChange={(val) => {
                      setTargetCharCopies(val);
                      if (ownedCharCopies > val) setOwnedCharCopies(val);
                    }}
                    options={charRankOptions}
                  />
                </Col>
                <Col xs={12}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    Already Owned
                  </Text>
                  <Select
                    aria-label="Owned Character Rank"
                    style={{ width: '100%' }}
                    value={ownedCharCopies}
                    onChange={(val) => setOwnedCharCopies(val)}
                    options={ownedCharOptions}
                  />
                </Col>
                <Col xs={12}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    Current Pity (0 to {charHardPity - 1})
                  </Text>
                  <InputNumber
                    aria-label="Character Current Pity"
                    min={0}
                    max={charHardPity - 1}
                    style={{ width: '100%' }}
                    value={charPityOverride}
                    onChange={(v) => setCharPityOverride(v ?? 0)}
                  />
                </Col>
                <Col xs={12}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    Rate-Up Guarantee (50/50)
                  </Text>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 32 }}>
                    <Switch
                      aria-label="Character Guaranteed Next"
                      checked={charGuaranteedOverride}
                      onChange={setCharGuaranteedOverride}
                    />
                    <Text style={{ fontSize: 12 }}>
                      {charGuaranteedOverride ? 'Guaranteed' : '50/50 Active'}
                    </Text>
                  </div>
                </Col>
              </Row>
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--gg-border)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {selectedCharBanner ? selectedCharBanner.featuredUnit : 'Character track'}: {goalCalc.additionalCharCopies} {goalCalc.additionalCharCopies === 1 ? 'copy' : 'copies'}
                </Text>
                <Text strong className="tabular-nums" style={{ fontSize: 12 }}>
                  Avg {goalCalc.charExpectedPulls} / Max {goalCalc.charWorstCasePulls} pulls
                </Text>
              </div>
            </Card>
          </Col>

          {/* Weapon / Equivalent Track */}
          <Col xs={24} lg={12}>
            <Card
              size="small"
              title={
                <Space size={6} wrap>
                  <span>{gameMeta.weaponBannerName}</span>
                  <Tag color={gameMeta.weaponMaxFails === 0 ? 'green' : 'magenta'}>
                    {gameMeta.weaponMaxFails === 0
                      ? '100% Rate-Up'
                      : `${Math.round(gameMeta.weaponRateUpChance * 100)}% Rate-Up`}
                  </Tag>
                  <Tag>{goalCalc.additionalWeaponCopies} needed</Tag>
                </Space>
              }
            >
              <Row gutter={[12, 12]}>
                {selectedWeaponBanner && (
                  <Col xs={24}>
                    <div style={{ maxWidth: 260 }}>
                      <BannerSplash
                        featuredUnit={selectedWeaponBanner.featuredUnit}
                        gameKey={gameMeta.gameKey}
                        bannerType="featured_weapon"
                        compact
                      />
                    </div>
                  </Col>
                )}
                <Col xs={24}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    {gameMeta.weaponTerm} Banner
                  </Text>
                  <Select
                    aria-label="Weapon Banner"
                    style={{ width: '100%' }}
                    placeholder={`Select ${gameMeta.weaponTerm} banner`}
                    value={selectedWeaponBannerId}
                    onChange={(v) => setSelectedWeaponBannerId(v)}
                    options={weaponBanners.map((b) => ({
                      value: b.id,
                      label: `${b.featuredUnit} (${b.title})`,
                    }))}
                  />
                </Col>
                <Col xs={12}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    Target {gameMeta.weaponTerm}
                  </Text>
                  <Select
                    aria-label="Target Weapon Rank"
                    style={{ width: '100%' }}
                    value={targetWeaponCopies}
                    onChange={(val) => {
                      setTargetWeaponCopies(val);
                      if (ownedWeaponCopies > val) setOwnedWeaponCopies(val);
                    }}
                    options={weaponRankOptions}
                  />
                </Col>
                <Col xs={12}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    Already Owned
                  </Text>
                  <Select
                    aria-label="Owned Weapon Rank"
                    style={{ width: '100%' }}
                    value={ownedWeaponCopies}
                    onChange={(val) => setOwnedWeaponCopies(val)}
                    options={ownedWeaponOptions}
                  />
                </Col>
                <Col xs={12}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    {gameMeta.weaponTerm} Pity (0 to {weaponHardPity - 1})
                  </Text>
                  <InputNumber
                    aria-label="Weapon Current Pity"
                    min={0}
                    max={weaponHardPity - 1}
                    style={{ width: '100%' }}
                    value={weaponPityOverride}
                    onChange={(v) => setWeaponPityOverride(v ?? 0)}
                  />
                </Col>
                <Col xs={12}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    {gameMeta.gameKey === 'genshin' ? 'Fate Point (1/1)' : `${gameMeta.weaponTerm} Guarantee`}
                  </Text>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 32 }}>
                    <Switch
                      aria-label="Weapon Guaranteed Next"
                      disabled={gameMeta.weaponMaxFails === 0}
                      checked={gameMeta.weaponMaxFails === 0 ? true : weaponGuaranteedOverride}
                      onChange={setWeaponGuaranteedOverride}
                    />
                    <Text style={{ fontSize: 12 }}>
                      {gameMeta.weaponMaxFails === 0
                        ? 'Always Guaranteed'
                        : weaponGuaranteedOverride
                          ? 'Guaranteed'
                          : `${Math.round(gameMeta.weaponRateUpChance * 100)}% Rate-Up`}
                    </Text>
                  </div>
                </Col>
              </Row>
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--gg-border)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {selectedWeaponBanner ? selectedWeaponBanner.featuredUnit : gameMeta.weaponTerm}: {goalCalc.additionalWeaponCopies} {goalCalc.additionalWeaponCopies === 1 ? 'copy' : 'copies'}
                </Text>
                <Text strong className="tabular-nums" style={{ fontSize: 12 }}>
                  Avg {goalCalc.weaponExpectedPulls} / Max {goalCalc.weaponWorstCasePulls} pulls
                </Text>
              </div>
            </Card>
          </Col>
        </Row>

        {/* Baseline comparison strip */}
        <div
          style={{
            marginTop: 16,
            padding: '10px 14px',
            borderRadius: 8,
            background: 'var(--gg-surface-muted)',
            border: '1px solid var(--gg-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <Text style={{ fontSize: 13 }}>
            Compared against fresh <Text strong>{baseE0Code}</Text> ({baselineE0.expectedPulls} avg / {baselineE0.worstCasePulls} max):{' '}
            <Text strong>{goalCode}</Text> requires{' '}
            <Text strong className="tabular-nums">{expectedPulls}</Text> expected pulls ({extraVsE0Expected >= 0 ? `+${extraVsE0Expected}` : extraVsE0Expected}) and{' '}
            <Text strong className="tabular-nums">{worstCasePulls}</Text> worst-case pulls ({extraVsE0Worst >= 0 ? `+${extraVsE0Worst}` : extraVsE0Worst}).
          </Text>
          <Text type="secondary" className="tabular-nums" style={{ fontSize: 12 }}>
            {(expectedPulls * gameMeta.pullCost).toLocaleString()} to {(worstCasePulls * gameMeta.pullCost).toLocaleString()} {gameMeta.currencyName}
          </Text>
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <Card id="ledger" title="Currency & Ticket Ledger">
            {!activeProfile && (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12 }}
                title={user ? 'Add a game profile to save your currency ledger.' : 'Sign in to save your currency balance across sessions.'}
                action={
                  user ? (
                    <Button size="small" type="primary" onClick={() => setAddGameModalOpen(true)}>
                      Add Game
                    </Button>
                  ) : undefined
                }
              />
            )}
            <Form form={form} layout="vertical" onFinish={handleSaveLedger}>
              <Form.Item label={gameMeta.currencyName} name="premiumCurrency">
                <InputNumber min={0} style={{ width: '100%' }} disabled={!activeProfile} />
              </Form.Item>
              <Form.Item label={gameMeta.ticketName} name="pullTickets">
                <InputNumber min={0} style={{ width: '100%' }} disabled={!activeProfile} />
              </Form.Item>
              <Form.Item
                label={gameMeta.exchangeName}
                name="exchangeCurrency"
                extra="Tracked as shop reserve (not auto-converted to pulls)."
              >
                <InputNumber min={0} style={{ width: '100%' }} disabled={!activeProfile} />
              </Form.Item>
              <Form.Item label="Event Bonus" name="eventBonus">
                <InputNumber min={0} style={{ width: '100%' }} disabled={!activeProfile} />
              </Form.Item>
              <Form.Item label="Daily Income" name="dailyIncome">
                <InputNumber min={0} style={{ width: '100%' }} disabled={!activeProfile} />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={savingLedger} disabled={!activeProfile} block style={{ minHeight: 44 }}>
                {t('save')}
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={15}>
          <Card
            title={`14-Day Cumulative Savings Projection (${goalCode})`}
            extra={
              <Text type="secondary" className="tabular-nums" style={{ fontSize: 12 }}>
                Avg {expectedPulls} / Max {worstCasePulls} pulls
              </Text>
            }
          >
            <div
              style={{
                padding: isMobile ? '12px 0 8px' : '16px 12px 10px',
                borderRadius: 10,
                background: 'var(--gg-surface-muted)',
                border: '1px solid var(--gg-border)',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: isMobile ? 3 : 8,
                  height: 170,
                }}
                aria-label="14-day cumulative pull projection chart"
              >
                {expectedPulls > 0 && !isMobile && (
                  <div
                    title={`Expected (${expectedPulls} pulls)`}
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: `${expectedLinePct}%`,
                      borderTop: '1px dashed var(--gg-tone-soft-fg)',
                      pointerEvents: 'none',
                      zIndex: 1,
                    }}
                  />
                )}
                {worstCasePulls > 0 && !isMobile && (
                  <div
                    title={`Worst-Case Guarantee (${worstCasePulls} pulls)`}
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: `${worstLinePct}%`,
                      borderTop: '1px dashed var(--gg-chart-safe)',
                      pointerEvents: 'none',
                      zIndex: 1,
                    }}
                  />
                )}
                {projection.map((d) => {
                  const heightPct = Math.min(100, Math.round((d.totalPulls / maxChartPulls) * 100));
                  const metWorst = d.totalPulls >= worstCasePulls;
                  const metExpected = d.totalPulls >= expectedPulls;
                  return (
                    <Tooltip key={d.day} title={`Day ${d.day}: ${d.totalPulls} pulls (${d.projectedCurrency.toLocaleString()} ${gameMeta.currencyName})`}>
                      <div
                        tabIndex={0}
                        aria-label={`Day ${d.day}: ${d.totalPulls} pulls`}
                        style={{
                          flex: 1,
                          height: `${Math.max(8, heightPct)}%`,
                          background: metWorst
                            ? 'var(--gg-chart-safe, #065F46)'
                            : metExpected
                              ? 'var(--gg-tone-soft-fg, #B45309)'
                              : 'var(--gg-chart-proj, #1E40AF)',
                          borderRadius: '4px 4px 0 0',
                          position: 'relative',
                          zIndex: 2,
                        }}
                      />
                    </Tooltip>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: isMobile ? 3 : 8, marginTop: 8 }}>
                {projection.map((d) => (
                  <Text key={d.day} type="secondary" style={{ flex: 1, textAlign: 'center', fontSize: 10 }}>
                    {isMobile ? (d.day % 2 === 1 || d.day === 14 ? String(d.day) : '') : `D${d.day}`}
                  </Text>
                ))}
              </div>
            </div>
            <Space style={{ justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', marginTop: 10 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Day 1 ({projection[0]?.totalPulls} pulls) to Day 14 ({day14Pulls} pulls)
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Green: Guarantee / Amber: Expected / Blue: Saving
              </Text>
            </Space>

            <Collapse
              ghost
              style={{ marginTop: 12 }}
              items={[
                {
                  key: 'daily-table',
                  label: 'Daily Breakdown Table',
                  children: (
                    <Table
                      size="small"
                      scroll={isMobile ? undefined : { x: 'max-content' }}
                      pagination={{ pageSize: 7 }}
                      dataSource={projection}
                      rowKey="day"
                      columns={[
                        { title: 'Day', dataIndex: 'day', key: 'day', render: (d: number) => (isMobile ? `D${d}` : `Day ${d}`) },
                        { title: gameMeta.currencyName, dataIndex: 'projectedCurrency', key: 'projectedCurrency', className: 'tabular-nums' },
                        { title: isMobile ? 'Pulls' : 'Total Pulls', dataIndex: 'totalPulls', key: 'totalPulls', className: 'tabular-nums' },
                      ]}
                    />
                  ),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>

      {activeProfile && (
        <Card title={`Saved Forecast Plans (${forecasts.length})`}>
          {forecasts.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No saved plans yet. Configure a character or weapon target above and click Save Target Plan."
            />
          ) : (
            <Space orientation="vertical" size={10} style={{ width: '100%' }}>
              {forecasts.map((fp) => {
                const primaryBanner = bannerById.get(fp.bannerId);
                const weaponBanner = fp.weaponBannerId ? bannerById.get(fp.weaponBannerId) : undefined;
                const code = formatGoalCode(gameMeta.gameKey, fp.targetCopies, fp.targetWeaponCopies);
                const verdictColor = fp.verdict === 'safe' ? 'green' : fp.verdict === 'caution' ? 'gold' : 'red';
                return (
                  <div
                    key={fp.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--gg-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Space size={8} wrap align="center">
                      <Tag color={verdictColor}>{fp.verdict.toUpperCase()}</Tag>
                      <Tag color="blue">{code}</Tag>
                      {primaryBanner && (
                        <UnitThumb
                          unitName={primaryBanner.featuredUnit}
                          gameKey={gameMeta.gameKey}
                          bannerType={primaryBanner.bannerType}
                          size={22}
                        />
                      )}
                      <Text strong>{primaryBanner?.featuredUnit || 'Target Character'}</Text>
                      {weaponBanner && (
                        <Space size={4} align="center">
                          <Text type="secondary" style={{ fontSize: 12 }}>+</Text>
                          <UnitThumb
                            unitName={weaponBanner.featuredUnit}
                            gameKey={gameMeta.gameKey}
                            bannerType="featured_weapon"
                            size={20}
                          />
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {weaponBanner.featuredUnit}
                          </Text>
                        </Space>
                      )}
                      {fp.ownedCharCopies > 0 && (
                        <Tag>{`Owned ${formatCharRank(gameMeta.gameKey, fp.ownedCharCopies)}`}</Tag>
                      )}
                    </Space>
                    <Space size={10} wrap>
                      <Text className="tabular-nums" style={{ fontSize: 12 }}>
                        Avg {fp.expectedPulls} / Max {fp.worstCasePulls} pulls
                      </Text>
                      <Button size="small" onClick={() => handleLoadPlan(fp)}>
                        Load
                      </Button>
                      <Popconfirm title="Delete forecast plan?" onConfirm={() => void handleDeletePlan(fp.id)}>
                        <Button size="small" danger icon={<DeleteOutlined />} aria-label={`Delete ${primaryBanner?.featuredUnit || 'forecast'} plan`}>
                          Delete
                        </Button>
                      </Popconfirm>
                    </Space>
                  </div>
                );
              })}
            </Space>
          )}
        </Card>
      )}
    </div>
  );
}
