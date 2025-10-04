import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { ImageUploader } from "./ImageUploader";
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
  }) => void;
  onCancel: () => void;
}

export function SectionEditor({
  section,
  bookId,
  defaultOrder = 1,
  onSave,
  onCancel,
}: SectionEditorProps) {
  const [title, setTitle] = useState(section?.title || "");
  const [order, setOrder] = useState(section?.order || defaultOrder);
  const [images, setImages] = useState<Image[]>(section?.images || []);
  const [imageFiles, setImageFiles] = useState<File[]>([]);

  useEffect(() => {
    if (section) {
      setTitle(section.title);
      setOrder(section.order);
      setImages(section.images || []);
    }
  }, [section]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ bookId, title, order, images, imageFiles });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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

        <ImageUploader
          images={images}
          onImagesChange={setImages}
          onFilesChange={setImageFiles}
          maxImages={10}
          label="Section Images"
        />
      </Card>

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
    </form>
  );
}
