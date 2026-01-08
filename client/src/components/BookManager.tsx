import { Book, BookTemplate, TemplateAsset } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Upload, Plus, BookOpen, Trash2, Edit2, FileArchive, Layout, Layers, Image, User } from "lucide-react";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TemplateWithCounts extends BookTemplate {
  assetCounts?: {
    borders: number;
    backgrounds: number;
    characters: number;
    additionalImages: number;
  };
}

interface BookManagerProps {
  books: Book[];
  onAddBook: (title: string, coverFile: File | null, templateId?: string) => void;
  onEditBook: (id: string, title: string, coverFile: File | null) => void;
  onRemoveBook: (id: string) => void;
  onSelectBook: (book: Book) => void;
}

export function BookManager({
  books,
  onAddBook,
  onEditBook,
  onRemoveBook,
  onSelectBook,
}: BookManagerProps) {
  const { toast } = useToast();
  const [newBookTitle, setNewBookTitle] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCoverFile, setEditCoverFile] = useState<File | null>(null);

  const [showCreateOptions, setShowCreateOptions] = useState(false);
  const [showTemplateSelector, setShowTemplateSelector] = useState(false);
  const [showUploadTemplate, setShowUploadTemplate] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [templateZipFile, setTemplateZipFile] = useState<File | null>(null);
  const [templateName, setTemplateName] = useState("");

  const { data: templates = [], isLoading: templatesLoading } = useQuery<TemplateWithCounts[]>({
    queryKey: ["/api/templates"],
  });

  const uploadTemplateMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch("/api/templates/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to upload template");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      setShowUploadTemplate(false);
      setTemplateZipFile(null);
      setTemplateName("");
      toast({
        title: "Template uploaded",
        description: "Your template has been uploaded successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleAddBook = () => {
    if (newBookTitle) {
      onAddBook(newBookTitle, coverFile);
      setNewBookTitle("");
      setCoverFile(null);
    }
  };

  const handleCreateFromTemplate = () => {
    if (newBookTitle && selectedTemplateId) {
      onAddBook(newBookTitle, coverFile, selectedTemplateId);
      setNewBookTitle("");
      setCoverFile(null);
      setSelectedTemplateId(null);
      setShowTemplateSelector(false);
    }
  };

  const handleUploadTemplate = () => {
    if (templateZipFile) {
      const formData = new FormData();
      formData.append("file", templateZipFile);
      if (templateName) {
        formData.append("name", templateName);
      }
      uploadTemplateMutation.mutate(formData);
    }
  };

  const handleOpenEdit = (book: Book) => {
    setEditingBook(book);
    setEditTitle(book.title);
    setEditCoverFile(null);
  };

  const handleSaveEdit = () => {
    if (editingBook && editTitle) {
      onEditBook(editingBook.id, editTitle, editCoverFile);
      setEditingBook(null);
      setEditTitle("");
      setEditCoverFile(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl mb-4">Book Management</h2>
        <p className="text-sm text-muted-foreground">
          Create and manage your stories
        </p>
      </div>

      {/* Create New Book Options */}
      <Card className="p-6">
        <h3 className="font-heading text-lg mb-4">Create New Book</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Button
            variant="outline"
            className="h-24 flex flex-col items-center justify-center gap-2"
            onClick={() => setShowCreateOptions(true)}
            data-testid="button-create-from-scratch"
          >
            <Plus className="w-6 h-6" />
            <span>Create from Scratch</span>
          </Button>
          <Button
            variant="outline"
            className="h-24 flex flex-col items-center justify-center gap-2"
            onClick={() => setShowTemplateSelector(true)}
            data-testid="button-create-from-template"
          >
            <Layout className="w-6 h-6" />
            <span>Create from Template</span>
          </Button>
        </div>
        <div className="mt-4 pt-4 border-t">
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => setShowUploadTemplate(true)}
            data-testid="button-upload-template"
          >
            <FileArchive className="w-4 h-4 mr-2" />
            Upload Template (ZIP)
          </Button>
        </div>
      </Card>

      {/* Book List */}
      <div className="space-y-3">
        <h3 className="font-heading text-lg">Your Books</h3>
        {books.map((book) => (
          <Card key={book.id} className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-20 rounded bg-gradient-to-br from-amber-800 to-amber-900 flex items-center justify-center overflow-hidden">
                {book.coverImages && book.coverImages.length > 0 ? (
                  <img
                    src={book.coverImages[0].url}
                    alt={book.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <BookOpen className="w-8 h-8 text-amber-100" />
                )}
              </div>

              <div className="flex-1">
                <h4 className="font-heading text-sm">{book.title}</h4>
                {book.templateId && (
                  <span className="text-xs text-muted-foreground">From template</span>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => onSelectBook(book)}
                  data-testid={`button-manage-pages-${book.id}`}
                >
                  Manage Pages
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleOpenEdit(book)}
                  data-testid={`button-edit-book-${book.id}`}
                >
                  <Edit2 className="w-4 h-4 mr-1" />
                  Edit
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => onRemoveBook(book.id)}
                  data-testid={`button-remove-book-${book.id}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}

        {books.length === 0 && (
          <p className="text-center text-muted-foreground py-8">
            No books created yet
          </p>
        )}
      </div>

      {/* Create from Scratch Dialog */}
      <Dialog open={showCreateOptions} onOpenChange={setShowCreateOptions}>
        <DialogContent data-testid="dialog-create-book">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">Create New Book</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="book-title">Book Title</Label>
              <Input
                id="book-title"
                value={newBookTitle}
                onChange={(e) => setNewBookTitle(e.target.value)}
                placeholder="Enter book title..."
                data-testid="input-book-title"
              />
            </div>

            <div>
              <Label htmlFor="cover-image">Cover Image (Optional)</Label>
              <div className="mt-2">
                <label
                  htmlFor="cover-image"
                  className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
                >
                  <Upload className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {coverFile ? coverFile.name : "Upload cover image"}
                  </span>
                </label>
                <input
                  id="cover-image"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="hidden"
                  data-testid="input-cover-image"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setShowCreateOptions(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  handleAddBook();
                  setShowCreateOptions(false);
                }}
                disabled={!newBookTitle}
                data-testid="button-create-book"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create Book
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Template Selector Dialog */}
      <Dialog open={showTemplateSelector} onOpenChange={setShowTemplateSelector}>
        <DialogContent className="max-w-2xl" data-testid="dialog-select-template">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">Select a Template</DialogTitle>
            <DialogDescription>
              Choose a template to start with pre-made assets
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="template-book-title">Book Title</Label>
              <Input
                id="template-book-title"
                value={newBookTitle}
                onChange={(e) => setNewBookTitle(e.target.value)}
                placeholder="Enter book title..."
                data-testid="input-template-book-title"
              />
            </div>

            <div className="space-y-2">
              <Label>Available Templates</Label>
              {templatesLoading ? (
                <p className="text-sm text-muted-foreground">Loading templates...</p>
              ) : templates.length === 0 ? (
                <Card className="p-6 text-center">
                  <p className="text-muted-foreground mb-2">No templates available</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowTemplateSelector(false);
                      setShowUploadTemplate(true);
                    }}
                  >
                    <FileArchive className="w-4 h-4 mr-2" />
                    Upload a Template
                  </Button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-64 overflow-y-auto">
                  {templates.map((template) => (
                    <Card
                      key={template.id}
                      className={`p-4 cursor-pointer transition-all ${
                        selectedTemplateId === template.id
                          ? "ring-2 ring-primary"
                          : "hover-elevate"
                      }`}
                      onClick={() => setSelectedTemplateId(template.id)}
                      data-testid={`template-card-${template.id}`}
                    >
                      <div className="flex gap-3">
                        <div className="w-16 h-16 rounded bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                          {template.thumbnailUrl ? (
                            <img
                              src={template.thumbnailUrl}
                              alt={template.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Layout className="w-6 h-6 text-muted-foreground" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-sm truncate">{template.name}</h4>
                          {template.assetCounts && (
                            <div className="flex flex-wrap gap-2 mt-1">
                              {template.assetCounts.borders > 0 && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Layers className="w-3 h-3" />
                                  {template.assetCounts.borders}
                                </span>
                              )}
                              {template.assetCounts.backgrounds > 0 && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Image className="w-3 h-3" />
                                  {template.assetCounts.backgrounds}
                                </span>
                              )}
                              {template.assetCounts.characters > 0 && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <User className="w-3 h-3" />
                                  {template.assetCounts.characters}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowTemplateSelector(false);
                  setSelectedTemplateId(null);
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateFromTemplate}
                disabled={!newBookTitle || !selectedTemplateId}
                data-testid="button-create-from-template-confirm"
              >
                <Layout className="w-4 h-4 mr-2" />
                Create from Template
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Template Dialog */}
      <Dialog open={showUploadTemplate} onOpenChange={setShowUploadTemplate}>
        <DialogContent data-testid="dialog-upload-template">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">Upload Template</DialogTitle>
            <DialogDescription>
              Upload a ZIP file with folders: Borders, Backgrounds, Characters, Additional Images
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="template-name">Template Name (Optional)</Label>
              <Input
                id="template-name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Uses ZIP filename if empty..."
                data-testid="input-template-name"
              />
            </div>

            <div>
              <Label htmlFor="template-zip">Template ZIP File</Label>
              <div className="mt-2">
                <label
                  htmlFor="template-zip"
                  className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
                >
                  <FileArchive className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {templateZipFile ? templateZipFile.name : "Select ZIP file"}
                  </span>
                </label>
                <input
                  id="template-zip"
                  type="file"
                  accept=".zip"
                  onChange={(e) => setTemplateZipFile(e.target.files?.[0] || null)}
                  className="hidden"
                  data-testid="input-template-zip"
                />
              </div>
            </div>

            <div className="bg-muted p-3 rounded-md">
              <p className="text-xs text-muted-foreground">
                <strong>ZIP Structure:</strong><br />
                TemplateName.zip<br />
                ├── Borders/<br />
                ├── Backgrounds/<br />
                ├── Characters/<br />
                └── Additional Images/
              </p>
            </div>

            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowUploadTemplate(false);
                  setTemplateZipFile(null);
                  setTemplateName("");
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleUploadTemplate}
                disabled={!templateZipFile || uploadTemplateMutation.isPending}
                data-testid="button-upload-template-confirm"
              >
                {uploadTemplateMutation.isPending ? "Uploading..." : "Upload Template"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Book Dialog */}
      <Dialog open={!!editingBook} onOpenChange={(open) => !open && setEditingBook(null)}>
        <DialogContent data-testid="dialog-edit-book">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">Edit Book</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-book-title">Book Title</Label>
              <Input
                id="edit-book-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Enter book title..."
                data-testid="input-edit-book-title"
              />
            </div>

            <div>
              <Label htmlFor="edit-cover-image">Cover Image (Optional)</Label>
              <div className="mt-2">
                <label
                  htmlFor="edit-cover-image"
                  className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
                >
                  <Upload className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {editCoverFile ? editCoverFile.name : "Upload new cover image"}
                  </span>
                </label>
                <input
                  id="edit-cover-image"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setEditCoverFile(e.target.files?.[0] || null)}
                  className="hidden"
                  data-testid="input-edit-cover-image"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => setEditingBook(null)}
                data-testid="button-cancel-edit"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveEdit}
                disabled={!editTitle}
                data-testid="button-save-edit"
              >
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
