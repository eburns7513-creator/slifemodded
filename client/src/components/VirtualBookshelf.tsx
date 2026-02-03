import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Book } from "@shared/schema";
import { ChevronLeft, ChevronRight, Library } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import shelfImage from "@assets/cover400_1770084167517.jpg";

interface VirtualBookshelfProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const BOOKS_PER_SHELF = 5;
const SHELVES_PER_PAGE = 2;
const BOOKS_PER_PAGE = BOOKS_PER_SHELF * SHELVES_PER_PAGE;

export function VirtualBookshelf({ open, onOpenChange }: VirtualBookshelfProps) {
  const { user } = useAuth();
  const [currentPage, setCurrentPage] = useState(0);

  const { data: userBooks = [], isLoading } = useQuery<Book[]>({
    queryKey: ["/api/user/bookshelf"],
    enabled: open && !!user,
  });

  const totalPages = Math.ceil(userBooks.length / BOOKS_PER_PAGE);
  const startIndex = currentPage * BOOKS_PER_PAGE;
  const currentBooks = userBooks.slice(startIndex, startIndex + BOOKS_PER_PAGE);

  const topShelfBooks = currentBooks.slice(0, BOOKS_PER_SHELF);
  const bottomShelfBooks = currentBooks.slice(BOOKS_PER_SHELF, BOOKS_PER_PAGE);

  const handlePrevPage = () => {
    setCurrentPage((prev) => Math.max(0, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
  };

  const renderBook = (book: Book, index: number) => {
    const coverUrl = book.coverImages?.[0]?.url;
    return (
    <Tooltip key={book.id}>
      <TooltipTrigger asChild>
        <div
          className="relative cursor-pointer transition-transform hover:scale-105 hover:-translate-y-1"
          style={{ width: "80px", height: "120px" }}
          data-testid={`book-cover-${book.id}`}
        >
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={book.title}
              className="w-full h-full object-cover rounded-sm shadow-lg"
              style={{
                boxShadow: "2px 2px 8px rgba(0,0,0,0.4), -1px 0 3px rgba(0,0,0,0.2)",
              }}
            />
          ) : (
            <div
              className="w-full h-full bg-gradient-to-br from-primary/80 to-primary rounded-sm shadow-lg flex items-center justify-center p-1"
              style={{
                boxShadow: "2px 2px 8px rgba(0,0,0,0.4), -1px 0 3px rgba(0,0,0,0.2)",
              }}
            >
              <span className="text-[10px] text-primary-foreground text-center font-medium leading-tight">
                {book.title}
              </span>
            </div>
          )}
        </div>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs">
        <div className="space-y-1">
          <p className="font-semibold">{book.title}</p>
          {book.description && (
            <p className="text-sm text-muted-foreground line-clamp-3">
              {book.description}
            </p>
          )}
          {book.category && (
            <p className="text-xs text-muted-foreground italic">{book.category}</p>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
  };

  const renderShelf = (books: Book[], shelfIndex: number) => (
    <div
      key={shelfIndex}
      className="relative"
      style={{ height: "160px" }}
    >
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url(${shelfImage})`,
          backgroundSize: "100% 100%",
        }}
      />
      <div
        className="absolute left-0 right-0 flex justify-center items-end gap-3 px-8"
        style={{ bottom: "28px" }}
      >
        {books.length > 0 ? (
          books.map((book, index) => renderBook(book, index))
        ) : (
          <div className="text-muted-foreground/50 text-sm italic py-8">
            Empty shelf
          </div>
        )}
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl" data-testid="dialog-virtual-bookshelf">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Library className="w-5 h-5" />
            My Bookshelf
          </DialogTitle>
          <DialogDescription>
            Your collection of created and purchased books
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          {isLoading ? (
            <div className="h-[320px] flex items-center justify-center">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : userBooks.length === 0 ? (
            <div className="h-[320px] flex flex-col items-center justify-center text-muted-foreground">
              <Library className="w-16 h-16 mb-4 opacity-50" />
              <p className="text-lg">Your bookshelf is empty</p>
              <p className="text-sm">Create or purchase books to add them here</p>
            </div>
          ) : (
            <div className="space-y-0">
              {renderShelf(topShelfBooks, 0)}
              {renderShelf(bottomShelfBooks, 1)}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-4">
              <Button
                variant="outline"
                size="icon"
                onClick={handlePrevPage}
                disabled={currentPage === 0}
                data-testid="button-bookshelf-prev"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {currentPage + 1} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                onClick={handleNextPage}
                disabled={currentPage === totalPages - 1}
                data-testid="button-bookshelf-next"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
