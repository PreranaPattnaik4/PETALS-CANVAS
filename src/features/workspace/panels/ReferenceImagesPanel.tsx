import React, { useRef } from 'react';
import { Upload, Trash2, Image as ImageIcon } from 'lucide-react';
import { ReferenceImageItem } from '../../../types/workspace';

interface ReferenceImagesPanelProps {
  images: ReferenceImageItem[];
  onAddImage: (item: ReferenceImageItem) => void;
  onUpdateOpacity: (id: string, opacity: number) => void;
  onRemoveImage: (id: string) => void;
}

export const ReferenceImagesPanel: React.FC<ReferenceImagesPanelProps> = ({
  images,
  onAddImage,
  onUpdateOpacity,
  onRemoveImage,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onAddImage({
            id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            dataUrl: reader.result,
            opacity: 1,
          });
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  return (
    <div className="p-3.5 space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-full min-h-[44px] px-3 rounded-xl bg-[#2B2825] text-[#FAF8F4] hover:bg-[#1B1917] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer card-shine-sm"
      >
        <Upload className="w-4 h-4" />
        <span>Import Local Reference</span>
      </button>

      {images.length === 0 ? (
        <div className="rounded-xl bg-[#EFECE5]/70 border border-dashed border-[#DCD6CA] p-5 text-center space-y-1.5">
          <ImageIcon className="w-5 h-5 mx-auto text-[#8C6F4D]/70" />
          <p className="text-xs font-medium text-[#5F5A52]">No reference images loaded</p>
          <p className="text-[11px] text-[#6B655C]">
            Load photos from your device for side-by-side manual study. Nothing is uploaded.
          </p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-0.5">
          {images.map((img) => (
            <div
              key={img.id}
              className="rounded-xl bg-[#FAF8F4] border border-[#DCD6CA] overflow-hidden card-shine-sm"
            >
              <div className="bg-[#EAE5DC] flex items-center justify-center max-h-[190px] overflow-hidden">
                <img
                  src={img.dataUrl}
                  alt={img.name}
                  className="w-full h-auto max-h-[190px] object-contain block"
                  style={{ opacity: img.opacity }}
                  draggable={false}
                />
              </div>
              <div className="p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#23211E] truncate">
                    {img.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveImage(img.id)}
                    className="p-1.5 rounded-lg text-[#6B655C] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                    title="Remove Reference"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-[#6B655C] shrink-0">Opacity</span>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={Math.round(img.opacity * 100)}
                    onChange={(e) => onUpdateOpacity(img.id, Number(e.target.value) / 100)}
                    className="flex-1 accent-[#8C6F4D] cursor-pointer"
                  />
                  <span className="text-[10px] font-mono text-[#5F5A52] w-8 text-right">
                    {Math.round(img.opacity * 100)}%
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
