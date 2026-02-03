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
import shelfImage from "@assets/18082900_1770085843038.jpg";

interface VirtualBookshelfProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const BOOKS_PER_SHELF = 4;
const SHELVES_PER_PAGE = 3;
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

  const shelf1Books = currentBooks.slice(0, BOOKS_PER_SHELF);
  const shelf2Books = currentBooks.slice(BOOKS_PER_SHELF, BOOKS_PER_SHELF * 2);
  const shelf3Books = currentBooks.slice(BOOKS_PER_SHELF * 2, BOOKS_PER_PAGE);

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
            style={{ width: "90px", height: "130px" }}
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
                className="w-full h-full bg-gradient-to-br from-primary/80 to-primary rounded-sm shadow-lg flex items-center justify-center p-2"
                style={{
                  boxShadow: "2px 2px 8px rgba(0,0,0,0.4), -1px 0 3px rgba(0,0,0,0.2)",
                }}
              >
                <span className="text-[10px] text-primary-foreground text-center font-medium leading-tight line-clamp-4">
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
      className="relative flex items-end justify-center px-10"
      style={{ height: "23.5%", marginBottom: "2.5%" }}
    >
      <div className="flex justify-center items-end gap-5 pb-2 w-full h-full">
        {books.map((book, index) => renderBook(book, index))}
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-transparent border-none shadow-none" data-testid="dialog-virtual-bookshelf">
        <div className="relative w-full max-w-[800px] mx-auto aspect-[1.28] flex flex-col items-center">
          <div className="absolute top-4 left-0 right-0 z-10 text-center px-4 pointer-events-none">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-center gap-2 text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)] text-2xl font-bold">
                <Library className="w-6 h-6" />
                My Bookshelf
              </DialogTitle>
              <DialogDescription className="text-white/90 drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)] font-medium">
                Your collection of created and purchased books
              </DialogDescription>
            </DialogHeader>
          </div>

          <div 
            className="w-full h-full relative flex flex-col pt-[18%] pb-[8%]"
            style={{
              backgroundImage: `url(${shelfImage})`,
              backgroundSize: "contain",
              backgroundRepeat: "no-repeat",
              backgroundPosition: "center",
            }}
          >
            {isLoading ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin" />
              </div>
            ) : userBooks.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-white/70">
                <Library className="w-16 h-16 mb-4 opacity-50" />
                <p className="text-lg font-medium">Your bookshelf is empty</p>
                <p className="text-sm">Create or purchase books to add them here</p>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-between py-2 px-[8%]">
                {renderShelf(shelf1Books, 0)}
                {renderShelf(shelf2Books, 1)}
                {renderShelf(shelf3Books, 2)}
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center gap-6 z-10">
              <Button
                variant="outline"
                size="icon"
                className="bg-white/20 border-white/40 hover:bg-white/40 text-white rounded-full backdrop-blur-sm"
                onClick={handlePrevPage}
                disabled={currentPage === 0}
                data-testid="button-bookshelf-prev"
              >
                <ChevronLeft className="w-6 h-6" />
              </Button>
              <span className="text-lg font-bold text-white drop-shadow-md bg-black/20 px-3 py-1 rounded-full backdrop-blur-sm">
                {currentPage + 1} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="bg-white/20 border-white/40 hover:bg-white/40 text-white rounded-full backdrop-blur-sm"
                onClick={handleNextPage}
                disabled={currentPage === totalPages - 1}
                data-testid="button-bookshelf-next"
              >
                <ChevronRight className="w-6 h-6" />
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
