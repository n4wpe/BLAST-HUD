import React, { useMemo } from 'react';
import { Plus, Trash2, Trophy } from 'lucide-react';
import { useStageX } from '../../context/StageXContext';
import { useUiTranslation } from '../../context/LanguageContext';
import type { LogoColorMode, SponsorLogoItem } from '../../types/stagex';
import {
  LOGO_COLOR_MODE_OPTIONS,
  getLogoColorFilter,
  normalizeLogoColorMode,
} from '../../utils/logoColorMode';
import { DraftInput } from '../shared/DraftInput';
import { ImageUploader } from '../shared/ImageUploader';

const ROTATION_INTERVAL_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 5000, label: '5s' },
  { value: 8000, label: '8s' },
  { value: 12000, label: '12s' },
  { value: 15000, label: '15s' },
];

function ColorModeSelector({
  testIdPrefix,
  value,
  onChange,
  tr,
}: {
  testIdPrefix: string;
  value?: LogoColorMode;
  onChange: (next: LogoColorMode) => void;
  tr: (en: string, zh: string) => string;
}) {
  const normalized = normalizeLogoColorMode(value);
  return (
    <div className="flex items-center justify-between gap-2 pt-1">
      <span className="text-[11px] font-medium text-[#475569]">
        {tr('Logo Tint', '徽标着色')}
      </span>
      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5">
        {LOGO_COLOR_MODE_OPTIONS.map((opt) => {
          const active = normalized === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              data-testid={`${testIdPrefix}-color-${opt.value.toLowerCase()}`}
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TournamentInfoCard() {
  const { branding, updateBranding } = useStageX();
  const { tr } = useUiTranslation();

  const sponsorLogos = useMemo(
    () => (Array.isArray(branding.sponsorLogos) ? branding.sponsorLogos : []),
    [branding.sponsorLogos],
  );

  const organizerFilter = getLogoColorFilter(branding.organizerLogoColorMode);
  const sponsorFilter = getLogoColorFilter(branding.sponsorLogoColorMode);
  const previewSponsorLogo =
    branding.sponsorLogoUrl || sponsorLogos[0]?.logoUrl || '';

  const handleAddSponsorSlot = () => {
    const nextItem: SponsorLogoItem = {
      id: `sponsor-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: '',
      logoUrl: '',
    };
    updateBranding({ sponsorLogos: [...sponsorLogos, nextItem] });
  };

  const handleUpdateSponsorSlot = (id: string, patch: Partial<SponsorLogoItem>) => {
    const nextLogos = sponsorLogos.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    );
    const updates: Parameters<typeof updateBranding>[0] = { sponsorLogos: nextLogos };
    if (!branding.sponsorLogoUrl && nextLogos[0]?.logoUrl) {
      updates.sponsorLogoUrl = nextLogos[0].logoUrl;
    }
    updateBranding(updates);
  };

  const handleRemoveSponsorSlot = (id: string) => {
    updateBranding({
      sponsorLogos: sponsorLogos.filter((item) => item.id !== id),
    });
  };

  return (
    <section
      data-testid="match-tournament-info-card"
      className="bg-white shadow-sm border border-slate-200 rounded-[12px] p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#D97706]" />
            <h2 className="text-base font-semibold text-[#0F172A]">
              {tr('Tournament Info & Logos', '赛事信息与徽标')}
            </h2>
          </div>
          <p className="text-xs text-[#475569]">
            {tr(
              'Synced live to the HUD top-left tournament header and top-right sponsor pill.',
              '实时同步至 HUD 左上角赛事标题栏与右上角赞助商卡片。',
            )}
          </p>
        </div>

        {/* Live compact preview */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex h-[46px] min-w-[200px] max-w-[280px] items-center gap-2.5 rounded-lg px-3 select-none"
            style={{ backgroundColor: '#1E1738' }}
            title={tr('Top-left HUD header preview', 'HUD 左上角标题预览')}
          >
            {branding.organizerLogoUrl && (
              <img
                src={branding.organizerLogoUrl}
                alt={branding.tournamentTitle || 'Tournament'}
                style={organizerFilter ? { filter: organizerFilter } : undefined}
                className="h-[30px] max-w-[64px] shrink-0 bg-transparent object-contain"
              />
            )}
            <div className="min-w-0 flex-1 flex flex-col justify-center">
              <span className="truncate text-[10px] font-bold uppercase tracking-[0.04em] text-white/90 leading-none">
                {(branding.tournamentTitle || 'TOURNAMENT').trim()}
              </span>
              <span className="mt-1 truncate text-[14px] font-extrabold uppercase tracking-[0.02em] text-white leading-none">
                {(branding.stageSubtitle || 'GRAND FINALS').trim()}
              </span>
            </div>
          </div>

          <div
            className="flex h-[46px] w-[160px] items-center justify-center rounded-lg px-3 select-none"
            style={{ backgroundColor: '#18181C' }}
            title={tr('Top-right sponsor pill preview', 'HUD 右上角赞助商预览')}
          >
            {previewSponsorLogo ? (
              <img
                src={previewSponsorLogo}
                alt={branding.sponsorName || 'Sponsor'}
                style={sponsorFilter ? { filter: sponsorFilter } : undefined}
                className="max-h-[30px] max-w-[136px] bg-transparent object-contain"
              />
            ) : branding.sponsorName ? (
              <span className="truncate text-[12px] font-bold uppercase tracking-[0.06em] text-white">
                {branding.sponsorName}
              </span>
            ) : (
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                SPONSOR
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Text fields + Primary logos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-1 border-t border-slate-100">
        {/* Column 1: Text Info */}
        <div className="space-y-3 pt-2">
          <div>
            <label
              htmlFor="tournament-title-input"
              className="block text-xs font-medium text-[#475569] mb-1"
            >
              {tr('Tournament Title', '赛事名称')}
            </label>
            <DraftInput
              id="tournament-title-input"
              data-testid="tournament-title-input"
              type="text"
              placeholder={tr('e.g. HUANLAN CUP S2', '例如：HUANLAN CUP S2')}
              value={branding.tournamentTitle}
              onValueChange={(val) => updateBranding({ tournamentTitle: val })}
              className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <div>
            <label
              htmlFor="tournament-stage-input"
              className="block text-xs font-medium text-[#475569] mb-1"
            >
              {tr('Stage / Round Subtitle', '阶段 / 副标题')}
            </label>
            <DraftInput
              id="tournament-stage-input"
              data-testid="tournament-stage-input"
              type="text"
              placeholder={tr('e.g. GRAND FINALS', '例如：GRAND FINALS')}
              value={branding.stageSubtitle}
              onValueChange={(val) => updateBranding({ stageSubtitle: val })}
              className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
            />
          </div>

          <div>
            <label
              htmlFor="tournament-sponsor-name-input"
              className="block text-xs font-medium text-[#475569] mb-1"
            >
              {tr('Sponsor Name (Fallback Text)', '赞助商名称（无图时显示）')}
            </label>
            <DraftInput
              id="tournament-sponsor-name-input"
              data-testid="tournament-sponsor-name-input"
              type="text"
              placeholder={tr('e.g. ACME ESPORTS', '例如：ACME ESPORTS')}
              value={branding.sponsorName}
              onValueChange={(val) => updateBranding({ sponsorName: val })}
              className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
            />
          </div>
        </div>

        {/* Column 2: Organizer / Tournament Logo */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <ImageUploader
            id="tournament-organizer-logo"
            testIdPrefix="tournament-organizer-logo"
            label={tr('Tournament / Organizer Logo', '赛事 / 主办方徽标')}
            value={branding.organizerLogoUrl || ''}
            onChange={(url) => updateBranding({ organizerLogoUrl: url })}
            placeholder={tr('https://... or paste PNG/SVG (Ctrl+V)', 'https://... 或粘贴 PNG/SVG (Ctrl+V)')}
            helperText={tr(
              'Transparent PNG recommended. Shown in top-left header when no veto strip is active.',
              '建议使用透明底 PNG。未激活 BP 地图条时显示在左上角标题栏。',
            )}
            linkedName="organizer-logo"
          />
          <ColorModeSelector
            testIdPrefix="tournament-organizer-logo"
            value={branding.organizerLogoColorMode}
            onChange={(mode) => updateBranding({ organizerLogoColorMode: mode })}
            tr={tr}
          />
        </div>

        {/* Column 3: Primary Sponsor Logo */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <ImageUploader
            id="tournament-sponsor-logo"
            testIdPrefix="tournament-sponsor-logo"
            label={tr('Primary Sponsor Logo', '主赞助商徽标')}
            value={branding.sponsorLogoUrl || ''}
            onChange={(url) => updateBranding({ sponsorLogoUrl: url })}
            placeholder={tr('https://... or paste PNG/SVG (Ctrl+V)', 'https://... 或粘贴 PNG/SVG (Ctrl+V)')}
            helperText={tr(
              'Transparent PNG recommended. Displayed in the top-right HUD sponsor pill (248x40).',
              '建议使用透明底 PNG。显示在 HUD 右上角赞助商栏（248x40）。',
            )}
            linkedName="sponsor-logo"
          />
          <ColorModeSelector
            testIdPrefix="tournament-sponsor-logo"
            value={branding.sponsorLogoColorMode}
            onChange={(mode) => updateBranding({ sponsorLogoColorMode: mode })}
            tr={tr}
          />
        </div>
      </div>

      {/* Optional Rotating Sponsor Logos */}
      <div className="pt-3 border-t border-slate-100 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
              {tr('Sponsor Logo Rotation (Optional)', '轮播赞助商徽标（可选）')}
            </h3>
            <p className="text-[11px] text-slate-500">
              {tr(
                'Add multiple sponsor logos to cycle automatically in the top-right HUD card.',
                '添加多个赞助商徽标后，HUD 右上角将自动轮播展示。',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {sponsorLogos.length > 1 && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5">
                {ROTATION_INTERVAL_OPTIONS.map((opt) => {
                  const active = (branding.sponsorRotationIntervalMs || 8000) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateBranding({ sponsorRotationIntervalMs: opt.value })}
                      className={`rounded-md px-2 py-1 text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer ${
                        active ? 'bg-[#0284C7] text-white' : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              data-testid="add-sponsor-logo-btn"
              onClick={handleAddSponsorSlot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold text-[#0F172A] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr('Add Sponsor Logo', '添加赞助商徽标')}</span>
            </button>
          </div>
        </div>

        {sponsorLogos.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sponsorLogos.map((item, idx) => (
              <div
                key={item.id}
                data-testid={`sponsor-rotation-item-${idx}`}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <DraftInput
                    type="text"
                    placeholder={tr(`Sponsor #${idx + 1} name`, `赞助商 #${idx + 1} 名称`)}
                    value={item.name ?? ''}
                    onValueChange={(val) => handleUpdateSponsorSlot(item.id, { name: val })}
                    className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                  />
                  <button
                    type="button"
                    title={tr('Remove sponsor logo', '删除赞助商徽标')}
                    onClick={() => handleRemoveSponsorSlot(item.id)}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <ImageUploader
                  id={`sponsor-rotation-logo-${idx}`}
                  testIdPrefix={`sponsor-rotation-logo-${idx}`}
                  label={tr(`Logo #${idx + 1}`, `徽标 #${idx + 1}`)}
                  value={item.logoUrl}
                  onChange={(url) => handleUpdateSponsorSlot(item.id, { logoUrl: url })}
                  linkedName={item.name || `sponsor-${idx + 1}`}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
