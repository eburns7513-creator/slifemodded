import { useState } from "react";
import { Page, SoundButton, Character } from "@shared/schema";
import { BookPage } from "./BookPage";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Play, Pause, Square } from "lucide-react";
import { NarrationMode } from "./BookSidebar";

interface PageTurnerProps {
  pages: Page[];
  currentPage: number;
  onPageChange: (pageNumber: number) => void;
  onReadPage: () => void;
  onStopNarration: () => void;
  isPlayingAudio: boolean;
  currentPlayingIndex: number;
  onSoundButtonClick: (soundButton: SoundButton) => void;
  characters?: Character[];
  narrationMode: NarrationMode;
  onDialogueBoxClick?: (index: number) => void;
}

export function PageTurner({
  pages,
  currentPage,
  onPageChange,
  onReadPage,
  onStopNarration,
  isPlayingAudio,
  currentPlayingIndex,
  onSoundButtonClick,
  characters = [],
  narrationMode,
  onDialogueBoxClick,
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

  return (
    <div className="h-screen w-full bg-background relative flex items-center justify-center">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-muted z-50">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${pages.length > 0 ? (currentPage / pages.length) * 100 : 0}%` }}
        />
      </div>

      {/* Previous Page Button */}
      {canGoBack && (
        <button
          onClick={() => handlePageTurn("back")}
          className="fixed left-4 top-1/2 -translate-y-1/2 z-40 rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95"
          style={{
            width: '48px',
            height: '48px',
            backgroundColor: 'hsl(42 15% 98%)',
            borderColor: 'hsl(42 15% 90%)'
          }}
          disabled={isAnimating}
          data-testid="button-previous-page"
        >
          <ChevronLeft className="w-6 h-6 mx-auto" />
        </button>
      )}

      {/* Next Page Button */}
      {canGoForward && (
        <button
          onClick={() => handlePageTurn("forward")}
          className="fixed right-4 top-1/2 -translate-y-1/2 z-40 rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95"
          style={{
            width: '48px',
            height: '48px',
            backgroundColor: 'hsl(42 15% 98%)',
            borderColor: 'hsl(42 15% 90%)'
          }}
          disabled={isAnimating}
          data-testid="button-next-page"
        >
          <ChevronRight className="w-6 h-6 mx-auto" />
        </button>
      )}

      {/* Narration Controls */}
      {narrationMode !== "off" && narrationMode !== "manual-narration" && currentPageData?.audioSegments && currentPageData.audioSegments.length > 0 && (
        <div className="fixed bottom-8 right-8 z-40 flex gap-2">
          <Button
            size="icon"
            variant="default"
            onClick={onReadPage}
            className="w-12 h-12 rounded-full shadow-lg"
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
              data-testid="button-stop-narration"
            >
              <Square className="w-5 h-5" />
            </Button>
          )}
        </div>
      )}

      {/* Single Page Container - 75% width of right panel, full height */}
      <div className="h-full w-full flex items-center justify-center p-8">
        <div className="relative h-full" style={{ width: '75%', maxWidth: '800px' }}>
          {currentPageData ? (
            <BookPage
              page={currentPageData}
              onSoundButtonClick={onSoundButtonClick}
              characters={characters}
              className="h-full"
              currentPlayingIndex={currentPlayingIndex}
              narrationMode={narrationMode}
              onDialogueBoxClick={onDialogueBoxClick}
            />
          ) : (
            <div className="h-full bg-card/30 rounded-lg flex items-center justify-center">
              <p className="text-muted-foreground">No page found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
