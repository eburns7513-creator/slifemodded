import { Book, Page } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookOpen, ChevronLeft } from "lucide-react";
import { useState } from "react";

interface BookSidebarProps {
  book: Book;
  pages: Page[];
  currentPage: number;
  onPageSelect: (pageNumber: number) => void;
  onClose: () => void;
}

export function BookSidebar({
  book,
  pages,
  currentPage,
  onPageSelect,
  onClose,
}: BookSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  if (isCollapsed) {
    return (
      <div className="w-12 bg-card border-r flex flex-col items-center py-4">
        <Button
          size="icon"
          variant="ghost"
          onClick={() => setIsCollapsed(false)}
          data-testid="button-expand-sidebar"
        >
          <BookOpen className="w-5 h-5" />
        </Button>
      </div>
    );
  }

  return (
    <div className="w-80 bg-card border-r flex flex-col">
      <div className="p-4 border-b flex items-center justify-between">
        <div className="flex-1 min-w-0">
          <h2 className="font-heading text-lg truncate" data-testid="text-sidebar-book-title">
            {book.title}
          </h2>
          <p className="text-xs text-muted-foreground">{book.section}</p>
        </div>
        <Button
          size="icon"
          variant="ghost"
          onClick={() => setIsCollapsed(true)}
          data-testid="button-collapse-sidebar"
        >
          <ChevronLeft className="w-5 h-5" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">
            Pages ({pages.length})
          </div>
          {pages.map((page) => (
            <button
              key={page.id}
              onClick={() => onPageSelect(page.pageNumber)}
              className={`w-full text-left px-3 py-2 rounded-md transition-colors ${
                currentPage === page.pageNumber
                  ? "bg-primary text-primary-foreground"
                  : "hover-elevate active-elevate-2"
              }`}
              data-testid={`button-page-${page.pageNumber}`}
            >
              <div className="flex items-start gap-2">
                <span className="font-semibold text-sm shrink-0">
                  {page.pageNumber}
                </span>
                <p className="text-sm line-clamp-2 flex-1">
                  {page.content}
                </p>
              </div>
            </button>
          ))}
        </div>
      </ScrollArea>

      <div className="p-4 border-t">
        <Button
          variant="outline"
          className="w-full"
          onClick={onClose}
          data-testid="button-close-book"
        >
          Close Book
        </Button>
      </div>
    </div>
  );
}
