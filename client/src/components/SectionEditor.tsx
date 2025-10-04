import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Upload, X, Image as ImageIcon, Trash2 } from "lucide-react";
import type { Section, Image } from "@shared/schema";

interface SectionEditorProps {
  section?: Section;
  bookId: string;
  defaultOrder?: number;
  onSave: (data: {
    bookId: string;
    title: string;
    order: number;
    images: Image[];
    imageFiles: File[];
    backgroundColor?: string;
  }) => void;
  onCancel: () => void;
}

type PositionedImage = Image & {
  isNew?: boolean;
  file?: File;
};

export function SectionEditor({
  section,
  bookId,
  defaultOrder = 1,
  onSave,
  onCancel,
}: SectionEditorProps) {
  const [title, setTitle] = useState(section?.title || "");
  const [order, setOrder] = useState(section?.order || defaultOrder);
  const [backgroundColor, setBackgroundColor] = useState(section?.backgroundColor || "#3b82f6");
  const [positionedImages, setPositionedImages] = useState<PositionedImage[]>([]);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [interactionMode, setInteractionMode] = useState<'move' | 'scale' | 'rotate' | null>(null);
  const [interactionStart, setInteractionStart] = useState<{x: number, y: number, value: number} | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewUrls, setPreviewUrls] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    if (section) {
      setTitle(section.title);
      setOrder(section.order);
      setBackgroundColor(section.backgroundColor || "#3b82f6");
      
      if (section.images) {
        const positioned: PositionedImage[] = section.images.map((img, idx) => ({
          ...img,
          x: img.x ?? 50,
          y: img.y ?? 50,
        }));
        setPositionedImages(positioned);
      }
    }
  }, [section]);

  useEffect(() => {
    return () => {
      previewUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const newImages: PositionedImage[] = files.map((file, idx) => {
        const url = URL.createObjectURL(file);
        setPreviewUrls(prev => new Map(prev).set(file.name, url));
        
        return {
          url: url,
          order: positionedImages.length + idx,
          x: 50 + (idx * 5),
          y: 50 + (idx * 5),
          scale: 1,
          rotate: 0,
          isNew: true,
          file,
        };
      });
      setPositionedImages(prev => [...prev, ...newImages]);
    }
  };

  const handleRemoveImage = (index: number) => {
    const img = positionedImages[index];
    if (img.isNew && img.file) {
      const url = previewUrls.get(img.file.name);
      if (url) {
        URL.revokeObjectURL(url);
        const newMap = new Map(previewUrls);
        newMap.delete(img.file.name);
        setPreviewUrls(newMap);
      }
    }
    setPositionedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateImage = (index: number, field: keyof PositionedImage, value: any) => {
    const updated = [...positionedImages];
    updated[index] = { ...updated[index], [field]: value };
    setPositionedImages(updated);
  };

  const handleMouseDown = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setInteractionMode('move');
  };

  const handleScaleStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setInteractionMode('scale');
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: positionedImages[index].scale || 1
    });
  };

  const handleRotateStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setInteractionMode('rotate');
    const img = positionedImages[index];
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: img.rotate || 0
    });
  };

  const handlePreviewMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingIndex === null || !previewRef.current || interactionMode === null) return;

    if (interactionMode === 'move') {
      const rect = previewRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;

      const updated = [...positionedImages];
      updated[draggingIndex] = {
        ...updated[draggingIndex],
        x: Math.max(0, Math.min(100, x)),
        y: Math.max(0, Math.min(100, y))
      };
      setPositionedImages(updated);
    } else if (interactionMode === 'scale' && interactionStart) {
      const deltaY = e.clientY - interactionStart.y;
      const scaleDelta = deltaY * -0.01;
      const newScale = Math.max(0.5, Math.min(3, interactionStart.value + scaleDelta));
      handleUpdateImage(draggingIndex, 'scale', newScale);
    } else if (interactionMode === 'rotate' && interactionStart) {
      const deltaX = e.clientX - interactionStart.x;
      const rotateDelta = deltaX * 2;
      const newRotate = (interactionStart.value + rotateDelta) % 360;
      handleUpdateImage(draggingIndex, 'rotate', newRotate);
    }
  };

  const handlePreviewMouseUp = () => {
    setDraggingIndex(null);
    setInteractionMode(null);
    setInteractionStart(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const images: Image[] = positionedImages.map(img => ({
      url: img.url,
      order: img.order,
      x: img.x,
      y: img.y,
      scale: img.scale,
      rotate: img.rotate,
    }));

    const imageFiles: File[] = positionedImages
      .filter(img => img.isNew && img.file)
      .map(img => img.file!);

    onSave({ bookId, title, order, images, imageFiles, backgroundColor });
  };

  return (
    <form onSubmit={handleSubmit} className="h-full flex flex-col lg:flex-row gap-6">
      {/* Left Column: Edit Options */}
      <div className="lg:w-2/5 space-y-6">
        <div>
          <h2 className="font-heading text-2xl mb-4">
            {section ? "Edit Section" : "Create New Section"}
          </h2>
        </div>

        <Card className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="section-title">Section Title</Label>
              <Input
                id="section-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter section title..."
                required
                data-testid="input-section-title"
              />
            </div>
            <div>
              <Label htmlFor="section-order">Order</Label>
              <Input
                id="section-order"
                type="number"
                value={order}
                onChange={(e) => setOrder(parseInt(e.target.value))}
                min={1}
                required
                data-testid="input-section-order"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="section-background-color">Background Color</Label>
            <Input
              id="section-background-color"
              type="color"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              data-testid="input-section-background-color"
            />
          </div>

          <div>
            <Label htmlFor="section-image-upload">Section Images</Label>
            <div className="mt-2">
              <label
                htmlFor="section-image-upload"
                className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
              >
                <Upload className="w-5 h-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Click to upload section images
                </span>
              </label>
              <input
                id="section-image-upload"
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-section-image"
              />
            </div>
          </div>
        </Card>

        {positionedImages.length > 0 && (
          <Card className="p-6">
            <h3 className="font-heading text-lg mb-4">Images ({positionedImages.length})</h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {positionedImages.map((img, index) => (
                <Card key={index} className="p-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <ImageIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <span className="text-sm truncate">Image {index + 1}</span>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => handleRemoveImage(index)}
                        data-testid={`button-remove-image-${index}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs">Scale: {img.scale?.toFixed(1)}x</Label>
                        <Input
                          type="range"
                          min="0.5"
                          max="3"
                          step="0.1"
                          value={img.scale || 1}
                          onChange={(e) => handleUpdateImage(index, 'scale', parseFloat(e.target.value))}
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Rotate: {img.rotate?.toFixed(0)}°</Label>
                        <Input
                          type="range"
                          min="0"
                          max="360"
                          value={img.rotate || 0}
                          onChange={(e) => handleUpdateImage(index, 'rotate', parseInt(e.target.value))}
                        />
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </Card>
        )}

        <div className="flex gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            data-testid="button-cancel"
          >
            Cancel
          </Button>
          <Button type="submit" data-testid="button-save-section">
            {section ? "Save Changes" : "Create Section"}
          </Button>
        </div>
      </div>

      {/* Right Column: Preview */}
      <div className="lg:w-3/5 flex-1">
        <Card className="p-6 h-full flex flex-col">
          <h3 className="font-heading text-lg mb-4">Section Preview</h3>
          <div 
            ref={previewRef}
            className="relative w-full flex-1 rounded-lg overflow-hidden shadow-lg cursor-crosshair"
            style={{ backgroundColor }}
            onMouseMove={handlePreviewMouseMove}
            onMouseUp={handlePreviewMouseUp}
            onMouseLeave={handlePreviewMouseUp}
          >
            {/* Positioned Images */}
            {positionedImages.map((img, index) => (
              <div
                key={index}
                className={`absolute cursor-move border-2 rounded ${
                  selectedIndex === index ? 'border-primary/80' : 'border-primary/30 hover-elevate'
                }`}
                style={{
                  left: `${img.x}%`,
                  top: `${img.y}%`,
                  transform: `translate(-50%, -50%) scale(${img.scale || 1}) rotate(${img.rotate || 0}deg)`,
                  zIndex: positionedImages.length - index,
                  maxWidth: '40%',
                  maxHeight: '40%',
                }}
                onMouseDown={(e) => handleMouseDown(index, e)}
                data-testid={`positioned-section-image-${index}`}
              >
                <img
                  src={img.url}
                  alt={`Image ${index + 1}`}
                  className="w-auto h-auto max-w-full max-h-full object-contain rounded pointer-events-none"
                  style={{ maxHeight: '300px', maxWidth: '300px' }}
                />
                {selectedIndex === index && (
                  <>
                    <button
                      type="button"
                      className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center text-xs cursor-ns-resize hover-elevate"
                      onMouseDown={(e) => handleScaleStart(index, e)}
                      title="Drag to scale"
                      data-testid={`button-scale-${index}`}
                    >
                      ⇕
                    </button>
                    <button
                      type="button"
                      className="absolute -right-8 top-1/2 -translate-y-1/2 bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center text-xs cursor-ew-resize hover-elevate"
                      onMouseDown={(e) => handleRotateStart(index, e)}
                      title="Drag to rotate"
                      data-testid={`button-rotate-${index}`}
                    >
                      ↻
                    </button>
                  </>
                )}
              </div>
            ))}

            {/* Placeholder when no images */}
            {positionedImages.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-white/80">
                  <div className="text-4xl mb-2">🎭</div>
                  <p className="text-sm font-heading">Section Preview</p>
                  <p className="text-xs opacity-75 mt-2">Upload images to see preview</p>
                  <p className="text-xs opacity-75 mt-1">Drag images to reposition them</p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 space-y-1">
            <p className="text-sm text-muted-foreground">
              {positionedImages.length} image{positionedImages.length !== 1 ? 's' : ''} added
            </p>
            {positionedImages.length > 0 && (
              <p className="text-xs text-muted-foreground">
                💡 Click and drag images on the preview to reposition them
              </p>
            )}
          </div>
        </Card>
      </div>
    </form>
  );
}
