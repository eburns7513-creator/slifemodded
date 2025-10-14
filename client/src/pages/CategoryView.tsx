import { useQuery } from "@tanstack/react-query";
import { useState, useMemo, useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { Book } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { BookOpen, Star, MessageSquare, ArrowLeft, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { RatingsReviewsModal } from "@/components/RatingsReviewsModal";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function CategoryView() {
  const [, params] = useRoute("/category/:category");
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [ratingsModalBook, setRatingsModalBook] = useState<Book | null>(null);
  
  const [bookRatings, setBookRatings] = useState<Record<string, { averageRating: number; count: number }>>({});
  const [bookCommentCounts, setBookCommentCounts] = useState<Record<string, number>>({});

  const category = params?.category ? decodeURIComponent(params.category) : "";

  const { data: books = [], isLoading } = useQuery<Book[]>({
    queryKey: ["/api/books"],
    queryFn: async () => {
      const res = await fetch("/api/books?includePublic=true");
      return res.json();
    },
  });

  // Fetch user book access (read counts)
  const { data: userBookAccess = [] } = useQuery<Array<{ bookId: string; readsCount: number }>>({
    queryKey: ["/api/user/book-access"],
    enabled: !!user,
  });

  // Fetch display preferences
  const { data: displayPreferences } = useQuery<{ visibleCategories: string[] | null; preferredLanguageOnly: boolean | null }>({
    queryKey: ["/api/user/display-preferences"],
    enabled: !!user,
  });

  // Fetch ratings and comments for books
  useEffect(() => {
    if (books.length > 0) {
      books.forEach(async (book) => {
        try {
          const ratingsRes = await fetch(`/api/books/${book.id}/ratings`);
          if (ratingsRes.ok) {
            const ratingsData = await ratingsRes.json();
            setBookRatings(prev => ({
              ...prev,
              [book.id]: { averageRating: ratingsData.averageRating, count: ratingsData.count }
            }));
          }

          const commentsRes = await fetch(`/api/books/${book.id}/comments`);
          if (commentsRes.ok) {
            const commentsData = await commentsRes.json();
            setBookCommentCounts(prev => ({ ...prev, [book.id]: commentsData.length }));
          }
        } catch (error) {
          console.error("Error fetching book stats:", error);
        }
      });
    }
  }, [books]);

  // Filter books by category and search query
  const filteredBooks = useMemo(() => {
    // First filter by preferred language if setting is enabled
    let filtered = books;
    if (displayPreferences?.preferredLanguageOnly && user?.preferredLanguage) {
      filtered = books.filter(book => book.bookLanguage === user.preferredLanguage);
    }
    
    // Then filter by category
    filtered = filtered.filter(book => book.category === category);
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(book => {
        const titleMatch = book.title.toLowerCase().includes(query);
        const tagMatch = book.tags?.some(tag => tag.toLowerCase().includes(query));
        return titleMatch || tagMatch;
      });
    }

    // Sort by date (newest first), then by rating
    return filtered.sort((a, b) => {
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      
      if (dateB === dateA) {
        const ratingA = bookRatings[a.id]?.averageRating || 0;
        const ratingB = bookRatings[b.id]?.averageRating || 0;
        return ratingB - ratingA;
      }
      
      return dateB - dateA;
    });
  }, [books, category, searchQuery, bookRatings, displayPreferences, user]);

  const handleOpenBook = (book: Book) => {
    if (!user) {
      setLocation("/login");
      return;
    }
    // Navigate back to home with book ID to open it
    setLocation(`/?book=${book.id}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary mx-auto mb-4" />
          <p className="font-heading text-lg text-muted-foreground">Loading books...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-white">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => setLocation("/")}
            className="mb-4 gap-2"
            data-testid="button-back-to-home"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Button>
          <h1 className="font-heading text-4xl mb-4">{category}</h1>
          
          {/* Search Bar */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by title or tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-category-search"
            />
          </div>
        </div>

        {/* Book Grid */}
        {filteredBooks.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">
              {searchQuery ? "No books found matching your search." : "No books in this category yet."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {filteredBooks.map((book) => {
              const hasTooltipContent = book.description || book.category || (book.tags && book.tags.length > 0);
              
              // Get read count for this book
              const bookAccess = userBookAccess.find(access => access.bookId === book.id);
              const readsCount = bookAccess?.readsCount || 0;
              
              // Determine access level text
              const getAccessLevel = () => {
                if (!book.readLimitType || book.readLimitType === 'none') {
                  return 'Unlimited Access';
                }
                if (book.readLimitType === 'reads' && book.maxReads) {
                  return `Limited to ${book.maxReads} reads`;
                }
                if (book.readLimitType === 'pages' && book.maxPages) {
                  return `Limited to ${book.maxPages} pages`;
                }
                return 'Unlimited Access';
              };

              return (
                <div key={book.id}>
                  <div
                    onClick={() => handleOpenBook(book)}
                    className="group cursor-pointer hover-elevate active-elevate-2 rounded-2xl overflow-hidden shadow-lg transition-all duration-300"
                    data-testid={`card-book-${book.id}`}
                  >
                    <div className="relative aspect-[3/4] bg-card">
                      {book.coverImages && book.coverImages.length > 0 ? (
                        <img
                          src={book.coverImages[0].url}
                          alt={book.title}
                          className="w-full h-full object-cover"
                          data-testid={`img-book-cover-${book.id}`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-6 bg-muted">
                          <BookOpen className="w-16 h-16 text-muted-foreground" />
                        </div>
                      )}

                      {/* Tooltip overlay - shows on hover, only covers the image area */}
                      {hasTooltipContent && (
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-[5]">
                          <div className="absolute inset-0 bg-popover/95 backdrop-blur-sm p-4 flex items-center justify-center overflow-y-auto">
                            <div className="space-y-2 text-center w-full text-popover-foreground">
                              {/* Book Title (bold) */}
                              <h4 className="font-bold text-base" data-testid={`tooltip-title-${book.id}`}>
                                {book.title}
                              </h4>
                              
                              {/* Book Language */}
                              {book.bookLanguage && (
                                <p className="text-xs opacity-70" data-testid={`tooltip-language-${book.id}`}>
                                  {book.bookLanguage}
                                </p>
                              )}
                              
                              {/* Display Tags */}
                              {book.tags && book.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 justify-center" data-testid={`tooltip-tags-${book.id}`}>
                                  {book.tags.map((tag, idx) => (
                                    <span 
                                      key={idx} 
                                      className="text-xs bg-muted px-2 py-0.5 rounded-md"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                              
                              {/* Description */}
                              {book.description && (
                                <p className="text-sm" data-testid={`description-${book.id}`}>{book.description}</p>
                              )}
                              
                              {/* Access Level and Current Reads */}
                              <p className="text-xs opacity-70" data-testid={`tooltip-access-${book.id}`}>
                                Access Level: {getAccessLevel()} {user && `• Current Reads: ${readsCount}`}
                              </p>
                              
                              {/* Read Limit Message */}
                              {book.readLimitType === 'reads' && book.maxReads && (
                                <p className="text-xs opacity-70" data-testid={`tooltip-read-limit-${book.id}`}>
                                  This book is limited to being read {book.maxReads} {book.maxReads === 1 ? 'time' : 'times'} before purchase is required.
                                </p>
                              )}
                              
                              {/* Page Limit Message */}
                              {book.readLimitType === 'pages' && book.maxPages && (
                                <p className="text-xs opacity-70" data-testid={`tooltip-page-limit-${book.id}`}>
                                  This book is limited to reading {book.maxPages} {book.maxPages === 1 ? 'page' : 'pages'} before purchase is required.
                                </p>
                              )}
                              
                              {/* Book Export */}
                              <p className="text-xs opacity-70" data-testid={`tooltip-export-${book.id}`}>
                                Book Export: {
                                  (book.enablePdfExport && !book.pdfExportRequiresPurchase) ||
                                  (book.enableEbookExport && !book.ebookExportRequiresPurchase) ||
                                  (book.enableKindleExport && !book.kindleExportRequiresPurchase)
                                    ? 'Allowed'
                                    : 'Purchase Required'
                                }
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Bottom bar with title and ratings - z-index ensures it stays on top */}
                      <div className="absolute bottom-0 left-0 right-0 p-3 bg-background/90 backdrop-blur-sm z-10">
                        <div className="w-full">
                          <h3 className="font-heading text-base mb-1 line-clamp-2" data-testid={`text-book-title-${book.id}`}>
                            {book.title}
                          </h3>
                          <div 
                            className="flex items-center gap-3 text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRatingsModalBook(book);
                            }}
                            data-testid={`ratings-trigger-${book.id}`}
                          >
                            <div className="flex items-center gap-1" data-testid={`rating-${book.id}`}>
                              <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                              <span>{bookRatings[book.id]?.averageRating?.toFixed(1) || "0.0"}</span>
                              <span className="opacity-70">({bookRatings[book.id]?.count || 0})</span>
                            </div>
                            <div className="flex items-center gap-1" data-testid={`comments-${book.id}`}>
                              <MessageSquare className="w-3 h-3" />
                              <span>{bookCommentCounts[book.id] || 0}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ratings & Reviews Modal */}
      {ratingsModalBook && (
        <RatingsReviewsModal
          book={ratingsModalBook}
          open={!!ratingsModalBook}
          onOpenChange={(open) => !open && setRatingsModalBook(null)}
        />
      )}
    </div>
  );
}
