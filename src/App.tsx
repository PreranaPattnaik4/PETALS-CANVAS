import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppView,
  BrushDefinition,
  CanvasDocument,
  ColorPalette,
  DashboardSection,
  ProjectMetadata,
  StudioAppSettings,
} from './types/studio';
import { BUILT_IN_BRUSHES } from './engines/brushRegistry';
import {
  deleteProject,
  documentToMetadata,
  duplicateProject,
  exportPetalsFile,
  listProjects,
  loadAppSettings,
  loadCustomBrushes,
  loadFavouriteBrushIds,
  loadPalettes,
  loadProject,
  loadRecentColors,
  parsePetalsFile,
  renameProject,
  saveAppSettings,
  saveCustomBrushes,
  saveFavouriteBrushIds,
  saveProject,
  saveRecentColors,
  saveUserPalettes,
} from './storage/indexedDb';
import { DashboardView } from './features/dashboard/DashboardView';
import { NewCanvasModal } from './features/dashboard/NewCanvasModal';
import { DrawingWorkspace } from './features/canvas/DrawingWorkspace';
import { LandingPage } from './features/landing/LandingPage';
import { OfflineIndicator } from './components/PWAInstallButton';
import { PAPER_MAP } from './utils/paperTexture';

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [dashboardSection, setDashboardSection] = useState<DashboardSection>('recent');
  const [projects, setProjects] = useState<ProjectMetadata[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [activeDocument, setActiveDocument] = useState<CanvasDocument | null>(null);
  const [initialBrushId, setInitialBrushId] = useState<string>('hb-pencil');
  const [showNewCanvas, setShowNewCanvas] = useState(false);

  const [appSettings, setAppSettings] = useState<StudioAppSettings>(() => loadAppSettings());
  const [palettes, setPalettes] = useState<ColorPalette[]>(() => loadPalettes());
  const [recentColors, setRecentColors] = useState<string[]>(() => loadRecentColors());
  const [customBrushes, setCustomBrushes] = useState<BrushDefinition[]>(() => loadCustomBrushes());
  const [favouriteBrushIds, setFavouriteBrushIds] = useState<string[]>(() => loadFavouriteBrushIds());
  const [toast, setToast] = useState<string | null>(null);

  const allBrushes = useMemo(
    () => [...BUILT_IN_BRUSHES, ...customBrushes],
    [customBrushes]
  );

  const showNotice = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3200);
  }, []);

  const refreshProjects = useCallback(async () => {
    try {
      setLoadingProjects(true);
      const list = await listProjects();
      setProjects(list);
    } catch {
      showNotice('Could not read local project storage.');
    } finally {
      setLoadingProjects(false);
    }
  }, [showNotice]);

  useEffect(() => {
    void refreshProjects();
  }, [refreshProjects]);

  const handleCreateCanvas = async (doc: CanvasDocument) => {
    setShowNewCanvas(false);
    try {
      await saveProject(doc);
      setProjects((prev) => [documentToMetadata(doc), ...prev.filter((p) => p.id !== doc.id)]);
    } catch {
      showNotice('Opened canvas in session memory.');
    }
    setActiveDocument(doc);
    setView('workspace');
  };

  const handleOpenProject = async (id: string) => {
    try {
      const doc = await loadProject(id);
      if (!doc) {
        showNotice('Project could not be found.');
        return;
      }
      setActiveDocument(doc);
      setView('workspace');
    } catch {
      showNotice('Failed to open project.');
    }
  };

  const handleRenameProject = async (id: string, name: string) => {
    await renameProject(id, name);
    await refreshProjects();
  };

  const handleDuplicateProject = async (id: string) => {
    const copy = await duplicateProject(id);
    if (copy) {
      await refreshProjects();
      showNotice(`Duplicated "${copy.name}"`);
    }
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    showNotice('Project deleted.');
  };

  const handleImportPetalsFile = async (file: File) => {
    try {
      const doc = await parsePetalsFile(file);
      await saveProject(doc);
      await refreshProjects();
      setActiveDocument(doc);
      setView('workspace');
      showNotice(`Opened "${doc.name}"`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Invalid .petals file.');
    }
  };

  const handleExportProjectFile = async (id: string) => {
    const doc = await loadProject(id);
    if (doc) exportPetalsFile(doc, customBrushes);
  };

  const handleStartWithBrush = (brushId: string) => {
    setInitialBrushId(brushId);
    void handleEnterStudio(brushId);
  };

  const handleEnterStudio = async (preferredBrushId?: string) => {
    if (preferredBrushId) setInitialBrushId(preferredBrushId);
    if (activeDocument) {
      setView('workspace');
      return;
    }
    if (!preferredBrushId && projects.length > 0) {
      try {
        const latest = await loadProject(projects[0].id);
        if (latest) {
          setActiveDocument(latest);
          setView('workspace');
          return;
        }
      } catch {
        // fall through to fresh canvas creation
      }
    }

    const now = Date.now();
    const layerId = `layer_${now}_1`;
    const surface = appSettings.defaultPaperSurface;
    const spec = PAPER_MAP[surface];
    const freshDoc: CanvasDocument = {
      id: `proj_${now}_${Math.random().toString(36).slice(2, 8)}`,
      name: 'Untitled Study',
      width: 2048,
      height: 1536,
      dpi: 300,
      paper: {
        surface,
        color: appSettings.defaultPaperColor,
        transparent: false,
        grainIntensity: spec.defaultGrain,
        roughness: spec.defaultRoughness,
        scale: 1,
        visible: true,
      },
      layers: [
        {
          id: layerId,
          name: 'Layer 1',
          visible: true,
          opacity: 1,
          blendMode: 'normal',
          alphaLock: false,
          locked: false,
        },
      ],
      activeLayerId: layerId,
      foregroundColor: '#2B2927',
      backgroundColor: appSettings.defaultPaperColor,
      createdAt: now,
      updatedAt: now,
    };
    await handleCreateCanvas(freshDoc);
  };

  const handleToggleFavouriteBrush = (id: string) => {
    setFavouriteBrushIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveFavouriteBrushIds(next);
      return next;
    });
  };

  const handleDuplicateBrush = (brush: BrushDefinition) => {
    const copy: BrushDefinition = {
      ...brush,
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${brush.name} Copy`,
      isCustom: true,
      defaultSettings: { ...brush.defaultSettings },
    };
    const next = [...customBrushes, copy];
    setCustomBrushes(next);
    saveCustomBrushes(next);
    showNotice(`Saved "${copy.name}" to Custom Brushes`);
  };

  const handleSaveCustomBrush = (brush: BrushDefinition) => {
    const next = [...customBrushes, brush];
    setCustomBrushes(next);
    saveCustomBrushes(next);
  };

  const handleDeleteCustomBrush = (id: string) => {
    const next = customBrushes.filter((b) => b.id !== id);
    setCustomBrushes(next);
    saveCustomBrushes(next);
    showNotice('Custom brush removed.');
  };

  const handleUpdateAppSettings = (next: StudioAppSettings) => {
    setAppSettings(next);
    saveAppSettings(next);
  };

  const handleUpdatePalettes = (next: ColorPalette[]) => {
    setPalettes(next);
    saveUserPalettes(next);
  };

  const handleUpdateRecentColors = (next: string[]) => {
    setRecentColors(next);
    saveRecentColors(next);
  };

  return (
    <>
      {view === 'landing' ? (
        <LandingPage
          projectCount={projects.length}
          onOpenStudio={() => void handleEnterStudio()}
          onStartWithBrush={handleStartWithBrush}
          onOpenLibrary={() => {
            setDashboardSection('recent');
            setView('dashboard');
          }}
          onOpenTutorials={() => {
            setDashboardSection('tutorials');
            setView('dashboard');
          }}
        />
      ) : view === 'dashboard' ? (
        <DashboardView
          section={dashboardSection}
          onSelectSection={setDashboardSection}
          projects={projects}
          loadingProjects={loadingProjects}
          allBrushes={allBrushes}
          customBrushes={customBrushes}
          favouriteBrushIds={favouriteBrushIds}
          appSettings={appSettings}
          onOpenNewCanvas={() => setShowNewCanvas(true)}
          onOpenProject={handleOpenProject}
          onRenameProject={handleRenameProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onImportPetalsFile={handleImportPetalsFile}
          onExportProjectFile={handleExportProjectFile}
          onToggleFavouriteBrush={handleToggleFavouriteBrush}
          onDeleteCustomBrush={handleDeleteCustomBrush}
          onDuplicateBrush={handleDuplicateBrush}
          onUpdateAppSettings={handleUpdateAppSettings}
          onStartWithBrush={handleStartWithBrush}
          onBackToLanding={() => setView('landing')}
        />
      ) : (
        activeDocument && (
          <DrawingWorkspace
            initialDocument={activeDocument}
            initialBrushId={initialBrushId}
            allBrushes={allBrushes}
            favouriteBrushIds={favouriteBrushIds}
            palettes={palettes}
            recentColors={recentColors}
            appSettings={appSettings}
            onBackToDashboard={() => {
              setView('dashboard');
              void refreshProjects();
            }}
            onDocumentSaved={(savedDoc) => {
              const meta = documentToMetadata(savedDoc);
              setProjects((prev) => {
                const rest = prev.filter((p) => p.id !== meta.id);
                return [meta, ...rest].sort((a, b) => b.updatedAt - a.updatedAt);
              });
            }}
            onToggleFavouriteBrush={handleToggleFavouriteBrush}
            onSaveCustomBrush={handleSaveCustomBrush}
            onUpdateRecentColors={handleUpdateRecentColors}
            onUpdatePalettes={handleUpdatePalettes}
            onUpdateAppSettings={handleUpdateAppSettings}
          />
        )
      )}

      <NewCanvasModal
        open={showNewCanvas}
        onClose={() => setShowNewCanvas(false)}
        onCreate={(doc) => void handleCreateCanvas(doc)}
        defaultPaperSurface={appSettings.defaultPaperSurface}
        defaultPaperColor={appSettings.defaultPaperColor}
      />

      <OfflineIndicator />

      {toast && (
        <div
          role="status"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-xl border border-[#D4CCC0] bg-[#FAF8F4]/95 text-sm font-medium text-[#1B1917] shadow-xl backdrop-blur-sm"
        >
          {toast}
        </div>
      )}
    </>
  );
}
