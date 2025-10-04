import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Upload, X, Image as ImageIcon, Trash2 } from "lucide-react";
import type { Book, Image } from "@shared/schema";

interface CoverEditorProps {
  book?: Book;
  onSave: (data: {
    title: string;
    section: string;
    coverImages: Image[];
    coverFiles: File[];
    isPublic: boolean;
  }) => void;
  onCancel: () => void;
}

type PositionedImage = Image & {
  isNew?: boolean;
  file?: File;
};

export function CoverEditor({ book, onSave, onCancel }: CoverEditorProps) {
  const [title, setTitle] = useState(book?.title || "");
  const [section, setSection] = useState(book?.section || "Family Story");
  const [positionedImages, setPositionedImages] = useState<PositionedImage[]>([]);
  const [isPublic, setIsPublic] = useState(book?.isPublic || false);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewUrls, setPreviewUrls] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    if (book) {
      setTitle(book.title);
      setSection(book.section);
      setIsPublic(book.isPublic || false);
      
      if (book.coverImages) {
        const positioned: PositionedImage[] = book.coverImages.map((img, idx) => ({
          ...img,
          x: img.x ?? 50,
          y: img.y ?? 50,
        }));
        setPositionedImages(positioned);
      }
    }
  }, [book]);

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
    setDraggingIndex(index);
  };

  const handlePreviewMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingIndex === null || !previewRef.current) return;

    const rect = previewRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    handleUpdateImage(draggingIndex, 'x', Math.max(0, Math.min(90, x)));
    handleUpdateImage(draggingIndex, 'y', Math.max(0, Math.min(90, y)));
  };

  const handlePreviewMouseUp = () => {
    setDraggingIndex(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const coverImages: Image[] = positionedImages.map(img => ({
      url: img.url,
      order: img.order,
      x: img.x,
      y: img.y,
    }));

    const coverFiles: File[] = positionedImages
      .filter(img => img.isNew && img.file)
      .map(img => img.file!);

    onSave({ title, section, coverImages, coverFiles, isPublic });
  };

  return (
    <form onSubmit={handleSubmit} className="h-full flex flex-col lg:flex-row gap-6">
      {/* Left Column: Edit Options */}
      <div className="lg:w-2/5 space-y-6">
        <div>
          <h2 className="font-heading text-2xl mb-4">
            {book ? "Edit Book Cover" : "Create New Book"}
          </h2>
        </div>

        <Card className="p-6 space-y-4">
          <div>
            <Label htmlFor="book-title">Book Title</Label>
            <Input
              id="book-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter book title..."
              required
              data-testid="input-book-title"
            />
          </div>

          <div>
            <Label htmlFor="cover-image-upload">Cover Images</Label>
            <div className="mt-2">
              <label
                htmlFor="cover-image-upload"
                className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
              >
                <Upload className="w-5 h-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Click to upload cover images
                </span>
              </label>
              <input
                id="cover-image-upload"
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-cover-image"
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="public-toggle">Make Public</Label>
              <p className="text-sm text-muted-foreground">
                Public books appear on the home page for everyone to read
              </p>
            </div>
            <Switch
              id="public-toggle"
              checked={isPublic}
              onCheckedChange={setIsPublic}
              data-testid="switch-public"
            />
          </div>
        </Card>

        {positionedImages.length > 0 && (
          <Card className="p-6">
            <h3 className="font-heading text-lg mb-4">Images ({positionedImages.length})</h3>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {positionedImages.map((img, index) => (
                <Card key={index} className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <ImageIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <span className="text-sm truncate">Image {index + 1}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-xs text-muted-foreground">
                        {img.x?.toFixed(0)}%, {img.y?.toFixed(0)}%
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
          <Button type="submit" data-testid="button-save-book">
            {book ? "Save Changes" : "Create Book"}
          </Button>
        </div>
      </div>

      {/* Right Column: Preview */}
      <div className="lg:w-3/5 flex-1">
        <Card className="p-6 h-full flex flex-col">
          <h3 className="font-heading text-lg mb-4">Cover Preview</h3>
          <div 
            ref={previewRef}
            className="relative w-full flex-1 max-w-md mx-auto aspect-[3/4] bg-gradient-to-br from-amber-800 to-amber-900 rounded-lg overflow-hidden shadow-lg cursor-crosshair"
            onMouseMove={handlePreviewMouseMove}
            onMouseUp={handlePreviewMouseUp}
            onMouseLeave={handlePreviewMouseUp}
          >
            {/* Positioned Images */}
            {positionedImages.map((img, index) => (
              <div
                key={index}
                className="absolute w-32 h-32 cursor-move hover-elevate border-2 border-white/50 rounded"
                style={{
                  left: `${img.x}%`,
                  top: `${img.y}%`,
                  transform: 'translate(-50%, -50%)',
                  zIndex: positionedImages.length - index,
                }}
                onMouseDown={(e) => handleMouseDown(index, e)}
                data-testid={`positioned-cover-image-${index}`}
              >
                <img
                  src={img.url}
                  alt={`Cover ${index + 1}`}
                  className="w-full h-full object-cover rounded pointer-events-none"
                />
              </div>
            ))}

            {/* Title Overlay */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-6">
              <h1 className="font-heading text-white text-2xl text-center">
                {title || "Book Title"}
              </h1>
            </div>

            {/* Placeholder when no images */}
            {positionedImages.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-amber-100">
                  <div className="text-4xl mb-2">📚</div>
                  <p className="text-sm font-heading">{title || "Book Title"}</p>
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
