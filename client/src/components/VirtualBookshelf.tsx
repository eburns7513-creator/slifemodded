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
import shelfImage from "/bookshelf_new.png";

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

  const renderBook = (book: Book, shelfIndex: number) => {
    const coverUrl = book.coverImages?.[0]?.url;
    const width = "18.22%";
    const height = "129.00%";
    
    return (
      <Tooltip key={book.id}>
        <TooltipTrigger asChild>
          <div
            className="relative cursor-pointer transition-transform hover:scale-105 hover:-translate-y-1"
            style={{ width, height }}
            data-testid={`book-cover-${book.id}`}
          >
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={book.title}
                className="w-full h-full object-cover rounded-sm shadow-md"
                style={{
                  boxShadow: "2px 2px 5px rgba(0,0,0,0.5)",
                }}
              />
            ) : (
              <div
                className="w-full h-full bg-gradient-to-br from-primary/80 to-primary rounded-sm shadow-md flex items-center justify-center p-1"
                style={{
                  boxShadow: "2px 2px 5px rgba(0,0,0,0.5)",
                }}
              >
                <span className="text-[8px] text-primary-foreground text-center font-medium leading-tight line-clamp-3">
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
          </div>
        </TooltipContent>
      </Tooltip>
    );
  };

  const renderShelf = (books: Book[], shelfIndex: number) => {
    // Positioning based on the red lines in reference image
    const positions = [
      { height: "23.5%", marginBottom: "4.5%", transform: "translateY(20px)" }, // Top shelf (10px + 10px)
      { height: "23.5%", marginBottom: "5.5%", transform: "translateY(52px)" }, // Middle shelf (42px + 10px)
      { height: "23.5%", marginBottom: "0.5%", transform: "translateY(80px)" }  // Bottom shelf (70px + 10px)
    ];
    
    return (
      <div
        key={shelfIndex}
        className="relative flex items-end justify-center"
        style={positions[shelfIndex]}
      >
        <div className="flex justify-center items-end gap-[4%] w-full h-full pb-[1%]">
          {books.map((book) => renderBook(book, shelfIndex))}
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        className="max-w-4xl p-0 overflow-visible bg-transparent border-none shadow-none" 
        data-testid="dialog-virtual-bookshelf"
      >
        <div className="relative w-full max-w-[680px] mx-auto flex flex-col items-center">
          {/* External Header */}
          <div className="absolute -top-1 left-0 right-0 z-20 flex items-center justify-center px-4">
            <div className="flex items-center gap-2 text-white font-bold text-2xl drop-shadow-lg">
              <Library className="w-6 h-6" />
              <span>My Bookshelf</span>
            </div>
            <button
              onClick={() => onOpenChange(false)}
              className="absolute right-4 text-white hover:text-white/80 transition-colors"
              aria-label="Close bookshelf"
            >
              <span className="text-3xl font-light">×</span>
            </button>
          </div>

          <div className="relative w-full aspect-[1.28] flex flex-col items-center">
            <div 
              className="w-full h-full relative flex flex-col pt-[11.5%] pb-[9%]"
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
              ) : (
                <div className="flex-1 flex flex-col justify-start px-[12%]">
                  {renderShelf(shelf1Books, 0)}
                  {renderShelf(shelf2Books, 1)}
                  {renderShelf(shelf3Books, 2)}
                </div>
              )}
            </div>

            {/* Navigation Overlay */}
            {totalPages > 1 && (
              <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-6 z-30">
                <Button
                  variant="secondary"
                  size="icon"
                  className="h-10 w-10 bg-white/90 hover:bg-white text-black rounded-full shadow-xl border-2 border-primary/20 transition-all hover:scale-110 active:scale-95"
                  onClick={handlePrevPage}
                  disabled={currentPage === 0}
                >
                  <ChevronLeft className="w-6 h-6" />
                </Button>
                
                <div className="bg-white/90 backdrop-blur-md px-4 py-1.5 rounded-full shadow-xl border-2 border-primary/20">
                  <span className="text-sm font-black text-primary flex items-center gap-1">
                    PAGE <span className="text-lg">{currentPage + 1}</span> / {totalPages}
                  </span>
                </div>

                <Button
                  variant="secondary"
                  size="icon"
                  className="h-10 w-10 bg-white/90 hover:bg-white text-black rounded-full shadow-xl border-2 border-primary/20 transition-all hover:scale-110 active:scale-95"
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages - 1}
                >
                  <ChevronRight className="w-6 h-6" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
