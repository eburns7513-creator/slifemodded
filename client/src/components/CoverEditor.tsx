import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageUploader } from "./ImageUploader";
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

export function CoverEditor({ book, onSave, onCancel }: CoverEditorProps) {
  const [title, setTitle] = useState(book?.title || "");
  const [section, setSection] = useState(book?.section || "Family Story");
  const [coverImages, setCoverImages] = useState<Image[]>(book?.coverImages || []);
  const [coverFiles, setCoverFiles] = useState<File[]>([]);
  const [isPublic, setIsPublic] = useState(book?.isPublic || false);

  useEffect(() => {
    if (book) {
      setTitle(book.title);
      setSection(book.section);
      setCoverImages(book.coverImages || []);
      setIsPublic(book.isPublic || false);
    }
  }, [book]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ title, section, coverImages, coverFiles, isPublic });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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
          <Label htmlFor="book-section">Section</Label>
          <Select value={section} onValueChange={setSection}>
            <SelectTrigger id="book-section" data-testid="select-book-section">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Family Story">Family Story</SelectItem>
              <SelectItem value="Family Episode">Family Episode</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <ImageUploader
          images={coverImages}
          onImagesChange={setCoverImages}
          onFilesChange={setCoverFiles}
          maxImages={10}
          label="Cover Images"
        />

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
    </form>
  );
}
