import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, X, Image as ImageIcon, Trash2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { languages } from "@/lib/languages";
import type { Book, Image } from "@shared/schema";

const BOOK_CATEGORIES = [
  "Children's Books (Non-Readers Ages 1-5)",
  "Children's Books (Kindergarten)",
  "Children's Books (1st Grade)",
  "Children's Books (2nd Grade)",
  "Children's Books (3rd-5th Grades)",
  "Children's Books (Middle School)",
  "Faith Based Books",
];

interface CoverEditorProps {
  book?: Book;
  onSave: (data: {
    title: string;
    description?: string | null;
    coverImages: Image[];
    coverFiles: File[];
    isPublic: boolean;
    backgroundColor?: string;
    readLimitType?: string | null;
    maxReads?: number | null;
    maxPages?: number | null;
    enablePdfExport?: boolean;
    enableEbookExport?: boolean;
    enableKindleExport?: boolean;
    category?: string | null;
    tags?: string[];
    bookLanguage?: string | null;
  }) => void;
  onCancel: () => void;
}

type PositionedImage = Image & {
  isNew?: boolean;
  file?: File;
};

export function CoverEditor({ book, onSave, onCancel }: CoverEditorProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState(book?.title || "");
  const [description, setDescription] = useState(book?.description || "");
  const [positionedImages, setPositionedImages] = useState<PositionedImage[]>([]);
  const [isPublic, setIsPublic] = useState(book?.isPublic || false);
  const [backgroundColor, setBackgroundColor] = useState(book?.backgroundColor || "#ffffff");
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [interactionMode, setInteractionMode] = useState<'move' | 'scale' | 'rotate' | null>(null);
  const [interactionStart, setInteractionStart] = useState<{x: number, y: number, value: number} | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewUrls, setPreviewUrls] = useState<Map<string, string>>(new Map());
  
  // Reading limit controls
  const [readLimitType, setReadLimitType] = useState<string | null>(book?.readLimitType || null);
  const [maxReads, setMaxReads] = useState<number>(book?.maxReads || 3);
  const [maxPages, setMaxPages] = useState<number>(book?.maxPages || 10);
  
  // Export options
  const [enablePdfExport, setEnablePdfExport] = useState(book?.enablePdfExport || false);
  const [enableEbookExport, setEnableEbookExport] = useState(book?.enableEbookExport || false);
  const [enableKindleExport, setEnableKindleExport] = useState(book?.enableKindleExport || false);

  // Category and tags
  const [category, setCategory] = useState<string | null>(book?.category || null);
  const [tags, setTags] = useState<string[]>(book?.tags || []);
  const [tagInput, setTagInput] = useState("");

  // Book language - default to user's preferred language for new books
  const [bookLanguage, setBookLanguage] = useState<string>(book?.bookLanguage || user?.preferredLanguage || "en");

  // Fetch frequent tags for suggestions
  const { data: frequentTags = [] } = useQuery<{ tag: string; count: number }[]>({
    queryKey: ["/api/tags/frequent"],
  });

  useEffect(() => {
    if (book) {
      setTitle(book.title);
      setDescription(book.description || "");
      setIsPublic(book.isPublic || false);
      setBackgroundColor(book.backgroundColor || "#ffffff");
      setReadLimitType(book.readLimitType || null);
      setMaxReads(book.maxReads || 3);
      setMaxPages(book.maxPages || 10);
      setEnablePdfExport(book.enablePdfExport || false);
      setEnableEbookExport(book.enableEbookExport || false);
      setEnableKindleExport(book.enableKindleExport || false);
      setCategory(book.category || null);
      setTags(book.tags || []);
      setBookLanguage(book.bookLanguage || user?.preferredLanguage || "en");
      
      if (book.coverImages) {
        const positioned: PositionedImage[] = book.coverImages.map((img, idx) => ({
          ...img,
          x: img.x ?? 50,
          y: img.y ?? 50,
          scale: img.scale ?? 1,
          rotate: img.rotate ?? 0,
        }));
        setPositionedImages(positioned);
      }
    }
  }, [book, user]);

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

  const handleAddTag = (tag: string) => {
    const trimmedTag = tag.trim();
    const wordCount = trimmedTag.split(/\s+/).length;
    
    if (trimmedTag && wordCount <= 2 && !tags.includes(trimmedTag)) {
      setTags(prev => [...prev, trimmedTag]);
      setTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(prev => prev.filter(tag => tag !== tagToRemove));
  };

  const handleTagInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag(tagInput);
    }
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
    
    const coverImages: Image[] = positionedImages.map(img => ({
      url: img.url,
      order: img.order,
      x: img.x,
      y: img.y,
      scale: img.scale,
      rotate: img.rotate,
    }));

    const coverFiles: File[] = positionedImages
      .filter(img => img.isNew && img.file)
      .map(img => img.file!);

    onSave({ 
      title,
      description: description || null,
      coverImages, 
      coverFiles, 
      isPublic, 
      backgroundColor,
      readLimitType,
      maxReads: readLimitType === 'reads' ? maxReads : null,
      maxPages: readLimitType === 'pages' ? maxPages : null,
      enablePdfExport,
      enableEbookExport,
      enableKindleExport,
      category: category || null,
      tags,
      bookLanguage: bookLanguage || null,
    });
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
            <Label htmlFor="book-description">Description</Label>
            <Textarea
              id="book-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter a short description of the book..."
              rows={3}
              data-testid="textarea-book-description"
            />
          </div>

          <div>
            <Label htmlFor="book-category">Category</Label>
            <select
              id="book-category"
              value={category || ""}
              onChange={(e) => setCategory(e.target.value || null)}
              className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
              data-testid="select-book-category"
            >
              <option value="">No Category</option>
              {BOOK_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="book-language">Book Language</Label>
            <Select value={bookLanguage} onValueChange={setBookLanguage}>
              <SelectTrigger id="book-language" data-testid="select-book-language">
                <SelectValue placeholder="Select book language" />
              </SelectTrigger>
              <SelectContent>
                {languages.map((lang) => (
                  <SelectItem key={lang.code} value={lang.code}>
                    <span className="flex items-center gap-2">
                      <span>{lang.flag}</span>
                      <span>{lang.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="book-tags">Tags (2 words max per tag)</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="book-tags"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagInputKeyDown}
                placeholder="Add a tag..."
                data-testid="input-book-tag"
              />
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={() => handleAddTag(tagInput)}
                data-testid="button-add-tag"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {tags.map(tag => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="gap-1"
                    data-testid={`badge-tag-${tag}`}
                  >
                    {tag}
                    <X
                      className="w-3 h-3 cursor-pointer hover-elevate"
                      onClick={() => handleRemoveTag(tag)}
                      data-testid={`button-remove-tag-${tag}`}
                    />
                  </Badge>
                ))}
              </div>
            )}
            {frequentTags.length > 0 && (
              <div className="mt-3">
                <p className="text-xs text-muted-foreground mb-2">Suggested tags:</p>
                <div className="flex flex-wrap gap-2">
                  {frequentTags.slice(0, 10).map(({ tag }) => (
                    <Badge
                      key={tag}
                      variant="outline"
                      className="cursor-pointer hover-elevate"
                      onClick={() => handleAddTag(tag)}
                      data-testid={`badge-suggested-tag-${tag}`}
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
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

          <div>
            <Label htmlFor="background-color">Background Color</Label>
            <Input
              id="background-color"
              type="color"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              data-testid="input-background-color"
            />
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

          {/* Reading Limits - Only show when public */}
          {isPublic && (
            <div className="border-t pt-4 space-y-4">
              <div>
                <Label className="text-base font-semibold">Reading Limits</Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Control how readers can access this book
                </p>
              </div>

              <div>
                <Label htmlFor="limit-type">Limit Type</Label>
                <select
                  id="limit-type"
                  value={readLimitType || "none"}
                  onChange={(e) => setReadLimitType(e.target.value === "none" ? null : e.target.value)}
                  className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  data-testid="select-limit-type"
                >
                  <option value="none">Unlimited Access</option>
                  <option value="reads">Limit Number of Reads</option>
                  <option value="pages">Limit Number of Pages</option>
                </select>
              </div>

              {readLimitType === 'reads' && (
                <div>
                  <Label htmlFor="max-reads">Maximum Reads</Label>
                  <Input
                    id="max-reads"
                    type="number"
                    min="1"
                    value={maxReads}
                    onChange={(e) => setMaxReads(parseInt(e.target.value) || 1)}
                    data-testid="input-max-reads"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Readers can open the book this many times
                  </p>
                </div>
              )}

              {readLimitType === 'pages' && (
                <div>
                  <Label htmlFor="max-pages">Maximum Pages</Label>
                  <Input
                    id="max-pages"
                    type="number"
                    min="1"
                    value={maxPages}
                    onChange={(e) => setMaxPages(parseInt(e.target.value) || 1)}
                    data-testid="input-max-pages"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Readers can view up to this many pages
                  </p>
                </div>
              )}

              <div className="bg-muted/50 rounded-md p-3 text-xs text-muted-foreground">
                <p className="font-medium mb-1">Note:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Admins have unlimited access</li>
                  <li>You (the creator) have unlimited access</li>
                  <li>Other users are bound by these limits</li>
                </ul>
              </div>
            </div>
          )}

          {/* Export Options */}
          <div className="border-t pt-4 space-y-4">
            <div>
              <Label className="text-base font-semibold">Export Options</Label>
              <p className="text-sm text-muted-foreground mt-1">
                Enable download options for readers
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="pdf-export-toggle">Enable PDF Export</Label>
                <p className="text-sm text-muted-foreground">
                  Allow readers to download this book as a PDF
                </p>
              </div>
              <Switch
                id="pdf-export-toggle"
                checked={enablePdfExport}
                onCheckedChange={setEnablePdfExport}
                data-testid="switch-pdf-export"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="ebook-export-toggle">Enable Ebook Export</Label>
                <p className="text-sm text-muted-foreground">
                  Allow readers to download this book as an EPUB ebook
                </p>
              </div>
              <Switch
                id="ebook-export-toggle"
                checked={enableEbookExport}
                onCheckedChange={setEnableEbookExport}
                data-testid="switch-ebook-export"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="kindle-export-toggle">Enable Kindle Export</Label>
                <p className="text-sm text-muted-foreground">
                  Allow readers to download this book in Kindle format
                </p>
              </div>
              <Switch
                id="kindle-export-toggle"
                checked={enableKindleExport}
                onCheckedChange={setEnableKindleExport}
                data-testid="switch-kindle-export"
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
            className="relative w-full flex-1 max-w-md mx-auto aspect-[3/4] rounded-lg overflow-hidden shadow-lg cursor-crosshair"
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
                  selectedIndex === index ? 'border-primary/80' : 'border-white/50 hover-elevate'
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
                data-testid={`positioned-cover-image-${index}`}
              >
                <img
                  src={img.url}
                  alt={`Cover ${index + 1}`}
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
                <div className="text-center text-white">
                  <div className="text-4xl mb-2">📚</div>
                  <p className="text-sm font-heading">Upload cover images</p>
                  <p className="text-xs opacity-75 mt-2">Drag images to reposition</p>
                  <p className="text-xs opacity-75 mt-1">Use sliders to scale/rotate</p>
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
