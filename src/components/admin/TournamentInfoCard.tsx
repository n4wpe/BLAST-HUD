import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { useStageX } from '../../context/StageXContext';
import { useUiTranslation } from '../../context/LanguageContext';
import type { LogoColorMode, SponsorLogoItem } from '../../types/stagex';
import {
  LOGO_COLOR_MODE_OPTIONS,
  getLogoColorFilter,
  normalizeLogoColorMode,
} from '../../utils/logoColorMode';
import { persistImageBlobOrFallback } from '../../utils/mediaUpload';
import { DraftInput } from '../shared/DraftInput';
import { ImageUploader } from '../shared/ImageUploader';

const ROTATION_INTERVAL_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 5000, label: '5s' },
  { value: 8000, label: '8s' },
  { value: 12000, label: '12s' },
  { value: 15000, label: '15s' },
  { value: 20000, label: '20s' },
  { value: 30000, label: '30s' },
];

const UPLOAD_CONCURRENCY = 4;

function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|svg|webp|gif|bmp|ico)$/i.test(file.name);
}

function deriveSponsorNameFromFilename(fileName: string): string {
  return fileName
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
}

function makeSponsorId(): string {
  return `sponsor-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function runWithConcurrency<T, R>(
  items: ReadonlyArray<T>,
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<Array<PromiseSettledResult<R>>> {
  const results = new Array<PromiseSettledResult<R>>(items.length);
  let nextIndex = 0;

  const runWorker = async () => {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      try {
        const value = await worker(items[current], current);
        results[current] = { status: 'fulfilled', value };
      } catch (reason) {
        results[current] = { status: 'rejected', reason };
      }
    }
  };

  const count = Math.min(Math.max(1, limit), items.length);
  await Promise.all(Array.from({ length: count }, () => runWorker()));
  return results;
}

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

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'error';
    text: string;
  } | null>(null);
  const [showUrlForm, setShowUrlForm] = useState(false);
  const [draftUrl, setDraftUrl] = useState('');
  const [draftName, setDraftName] = useState('');
  const [previewIdx, setPreviewIdx] = useState(0);

  // Seamlessly surface any legacy single sponsorLogoUrl as part of the unified list.
  const sponsorLogos = useMemo<SponsorLogoItem[]>(() => {
    const multi = (Array.isArray(branding.sponsorLogos) ? branding.sponsorLogos : []).filter(
      (item) => item && typeof item.logoUrl === 'string' && item.logoUrl.trim().length > 0,
    );
    if (multi.length > 0) return multi;
    const legacyUrl = typeof branding.sponsorLogoUrl === 'string' ? branding.sponsorLogoUrl.trim() : '';
    if (legacyUrl && !/^blob:/i.test(legacyUrl)) {
      return [
        {
          id: 'legacy-sponsor',
          name: (branding.sponsorName ?? '').trim() || undefined,
          logoUrl: legacyUrl,
        },
      ];
    }
    return [];
  }, [branding.sponsorLogos, branding.sponsorLogoUrl, branding.sponsorName]);

  // Ref prevents rapid/consecutive uploads from overwriting earlier entries via stale closures.
  const sponsorLogosRef = useRef<SponsorLogoItem[]>(sponsorLogos);
  useEffect(() => {
    sponsorLogosRef.current = sponsorLogos;
  }, [sponsorLogos]);

  useEffect(() => {
    setPreviewIdx(0);
    if (sponsorLogos.length <= 1) return undefined;
    const intervalMs = Math.max(3000, branding.sponsorRotationIntervalMs || 8000);
    const id = window.setInterval(() => {
      setPreviewIdx((prev) => (prev + 1) % sponsorLogos.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [sponsorLogos.length, branding.sponsorRotationIntervalMs]);

  const commitSponsorLogos = (next: SponsorLogoItem[]) => {
    sponsorLogosRef.current = next;
    updateBranding({
      sponsorLogos: next,
      sponsorLogoUrl: next[0]?.logoUrl ?? '',
    });
  };

  const organizerFilter = getLogoColorFilter(branding.organizerLogoColorMode);
  const sponsorFilter = getLogoColorFilter(branding.sponsorLogoColorMode);
  const previewSponsor =
    sponsorLogos.length > 0 ? sponsorLogos[previewIdx % sponsorLogos.length] : null;

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const allFiles = Array.from(fileList);
    if (allFiles.length === 0) return;

    const validFiles = allFiles.filter(isImageFile);
    const skippedCount = allFiles.length - validFiles.length;

    if (validFiles.length === 0) {
      setStatusMessage({
        type: 'error',
        text: tr(
          'No supported image files found. Select PNG, SVG, WebP, JPG, or GIF logos.',
          '未检测到受支持的图片文件。请选择 PNG、SVG、WebP、JPG 或 GIF 格式。',
        ),
      });
      return;
    }

    setIsUploading(true);
    setUploadProgress({ done: 0, total: validFiles.length });
    setStatusMessage({
      type: 'info',
      text: tr(
        `Uploading ${validFiles.length} sponsor logo${validFiles.length === 1 ? '' : 's'}...`,
        `正在上传 ${validFiles.length} 个赞助商徽标...`,
      ),
    });

    let completed = 0;
    const settled = await runWithConcurrency(validFiles, UPLOAD_CONCURRENCY, async (file) => {
      // Intentionally omit linkedName so the server assigns a unique filename per upload and never collides.
      const url = await persistImageBlobOrFallback(file, {
        fileNameHint: file.name,
        maxDim: 512,
        convertSvgToPng: true,
      });
      completed += 1;
      setUploadProgress({ done: completed, total: validFiles.length });
      if (!url || /^blob:/i.test(url)) {
        throw new Error(`Invalid URL returned for ${file.name}`);
      }
      return {
        id: makeSponsorId(),
        name: deriveSponsorNameFromFilename(file.name),
        logoUrl: url,
      } satisfies SponsorLogoItem;
    });

    const uploadedItems: SponsorLogoItem[] = [];
    let failedCount = 0;
    for (const result of settled) {
      if (result.status === 'fulfilled') {
        uploadedItems.push(result.value);
      } else {
        failedCount += 1;
      }
    }

    if (uploadedItems.length > 0) {
      commitSponsorLogos([...sponsorLogosRef.current, ...uploadedItems]);
    }

    setIsUploading(false);
    setUploadProgress(null);

    if (uploadedItems.length === 0) {
      setStatusMessage({
        type: 'error',
        text: tr(
          'Could not upload sponsor logos. Please try again with valid PNG, SVG, or WebP files.',
          '赞助商徽标上传失败，请重试并确保文件为有效的 PNG、SVG 或 WebP。',
        ),
      });
      return;
    }

    const notes: string[] = [];
    if (skippedCount > 0) {
      notes.push(tr(`${skippedCount} unsupported skipped`, `已跳过 ${skippedCount} 个不支持的文件`));
    }
    if (failedCount > 0) {
      notes.push(tr(`${failedCount} failed`, `${failedCount} 个失败`));
    }

    setStatusMessage({
      type: failedCount > 0 ? 'error' : 'info',
      text:
        notes.length > 0
          ? tr(
              `Uploaded ${uploadedItems.length} of ${validFiles.length} sponsor logos (${notes.join(', ')}).`,
              `已上传 ${uploadedItems.length} / ${validFiles.length} 个赞助商徽标（${notes.join('，')}）。`,
            )
          : tr(
              `Uploaded ${uploadedItems.length} sponsor logo${uploadedItems.length === 1 ? '' : 's'}.`,
              `已成功上传 ${uploadedItems.length} 个赞助商徽标。`,
            ),
    });
  };

  const handleAddByUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = draftUrl.trim();
    if (!cleanUrl) return;
    if (/^blob:/i.test(cleanUrl)) {
      setStatusMessage({
        type: 'error',
        text: tr(
          'Temporary blob: URLs cannot be saved. Upload the image or paste a persistent URL.',
          '临时 blob: 链接无法保存，请直接上传图片或使用永久链接。',
        ),
      });
      return;
    }
    const nextItem: SponsorLogoItem = {
      id: makeSponsorId(),
      ...(draftName.trim() ? { name: draftName.trim() } : {}),
      logoUrl: cleanUrl,
    };
    commitSponsorLogos([...sponsorLogosRef.current, nextItem]);
    setDraftUrl('');
    setDraftName('');
    setShowUrlForm(false);
    setStatusMessage({
      type: 'info',
      text: tr('Added sponsor logo URL.', '已添加赞助商徽标链接。'),
    });
  };

  const handleUpdateSponsorName = (id: string, name: string) => {
    commitSponsorLogos(
      sponsorLogosRef.current.map((item) => (item.id === id ? { ...item, name } : item)),
    );
  };

  const handleMoveSponsor = (index: number, delta: -1 | 1) => {
    const current = sponsorLogosRef.current;
    const target = index + delta;
    if (target < 0 || target >= current.length) return;
    const next = [...current];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    commitSponsorLogos(next);
  };

  const handleRemoveSponsor = (id: string) => {
    commitSponsorLogos(sponsorLogosRef.current.filter((item) => item.id !== id));
  };

  const handleClearAllSponsors = () => {
    commitSponsorLogos([]);
    setStatusMessage({
      type: 'info',
      text: tr('Removed all sponsor logos.', '已清空所有赞助商徽标。'),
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
            style={{ backgroundColor: '#211739' }}
            title={tr('Top-right sponsor pill preview', 'HUD 右上角赞助商预览')}
          >
            {previewSponsor?.logoUrl ? (
              <img
                src={previewSponsor.logoUrl}
                alt={previewSponsor.name || branding.sponsorName || 'Sponsor'}
                style={sponsorFilter ? { filter: sponsorFilter } : undefined}
                className="max-h-[30px] max-w-[136px] bg-transparent object-contain"
              />
            ) : branding.sponsorName ? (
              <span className="truncate text-[12px] font-extrabold uppercase tracking-[0.06em] text-white">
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

      {/* Text fields + Organizer Logo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1 border-t border-slate-100">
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
              placeholder={tr('e.g. BLAST PREMIER', '例如：BLAST PREMIER')}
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

        <div className="space-y-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
          <ImageUploader
            id="tournament-organizer-logo"
            testIdPrefix="tournament-organizer-logo"
            label={tr('Tournament / Organizer Logo', '赛事 / 主办方徽标')}
            value={branding.organizerLogoUrl || ''}
            onChange={(url) => updateBranding({ organizerLogoUrl: url })}
            placeholder={tr('https://... or paste PNG/SVG (Ctrl+V)', 'https://... 或粘贴 PNG/SVG (Ctrl+V)')}
            helperText={tr(
              'Transparent PNG recommended. Shown in the top-left header and cycles with the map veto strip every 35s.',
              '建议使用透明底 PNG。显示在左上角标题栏，激活 BP 地图条时每 35 秒自动轮换展示。',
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
      </div>

      {/* Unified Multi-Sponsor Logo Rotation Library (no separate primary sponsor required) */}
      <div className="pt-3 border-t border-slate-100 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                {tr('Sponsor Logos', '赞助商徽标列表')}
              </h3>
              <span
                data-testid="sponsor-logos-count"
                className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-[#0F172A]"
              >
                {sponsorLogos.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              {tr(
                'Upload as many sponsor logos as needed — they rotate automatically in the top-right HUD card.',
                '可一次性上传任意数量的赞助商徽标，HUD 右上角将自动轮播展示。',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ColorModeSelector
              testIdPrefix="tournament-sponsor-logo"
              value={branding.sponsorLogoColorMode}
              onChange={(mode) => updateBranding({ sponsorLogoColorMode: mode })}
              tr={tr}
            />
          </div>
        </div>

        {/* Multi-file dropzone & controls */}
        <div
          data-testid="sponsor-logos-dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDragOver) setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
            setIsDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            if (e.dataTransfer.files?.length > 0) {
              void handleUploadFiles(e.dataTransfer.files);
            }
          }}
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-3.5 transition-colors ${
            isDragOver
              ? 'border-[#0284C7] bg-sky-50/70'
              : 'border-slate-300 bg-[#F8FAFC]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.svg,image/*"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void handleUploadFiles(e.target.files);
              }
              e.target.value = '';
            }}
            data-testid="sponsor-logos-file-input"
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="upload-sponsor-logos-btn"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {isUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>
                {isUploading && uploadProgress
                  ? tr(
                      `Uploading ${uploadProgress.done}/${uploadProgress.total}...`,
                      `正在上传 ${uploadProgress.done}/${uploadProgress.total}...`,
                    )
                  : tr('Upload Sponsor Logos', '批量上传赞助商徽标')}
              </span>
            </button>

            <button
              type="button"
              data-testid="add-sponsor-logo-url-btn"
              onClick={() => setShowUrlForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-[#0F172A] transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>{tr('Add URL', '添加链接')}</span>
            </button>

            {sponsorLogos.length > 0 && (
              <button
                type="button"
                data-testid="clear-sponsor-logos-btn"
                onClick={handleClearAllSponsors}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-rose-700 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{tr('Clear All', '清空')}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sponsorLogos.length > 1 && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                {ROTATION_INTERVAL_OPTIONS.map((opt) => {
                  const active = (branding.sponsorRotationIntervalMs || 8000) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateBranding({ sponsorRotationIntervalMs: opt.value })}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        active ? 'bg-[#0284C7] text-white' : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
            <span className="text-[11px] text-slate-500">
              {tr('Drag & drop multiple PNG / SVG / WebP files', '支持拖入多个 PNG / SVG / WebP 文件')}
            </span>
          </div>
        </div>

        {showUrlForm && (
          <form
            onSubmit={handleAddByUrl}
            className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5"
          >
            <input
              type="text"
              data-testid="sponsor-url-name-input"
              placeholder={tr('Sponsor name (optional)', '赞助商名称（可选）')}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              className="w-44 px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
            />
            <input
              type="text"
              data-testid="sponsor-url-value-input"
              placeholder="https://..."
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              className="flex-1 min-w-[200px] px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
            />
            <button
              type="submit"
              data-testid="sponsor-url-submit-btn"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr('Add', '添加')}</span>
            </button>
          </form>
        )}

        {statusMessage && (
          <p
            data-testid="sponsor-logos-status"
            className={`text-[11px] ${
              statusMessage.type === 'error' ? 'text-rose-700 font-medium' : 'text-emerald-700'
            }`}
          >
            {statusMessage.text}
          </p>
        )}

        {sponsorLogos.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-center text-xs text-slate-500">
            {tr(
              'No sponsor logos uploaded yet. Drop or select multiple files above to display them on the HUD.',
              '尚未上传赞助商徽标。在上方拖入或批量选择多个图片文件即可在 HUD 中轮播显示。',
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {sponsorLogos.map((item, idx) => (
              <div
                key={item.id}
                data-testid={`sponsor-logo-item-${idx}`}
                className="flex flex-col rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 gap-2"
              >
                <div
                  style={{ backgroundColor: '#211739' }}
                  className="relative flex h-[58px] w-full items-center justify-center rounded-lg px-2 overflow-hidden"
                >
                  <img
                    src={item.logoUrl}
                    alt={item.name || `Sponsor ${idx + 1}`}
                    style={sponsorFilter ? { filter: sponsorFilter } : undefined}
                    className="max-h-[42px] max-w-full bg-transparent object-contain"
                  />
                  <span className="absolute top-1 left-1.5 text-[10px] font-semibold text-white/50">
                    #{idx + 1}
                  </span>
                </div>

                <DraftInput
                  type="text"
                  placeholder={tr(`Sponsor #${idx + 1}`, `赞助商 #${idx + 1}`)}
                  value={item.name ?? ''}
                  onValueChange={(val) => handleUpdateSponsorName(item.id, val)}
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded-md text-[11px] text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                />

                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      title={tr('Move earlier', '向前移动')}
                      onClick={() => handleMoveSponsor(idx, -1)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-[#475569] hover:text-[#0F172A] disabled:opacity-35 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sponsorLogos.length - 1}
                      title={tr('Move later', '向后移动')}
                      onClick={() => handleMoveSponsor(idx, 1)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white text-[#475569] hover:text-[#0F172A] disabled:opacity-35 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid={`sponsor-logo-remove-${idx}`}
                    title={tr('Remove sponsor logo', '删除赞助商徽标')}
                    onClick={() => handleRemoveSponsor(item.id)}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
