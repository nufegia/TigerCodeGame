import React, { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  createEmptyDaily,
  createInitialState,
  reconcileTimeDecay,
} from '../engine/scheduler';
import { soundEngine } from '../engine/sound';
import type {
  CodeMode,
  PersistedState,
  Settings,
  VariantMode,
} from '../engine/types';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  state: PersistedState;
  onStateChange: (next: PersistedState) => void;
}

export const SettingsDialog: React.FC<SettingsDialogProps> = ({
  open,
  onClose,
  state,
  onStateChange,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setConfirmReset(false);
      setImportStatus(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback for browsers lacking HTMLDialogElement closedby="any" light dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = outside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const updateSetting = <K extends keyof Settings>(
    key: K,
    val: Settings[K]
  ) => {
    soundEngine.playUiTick();
    onStateChange({ ...state, settings: { ...state.settings, [key]: val } });
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tiger-paradise-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt) as PersistedState;
      if (parsed.version === 1 && parsed.progress && parsed.settings) {
        const normalized: PersistedState = reconcileTimeDecay({
          ...parsed,
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
          stats: { ...DEFAULT_STATS, ...(parsed.stats ?? {}) },
          daily: parsed.daily ?? createEmptyDaily(),
        });
        onStateChange(normalized);
        setImportStatus('存档导入成功！');
      } else {
        setImportStatus('文件格式不匹配');
      }
    } catch {
      setImportStatus('存档文件解析失败');
    }
    e.target.value = '';
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    const fresh = createInitialState(state.settings);
    onStateChange(fresh);
    setConfirmReset(false);
    setImportStatus('已重置为初始进度');
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-dialog-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="w-full max-w-xl p-3 overflow-visible"
    >
      <div className="rounded-3xl border-2 border-[#EFE2C8] bg-white text-slate-800 shadow-[0_8px_0_#E5D4B3,0_20px_40px_rgba(69,26,3,0.18)] overflow-hidden">
        <div className="flex items-center justify-between border-b-2 border-[#F5EBDA] bg-[#FFF9EE] px-6 py-4">
          <h1
            id="settings-dialog-title"
            className="text-base sm:text-lg font-black text-slate-800"
          >
            游戏设置
          </h1>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="关闭设置"
            className="rounded-xl p-1.5 text-slate-500 hover:bg-amber-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5 max-h-[75dvh] overflow-y-auto text-sm">
          {/* 1. Code Mode (1 key vs 2 keys) */}
          <div>
            <div className="text-xs sm:text-sm font-black text-slate-700 mb-2">
              按键练习方式
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  [
                    'bigOnly',
                    '新手入门 · 仅按大码（1 键）',
                    '先记住字根在哪个字母键上，不考第 2 键',
                  ],
                  [
                    'dual',
                    '完整虎码 · 大小双码（推荐）',
                    '大码 + 小码 2 键连敲，直接养成实战手感',
                  ],
                ] as [CodeMode, string, string][]
              ).map(([val, title, desc]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => updateSetting('codeMode', val)}
                  className={`text-left rounded-2xl border-2 p-3.5 cursor-pointer transition-all ${
                    state.settings.codeMode === val
                      ? 'border-sky-400 bg-sky-50 shadow-[0_3px_0_#38BDF8]'
                      : 'border-[#EFE2C8] bg-[#FFFDF8] hover:border-sky-300'
                  }`}
                >
                  <div className="font-extrabold text-slate-800 text-sm">
                    {title}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Variant Strategy */}
          <div>
            <div className="text-xs sm:text-sm font-black text-slate-700 mb-2">
              变体字根考法
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  ['mainOnly', '只考主根', '每次只考主字根，变体仅展示参考'],
                  [
                    'autoMix',
                    '熟后自动考变体（推荐）',
                    '主根练熟后，自动穿插考它的变形字根',
                  ],
                  ['allScatter', '全部打散盲测', '主根与所有变体从头随机混合出题'],
                ] as [VariantMode, string, string][]
              ).map(([val, title, desc]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => updateSetting('variantMode', val)}
                  className={`text-left rounded-2xl border-2 p-3 cursor-pointer transition-all ${
                    state.settings.variantMode === val
                      ? 'border-amber-400 bg-amber-50 shadow-[0_3px_0_#F59E0B]'
                      : 'border-[#EFE2C8] bg-[#FFFDF8] hover:border-amber-300'
                  }`}
                >
                  <div className="font-extrabold text-slate-800 text-xs sm:text-sm">
                    {title}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 3. Save Data Backup & Reset */}
          <div className="border-t-2 border-[#F5EBDA] pt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-700 hover:border-amber-300 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> 导出存档
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-700 hover:border-amber-300 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> 导入存档
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={handleReset}
              className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold cursor-pointer ${
                confirmReset
                  ? 'border-rose-500 bg-rose-500 text-white'
                  : 'border-rose-200 bg-rose-50 text-rose-600 hover:border-rose-400'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {confirmReset ? '再次点击确认重置' : '重置全部进度'}
            </button>
          </div>

          {importStatus && (
            <div className="text-xs font-extrabold text-sky-600 text-right">
              {importStatus}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};
