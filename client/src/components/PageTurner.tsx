import { useState } from "react";
import { Page, SoundButton, Character } from "@shared/schema";
import { BookPage } from "./BookPage";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Play, Pause } from "lucide-react";

interface PageTurnerProps {
  pages: Page[];
  currentPage: number;
  onPageChange: (pageNumber: number) => void;
  onReadPage: () => void;
  isPlayingAudio: boolean;
  onSoundButtonClick: (soundButton: SoundButton) => void;
  characters?: Character[];
}

export function PageTurner({
  pages,
  currentPage,
  onPageChange,
  onReadPage,
  isPlayingAudio,
  onSoundButtonClick,
  characters = [],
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
    <div className="h-screen w-full bg-background relative flex flex-col">
      {/* Top Navigation Bar */}
      <div className="fixed top-0 left-0 right-0 bg-primary z-50 shadow-lg">
        <div className="flex items-center justify-center gap-4 p-2">
          {canGoBack ? (
            <Button
              size="icon"
              variant="secondary"
              onClick={() => handlePageTurn("back")}
              disabled={isAnimating}
              className="rounded-full w-10 h-10 bg-blue-600 hover:bg-blue-700 text-white"
              data-testid="button-prev-page"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
          ) : (
            <div className="w-10 h-10" />
          )}
          
          {/* Read Page Button (Audio Playback) */}
          <Button
            size="icon"
            onClick={onReadPage}
            disabled={!currentPageData?.audioSegments || currentPageData.audioSegments.length === 0}
            className="rounded-full w-12 h-12 bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
            data-testid="button-read-page"
          >
            {isPlayingAudio ? (
              <Pause className="w-6 h-6" />
            ) : (
              <Play className="w-6 h-6 ml-0.5" />
            )}
          </Button>

          {canGoForward ? (
            <Button
              size="icon"
              variant="secondary"
              onClick={() => handlePageTurn("forward")}
              disabled={isAnimating}
              className="rounded-full w-10 h-10 bg-blue-600 hover:bg-blue-700 text-white"
              data-testid="button-next-page"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          ) : (
            <div className="w-10 h-10" />
          )}
        </div>
        
        {/* Progress Bar */}
        <div className="h-1 bg-blue-700">
          <div
            className="h-full bg-white transition-all duration-300"
            style={{ width: `${pages.length > 0 ? (currentPage / pages.length) * 100 : 0}%` }}
          />
        </div>
      </div>

      {/* Single Page Container - 75% width of right panel, full height */}
      <div className="flex-1 w-full flex items-center justify-center p-8 mt-16">
        <div className="relative h-full" style={{ width: '75%', maxWidth: '800px' }}>
          {currentPageData ? (
            <BookPage
              page={currentPageData}
              onSoundButtonClick={onSoundButtonClick}
              characters={characters}
              className="h-full"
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
