import React, { useRef, useState } from 'react';
import {
  Plus,
  FolderOpen,
  Image as ImageIcon,
  Pencil,
  Sliders,
  BookOpen,
  Settings,
  Copy,
  Trash2,
  Upload,
  Download,
  Star,
  Edit3,
  Check,
  X,
} from 'lucide-react';
import {
  BrushCategory,
  BrushDefinition,
  CanvasDocument,
  DashboardSection,
  ProjectMetadata,
  StudioAppSettings,
} from '../../types/studio';
import { BRUSH_CATEGORIES } from '../../engines/brushRegistry';
import { PAPER_MAP } from '../../utils/paperTexture';
import { BrandLogo } from '../../components/BrandLogo';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import { BrushPreviewCanvas } from '../../components/BrushPreviewCanvas';
import { BrushTestPad } from '../brushes/BrushTestPad';

interface DashboardViewProps {
  section: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  projects: ProjectMetadata[];
  loadingProjects: boolean;
  allBrushes: BrushDefinition[];
  customBrushes: BrushDefinition[];
  favouriteBrushIds: string[];
  appSettings: StudioAppSettings;
  onOpenNewCanvas: () => void;
  onOpenProject: (id: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onImportPetalsFile: (file: File) => void;
  onExportProjectFile: (id: string) => void;
  onToggleFavouriteBrush: (id: string) => void;
  onDeleteCustomBrush: (id: string) => void;
  onDuplicateBrush: (brush: BrushDefinition) => void;
  onUpdateAppSettings: (next: StudioAppSettings) => void;
  onStartWithBrush: (brushId: string) => void;
  onCreateSampleDoc?: (doc: CanvasDocument) => void;
  onBackToLanding?: () => void;
}

const NAV_ITEMS: Array<{ id: DashboardSection; label: string; icon: React.ReactNode }> = [
  { id: 'recent', label: 'Recent Projects', icon: <FolderOpen className="w-5 h-5" /> },
  { id: 'artwork', label: 'My Artwork', icon: <ImageIcon className="w-5 h-5" /> },
  { id: 'brushes', label: 'Brush Library', icon: <Pencil className="w-5 h-5" /> },
  { id: 'custom-brushes', label: 'Custom Brushes', icon: <Sliders className="w-5 h-5" /> },
  { id: 'tutorials', label: 'Tutorials & Help', icon: <BookOpen className="w-5 h-5" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
];

function formatRelativeDate(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  section,
  onSelectSection,
  projects,
  loadingProjects,
  allBrushes,
  customBrushes,
  favouriteBrushIds,
  appSettings,
  onOpenNewCanvas,
  onOpenProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onImportPetalsFile,
  onExportProjectFile,
  onToggleFavouriteBrush,
  onDeleteCustomBrush,
  onDuplicateBrush,
  onUpdateAppSettings,
  onStartWithBrush,
  onBackToLanding,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ProjectMetadata | null>(null);
  const [previewBrushId, setPreviewBrushId] = useState<string>('hb-pencil');
  const [brushFilter, setBrushFilter] = useState<BrushCategory | 'all'>('graphite');
  const [searchQuery, setSearchQuery] = useState('');

  const activePreviewBrush =
    allBrushes.find((b) => b.id === previewBrushId) ?? allBrushes[0];

  const visibleBrushes = allBrushes.filter((b) =>
    brushFilter === 'all' ? true : b.category === brushFilter
  );

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  return (
    <div className="min-h-screen w-full bg-[#F5F2EC] text-[#23211E] flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <aside className="lg:w-72 lg:shrink-0 border-b lg:border-b-0 lg:border-r border-[#DFD9CE] bg-[#FAF8F4] flex flex-col">
        <div className="px-5 py-5 flex items-center justify-between lg:justify-start gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size={34} className="shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-2xl font-semibold tracking-wide text-[#1B1917] leading-none whitespace-nowrap">
                PETALS CANVAS
              </div>
              <div className="text-xs text-[#6B655C] mt-1 whitespace-nowrap">
                Drawing &amp; Painting Studio
              </div>
            </div>
          </div>
          <div className="lg:hidden">
            <button
              type="button"
              onClick={onOpenNewCanvas}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[46px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-sm font-medium hover:bg-[#1B1917] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-5 h-5" />
              <span>New</span>
            </button>
          </div>
        </div>

        <div className="px-4 pb-4 hidden lg:block">
          <button
            type="button"
            onClick={onOpenNewCanvas}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2.5 py-3 px-5 rounded-xl bg-[#2B2825] text-[#FAF8F4] text-sm font-semibold hover:bg-[#1B1917] transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-5 h-5" />
            <span>Create New Canvas</span>
          </button>
        </div>

        <nav className="flex lg:flex-col gap-1.5 px-3 pb-3 lg:py-2 overflow-x-auto lg:overflow-x-visible">
          {NAV_ITEMS.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[48px] ${
                  active
                    ? 'bg-[#ECE6DA] text-[#1B1917] font-semibold'
                    : 'text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#F2EFE8]'
                }`}
              >
                <span className={active ? 'text-[#8C6F4D]' : 'text-[#7B746A]'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-5 border-t border-[#E5E0D6] hidden lg:block space-y-3">
          <PWAInstallButton />
          <p className="font-display italic text-base text-[#6B655C] leading-snug">
            “One canvas. One pencil. Your imagination.”
          </p>
          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="text-xs font-medium text-[#7F684A] hover:text-[#1B1917] transition-colors cursor-pointer"
            >
              View Product Overview
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top contextual bar */}
        <header className="px-6 lg:px-10 py-6 border-b border-[#E3DDD2] bg-[#FAF8F4]/70 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-3xl lg:text-4xl font-semibold text-[#1B1917] tracking-tight text-balance">
              {section === 'recent' && 'Recent Projects'}
              {section === 'artwork' && 'My Artwork'}
              {section === 'brushes' && 'Brush Library'}
              {section === 'custom-brushes' && 'Custom Brushes'}
              {section === 'tutorials' && 'Tutorials & Help'}
              {section === 'settings' && 'Application Settings'}
            </h1>
            <p className="text-sm text-[#5F5A52] mt-1">
              {section === 'recent' && 'Where traditional art meets digital freedom — stored locally on your device.'}
              {section === 'artwork' && 'Your finished drawings and works in progress.'}
              {section === 'brushes' && 'Explore 13 dedicated traditional media engines — graphite, colored pencil, crayon, charcoal, ink, watercolor, gouache, acrylic, oil, pastel, airbrush, blending, and erasers.'}
              {section === 'custom-brushes' && 'Saved brush presets tuned to your hand pressure and paper preferences.'}
              {section === 'tutorials' && 'Tablet gestures, stylus pressure tips, and studio keyboard shortcuts.'}
              {section === 'settings' && 'Configure palm rejection, autosave, and default studio paper.'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {(section === 'recent' || section === 'artwork') && (
              <>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search projects..."
                  className="hidden sm:block w-52 min-h-[46px] rounded-xl border border-[#D6CFC3] bg-[#FAF8F4] px-4 py-2.5 text-sm text-[#23211E] placeholder-[#8C857A] focus:border-[#8C6F4D] focus:outline-none"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".petals,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportPetalsFile(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D6CFC3] bg-[#FAF8F4] text-sm font-medium text-[#23211E] hover:bg-[#EFECE5] transition-colors cursor-pointer whitespace-nowrap min-h-[46px]"
                >
                  <Upload className="w-4 h-4" />
                  <span>Open .petals</span>
                </button>
              </>
            )}
            <div className="lg:hidden">
              <PWAInstallButton compact />
            </div>
          </div>
        </header>

        {/* Scrollable Section Body */}
        <div className="flex-1 p-6 lg:p-10 overflow-y-auto">
          {/* RECENT PROJECTS & MY ARTWORK */}
          {(section === 'recent' || section === 'artwork') && (
            <>
              {loadingProjects ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="rounded-2xl border border-[#E0DAD0] bg-[#FAF8F4] overflow-hidden animate-pulse"
                    >
                      <div className="aspect-[4/3] bg-[#ECE7DD]" />
                      <div className="p-4 space-y-2.5">
                        <div className="h-4 w-2/3 rounded bg-[#E2DDD2]" />
                        <div className="h-3 w-1/2 rounded bg-[#ECE7DD]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="max-w-2xl mx-auto py-16 text-center space-y-6">
                  <div className="mx-auto w-22 h-22 rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] flex items-center justify-center shadow-xs">
                    <BrandLogo size={46} />
                  </div>
                  <div className="space-y-2">
                    <h2 className="font-display text-3xl lg:text-4xl font-semibold text-[#1B1917]">
                      {searchQuery ? 'No matching projects' : 'Begin on fresh paper'}
                    </h2>
                    <p className="text-sm text-[#5F5A52] max-w-md mx-auto leading-relaxed">
                      {searchQuery
                        ? `Nothing matched “${searchQuery}”. Try another title or clear your search.`
                        : 'Create a canvas, pick up an HB, 2B, or 4B graphite pencil, and draw entirely by hand with real paper tooth and pressure response.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3.5">
                    <button
                      type="button"
                      onClick={onOpenNewCanvas}
                      className="inline-flex items-center gap-2.5 px-7 py-3.5 min-h-[52px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-sm font-semibold hover:bg-[#1B1917] transition-colors cursor-pointer shadow-sm"
                    >
                      <Plus className="w-5 h-5" />
                      <span>Create New Canvas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSection('brushes')}
                      className="inline-flex items-center gap-2.5 px-6 py-3.5 min-h-[52px] rounded-xl border border-[#D4CCC0] bg-[#FAF8F4] text-sm font-medium text-[#23211E] hover:bg-[#EFECE5] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4 text-[#8C6F4D]" />
                      <span>Try Graphite Pencils</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={
                    section === 'artwork'
                      ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-7'
                      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'
                  }
                >
                  {filteredProjects.map((proj) => {
                    const paperName = PAPER_MAP[proj.paperSurface]?.name ?? 'Paper';
                    const isRenaming = renamingId === proj.id;
                    return (
                      <article
                        key={proj.id}
                        className="group card-shine rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] overflow-hidden hover:border-[#B5A38A] hover:-translate-y-0.5 flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj.id)}
                          className={`relative w-full aspect-[4/3] overflow-hidden cursor-pointer flex items-center justify-center ${
                            proj.transparent ? 'transparency-grid' : 'bg-[#EFECE5]'
                          }`}
                        >
                          {proj.thumbnailDataUrl ? (
                            <img
                              src={proj.thumbnailDataUrl}
                              alt={proj.name}
                              className="w-full h-full object-contain p-2.5 transition-transform duration-200 group-hover:scale-[1.02]"
                            />
                          ) : (
                            <div className="w-3/4 h-3/4 rounded-xs bg-[#FDFCFA] border border-[#DDD6C9] flex items-center justify-center text-[#7B746A] text-xs">
                              Blank canvas
                            </div>
                          )}
                        </button>

                        <div className="p-4 flex flex-col gap-2">
                          <div className="flex items-start justify-between gap-2">
                            {isRenaming ? (
                              <form
                                className="flex-1 flex items-center gap-1.5"
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  onRenameProject(proj.id, renameDraft);
                                  setRenamingId(null);
                                }}
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  className="flex-1 min-w-0 rounded-lg border border-[#8C6F4D] bg-[#FFFFFF] px-2.5 py-1.5 text-sm text-[#1B1917] focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[#2B2825] text-[#FAF8F4] cursor-pointer"
                                  aria-label="Save name"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRenamingId(null)}
                                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#5F5A52] hover:bg-[#ECE7DD] cursor-pointer"
                                  aria-label="Cancel rename"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onOpenProject(proj.id)}
                                className="text-left text-base font-medium text-[#1B1917] truncate hover:text-[#8C6F4D] cursor-pointer"
                              >
                                {proj.name}
                              </button>
                            )}
                          </div>

                          <div className="text-xs text-[#6B655C] font-mono-num flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span>{proj.width}×{proj.height}</span>
                            <span aria-hidden="true">·</span>
                            <span>{proj.layerCount} {proj.layerCount === 1 ? 'layer' : 'layers'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeDate(proj.updatedAt)}</span>
                          </div>
                          <div className="text-xs text-[#7B746A] truncate">
                            {proj.transparent ? 'Transparent' : paperName}
                          </div>

                          <div className="pt-2.5 mt-1 border-t border-[#E8E3D9] flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenProject(proj.id)}
                              className="px-4 py-2 min-h-[40px] rounded-lg bg-[#EFECE5] text-xs font-semibold text-[#23211E] hover:bg-[#E2DDD2] cursor-pointer"
                            >
                              Open
                            </button>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingId(proj.id);
                                  setRenameDraft(proj.name);
                                }}
                                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#ECE7DD] cursor-pointer"
                                title="Rename"
                                aria-label={`Rename ${proj.name}`}
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDuplicateProject(proj.id)}
                                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#ECE7DD] cursor-pointer"
                                title="Duplicate"
                                aria-label={`Duplicate ${proj.name}`}
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onExportProjectFile(proj.id)}
                                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#5F5A52] hover:text-[#1B1917] hover:bg-[#ECE7DD] cursor-pointer"
                                title="Export .petals file"
                                aria-label={`Export ${proj.name}`}
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(proj)}
                                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#5F5A52] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                                title="Delete"
                                aria-label={`Delete ${proj.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* BRUSH LIBRARY */}
          {section === 'brushes' && (
            <div className="space-y-10 max-w-6xl">
              {/* Interactive Studio Preview */}
              <section className="card-shine rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display text-3xl font-semibold text-[#1B1917]">
                      {activePreviewBrush.name}
                    </h2>
                    <p className="text-sm text-[#5F5A52] mt-1 max-w-xl">
                      {activePreviewBrush.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartWithBrush(activePreviewBrush.id)}
                    className="px-5 py-3 min-h-[46px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-sm font-semibold hover:bg-[#1B1917] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Draw on New Canvas
                  </button>
                </div>

                <BrushTestPad
                  brush={activePreviewBrush}
                  settings={activePreviewBrush.defaultSettings}
                  color="#2A2826"
                  paper={{
                    surface: appSettings.defaultPaperSurface,
                    color: appSettings.defaultPaperColor,
                    transparent: false,
                    grainIntensity: 0.62,
                    roughness: 0.56,
                    scale: 1,
                    visible: true,
                  }}
                  height={160}
                />
              </section>

              {/* Active Brushes by Traditional Medium */}
              <section className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBrushFilter('all')}
                    className={`px-4 py-2 min-h-[42px] rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                      brushFilter === 'all'
                        ? 'bg-[#2B2825] text-[#FAF8F4] border-[#2B2825]'
                        : 'bg-[#FAF8F4] text-[#4F4A43] border-[#D6CFC3] hover:bg-[#EFECE5]'
                    }`}
                  >
                    All ({allBrushes.length})
                  </button>
                  {BRUSH_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setBrushFilter(cat.id)}
                      className={`px-4 py-2 min-h-[42px] rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                        brushFilter === cat.id
                          ? 'bg-[#2B2825] text-[#FAF8F4] border-[#2B2825]'
                          : 'bg-[#FAF8F4] text-[#4F4A43] border-[#D6CFC3] hover:bg-[#EFECE5]'
                      }`}
                    >
                      {cat.shortName}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#1B1917]">
                    {brushFilter === 'all'
                      ? 'All Traditional Media Brushes'
                      : BRUSH_CATEGORIES.find((c) => c.id === brushFilter)?.name ?? 'Brushes'}
                  </h2>
                  <span className="text-xs text-[#6B655C] font-mono-num">
                    {visibleBrushes.length} {visibleBrushes.length === 1 ? 'brush' : 'brushes'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {visibleBrushes.map((brush) => {
                    const isFav = favouriteBrushIds.includes(brush.id);
                    const selected = brush.id === activePreviewBrush.id;
                    return (
                      <div
                        key={brush.id}
                        className={`card-shine rounded-2xl border p-5 space-y-3 cursor-pointer hover:-translate-y-0.5 ${
                          selected
                            ? 'border-[#8C6F4D] bg-[#F2EDE3]'
                            : 'border-[#DDD6C9] bg-[#FAF8F4] hover:border-[#BDB19E]'
                        }`}
                        onClick={() => setPreviewBrushId(brush.id)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-base font-medium text-[#1B1917] truncate">
                              {brush.name}
                            </div>
                            <div className="text-xs text-[#6B655C] capitalize">
                              {brush.isCustom ? 'Custom preset' : brush.category.replace('-', ' ')}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavouriteBrush(brush.id);
                              }}
                              className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg cursor-pointer hover:bg-[#E7E2D8] ${
                                isFav ? 'text-[#8C6F4D]' : 'text-[#7B746A] hover:text-[#1B1917]'
                              }`}
                              aria-label={`Toggle favourite for ${brush.name}`}
                            >
                              <Star className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDuplicateBrush(brush);
                              }}
                              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#7B746A] hover:text-[#1B1917] hover:bg-[#E7E2D8] cursor-pointer"
                              title="Duplicate to custom brushes"
                              aria-label={`Duplicate ${brush.name}`}
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <BrushPreviewCanvas
                          brush={brush}
                          settings={brush.defaultSettings}
                          paperSurface={appSettings.defaultPaperSurface}
                          width={280}
                          height={48}
                          className="w-full"
                        />

                        <p className="text-xs text-[#5F5A52] leading-relaxed">
                          {brush.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* CUSTOM BRUSHES */}
          {section === 'custom-brushes' && (
            <div className="max-w-5xl space-y-6">
              {customBrushes.length === 0 ? (
                <div className="py-16 text-center space-y-4 rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] p-8">
                  <h2 className="font-display text-3xl font-semibold text-[#1B1917]">
                    No custom brushes saved yet
                  </h2>
                  <p className="text-sm text-[#5F5A52] max-w-md mx-auto">
                    Adjust pressure, grain, spacing, scatter, or tilt in the workspace Brush Studio and choose Save Custom Preset, or duplicate a pencil from the Brush Library.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectSection('brushes')}
                    className="px-6 py-3 min-h-[48px] rounded-xl bg-[#2B2825] text-[#FAF8F4] text-sm font-medium hover:bg-[#1B1917] cursor-pointer"
                  >
                    Browse Brush Library
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {customBrushes.map((brush) => (
                    <div
                      key={brush.id}
                      className="card-shine rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] p-5 space-y-3 hover:-translate-y-0.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-base font-medium text-[#1B1917]">{brush.name}</div>
                          <div className="text-xs text-[#6B655C] font-mono-num">
                            {brush.defaultSettings.size}px · Grain {Math.round(brush.defaultSettings.grain * 100)}%
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomBrush(brush.id)}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#6B655C] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          aria-label={`Delete ${brush.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <BrushPreviewCanvas
                        brush={brush}
                        settings={brush.defaultSettings}
                        width={260}
                        height={48}
                        className="w-full"
                      />
                      <button
                        type="button"
                        onClick={() => onStartWithBrush(brush.id)}
                        className="w-full py-2.5 min-h-[44px] rounded-xl border border-[#D4CCC0] bg-[#EFECE5] text-sm font-medium text-[#23211E] hover:bg-[#E4DFD4] cursor-pointer"
                      >
                        Use in New Canvas
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TUTORIALS & HELP */}
          {section === 'tutorials' && (
            <div className="max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="card-shine rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] p-6 space-y-3">
                <h2 className="font-display text-2xl font-semibold text-[#1B1917]">
                  Graphite Pencils &amp; Pressure
                </h2>
                <ul className="space-y-2 text-sm text-[#4F4A43] leading-relaxed list-disc list-inside">
                  <li><strong>HB Pencil:</strong> Harder lead that skips paper valleys at light pressure—ideal for construction sketches.</li>
                  <li><strong>2B Pencil:</strong> Balanced tonal range that deepens smoothly with overlapping strokes.</li>
                  <li><strong>4B &amp; 6B Pencils:</strong> Soft velvety graphite that fills paper tooth quickly for bold shading.</li>
                  <li><strong>Tilt Shading:</strong> Angle a compatible stylus to broaden your stroke along the lead’s flat side.</li>
                </ul>
              </div>

              <div className="card-shine rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] p-6 space-y-3">
                <h2 className="font-display text-2xl font-semibold text-[#1B1917]">
                  Tablet &amp; Touch Gestures
                </h2>
                <ul className="space-y-2 text-sm text-[#4F4A43] leading-relaxed list-disc list-inside">
                  <li><strong>Two-finger pinch:</strong> Smoothly zoom in and out.</li>
                  <li><strong>Two-finger drag:</strong> Pan across the artboard without making stray marks.</li>
                  <li><strong>Two-finger twist:</strong> Rotate the canvas for natural wrist angles.</li>
                  <li><strong>Stylus-Only Mode:</strong> Enable in Settings for strict palm rejection while resting your hand.</li>
                </ul>
              </div>

              <div className="card-shine rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] p-6 space-y-3 md:col-span-2">
                <h2 className="font-display text-2xl font-semibold text-[#1B1917]">
                  Keyboard Shortcuts
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 text-xs">
                  {[
                    ['B', 'Pencil / Brush'],
                    ['E', 'Eraser'],
                    ['I', 'Eyedropper'],
                    ['H / Space', 'Hand / Pan'],
                    ['Ctrl/Cmd + Z', 'Undo'],
                    ['Ctrl/Cmd + Shift + Z', 'Redo'],
                    ['[  /  ]', 'Brush size - / +'],
                    ['Ctrl/Cmd + S', 'Save project'],
                    ['Tab', 'Collapse panels'],
                  ].map(([k, desc]) => (
                    <div key={k} className="flex items-center justify-between gap-2 py-1.5 border-b border-[#E8E3D9]">
                      <span className="text-[#5F5A52]">{desc}</span>
                      <span className="font-mono-num text-[#1B1917] font-medium">{k}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {section === 'settings' && (
            <div className="max-w-2xl space-y-6">
              <div className="card-shine rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] divide-y divide-[#EAE5DC]">
                <ToggleSetting
                  title="Stylus-Only Drawing (Palm Rejection)"
                  description="When enabled, only active pen input draws on canvas. Touch input pans and zooms safely."
                  checked={appSettings.stylusOnlyMode}
                  onChange={(v) => onUpdateAppSettings({ ...appSettings, stylusOnlyMode: v })}
                />
                <ToggleSetting
                  title="Simulate Pressure with Mouse / Finger"
                  description="Uses drawing speed to softly taper strokes on devices without hardware pressure sensors."
                  checked={appSettings.simulatePressureWithMouse}
                  onChange={(v) => onUpdateAppSettings({ ...appSettings, simulatePressureWithMouse: v })}
                />
                <ToggleSetting
                  title="Show Brush Cursor Outline"
                  description="Displays live size preview circle under stylus or mouse pointer."
                  checked={appSettings.showCursorOutline}
                  onChange={(v) => onUpdateAppSettings({ ...appSettings, showCursorOutline: v })}
                />
                <ToggleSetting
                  title="Automatic Local Saving"
                  description="Periodically saves your active artwork into IndexedDB while you work."
                  checked={appSettings.autoSaveEnabled}
                  onChange={(v) => onUpdateAppSettings({ ...appSettings, autoSaveEnabled: v })}
                />
              </div>

              <div className="card-shine rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] p-5 space-y-5">
                <div>
                  <label className="block text-sm font-medium text-[#1B1917] mb-2">
                    Default Paper Surface
                  </label>
                  <select
                    value={appSettings.defaultPaperSurface}
                    onChange={(e) =>
                      onUpdateAppSettings({
                        ...appSettings,
                        defaultPaperSurface: e.target.value as StudioAppSettings['defaultPaperSurface'],
                      })
                    }
                    className="w-full min-h-[46px] rounded-xl border border-[#D4CCC0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#23211E]"
                  >
                    {Object.values(PAPER_MAP).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-[#1B1917] font-medium">Undo History Depth</span>
                    <span className="font-mono-num text-[#6B655C]">{appSettings.maxUndoSteps} steps</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={50}
                    step={5}
                    value={appSettings.maxUndoSteps}
                    onChange={(e) =>
                      onUpdateAppSettings({ ...appSettings, maxUndoSteps: Number(e.target.value) })
                    }
                    className="studio-slider"
                  />
                </div>
              </div>

              <div className="card-shine rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#1B1917]">Offline Studio App</div>
                  <div className="text-xs text-[#6B655C] mt-0.5">
                    Install PETALS CANVAS on Android tablets, iPad, or desktop for distraction-free offline drawing.
                  </div>
                </div>
                <div className="shrink-0">
                  <PWAInstallButton compact />
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#DDD6C9] bg-[#FAF8F4] p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-2xl font-semibold text-[#1B1917]">Delete project?</h3>
            <p className="text-sm text-[#5F5A52] leading-relaxed">
              “{deleteTarget.name}” will be permanently removed from local storage on this device.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-[#4F4A43] hover:text-[#1B1917] rounded-xl hover:bg-[#ECE7DD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProject(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-5 py-2.5 min-h-[44px] text-sm font-medium bg-red-600 text-white rounded-xl hover:bg-red-500 cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ToggleSetting: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ title, description, checked, onChange }) => (
  <label className="flex items-center justify-between gap-4 p-5 cursor-pointer hover:bg-[#F3EFE8] transition-colors">
    <div className="min-w-0">
      <div className="text-sm font-medium text-[#1B1917]">{title}</div>
      <div className="text-xs text-[#6B655C] mt-0.5">{description}</div>
    </div>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="w-5 h-5 accent-[#2B2825] shrink-0 cursor-pointer"
    />
  </label>
);
