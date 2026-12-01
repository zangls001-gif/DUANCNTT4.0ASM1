import { useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Code2,
  Cpu,
  Folder,
  Hash,
  Lightbulb,
  ListTree,
  PanelLeftOpen,
  PanelRightClose,
  Pin,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { HashtagRule } from '../types/note';
import { normalizeVietnamese } from '../utils/storage';

export interface OutlineRegionItem {
  key: string;
  domId: string;
  label: string;
  count: number;
  isPinnedGroup?: boolean;
}

interface RegionOutlineDockProps {
  items: OutlineRegionItem[];
  activeKey: string;
  allRegions: string[];
  autoRouteByHashtag: boolean;
  hashtagRules: HashtagRule[];
  onSelectRegion: (domId: string, key: string) => void;
  onToggleAutoRoute: (enabled: boolean) => void;
  onRunBatchHashtagRoute: () => void;
  onAddHashtagRule: (tag: string, region: string) => void;
  onRemoveHashtagRule: (tag: string) => void;
}

function getRegionIcon(label: string, isPinned?: boolean) {
  if (isPinned) return Pin;
  const norm = normalizeVietnamese(label);
  if (norm.includes('lap trinh') || norm.includes('code')) return Code2;
  if (norm.includes('hoc tap') || norm.includes('sach')) return BookOpen;
  if (norm.includes('cong nghe') || norm.includes('ai')) return Cpu;
  if (norm.includes('ke hoach') || norm.includes('lich')) return CalendarCheck;
  if (norm.includes('y tuong')) return Lightbulb;
  return Folder;
}

export function RegionOutlineDock({
  items,
  activeKey,
  allRegions,
  autoRouteByHashtag,
  hashtagRules,
  onSelectRegion,
  onToggleAutoRoute,
  onRunBatchHashtagRoute,
  onAddHashtagRule,
  onRemoveHashtagRule,
}: RegionOutlineDockProps) {
  const [expanded, setExpanded] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [ruleTagInput, setRuleTagInput] = useState('');
  const [ruleRegionInput, setRuleRegionInput] = useState(allRegions[0] ?? '');

  if (items.length === 0) return null;

  const effectiveRuleRegion = allRegions.includes(ruleRegionInput)
    ? ruleRegionInput
    : (allRegions[0] ?? '');

  const handleAddRule = () => {
    const clean = ruleTagInput.replace(/^#/, '').trim();
    const target = effectiveRuleRegion;
    if (!clean || !target) return;
    onAddHashtagRule(clean, target);
    setRuleTagInput('');
  };

  return (
    <div className="fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 md:block">
      {!expanded ? (
        /* Collapsed Icon Rail */
        <div
          className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-1.5 shadow-md"
          aria-label="Thanh trượt mục lục vùng ghi chú"
        >
          <button
            type="button"
            onClick={() => setExpanded(true)}
            title="Mở mục lục vùng ghi chú"
            aria-label="Mở mục lục vùng ghi chú"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>

          <div className="my-1.5 h-px w-6 bg-slate-200" aria-hidden="true" />

          <div className="flex max-h-[55vh] flex-col gap-1 overflow-y-auto">
            {items.map((item) => {
              const Icon = getRegionIcon(item.label, item.isPinnedGroup);
              const isActive = activeKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectRegion(item.domId, item.key)}
                  title={`${item.label} (${item.count})`}
                  aria-label={`Di chuyển tới vùng ${item.label}`}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Expanded Mục lục Panel */
        <div
          className="w-72 rounded-2xl border border-slate-200 bg-white shadow-lg"
          role="region"
          aria-label="Mục lục vùng ghi chú"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <ListTree className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wide text-slate-700">
                MỤC LỤC
              </span>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {items.length}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowSettings((v) => !v)}
                title="Cài đặt phân vùng bằng hashtag"
                aria-label="Cài đặt phân vùng bằng hashtag"
                className={`rounded-lg p-1.5 transition-colors ${
                  showSettings
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                title="Thu gọn mục lục"
                aria-label="Thu gọn mục lục"
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
              >
                <PanelRightClose className="h-4 w-4" />
              </button>
            </div>
          </div>

          {showSettings && (
            <div className="border-b border-slate-100 bg-slate-50/70 p-3 space-y-2.5">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700">
                <span className="font-medium">Tự chuyển vùng khi gắn #hashtag</span>
                <input
                  type="checkbox"
                  checked={autoRouteByHashtag}
                  onChange={(e) => onToggleAutoRoute(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </label>

              <button
                type="button"
                onClick={onRunBatchHashtagRoute}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tự động phân vùng theo #hashtags</span>
              </button>

              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-slate-500">
                  Quy tắc #hashtag riêng:
                </p>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={ruleTagInput}
                    onChange={(e) => setRuleTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddRule();
                      }
                    }}
                    placeholder="#tag"
                    className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <select
                    value={effectiveRuleRegion}
                    onChange={(e) => setRuleRegionInput(e.target.value)}
                    className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                  >
                    {allRegions.map((reg) => (
                      <option key={reg} value={reg}>
                        {reg}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddRule}
                    aria-label="Thêm quy tắc hashtag"
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {hashtagRules.length > 0 && (
                  <ul className="max-h-24 space-y-1 overflow-y-auto pt-1">
                    {hashtagRules.map((rule) => (
                      <li
                        key={rule.tag}
                        className="flex items-center justify-between gap-2 text-xs text-slate-600"
                      >
                        <span className="truncate">
                          <span className="font-mono text-slate-800">#{rule.tag}</span> →{' '}
                          {rule.region}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveHashtagRule(rule.tag)}
                          className="rounded p-0.5 text-slate-400 hover:text-red-600"
                          aria-label={`Xóa quy tắc ${rule.tag}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          <nav className="max-h-[55vh] overflow-y-auto p-2 space-y-0.5" aria-label="Danh sách vùng">
            {items.map((item) => {
              const Icon = getRegionIcon(item.label, item.isPinnedGroup);
              const isActive = activeKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectRegion(item.domId, item.key)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                    isActive
                      ? 'bg-blue-50 font-semibold text-blue-700'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-blue-600' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-100 px-3.5 py-2 flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Hash className="h-3 w-3" aria-hidden="true" />
              {autoRouteByHashtag ? 'Tự phân vùng: Bật' : 'Tự phân vùng: Tắt'}
            </span>
            <button
              type="button"
              onClick={onRunBatchHashtagRoute}
              className="font-medium text-blue-600 hover:text-blue-700"
            >
              Sắp xếp ngay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
