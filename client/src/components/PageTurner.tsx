import { useState } from "react";
import { Page, SoundButton, Character, Book, ReaderPage } from "@shared/schema";
import { BookPage } from "./BookPage";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Play, Pause, Square, ShoppingCart, RotateCcw, Sparkles } from "lucide-react";
import { NarrationMode } from "./BookSidebar";

interface PageTurnerProps {
  pages: ReaderPage[];
  currentPage: number;
  onPageChange: (pageNumber: number) => void;
  onReadPage: () => void;
  onStopNarration: () => void;
  onRefresh?: () => void;
  isPlayingAudio: boolean;
  currentPlayingIndex: number;
  currentWordIndex?: number;
  onSoundButtonClick: (soundButton: SoundButton) => void;
  characters?: Character[];
  narrationMode: NarrationMode;
  onDialogueBoxClick?: (index: number) => void;
  highlightedDialogueImages?: Map<number, string[]>;
  isPreloadingImages?: boolean;
  isAccessRestricted?: boolean;
  book?: Book;
  onAddToCart?: (book: Book) => void;
  currentReadsCount?: number;
  translateFrom?: string;
  translateTo?: string | null;
}

export function PageTurner({
  pages,
  currentPage,
  onPageChange,
  onReadPage,
  onStopNarration,
  onRefresh,
  isPlayingAudio,
  currentPlayingIndex,
  currentWordIndex = -1,
  onSoundButtonClick,
  characters = [],
  narrationMode,
  onDialogueBoxClick,
  highlightedDialogueImages,
  isPreloadingImages = false,
  isAccessRestricted = false,
  book,
  onAddToCart,
  currentReadsCount = 0,
  translateFrom,
  translateTo,
}: PageTurnerProps) {
  const [isAnimating, setIsAnimating] = useState(false);

  const currentPageData = pages.find((p) => p.pageNumber === currentPage);

  const handlePageTurn = (direction: "forward" | "back") => {
    if (isAnimating) return;

    setIsAnimating(true);
    const newPage = direction === "forward" ? currentPage + 1 : currentPage - 1;

    setTimeout(() => {
      onPageChange(newPage);
      setIsAnimating(false);
    }, 400);
  };

  const canGoBack = currentPage > 1;
  const canGoForward = currentPage < pages.length;
  const isLastPage = currentPage === pages.length;

  return (
    <div className="relative w-full h-full">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-muted z-50">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${pages.length > 0 ? (currentPage / pages.length) * 100 : 0}%` }}
        />
      </div>

      {/* Page Navigation Buttons - Both on the right side */}
      <div className="fixed right-4 top-1/2 -translate-y-1/2 z-40 flex gap-2">
        {/* Previous Page Button */}
        {canGoBack && (
          <button
            onClick={() => handlePageTurn("back")}
            className="rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            style={{
              width: '48px',
              height: '48px',
              backgroundColor: 'hsl(42 15% 98%)',
              borderColor: 'hsl(42 15% 90%)'
            }}
            disabled={isAnimating || isPreloadingImages || isAccessRestricted}
            data-testid="button-previous-page"
          >
            <ChevronLeft className="w-6 h-6 mx-auto" />
          </button>
        )}

        {/* Refresh Button - Only on last page */}
        {isLastPage && onRefresh && (
          <button
            onClick={onRefresh}
            className="relative rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 overflow-visible"
            style={{
              width: '48px',
              height: '48px',
              backgroundColor: 'hsl(217 91% 60%)',
              borderColor: 'hsl(217 91% 50%)',
              color: 'white'
            }}
            disabled={isAnimating || isPreloadingImages || isAccessRestricted}
            data-testid="button-refresh"
          >
            <RotateCcw className="w-6 h-6 mx-auto relative z-10" />
            <Sparkles className="w-3 h-3 absolute top-0 right-0 animate-pulse" style={{ animationDelay: '0s' }} />
            <Sparkles className="w-3 h-3 absolute bottom-0 left-0 animate-pulse" style={{ animationDelay: '0.3s' }} />
            <Sparkles className="w-2.5 h-2.5 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" style={{ animationDelay: '0.6s' }} />
          </button>
        )}

        {/* Next Page Button */}
        {canGoForward && (
          <button
            onClick={() => handlePageTurn("forward")}
            className="relative rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 overflow-visible"
            style={{
              width: '48px',
              height: '48px',
              backgroundColor: 'hsl(217 91% 60%)',
              borderColor: 'hsl(217 91% 50%)',
              color: 'white'
            }}
            disabled={isAnimating || isPreloadingImages || isAccessRestricted}
            data-testid="button-next-page"
          >
            <ChevronRight className="w-6 h-6 mx-auto relative z-10" />
            <Sparkles className="w-3 h-3 absolute top-0 right-0 animate-pulse" style={{ animationDelay: '0s' }} />
            <Sparkles className="w-3 h-3 absolute bottom-0 left-0 animate-pulse" style={{ animationDelay: '0.3s' }} />
            <Sparkles className="w-2.5 h-2.5 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" style={{ animationDelay: '0.6s' }} />
          </button>
        )}
      </div>

      {/* Narration Controls */}
      {narrationMode !== "off" && (
        (currentPageData?.audioSegments && currentPageData.audioSegments.length > 0) || 
        (currentPageData?.images && currentPageData.images.some(img => img.isDialogueBox && img.useNarration))
      ) && (
        <div className="fixed bottom-8 right-8 z-40 flex gap-2">
          <Button
            size="icon"
            variant="default"
            onClick={onReadPage}
            className="w-12 h-12 rounded-full shadow-lg"
            disabled={isPreloadingImages || isAccessRestricted}
            data-testid="button-play-narration"
          >
            {isPlayingAudio ? (
              <Pause className="w-5 h-5" />
            ) : (
              <Play className="w-5 h-5" />
            )}
          </Button>
          {isPlayingAudio && (
            <Button
              size="icon"
              variant="secondary"
              onClick={onStopNarration}
              className="w-12 h-12 rounded-full shadow-lg"
              disabled={isAccessRestricted}
              data-testid="button-stop-narration"
            >
              <Square className="w-5 h-5" />
            </Button>
          )}
        </div>
      )}

      {/* Page Content */}
      <div className="w-full h-full flex items-center justify-center p-4">
        {currentPageData ? (
          <>
            {/* Read limit message - show on ALL pages when read limit is reached */}
            {isAccessRestricted && book && book.readLimitType === "reads" && book.maxReads ? (
              <div className="absolute inset-0 flex items-center justify-center bg-background/95 backdrop-blur-sm p-8 z-30">
                <div className="max-w-md text-center space-y-4">
                  <h3 className="font-heading text-2xl" data-testid="text-read-limit-title">
                    You have reached your maximum number of free reads for this book
                  </h3>
                  <p className="text-lg font-semibold" data-testid="text-read-count">
                    Reads {currentReadsCount}/{book.maxReads}
                  </p>
                  {book.price && onAddToCart && (
                    <Button
                      onClick={() => onAddToCart(book)}
                      size="lg"
                      data-testid="button-add-to-cart-read-limit"
                    >
                      <ShoppingCart className="w-4 h-4 mr-2" />
                      Add to Cart (${book.price})
                    </Button>
                  )}
                </div>
              </div>
            ) : book && book.readLimitType === "pages" && book.maxPages && currentPage > book.maxPages ? (
              /* Page limit message - show AFTER the last accessible page */
              <div className="absolute inset-0 flex items-center justify-center bg-background/95 backdrop-blur-sm p-8 z-30">
                <div className="max-w-md text-center space-y-4">
                  <h3 className="font-heading text-2xl">Page Limit Reached</h3>
                  <p className="text-muted-foreground">
                    This book is limited to {book.maxPages} pages. To continue reading, please add it to your cart.
                  </p>
                  {book.price && onAddToCart && (
                    <Button
                      onClick={() => onAddToCart(book)}
                      size="lg"
                      data-testid="button-add-to-cart-page-limit"
                    >
                      <ShoppingCart className="w-4 h-4 mr-2" />
                      Add to Cart (${book.price})
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <BookPage
                page={currentPageData}
                onSoundButtonClick={onSoundButtonClick}
                characters={characters}
                currentPlayingIndex={currentPlayingIndex}
                currentWordIndex={currentWordIndex}
                narrationMode={narrationMode}
                onDialogueBoxClick={onDialogueBoxClick}
                highlightedDialogueImages={highlightedDialogueImages}
                translateFrom={translateFrom}
                translateTo={translateTo}
              />
            )}
          </>
        ) : (
          <div className="h-full bg-card/30 rounded-lg flex items-center justify-center">
            <p className="text-muted-foreground">No page found</p>
          </div>
        )}
      </div>
    </div>
  );
}
