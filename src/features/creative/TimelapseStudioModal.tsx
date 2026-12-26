import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, X, Download, Video, Circle, Trash2 } from 'lucide-react';
import { TimelapseOp, TimelapseQuality, TimelapseSettings } from '../../types/creative';
import {
  exportTimelapseGif,
  exportTimelapseVideo,
  renderTimelapseFrame,
} from '../../engines/creative/timelapseEngine';

interface TimelapseStudioModalProps {
  open: boolean;
  ops: TimelapseOp[];
  settings: TimelapseSettings;
  docWidth: number;
  docHeight: number;
  paperColor: string;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<TimelapseSettings>) => void;
  onClearRecording: () => void;
}

export const TimelapseStudioModal: React.FC<TimelapseStudioModalProps> = ({
  open,
  ops,
  settings,
  docWidth,
  docHeight,
  paperColor,
  onClose,
  onUpdateSettings,
  onClearRecording,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFrameIdx(ops.length);
      setPlaying(false);
      setExportStatus(null);
    }
  }, [open, ops.length]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    renderTimelapseFrame(ctx, ops, frameIdx, docWidth, docHeight, paperColor);
  }, [open, ops, frameIdx, docWidth, docHeight, paperColor]);

  useEffect(() => {
    if (!playing || !open) return;
    if (frameIdx >= ops.length) {
      setPlaying(false);
      return;
    }
    const ms = Math.max(24, Math.round(240 / speed));
    const timer = window.setTimeout(() => {
      setFrameIdx((prev) => Math.min(ops.length, prev + 1));
    }, ms);
    return () => window.clearTimeout(timer);
  }, [playing, frameIdx, ops.length, speed, open]);

  if (!open) return null;

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleExportVideo = async () => {
    if (ops.length === 0) return;
    setExportStatus('Encoding video...');
    try {
      const res = await exportTimelapseVideo(ops, docWidth, docHeight, paperColor, settings.quality);
      triggerDownload(res.blob, `petals-timelapse-${Date.now()}.${res.ext}`);
      setExportStatus(`Saved as ${res.ext.toUpperCase()}`);
    } catch {
      setExportStatus('Video recording unavailable in this browser');
    }
  };

  const handleExportGif = async () => {
    if (ops.length === 0) return;
    setExportStatus('Generating animated GIF...');
    try {
      const blob = await exportTimelapseGif(ops, docWidth, docHeight, paperColor);
      triggerDownload(blob, `petals-timelapse-${Date.now()}.gif`);
      setExportStatus('GIF exported');
    } catch {
      setExportStatus('GIF export failed');
    }
  };

  const maxW = 640;
  const aspect = docWidth / Math.max(1, docHeight);
  const cw = aspect >= 1 ? maxW : Math.round(maxW * aspect);
  const ch = aspect >= 1 ? Math.round(maxW / aspect) : maxW;

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#1B1917]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[780px] rounded-2xl bg-[#FAF8F4] border border-[#60A5FA] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#BFDBFE] bg-[#EFF6FF] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1E3A8A]">Time-lapse Studio</h2>
            <p className="text-[11px] text-[#1E40AF]">
              Compact operation-based recording ({ops.length} ops captured — zero lag during drawing).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[38px] min-h-[38px] rounded-xl bg-white border border-[#93C5FD] text-[#1D4ED8] hover:bg-[#DBEAFE] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Replay Stage */}
        <div className="flex-1 min-h-[240px] bg-[#EAE5DC] flex items-center justify-center p-4 overflow-hidden">
          {ops.length === 0 ? (
            <div className="text-center space-y-2 p-6 rounded-2xl bg-[#EFF6FF]/95 border border-[#BFDBFE]">
              <Video className="w-7 h-7 mx-auto text-[#2563EB]" />
              <p className="text-sm font-semibold text-[#1E3A8A]">No strokes recorded yet</p>
              <p className="text-xs text-[#1E40AF] max-w-xs">
                Keep Recording enabled and draw on the canvas — your creative process will replay right here.
              </p>
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              width={cw}
              height={ch}
              className="max-w-full max-h-[380px] object-contain rounded-lg border border-[#93C5FD] shadow-lg bg-white"
            />
          )}
        </div>

        {/* Controls */}
        <div className="p-4 border-t border-[#BFDBFE] bg-[#EFF6FF] space-y-3 text-xs">
          {/* Timeline scrubber */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={ops.length === 0}
              onClick={() => {
                if (frameIdx >= ops.length) setFrameIdx(0);
                setPlaying((p) => !p);
              }}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-40 flex items-center justify-center cursor-pointer"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(1, ops.length)}
              value={frameIdx}
              disabled={ops.length === 0}
              onChange={(e) => {
                setPlaying(false);
                setFrameIdx(Number(e.target.value));
              }}
              className="flex-1 accent-[#2563EB] cursor-pointer"
            />
            <span className="font-mono text-[#1E40AF] w-16 text-right">
              {frameIdx}/{ops.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {/* Speed & Recording toggle */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onUpdateSettings({ recording: !settings.recording })}
                className={`min-h-[38px] px-3 rounded-xl border font-semibold flex items-center gap-1.5 cursor-pointer ${
                  settings.recording
                    ? 'bg-red-50 border-red-300 text-red-700'
                    : 'bg-white border-[#93C5FD] text-[#1E40AF]'
                }`}
              >
                <Circle className={`w-3 h-3 ${settings.recording ? 'fill-red-600 text-red-600' : ''}`} />
                <span>{settings.recording ? 'Recording' : 'Paused'}</span>
              </button>

              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="min-h-[38px] px-2.5 rounded-xl bg-white border border-[#93C5FD] font-semibold text-[#1E3A8A]"
              >
                <option value={0.5}>0.5×</option>
                <option value={1}>1×</option>
                <option value={2}>2×</option>
                <option value={4}>4×</option>
                <option value={8}>8×</option>
              </select>

              <select
                value={settings.quality}
                onChange={(e) => onUpdateSettings({ quality: e.target.value as TimelapseQuality })}
                className="min-h-[38px] px-2.5 rounded-xl bg-white border border-[#93C5FD] font-semibold text-[#1E3A8A]"
              >
                <option value="draft">Draft (480px)</option>
                <option value="standard">Standard (800px)</option>
                <option value="high">High (1280px)</option>
              </select>

              <button
                type="button"
                onClick={onClearRecording}
                disabled={ops.length === 0}
                className="min-w-[38px] min-h-[38px] rounded-xl bg-white border border-[#93C5FD] text-[#1E40AF] hover:text-red-700 hover:bg-red-50 hover:border-red-300 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                title="Clear recorded strokes"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {/* Export buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={ops.length === 0}
                onClick={() => void handleExportGif()}
                className="min-h-[38px] px-3 rounded-xl bg-white border border-[#93C5FD] text-[#1D4ED8] hover:bg-[#DBEAFE] disabled:opacity-40 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export GIF</span>
              </button>
              <button
                type="button"
                disabled={ops.length === 0}
                onClick={() => void handleExportVideo()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-40 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Export Video</span>
              </button>
            </div>
          </div>

          {exportStatus && (
            <p className="text-[11px] font-semibold text-[#1D4ED8] text-right">{exportStatus}</p>
          )}
        </div>
      </div>
    </div>
  );
};
