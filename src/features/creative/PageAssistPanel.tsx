import React from 'react';
import {
  Plus,
  Copy,
  Trash2,
  ChevronLeft,
  ChevronRight,
  FileDown,
  BookOpen,
} from 'lucide-react';
import { SketchbookPage } from '../../types/creative';

interface PageAssistPanelProps {
  pages: SketchbookPage[];
  activePageId: string;
  onSelectPage: (id: string) => void;
  onAddPage: () => void;
  onDuplicatePage: (id: string) => void;
  onDeletePage: (id: string) => void;
  onReorderPage: (fromIndex: number, toIndex: number) => void;
  onExportPdfPrint: () => void;
}

export const PageAssistPanel: React.FC<PageAssistPanelProps> = ({
  pages,
  activePageId,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onReorderPage,
  onExportPdfPrint,
}) => {
  return (
    <div className="p-3.5 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-[#1E3A8A]">
          <BookOpen className="w-4 h-4 text-[#2563EB]" />
          <span>Sketchbook ({pages.length})</span>
        </div>
        <button
          type="button"
          onClick={onAddPage}
          className="min-h-[34px] px-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Page</span>
        </button>
      </div>

      {/* Page list */}
      <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
        {pages.map((page, idx) => {
          const active = page.id === activePageId;
          return (
            <div
              key={page.id}
              onClick={() => onSelectPage(page.id)}
              className={`rounded-xl border p-2.5 flex items-center gap-2.5 cursor-pointer transition-colors card-shine-sm ${
                active
                  ? 'bg-[#DBEAFE] border-[#2563EB]'
                  : 'bg-[#EFF6FF] border-[#BFDBFE] hover:bg-[#DBEAFE]'
              }`}
            >
              {/* Thumbnail */}
              <div
                className="w-14 h-14 rounded-lg border border-[#93C5FD] overflow-hidden shrink-0 flex items-center justify-center"
                style={{ backgroundColor: page.paper.transparent ? '#FFFFFF' : page.paper.color }}
              >
                {page.thumbnailDataUrl ? (
                  <img src={page.thumbnailDataUrl} alt={page.name} className="w-full h-full object-contain" />
                ) : (
                  <span className="text-[10px] font-mono text-[#1E40AF]">P{idx + 1}</span>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="font-semibold text-[#1E3A8A] truncate">
                  {idx + 1}. {page.name}
                </div>
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onReorderPage(idx, idx - 1)}
                    className="w-7 h-7 rounded-lg bg-white border border-[#93C5FD] text-[#1D4ED8] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    title="Move Earlier"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === pages.length - 1}
                    onClick={() => onReorderPage(idx, idx + 1)}
                    className="w-7 h-7 rounded-lg bg-white border border-[#93C5FD] text-[#1D4ED8] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    title="Move Later"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicatePage(page.id)}
                    className="w-7 h-7 rounded-lg bg-white border border-[#93C5FD] text-[#1D4ED8] flex items-center justify-center cursor-pointer"
                    title="Duplicate Page"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pages.length <= 1}
                    onClick={() => onDeletePage(page.id)}
                    className="w-7 h-7 rounded-lg bg-white border border-[#93C5FD] text-[#1E40AF] hover:text-red-700 hover:bg-red-50 hover:border-red-300 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    title="Delete Page"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Multi-page PDF Export via Print Engine */}
      <button
        type="button"
        onClick={onExportPdfPrint}
        className="w-full min-h-[40px] px-3 rounded-xl bg-[#EFF6FF] border border-[#93C5FD] text-[#1D4ED8] hover:bg-[#DBEAFE] font-semibold flex items-center justify-center gap-2 cursor-pointer card-shine-sm"
      >
        <FileDown className="w-4 h-4 text-[#2563EB]" />
        <span>Export Sketchbook PDF</span>
      </button>

      <p className="text-[11px] leading-snug text-[#1E40AF]/80">
        PDF export opens a clean multi-page print sheet to save directly as PDF. Direct PDF binary import requires a dedicated PDF parser (not bundled locally).
      </p>
    </div>
  );
};
