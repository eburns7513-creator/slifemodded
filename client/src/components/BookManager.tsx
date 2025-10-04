import { Book } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Upload, Plus, BookOpen, Trash2, Edit2 } from "lucide-react";
import { useState } from "react";

interface BookManagerProps {
  books: Book[];
  onAddBook: (title: string, section: string, coverFile: File | null) => void;
  onEditBook: (id: string, title: string, section: string, coverFile: File | null) => void;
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
  const [newBookTitle, setNewBookTitle] = useState("");
  const [newBookSection, setNewBookSection] = useState<"Family Story" | "Family Episode">(
    "Family Story"
  );
  const [coverFile, setCoverFile] = useState<File | null>(null);
  
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSection, setEditSection] = useState<"Family Story" | "Family Episode">("Family Story");
  const [editCoverFile, setEditCoverFile] = useState<File | null>(null);

  const handleAddBook = () => {
    if (newBookTitle) {
      onAddBook(newBookTitle, newBookSection, coverFile);
      setNewBookTitle("");
      setCoverFile(null);
    }
  };

  const handleOpenEdit = (book: Book) => {
    setEditingBook(book);
    setEditTitle(book.title);
    setEditSection(book.section as "Family Story" | "Family Episode");
    setEditCoverFile(null);
  };

  const handleSaveEdit = () => {
    if (editingBook && editTitle) {
      onEditBook(editingBook.id, editTitle, editSection, editCoverFile);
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
          Create and manage your storybooks
        </p>
      </div>

      {/* Add New Book */}
      <Card className="p-6">
        <h3 className="font-heading text-lg mb-4">Create New Book</h3>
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
            <Label htmlFor="book-section">Section</Label>
            <Select value={newBookSection} onValueChange={(value: any) => setNewBookSection(value)}>
              <SelectTrigger id="book-section" data-testid="select-book-section">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Family Story">Family Story</SelectItem>
                <SelectItem value="Family Episode">Family Episode</SelectItem>
              </SelectContent>
            </Select>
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

          <Button
            onClick={handleAddBook}
            disabled={!newBookTitle}
            className="w-full"
            data-testid="button-create-book"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create Book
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
                {book.coverImageUrl ? (
                  <img
                    src={book.coverImageUrl}
                    alt={book.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <BookOpen className="w-8 h-8 text-amber-100" />
                )}
              </div>

              <div className="flex-1">
                <h4 className="font-heading text-sm">{book.title}</h4>
                <p className="text-xs text-muted-foreground">{book.section}</p>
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
              <Label htmlFor="edit-book-section">Section</Label>
              <Select value={editSection} onValueChange={(value: any) => setEditSection(value)}>
                <SelectTrigger id="edit-book-section" data-testid="select-edit-book-section">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Family Story">Family Story</SelectItem>
                  <SelectItem value="Family Episode">Family Episode</SelectItem>
                </SelectContent>
              </Select>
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
