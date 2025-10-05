import { Book, Page } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookOpen, ChevronLeft, ChevronDown, ChevronRight } from "lucide-react";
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
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set([1]));

  const pagesPerSection = 5;
  const sections = pages.reduce((acc, page) => {
    const sectionNum = Math.ceil(page.pageNumber / pagesPerSection);
    if (!acc[sectionNum]) {
      acc[sectionNum] = [];
    }
    acc[sectionNum].push(page);
    return acc;
  }, {} as Record<number, Page[]>);

  const toggleSection = (sectionNum: number) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionNum)) {
      newExpanded.delete(sectionNum);
    } else {
      newExpanded.add(sectionNum);
    }
    setExpandedSections(newExpanded);
  };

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
        <div className="p-2 space-y-2">
          {Object.entries(sections)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([sectionNum, sectionPages]) => {
              const isExpanded = expandedSections.has(Number(sectionNum));
              const startPage = sectionPages[0]?.pageNumber || 0;
              const endPage = sectionPages[sectionPages.length - 1]?.pageNumber || 0;
              
              return (
                <div key={sectionNum} className="space-y-1">
                  <button
                    onClick={() => toggleSection(Number(sectionNum))}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded-md hover-elevate active-elevate-2 text-sm font-semibold text-foreground"
                    data-testid={`button-section-${sectionNum}`}
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    )}
                    <span className="flex-1 text-left">
                      Section {sectionNum} (Pages {startPage}-{endPage})
                    </span>
                  </button>
                  
                  {isExpanded && (
                    <div className="ml-4 space-y-1">
                      {sectionPages.map((page) => (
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
                  )}
                </div>
              );
            })}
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
