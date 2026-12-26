import React from 'react';
import {
  Brush,
  Palette,
  Layers,
  Sliders,
  LayoutGrid,
  Bookmark,
  FlipHorizontal2,
  Map,
  History,
  ScrollText,
  Image as ImageIcon,
  Wrench,
  Compass,
  BookOpen,
} from 'lucide-react';
import { PanelId } from '../../types/workspace';

export function getPanelIcon(id: PanelId, className = 'w-4 h-4'): React.ReactNode {
  switch (id) {
    case 'brushes':
      return <Brush className={className} />;
    case 'color':
      return <Palette className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'brush-settings':
      return <Sliders className={className} />;
    case 'drawing-guides':
      return <Compass className={className} />;
    case 'page-assist':
      return <BookOpen className={className} />;
    case 'media-library':
      return <LayoutGrid className={className} />;
    case 'brush-presets':
      return <Bookmark className={className} />;
    case 'symmetry':
      return <FlipHorizontal2 className={className} />;
    case 'navigator':
      return <Map className={className} />;
    case 'history':
      return <History className={className} />;
    case 'paper-texture':
      return <ScrollText className={className} />;
    case 'reference-images':
      return <ImageIcon className={className} />;
    case 'tool-options':
      return <Wrench className={className} />;
  }
}
