import React, { useState } from 'react';
import { X, Download, FileCode2 } from 'lucide-react';
import { CanvasDocument } from '../../types/studio';

export type ExportFormat = 'png' | 'jpeg' | 'webp';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  document: CanvasDocument;
  onRenderComposite: (options: {
    width: number;
    height: number;
    includePaper: boolean;
  }) => HTMLCanvasElement;
  onExportPetalsFile: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  document: doc,
  onRenderComposite,
  onExportPetalsFile,
}) => {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [transparentBg, setTransparentBg] = useState(doc.paper.transparent);
  const [quality, setQuality] = useState(0.92);
  const [useCustomSize, setUseCustomSize] = useState(false);
  const [exportW, setExportW] = useState(doc.width);
  const [exportH, setExportH] = useState(doc.height);
  const [lockAspect, setLockAspect] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!open) return null;

  const aspect = doc.width / doc.height;

  const handleWidthChange = (val: number) => {
    setExportW(val);
    if (lockAspect && val > 0) {
      setExportH(Math.max(1, Math.round(val / aspect)));
    }
  };

  const handleHeightChange = (val: number) => {
    setExportH(val);
    if (lockAspect && val > 0) {
      setExportW(Math.max(1, Math.round(val * aspect)));
    }
  };

  const handleDownload = () => {
    const targetW = useCustomSize ? Math.max(64, Math.min(8192, Math.round(exportW) || doc.width)) : doc.width;
    const targetH = useCustomSize ? Math.max(64, Math.min(8192, Math.round(exportH) || doc.height)) : doc.height;
    const includePaper = format === 'jpeg' ? true : !transparentBg;

    const canvas = onRenderComposite({ width: targetW, height: targetH, includePaper });
    let exportCanvas = canvas;
    if (format === 'jpeg' && doc.paper.transparent) {
      const flat = window.document.createElement('canvas');
      flat.width = targetW;
      flat.height = targetH;
      const fCtx = flat.getContext('2d');
      if (fCtx) {
        fCtx.fillStyle = '#FFFFFF';
        fCtx.fillRect(0, 0, targetW, targetH);
        fCtx.drawImage(canvas, 0, 0);
        exportCanvas = flat;
      }
    }
    const mime =
      format === 'png' ? 'image/png' : format === 'jpeg' ? 'image/jpeg' : 'image/webp';
    const ext = format === 'jpeg' ? 'jpg' : format;

    exportCanvas.toBlob(
      (blob) => {
        if (!blob) {
          setStatusMsg('Could not encode image. Try smaller dimensions.');
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = window.document.createElement('a');
        const safeName = doc.name.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'petals-artwork';
        a.href = url;
        a.download = `${safeName}.${ext}`;
        window.document.body.appendChild(a);
        a.click();
        window.document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatusMsg(`Exported ${safeName}.${ext} (${targetW} × ${targetH} px)`);
      },
      mime,
      format === 'png' ? undefined : quality
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-studio-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E0D6]">
          <div>
            <h2 id="export-studio-title" className="font-display text-3xl font-semibold text-[#1B1917]">
              Export Studio
            </h2>
            <p className="text-xs text-[#6B655C] mt-0.5">
              Save finished artwork or an editable layered project file.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[46px] min-h-[46px] flex items-center justify-center rounded-xl text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#ECE7DD] cursor-pointer"
            aria-label="Close export studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Format */}
          <div>
            <span className="block text-xs font-medium text-[#5F5A52] mb-2">Image Format</span>
            <div className="grid grid-cols-3 gap-2.5">
              {(['png', 'jpeg', 'webp'] as ExportFormat[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormat(f)}
                  className={`py-3 min-h-[48px] rounded-xl border text-sm font-semibold uppercase tracking-wide transition-colors cursor-pointer ${
                    format === f
                      ? 'border-[#2B2825] bg-[#2B2825] text-[#FAF8F4]'
                      : 'border-[#D6CFC3] bg-[#FFFFFF] text-[#4F4A43] hover:bg-[#F2EFE8]'
                  }`}
                >
                  {f === 'jpeg' ? 'JPG' : f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Transparency toggle for PNG/WebP */}
          {format !== 'jpeg' && (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-[#DDD6C9] bg-[#FFFFFF] px-4 py-3.5 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#1B1917]">Transparent background</div>
                <div className="text-xs text-[#6B655C]">Exclude paper layer and keep alpha channel</div>
              </div>
              <input
                type="checkbox"
                checked={transparentBg}
                onChange={(e) => setTransparentBg(e.target.checked)}
                className="w-5 h-5 accent-[#2B2825] cursor-pointer"
              />
            </label>
          )}

          {/* Quality for JPG/WebP */}
          {format !== 'png' && (
            <div>
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-[#4F4A43]">Compression quality</span>
                <span className="font-mono-num text-[#1B1917] font-medium">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={1}
                step={0.02}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="studio-slider"
              />
            </div>
          )}

          {/* Resolution */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-[#EFECE5] border border-[#E0DAD0]">
              <button
                type="button"
                onClick={() => setUseCustomSize(false)}
                className={`py-2.5 min-h-[44px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  !useCustomSize ? 'bg-[#2B2825] text-[#FAF8F4]' : 'text-[#5F5A52]'
                }`}
              >
                Original ({doc.width} × {doc.height})
              </button>
              <button
                type="button"
                onClick={() => setUseCustomSize(true)}
                className={`py-2.5 min-h-[44px] text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  useCustomSize ? 'bg-[#2B2825] text-[#FAF8F4]' : 'text-[#5F5A52]'
                }`}
              >
                Custom Resolution
              </button>
            </div>

            {useCustomSize && (
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2.5">
                <div>
                  <label className="block text-xs text-[#5F5A52] mb-1">Width (px)</label>
                  <input
                    type="number"
                    min={64}
                    max={8192}
                    value={exportW}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-3 py-2 font-mono-num text-sm text-[#1B1917]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setLockAspect((v) => !v)}
                  className={`px-3.5 py-2.5 min-h-[44px] rounded-xl border text-xs font-medium cursor-pointer ${
                    lockAspect
                      ? 'border-[#8C6F4D] text-[#1B1917] bg-[#EFE9DD]'
                      : 'border-[#D4CCC0] text-[#5F5A52] bg-[#FFFFFF]'
                  }`}
                  title="Toggle aspect ratio lock"
                >
                  {lockAspect ? 'Locked' : 'Free'}
                </button>
                <div>
                  <label className="block text-xs text-[#5F5A52] mb-1">Height (px)</label>
                  <input
                    type="number"
                    min={64}
                    max={8192}
                    value={exportH}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-3 py-2 font-mono-num text-sm text-[#1B1917]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Native editable .petals format */}
          <button
            type="button"
            onClick={() => {
              onExportPetalsFile();
              setStatusMsg('Saved editable .petals project archive.');
            }}
            className="w-full flex items-center justify-between rounded-xl border border-[#D6CFC3] bg-[#FFFFFF] px-4 py-3.5 min-h-[58px] text-left hover:border-[#8C6F4D] hover:bg-[#F5F2EC] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <FileCode2 className="w-5 h-5 text-[#8C6F4D] shrink-0" />
              <div>
                <div className="text-sm font-medium text-[#1B1917]">Export editable .petals project</div>
                <div className="text-xs text-[#6B655C]">Preserves layers, dimensions, and paper settings</div>
              </div>
            </div>
            <Download className="w-5 h-5 text-[#5F5A52]" />
          </button>

          {statusMsg && (
            <p className="text-xs font-medium text-[#7F684A]">{statusMsg}</p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#E5E0D6] bg-[#F3EFE8]">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 min-h-[46px] text-sm font-medium text-[#4F4A43] hover:text-[#1B1917] rounded-xl hover:bg-[#E7E2D8] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[46px] text-sm font-semibold bg-[#2B2825] text-[#FAF8F4] rounded-xl hover:bg-[#1B1917] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export {format === 'jpeg' ? 'JPG' : format.toUpperCase()}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
