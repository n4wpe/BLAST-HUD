import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clapperboard,
  Copy,
  Download,
  Eye,
  FileCode2,
  FolderOpen,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Search,
  Send,
  Sliders,
  Terminal,
  Trash2,
  UserPen,
  Video,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useUiTranslation } from '../../context/LanguageContext';
import { useSmartObserver } from '../../context/SmartObserverContext';
import { useStageX } from '../../context/StageXContext';
import {
  applyHlaeNameOverrides,
  applyHlaeXray,
  checkLatestHlaeRelease,
  exportHlaeCampathXml,
  exportHlaeCfgPreset,
  fetchHlaeStatus,
  importHlaeCampathXml,
  installHlaeGsiConfig,
  installHlaeVersion,
  killVconsole2Process,
  launchHlaeForGame,
  pickHlaeExeNative,
  rescanHlaePaths,
  saveAndApplyHlaeToNetcon,
  saveHlaeConfig,
  sendHlaeCommands,
  type HlaeConfig,
  type HlaeGameTarget,
  type HlaeNameOverrideEntry,
  type HlaeStatusResponse,
  type HlaeTargetGameSetting,
  type HlaeXrayMode,
} from '../../services/hlaeClient';
import { AdminSubNav, usePersistedSubTab, type AdminSubNavItem } from '../shared/AdminSubNav';

type HlaeSubTabId = 'setup' | 'xray' | 'names' | 'campath';
const HLAE_SUBTAB_IDS: readonly HlaeSubTabId[] = ['setup', 'xray', 'names', 'campath'] as const;

export function HlaePage() {
  const { live, preferredCsVersion, showCsgoUi } = useStageX();
  const { effectiveEndpointUrl, commandToken } = useSmartObserver();
  const { ui, tr } = useUiTranslation();

  const [activeTab, setActiveTab] = usePersistedSubTab<HlaeSubTabId>(
    'hlae_v1',
    HLAE_SUBTAB_IDS,
    'setup',
  );

  const [status, setStatus] = useState<HlaeStatusResponse | null>(null);
  const [draft, setDraft] = useState<HlaeConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [xmlImportDraft, setXmlImportDraft] = useState('');

  const apiOpts = useMemo(
    () => ({
      endpointUrl: effectiveEndpointUrl,
      token: commandToken,
    }),
    [effectiveEndpointUrl, commandToken],
  );

  const hydrateFromStatus = useCallback((next: HlaeStatusResponse | null) => {
    setStatus(next);
    if (next?.config) {
      setDraft(next.config);
    }
  }, []);

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const next = await fetchHlaeStatus(apiOpts);
      hydrateFromStatus(next);
    } finally {
      setIsLoading(false);
    }
  }, [apiOpts, hydrateFromStatus]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const defaultLaunchTarget: HlaeGameTarget =
    draft?.targetGame === 'CSGO_LEGACY'
      ? 'CSGO_LEGACY'
      : draft?.targetGame === 'CS2'
      ? 'CS2'
      : preferredCsVersion === 'CSGO_LEGACY'
      ? 'CSGO_LEGACY'
      : 'CS2';

  const runAction = async (key: string, fn: () => Promise<void>) => {
    if (busyAction) return;
    setBusyAction(key);
    setFeedback(null);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  };

  const handleLaunch = (game: HlaeGameTarget) =>
    runAction(`launch-${game}`, async () => {
      if (draft) {
        await saveHlaeConfig(
          {
            hlaeDir: draft.hlaeDir,
            cs2ExePath: draft.cs2ExePath,
            csgoExePath: draft.csgoExePath,
            targetGame: draft.targetGame,
            launchArgs: draft.launchArgs,
          },
          apiOpts,
        );
      }
      const res = await launchHlaeForGame(game, apiOpts);
      if (res.status) hydrateFromStatus(res.status);
      if (res.ok) {
        setFeedback({
          kind: 'ok',
          text:
            game === 'CS2'
              ? tr('Launched CS2 with HLAE and synced GSI/MIRV.', '已通过 HLAE 启动 CS2 并自动同步 GSI/MIRV。')
              : tr('Launched CS:GO Legacy with HLAE.', '已通过 HLAE 启动 CS:GO。'),
        });
      } else {
        setFeedback({
          kind: 'err',
          text: res.error || tr('Failed to launch HLAE.', '启动 HLAE 失败。'),
        });
      }
    });

  const handleRescan = () =>
    runAction('rescan', async () => {
      const next = await rescanHlaePaths(apiOpts);
      if (next) {
        hydrateFromStatus(next);
        setFeedback({
          kind: 'ok',
          text: tr('Rescanned HLAE and CS installations.', '已重新扫描本机 HLAE 与 CS 安装路径。'),
        });
      } else {
        setFeedback({
          kind: 'err',
          text: tr('Could not reach local HLAE bridge.', '无法连接本地 HLAE 服务。'),
        });
      }
    });

  const handleBrowse = (kind: 'hlae' | 'cs2' | 'csgo') =>
    runAction(`browse-${kind}`, async () => {
      const initialDir =
        kind === 'hlae' ? draft?.hlaeDir : kind === 'cs2' ? draft?.cs2ExePath : draft?.csgoExePath;
      const res = await pickHlaeExeNative(kind, initialDir, apiOpts);
      if (res.cancelled) return;
      if (!res.ok || !res.path) {
        setFeedback({
          kind: 'err',
          text:
            res.error ||
            tr('Native file picker is only available on Windows hosts.', '文件选择器仅支持在 Windows 主机上使用。'),
        });
        return;
      }
      setDraft((prev) => {
        if (!prev) return prev;
        if (kind === 'hlae') return { ...prev, hlaeDir: res.path ?? prev.hlaeDir };
        if (kind === 'cs2') return { ...prev, cs2ExePath: res.path ?? prev.cs2ExePath };
        return { ...prev, csgoExePath: res.path ?? prev.csgoExePath };
      });
    });

  const handleSaveConfig = () =>
    runAction('save', async () => {
      if (!draft) return;
      const res = await saveHlaeConfig(draft, apiOpts);
      if (res.status) hydrateFromStatus(res.status);
      setFeedback(
        res.ok
          ? { kind: 'ok', text: tr('HLAE configuration saved.', 'HLAE 配置已保存。') }
          : { kind: 'err', text: res.error || tr('Failed to save HLAE config.', '保存 HLAE 配置失败。') },
      );
    });

  const handleSaveAndApply = () =>
    runAction('save-apply', async () => {
      if (!draft) return;
      const res = await saveAndApplyHlaeToNetcon(draft, apiOpts);
      if (res.status) hydrateFromStatus(res.status);
      setFeedback(
        res.ok
          ? {
              kind: 'ok',
              text: tr(
                `Saved and pushed ${res.commandCount ?? 0} MIRV commands to CS.`,
                `已保存并向 CS 推送 ${res.commandCount ?? 0} 条 MIRV 指令。`,
              ),
            }
          : { kind: 'err', text: res.error || tr('Failed to apply via NetCon.', '推送 NetCon 指令失败。') },
      );
    });

  const handleInstallLatest = () =>
    runAction('install', async () => {
      await checkLatestHlaeRelease(apiOpts);
      const res = await installHlaeVersion(draft?.hlaeDir || undefined, undefined, apiOpts);
      if (res.status) hydrateFromStatus(res.status);
      setFeedback(
        res.ok
          ? {
              kind: 'ok',
              text: tr(
                `Installed HLAE ${res.release?.version || ''} to ${res.installDir || ''}.`,
                `已安装 HLAE ${res.release?.version || ''} 至 ${res.installDir || ''}。`,
              ),
            }
          : { kind: 'err', text: res.error || tr('Failed to download/install HLAE.', '下载或安装 HLAE 失败。') },
      );
    });

  const handleSyncGsi = (game: HlaeGameTarget) =>
    runAction(`sync-gsi-${game}`, async () => {
      const res = await installHlaeGsiConfig(game, apiOpts);
      if (res.status) hydrateFromStatus(res.status);
      setFeedback(
        res.ok
          ? { kind: 'ok', text: tr(`GSI config synced: ${res.filePath || ''}`, `GSI 配置已同步：${res.filePath || ''}`) }
          : { kind: 'err', text: res.error || tr('Failed to write GSI config.', '写入 GSI 配置失败。') },
      );
    });

  const handleKillVconsole2 = () =>
    runAction('kill-vconsole2', async () => {
      const res = await killVconsole2Process(apiOpts);
      setFeedback(
        res.ok
          ? { kind: 'ok', text: res.detail || tr('vconsole2 closed.', '已关闭 vconsole2。') }
          : { kind: 'err', text: res.error || tr('Failed to close vconsole2.', '关闭 vconsole2 失败。') },
      );
    });

  const handleExportCfg = () =>
    runAction('export-cfg', async () => {
      const res = await exportHlaeCfgPreset(apiOpts);
      setFeedback(
        res.ok
          ? {
              kind: 'ok',
              text: res.filePath
                ? tr(`Exported CFG preset to ${res.filePath}`, `已导出 CFG 预设至 ${res.filePath}`)
                : tr('Exported HLAE CFG preset.', '已导出 HLAE CFG 预设。'),
            }
          : { kind: 'err', text: res.error || tr('Failed to export CFG preset.', '导出 CFG 预设失败。') },
      );
    });

  const handleApplyXray = () =>
    runAction('apply-xray', async () => {
      if (!draft) return;
      const res = await applyHlaeXray(draft.xray, apiOpts);
      if (res.status) hydrateFromStatus(res.status);
      setFeedback(
        res.ok
          ? { kind: 'ok', text: tr('Applied CT/T X-Ray colors live.', '已实时应用 CT/T 透视描边颜色。') }
          : { kind: 'err', text: res.error || tr('Failed to apply X-Ray.', '应用透视描边失败。') },
      );
    });

  const handleApplyNames = () =>
    runAction('apply-names', async () => {
      if (!draft) return;
      const res = await applyHlaeNameOverrides(draft.nameOverrides, apiOpts);
      if (res.status) hydrateFromStatus(res.status);
      setFeedback(
        res.ok
          ? { kind: 'ok', text: tr('Applied in-game name overrides live.', '已实时应用游戏内选手改名。') }
          : { kind: 'err', text: res.error || tr('Failed to apply name overrides.', '应用改名失败。') },
      );
    });

  const handlePopulateLivePlayers = () => {
    if (!draft) return;
    const existingIds = new Set(draft.nameOverrides.map((e) => e.identifier));
    const additions: HlaeNameOverrideEntry[] = [];
    for (const p of live.players) {
      if (!p.steamId64 || existingIds.has(p.steamId64)) continue;
      additions.push({
        id: `override-${p.steamId64}`,
        matchBy: 'xuid',
        identifier: p.steamId64,
        originalName: p.name,
        overrideName: p.name,
        teamSide: p.teamSide === 'CT' || p.teamSide === 'T' ? p.teamSide : '',
        enabled: true,
      });
    }
    if (additions.length === 0) {
      setFeedback({
        kind: 'err',
        text: tr('No new live GSI players to import.', '当前没有可导入的新 GSI 选手。'),
      });
      return;
    }
    setDraft({ ...draft, nameOverrides: [...draft.nameOverrides, ...additions] });
  };

  const handleSendCampathCmd = (cmd: string) =>
    runAction(`campath-${cmd}`, async () => {
      const res = await sendHlaeCommands(cmd, 'hlae-campath', apiOpts);
      setFeedback(
        res.ok
          ? { kind: 'ok', text: `→ ${cmd}` }
          : { kind: 'err', text: res.error || tr('Failed to send command.', '发送指令失败。') },
      );
    });

  const handleImportCampathXml = () =>
    runAction('import-xml', async () => {
      if (!xmlImportDraft.trim()) return;
      const res = await importHlaeCampathXml(xmlImportDraft, apiOpts);
      if (res.status) hydrateFromStatus(res.status);
      setFeedback(
        res.ok
          ? {
              kind: 'ok',
              text: tr(
                `Imported ${res.importedCount ?? 0} campath keyframes.`,
                `已导入 ${res.importedCount ?? 0} 个镜头路径关键帧。`,
              ),
            }
          : { kind: 'err', text: res.error || tr('Invalid Campath XML.', '无效的 Campath XML。') },
      );
    });

  const handleExportCampathXml = () =>
    runAction('export-xml', async () => {
      const res = await exportHlaeCampathXml(apiOpts);
      setFeedback(
        res.ok
          ? {
              kind: 'ok',
              text: res.filePath
                ? tr(`Exported Campath XML to ${res.filePath}`, `已导出镜头路径 XML 至 ${res.filePath}`)
                : tr('Exported Campath XML.', '已导出镜头路径 XML。'),
            }
          : { kind: 'err', text: res.error || tr('Failed to export Campath XML.', '导出镜头路径 XML 失败。') },
      );
    });

  const navItems: ReadonlyArray<AdminSubNavItem<HlaeSubTabId>> = [
    { id: 'setup', label: ui.hlae.tabs.setup, icon: Wrench },
    { id: 'xray', label: ui.hlae.tabs.xray, icon: Eye },
    { id: 'names', label: ui.hlae.tabs.names, icon: UserPen },
    { id: 'campath', label: ui.hlae.tabs.campath, icon: Video },
  ];

  const launchPreview =
    defaultLaunchTarget === 'CSGO_LEGACY'
      ? status?.csgoLaunchCommandPreview || status?.launchCommandPreview || ''
      : status?.launchCommandPreview || '';

  const copyLaunchPreview = async () => {
    if (!launchPreview) return;
    try {
      await navigator.clipboard.writeText(launchPreview);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const hlaeReady = Boolean(status?.resolved?.exeExists);
  const cs2Ready = Boolean(status?.resolved?.cs2ExeExists);
  const gsiSynced = Boolean(status?.gsiConfig?.installed && !status?.gsiConfig?.needsSync);

  return (
    <main
      data-testid="hlae-page"
      className="stagex-admin-panel font-sans min-h-screen bg-[#FAFAFA] text-[#0F172A]"
    >
      <AdminSubNav
        pageKey="hlae"
        items={navItems}
        activeId={activeTab}
        onChange={setActiveTab}
        maxWidthClass="max-w-[1440px]"
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="hlae-hero-launch-btn"
              disabled={Boolean(busyAction)}
              onClick={() => void handleLaunch(defaultLaunchTarget)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {busyAction?.startsWith('launch-') ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Rocket className="w-3.5 h-3.5" />
              )}
              <span>
                {defaultLaunchTarget === 'CSGO_LEGACY'
                  ? tr('Launch CS:GO via HLAE', '通过 HLAE 启动 CS:GO')
                  : tr('Launch CS2 via HLAE', '通过 HLAE 启动 CS2')}
              </span>
            </button>
            <button
              type="button"
              data-testid="hlae-save-btn"
              disabled={!draft || Boolean(busyAction)}
              onClick={() => void handleSaveConfig()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{tr('Save', '保存')}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={isLoading || Boolean(busyAction)}
              title={ui.common.refresh}
              aria-label={ui.common.refresh}
              className="inline-flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      />

      <div className="max-w-[1440px] mx-auto px-6 py-5 space-y-4">
        {/* Hero Status & Spotlight Launcher Card */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <Clapperboard className="w-4 h-4 text-[#0284C7] shrink-0" />
              <h1 className="text-base font-bold text-[#0F172A]">{ui.hlae.pageTitle}</h1>
            </div>
            <p className="text-xs text-slate-500">{ui.hlae.pageSubtitle}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-medium">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border ${
                  hlaeReady
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-amber-50 border-amber-200 text-amber-700'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${hlaeReady ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {hlaeReady
                  ? tr(`HLAE Ready${status?.resolved.installedVersion ? ` (${status.resolved.installedVersion})` : ''}`, `HLAE 就绪${status?.resolved.installedVersion ? ` (${status.resolved.installedVersion})` : ''}`)
                  : tr('HLAE Not Found', '未检测到 HLAE')}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border ${
                  cs2Ready
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${cs2Ready ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                {cs2Ready ? tr('CS2 Detected', '已检测到 CS2') : tr('CS2 Path Needed', '需配置 CS2 路径')}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border ${
                  gsiSynced
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-amber-50 border-amber-200 text-amber-700'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${gsiSynced ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {gsiSynced ? tr('GSI Synced', 'GSI 已同步') : tr('GSI Needs Sync', 'GSI 待同步')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="hlae-launch-cs2-btn"
              disabled={Boolean(busyAction)}
              onClick={() => void handleLaunch('CS2')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'launch-CS2' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>{tr('Launch CS2', '启动 CS2')}</span>
            </button>
            {showCsgoUi && (
              <button
                type="button"
                data-testid="hlae-launch-csgo-btn"
                disabled={Boolean(busyAction)}
                onClick={() => void handleLaunch('CSGO_LEGACY')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{tr('Launch CS:GO', '启动 CS:GO')}</span>
              </button>
            )}
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => void handleSaveAndApply()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>{tr('Save & Push MIRV', '保存并推送 MIRV')}</span>
            </button>
          </div>
        </section>

        {feedback && (
          <div
            data-testid="hlae-feedback-banner"
            className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
              feedback.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isLoading && !draft && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0284C7]" />
            <span>{tr('Loading HLAE configuration...', '正在加载 HLAE 配置...')}</span>
          </div>
        )}

        {/* TAB 1: SETUP & LAUNCH */}
        {activeTab === 'setup' && draft && (
          <div data-testid="hlae-section-setup" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-[#0284C7]" />
                  <span>{ui.hlae.installerTitle}</span>
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleRescan()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    <Search className="w-3 h-3" />
                    <span>{tr('Auto-Detect', '自动扫描')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleInstallLatest()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busyAction === 'install' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                    <span>{tr('Install / Update HLAE', '一键安装 / 更新 HLAE')}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    {tr('Target Game', '目标游戏')}
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
                    {(['AUTO', 'CS2', 'CSGO_LEGACY'] as HlaeTargetGameSetting[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setDraft({ ...draft, targetGame: mode })}
                        className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          (draft.targetGame ?? 'AUTO') === mode
                            ? 'bg-[#0284C7] text-white'
                            : 'text-slate-600 hover:text-[#0F172A]'
                        }`}
                      >
                        {mode === 'AUTO' ? tr('Auto', '自动') : mode === 'CS2' ? 'CS2' : 'CS:GO'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    {tr('HLAE Directory / Executable', 'HLAE 目录 / 可执行文件')}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={draft.hlaeDir}
                      onChange={(e) => setDraft({ ...draft, hlaeDir: e.target.value })}
                      placeholder="C:\\HLAE"
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono-tabular focus:outline-none focus:border-[#0284C7]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleBrowse('hlae')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>{tr('Browse', '浏览')}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    {tr('CS2 Executable (cs2.exe)', 'CS2 主程序路径 (cs2.exe)')}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={draft.cs2ExePath}
                      onChange={(e) => setDraft({ ...draft, cs2ExePath: e.target.value })}
                      placeholder="C:\\Program Files (x86)\\Steam\\steamapps\\common\\Counter-Strike Global Offensive\\game\\bin\\win64\\cs2.exe"
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono-tabular focus:outline-none focus:border-[#0284C7]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleBrowse('cs2')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>{tr('Browse', '浏览')}</span>
                    </button>
                  </div>
                </div>

                {showCsgoUi && (
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700">
                      {tr('CS:GO Legacy Executable (csgo.exe)', 'CS:GO 主程序路径 (csgo.exe)')}
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={draft.csgoExePath}
                        onChange={(e) => setDraft({ ...draft, csgoExePath: e.target.value })}
                        placeholder="C:\\...\\csgo.exe"
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono-tabular focus:outline-none focus:border-[#0284C7]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleBrowse('csgo')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>{tr('Browse', '浏览')}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleSyncGsi('CS2')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer disabled:opacity-50"
                  >
                    {tr('Sync CS2 GSI Config', '同步 CS2 GSI 配置')}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleKillVconsole2()}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    {tr('Close vconsole2', '关闭 vconsole2')}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleExportCfg()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>{tr('Export CFG Preset', '导出 CFG 预设')}</span>
                  </button>
                </div>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#0284C7]" />
                <span>{tr('Launch Flags & Command Preview', '启动参数与命令行预览')}</span>
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { key: 'customLoader', label: '-customLoader' },
                    { key: 'autoStart', label: '-autoStart' },
                    { key: 'steam', label: '-steam' },
                    { key: 'insecure', label: '-insecure' },
                    { key: 'console', label: '-console' },
                    { key: 'tools', label: '-tools' },
                    { key: 'autoKillVconsole2', label: tr('Auto-Close vconsole2', '自动关闭 vconsole2') },
                  ] as const
                ).map((flag) => (
                  <label
                    key={flag.key}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(draft.launchArgs[flag.key])}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          launchArgs: { ...draft.launchArgs, [flag.key]: e.target.checked },
                        })
                      }
                      className="rounded border-slate-300 text-[#0284C7]"
                    />
                    <span className="truncate">{flag.label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    {tr('NetCon Port', 'NetCon 端口')}
                  </label>
                  <input
                    type="number"
                    value={draft.launchArgs.netconPort}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        launchArgs: {
                          ...draft.launchArgs,
                          netconPort: Math.max(1024, Math.min(65535, Number(e.target.value) || 2121)),
                        },
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono-tabular focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    {tr('Extra Launch Args', '附加启动参数')}
                  </label>
                  <input
                    type="text"
                    value={draft.launchArgs.extraArgs}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        launchArgs: { ...draft.launchArgs, extraArgs: e.target.value },
                      })
                    }
                    placeholder="-windowed -noborder -w 1920 -h 1080"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono-tabular focus:outline-none focus:border-[#0284C7]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-slate-400" />
                    <span>{tr('Command Preview', '启动命令预览')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyLaunchPreview()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] hover:underline cursor-pointer"
                  >
                    {copiedCmd ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedCmd ? tr('Copied', '已复制') : tr('Copy', '复制')}</span>
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono-tabular overflow-x-auto whitespace-pre-wrap break-all">
                  {launchPreview || tr('Configure HLAE and CS2 paths to preview command.', '请先配置 HLAE 与 CS2 路径以预览启动命令。')}
                </pre>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: CT/T X-RAY */}
        {activeTab === 'xray' && draft && (
          <section
            data-testid="hlae-section-xray"
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">{ui.hlae.tabs.xray}</h2>
                <p className="text-xs text-slate-500">
                  {tr(
                    'Control CS2/CS:GO glow visibility and team X-Ray outline colors via HLAE MIRV.',
                    '通过 HLAE MIRV 控制游戏内 CT/T 透视开关及发光描边颜色。',
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => void handleApplyXray()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{tr('Apply X-Ray Live', '实时应用透视')}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 border border-slate-200 rounded-lg max-w-xl">
              {(['BOTH', 'CT_ONLY', 'T_ONLY', 'OFF'] as HlaeXrayMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDraft({ ...draft, xray: { ...draft.xray, mode } })}
                  className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    draft.xray.mode === mode ? 'bg-[#0284C7] text-white' : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {mode === 'BOTH'
                    ? tr('Both Teams', '双方透视')
                    : mode === 'CT_ONLY'
                    ? tr('CT Only', '仅 CT')
                    : mode === 'T_ONLY'
                    ? tr('T Only', '仅 T')
                    : tr('Off', '关闭')}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(['ctColor', 'tColor'] as const).map((key) => {
                const color = draft.xray[key];
                const isCt = key === 'ctColor';
                return (
                  <div key={key} className="rounded-lg border border-slate-200 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F172A]">
                        {isCt ? tr('CT Glow Color (RGBA)', 'CT 发光颜色 (RGBA)') : tr('T Glow Color (RGBA)', 'T 发光颜色 (RGBA)')}
                      </span>
                      <span
                        className="w-6 h-6 rounded border border-slate-300"
                        style={{
                          backgroundColor: `rgba(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}, ${color.a})`,
                        }}
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {(['r', 'g', 'b', 'a'] as const).map((channel) => (
                        <label key={channel} className="space-y-1 text-[11px] font-mono-tabular text-slate-600">
                          <span className="uppercase">{channel}</span>
                          <input
                            type="number"
                            min={0}
                            max={1}
                            step={0.05}
                            value={color[channel]}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Math.min(1, Number(e.target.value) || 0));
                              setDraft({
                                ...draft,
                                xray: {
                                  ...draft.xray,
                                  useCustomColors: true,
                                  [key]: { ...color, [channel]: nextVal },
                                },
                              });
                            }}
                            className="w-full px-2 py-1 rounded border border-slate-300 text-xs"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: NAME OVERRIDES */}
        {activeTab === 'names' && draft && (
          <section
            data-testid="hlae-section-names"
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">{ui.hlae.tabs.names}</h2>
                <p className="text-xs text-slate-500">
                  {tr(
                    'Override player names inside CS2/CS:GO HUD & killfeed via mirv_replace_name.',
                    '通过 mirv_replace_name 实时替换游戏内选手名称。',
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePopulateLivePlayers}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {tr('Import Live Players', '从当前 GSI 导入选手')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      nameOverrides: [
                        ...draft.nameOverrides,
                        {
                          id: `override-${Date.now()}`,
                          matchBy: 'xuid',
                          identifier: '',
                          originalName: '',
                          overrideName: '',
                          enabled: true,
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{tr('Add Row', '添加规则')}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => void handleApplyNames()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{tr('Apply Names Live', '实时应用改名')}</span>
                </button>
              </div>
            </div>

            {draft.nameOverrides.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                {tr(
                  'No name overrides configured yet. Click "Import Live Players" or "Add Row" to begin.',
                  '暂无游戏内改名规则，点击“从当前 GSI 导入选手”或“添加规则”开始配置。',
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {draft.nameOverrides.map((row, idx) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 rounded-lg border border-slate-200 bg-slate-50/60"
                  >
                    <label className="md:col-span-1 flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={row.enabled}
                        onChange={(e) => {
                          const next = [...draft.nameOverrides];
                          next[idx] = { ...row, enabled: e.target.checked };
                          setDraft({ ...draft, nameOverrides: next });
                        }}
                      />
                      <span>{tr('On', '启用')}</span>
                    </label>
                    <input
                      type="text"
                      value={row.identifier}
                      onChange={(e) => {
                        const next = [...draft.nameOverrides];
                        next[idx] = { ...row, identifier: e.target.value };
                        setDraft({ ...draft, nameOverrides: next });
                      }}
                      placeholder="SteamID64 / XUID"
                      className="md:col-span-4 px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs font-mono-tabular"
                    />
                    <input
                      type="text"
                      value={row.overrideName}
                      onChange={(e) => {
                        const next = [...draft.nameOverrides];
                        next[idx] = { ...row, overrideName: e.target.value };
                        setDraft({ ...draft, nameOverrides: next });
                      }}
                      placeholder={tr('Broadcast Alias', '替换后的比赛名称')}
                      className="md:col-span-6 px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs font-semibold"
                    />
                    <div className="md:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            nameOverrides: draft.nameOverrides.filter((e) => e.id !== row.id),
                          })
                        }
                        className="p-1.5 rounded border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: CAMPATH */}
        {activeTab === 'campath' && draft && (
          <section
            data-testid="hlae-section-campath"
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">{ui.hlae.tabs.campath}</h2>
                <p className="text-xs text-slate-500">
                  {tr(
                    'Trigger mirv_campath live camera keyframes or import/export HLAE campath XML files.',
                    '实时触发 mirv_campath 镜头路径关键帧，或导入/导出 HLAE Campath XML 文件。',
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => void handleExportCampathXml()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tr('Export Campath XML', '导出 Campath XML')}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { cmd: 'mirv_campath add', label: tr('Add Keyframe', '添加关键帧') },
                { cmd: 'mirv_campath enable 1', label: tr('Enable Campath', '启用路径') },
                { cmd: 'mirv_campath enable 0', label: tr('Disable Campath', '停用路径') },
                { cmd: 'mirv_campath draw enabled 1', label: tr('Show Preview Path', '显示预览路径') },
                { cmd: 'mirv_campath clear', label: tr('Clear Path', '清空路径') },
              ].map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => void handleSendCampathCmd(item.cmd)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0F172A] cursor-pointer disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                {tr('Import HLAE Campath XML', '导入 HLAE Campath XML')}
              </label>
              <textarea
                rows={4}
                value={xmlImportDraft}
                onChange={(e) => setXmlImportDraft(e.target.value)}
                placeholder="<campath>...</campath>"
                className="w-full p-2.5 rounded-lg border border-slate-300 text-xs font-mono-tabular focus:outline-none focus:border-[#0284C7]"
              />
              <button
                type="button"
                disabled={!xmlImportDraft.trim() || Boolean(busyAction)}
                onClick={() => void handleImportCampathXml()}
                className="px-3.5 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {tr('Import XML Keyframes', '导入 XML 关键帧')}
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
