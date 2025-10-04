import { useState, useRef } from "react";
import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface ImageUploaderProps {
  images: Array<{ url: string; order: number }>;
  onImagesChange: (images: Array<{ url: string; order: number }>) => void;
  onFilesChange: (files: File[]) => void;
  maxImages?: number;
  label?: string;
}

export function ImageUploader({ 
  images, 
  onImagesChange, 
  onFilesChange,
  maxImages = 10,
  label = "Images"
}: ImageUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files).filter(file =>
      file.type.startsWith("image/")
    );

    if (files.length > 0) {
      const updatedFiles = [...newFiles, ...files].slice(0, maxImages - images.length);
      setNewFiles(updatedFiles);
      onFilesChange(updatedFiles);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const updatedFiles = [...newFiles, ...files].slice(0, maxImages - images.length);
      setNewFiles(updatedFiles);
      onFilesChange(updatedFiles);
    }
  };

  const removeExistingImage = (index: number) => {
    const updated = images.filter((_, i) => i !== index).map((img, i) => ({ ...img, order: i }));
    onImagesChange(updated);
  };

  const removeNewFile = (index: number) => {
    const updated = newFiles.filter((_, i) => i !== index);
    setNewFiles(updated);
    onFilesChange(updated);
  };

  const moveImage = (fromIndex: number, toIndex: number, isExisting: boolean) => {
    if (isExisting) {
      const updated = [...images];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      const reordered = updated.map((img, i) => ({ ...img, order: i }));
      onImagesChange(reordered);
    } else {
      const updated = [...newFiles];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      setNewFiles(updated);
      onFilesChange(updated);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium">{label}</label>
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-2 border-2 border-dashed rounded-md p-6 transition-colors cursor-pointer hover-elevate ${
            isDragging ? "border-primary bg-primary/5" : "border-border"
          }`}
          data-testid="dropzone-images"
        >
          <div className="flex flex-col items-center gap-2">
            <Upload className="w-8 h-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground text-center">
              Drag and drop images here, or click to select
            </p>
            <p className="text-xs text-muted-foreground">
              {images.length + newFiles.length}/{maxImages} images
            </p>
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          data-testid="input-images"
        />
      </div>

      {(images.length > 0 || newFiles.length > 0) && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {images.map((image, index) => (
            <Card
              key={`existing-${index}`}
              className="relative p-2 group"
              draggable
              onDragStart={(e) => e.dataTransfer.setData("index", index.toString() + "-existing")}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dragData = e.dataTransfer.getData("index").split("-");
                const fromIndex = parseInt(dragData[0]);
                const fromType = dragData[1];
                if (fromType === "existing") {
                  moveImage(fromIndex, index, true);
                }
              }}
              data-testid={`image-preview-${index}`}
            >
              <img
                src={image.url}
                alt={`Image ${index + 1}`}
                className="w-full h-32 object-cover rounded"
              />
              <Button
                type="button"
                size="icon"
                variant="destructive"
                className="absolute top-4 right-4 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => removeExistingImage(index)}
                data-testid={`button-remove-image-${index}`}
              >
                <X className="w-4 h-4" />
              </Button>
              <div className="absolute bottom-4 left-4 bg-background/80 px-2 py-1 rounded text-xs">
                {index + 1}
              </div>
            </Card>
          ))}
          {newFiles.map((file, index) => (
            <Card
              key={`new-${index}`}
              className="relative p-2 group"
              draggable
              onDragStart={(e) => e.dataTransfer.setData("index", index.toString() + "-new")}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dragData = e.dataTransfer.getData("index").split("-");
                const fromIndex = parseInt(dragData[0]);
                const fromType = dragData[1];
                if (fromType === "new") {
                  moveImage(fromIndex, index, false);
                }
              }}
              data-testid={`new-image-preview-${index}`}
            >
              <img
                src={URL.createObjectURL(file)}
                alt={`New image ${index + 1}`}
                className="w-full h-32 object-cover rounded"
              />
              <Button
                type="button"
                size="icon"
                variant="destructive"
                className="absolute top-4 right-4 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => removeNewFile(index)}
                data-testid={`button-remove-new-image-${index}`}
              >
                <X className="w-4 h-4" />
              </Button>
              <div className="absolute bottom-4 left-4 bg-background/80 px-2 py-1 rounded text-xs">
                {images.length + index + 1} (new)
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
