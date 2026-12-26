import React, { useEffect, useRef } from 'react';
import { BrushDefinition, BrushSettings, PaperSurfaceId } from '../types/studio';
import { renderBrushPreviewStroke } from '../engines/graphite/graphiteEngine';

interface BrushPreviewCanvasProps {
  brush: BrushDefinition;
  settings: BrushSettings;
  color?: string;
  paperColor?: string;
  paperSurface?: PaperSurfaceId;
  width?: number;
  height?: number;
  className?: string;
}

export const BrushPreviewCanvas: React.FC<BrushPreviewCanvasProps> = ({
  brush,
  settings,
  color = '#2A2826',
  paperColor = '#F7F3EB',
  paperSurface = 'cold-pressed',
  width = 240,
  height = 48,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    renderBrushPreviewStroke(canvas, brush, settings, color, paperColor, paperSurface);
  }, [brush, settings, color, paperColor, paperSurface]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      className={`block rounded-lg border border-[#DCD6CA] ${className}`}
      aria-label={`${brush.name} stroke preview`}
    />
  );
};
