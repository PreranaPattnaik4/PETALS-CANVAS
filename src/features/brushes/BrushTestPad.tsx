import React, { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { BrushDefinition, BrushSettings, PaperSettings } from '../../types/studio';
import {
  AnyBrushSession,
  beginBrushStroke,
  continueBrushStroke,
  createBrushSession,
  endBrushStroke,
} from '../../engines/strokeDispatcher';
import { resolvePressure, stabilizePoint } from '../../engines/core/strokeMath';

interface BrushTestPadProps {
  brush: BrushDefinition;
  settings: BrushSettings;
  color: string;
  paper: PaperSettings;
  height?: number;
}

export const BrushTestPad: React.FC<BrushTestPadProps> = ({
  brush,
  settings,
  color,
  paper,
  height = 128,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionRef = useRef<AnyBrushSession | null>(null);
  const lastRawRef = useRef<{ x: number; y: number; pressure: number; tiltX: number; tiltY: number; time: number; pointerType: string } | null>(null);

  const clearPad = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = paper.transparent ? '#F7F3EB' : paper.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (brush.engine === 'eraser') {
      ctx.fillStyle = '#383431';
      ctx.globalAlpha = 0.48;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
    } else if (brush.engine === 'blending') {
      // Seed soft multi-tone bands so artists can test live smudging immediately
      const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
      grad.addColorStop(0, '#3D5A80');
      grad.addColorStop(0.35, '#C87D55');
      grad.addColorStop(0.7, '#E8C59A');
      grad.addColorStop(1, '#58725A');
      ctx.fillStyle = grad;
      ctx.fillRect(28, 18, canvas.width - 56, canvas.height - 36);
    } else if (brush.engine === 'oil') {
      // Small wet base patch so artists can feel oil mixing directly in the pad
      ctx.fillStyle = '#D9B99B';
      ctx.globalAlpha = 0.72;
      ctx.fillRect(canvas.width * 0.25, 16, canvas.width * 0.28, canvas.height - 32);
      ctx.fillStyle = '#6D8394';
      ctx.fillRect(canvas.width * 0.53, 16, canvas.width * 0.24, canvas.height - 32);
      ctx.globalAlpha = 1;
    }
  };

  useEffect(() => {
    clearPad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brush.engine, paper.color, paper.transparent]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const pressure = resolvePressure(
      e.pressure,
      e.pointerType,
      lastRawRef.current,
      x,
      y,
      e.timeStamp,
      true
    );
    return {
      x,
      y,
      pressure,
      tiltX: e.tiltX || 0,
      tiltY: e.tiltY || 0,
      time: e.timeStamp,
      pointerType: e.pointerType,
    };
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#5F5A52]">
          {brush.engine === 'blending'
            ? 'Test pad — smudge across the color band'
            : brush.engine === 'oil'
              ? 'Test pad — stroke across bands to mix wet paint'
              : 'Test pad — draw here to feel this brush'}
        </span>
        <button
          type="button"
          onClick={clearPad}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#D4CCC0] bg-[#FAF8F4] text-xs font-medium text-[#23211E] hover:bg-[#ECE7DD] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={480}
        height={height}
        className="w-full rounded-xl border border-[#CFC7B9] canvas-surface cursor-crosshair block shadow-inner"
        style={{ height: `${height}px` }}
        onPointerDown={(e) => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const pt = toCanvasPoint(e);
          lastRawRef.current = pt;
          if (brush.engine === 'eraser') {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
          }
          const session = createBrushSession(
            brush,
            settings,
            color,
            paper,
            'off',
            canvas.width,
            canvas.height,
            Date.now(),
            brush.engine === 'oil' || brush.engine === 'blending' ? canvas : undefined
          );
          sessionRef.current = session;
          beginBrushStroke(ctx, session, pt);
          if (brush.engine === 'eraser') ctx.restore();
        }}
        onPointerMove={(e) => {
          const session = sessionRef.current;
          const canvas = canvasRef.current;
          if (!session || !canvas) return;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          const raw = toCanvasPoint(e);
          const prev = lastRawRef.current;
          const pt = prev ? stabilizePoint(prev, raw, settings.stabilization) : raw;
          lastRawRef.current = pt;
          if (brush.engine === 'eraser') {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
          }
          continueBrushStroke(ctx, session, pt);
          if (brush.engine === 'eraser') ctx.restore();
        }}
        onPointerUp={() => {
          const session = sessionRef.current;
          const canvas = canvasRef.current;
          if (session && canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) endBrushStroke(ctx, session);
          }
          sessionRef.current = null;
          lastRawRef.current = null;
        }}
        onPointerCancel={() => {
          sessionRef.current = null;
          lastRawRef.current = null;
        }}
      />
    </div>
  );
};
