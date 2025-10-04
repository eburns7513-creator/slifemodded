import { Book, Page } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen } from "lucide-react";

interface TableOfContentsProps {
  open: boolean;
  onClose: () => void;
  books: Book[];
  pages: Page[];
  onSelectBook: (book: Book, startPage: number) => void;
  currentBookId?: string;
}

export function TableOfContents({
  open,
  onClose,
  books,
  pages,
  onSelectBook,
  currentBookId,
}: TableOfContentsProps) {
  const familyStories = books.filter((b) => b.section === "Family Story");
  const familyEpisodes = books.filter((b) => b.section === "Family Episode");

  const getBookPages = (bookId: string) => {
    return pages.filter((p) => p.bookId === bookId).length;
  };

  const BookCard = ({ book }: { book: Book }) => (
    <div
      onClick={() => {
        onSelectBook(book, 1);
        onClose();
      }}
      className="group cursor-pointer hover-elevate active-elevate-2 rounded-2xl overflow-hidden shadow-lg transition-all duration-300"
      data-testid={`card-book-${book.id}`}
    >
      <div className="relative aspect-[23/24] bg-gradient-to-br from-amber-800 to-amber-900">
        {book.coverImageUrl ? (
          <img
            src={book.coverImageUrl}
            alt={book.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-6">
            <BookOpen className="w-16 h-16 text-amber-100" />
          </div>
        )}

        {/* Title Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end p-4">
          <div className="w-full">
            <h3 className="font-heading text-lg text-white mb-2">{book.title}</h3>
            <div className="flex items-center gap-2">
              {currentBookId === book.id && (
                <Badge variant="secondary" className="text-xs">
                  Reading
                </Badge>
              )}
              <span className="text-xs text-white/80">{getBookPages(book.id)} pages</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-auto" data-testid="dialog-toc">
        <DialogHeader>
          <DialogTitle className="font-heading text-3xl">Table of Contents</DialogTitle>
        </DialogHeader>

        <div className="grid md:grid-cols-2 gap-8 mt-6">
          {/* Family Story Section */}
          <div>
            <h2 className="font-heading text-2xl mb-4 flex items-center gap-2">
              <span className="w-2 h-8 bg-primary rounded-full" />
              Family Story
            </h2>
            <div className="grid gap-4">
              {familyStories.length > 0 ? (
                familyStories.map((book) => <BookCard key={book.id} book={book} />)
              ) : (
                <p className="text-muted-foreground text-center py-8">No stories yet</p>
              )}
            </div>
          </div>

          {/* Family Episodes Section */}
          <div>
            <h2 className="font-heading text-2xl mb-4 flex items-center gap-2">
              <span className="w-2 h-8 bg-chart-2 rounded-full" />
              Family Episodes
            </h2>
            <div className="grid gap-4">
              {familyEpisodes.length > 0 ? (
                familyEpisodes.map((book) => <BookCard key={book.id} book={book} />)
              ) : (
                <p className="text-muted-foreground text-center py-8">No episodes yet</p>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
