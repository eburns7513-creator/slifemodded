import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Upload, X } from "lucide-react";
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
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);

  useEffect(() => {
    if (book) {
      setTitle(book.title);
      setSection(book.section);
      setCoverImages(book.coverImages || []);
      setIsPublic(book.isPublic || false);
    }
  }, [book]);

  useEffect(() => {
    const urls = coverFiles.map(file => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [coverFiles]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setCoverFiles(prev => [...prev, ...files]);
    }
  };

  const handleRemoveNewFile = (index: number) => {
    const updated = coverFiles.filter((_, i) => i !== index);
    setCoverFiles(updated);
  };

  const handleRemoveExistingImage = (index: number) => {
    const updated = coverImages.filter((_, i) => i !== index);
    setCoverImages(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
        <Card className="p-6 h-full">
          <h3 className="font-heading text-lg mb-4">Cover Preview</h3>
          <div className="relative w-full aspect-[3/4] bg-gradient-to-br from-amber-800 to-amber-900 rounded-lg overflow-hidden shadow-lg">
            {/* Existing Images */}
            {coverImages.map((image, index) => (
              <div
                key={`existing-${index}`}
                className="absolute inset-0 group"
              >
                <img
                  src={image.url}
                  alt={`Cover ${index + 1}`}
                  className="w-full h-full object-cover"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => handleRemoveExistingImage(index)}
                  data-testid={`button-remove-existing-image-${index}`}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}

            {/* New File Previews */}
            {previewUrls.map((url, index) => (
              <div
                key={`new-${index}`}
                className="absolute inset-0 group"
              >
                <img
                  src={url}
                  alt={`New Cover ${index + 1}`}
                  className="w-full h-full object-cover"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => handleRemoveNewFile(index)}
                  data-testid={`button-remove-new-image-${index}`}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}

            {/* Placeholder when no images */}
            {coverImages.length === 0 && previewUrls.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-amber-100">
                  <div className="text-4xl mb-2">📚</div>
                  <p className="text-sm font-heading">{title || "Book Title"}</p>
                  <p className="text-xs opacity-75 mt-2">Upload images to see preview</p>
                </div>
              </div>
            )}
          </div>

          {(coverImages.length > 0 || previewUrls.length > 0) && (
            <div className="mt-4">
              <p className="text-sm text-muted-foreground">
                {coverImages.length + previewUrls.length} image{(coverImages.length + previewUrls.length) !== 1 ? 's' : ''} added
              </p>
            </div>
          )}
        </Card>
      </div>
    </form>
  );
}
