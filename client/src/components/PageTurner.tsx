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
  const nextPageData = pages.find((p) => p.pageNumber === currentPage + 1);
  const prevPageData = pages.find((p) => p.pageNumber === currentPage - 1);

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

  const leftPageData = currentPage % 2 === 0 ? currentPageData : prevPageData;
  const rightPageData = currentPage % 2 === 1 ? currentPageData : nextPageData;

  return (
    <div className="min-h-screen w-full bg-background relative overflow-hidden">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-muted z-50">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${pages.length > 0 ? (currentPage / pages.length) * 100 : 0}%` }}
        />
      </div>

      {/* Book Pages Container */}
      <div className="flex items-center justify-center min-h-screen p-4 md:p-8">
        <div className="relative w-full max-w-7xl">
          {/* Desktop: Two-page spread */}
          <div className="hidden md:flex gap-8 items-stretch">
            {/* Left Page - shows even pages or blank */}
            <div className="flex-1 aspect-[23/24]">
              {leftPageData ? (
                <BookPage
                  page={leftPageData}
                  onSoundButtonClick={onSoundButtonClick}
                  characters={characters}
                  className="h-full"
                />
              ) : (
                <div className="h-full bg-card/30 rounded-lg" />
              )}
            </div>

            {/* Spine Shadow */}
            <div className="w-1 bg-gradient-to-b from-transparent via-border to-transparent" />

            {/* Right Page - shows odd pages */}
            <div className="flex-1 aspect-[23/24]">
              {rightPageData ? (
                <BookPage
                  page={rightPageData}
                  onSoundButtonClick={onSoundButtonClick}
                  characters={characters}
                  className="h-full"
                />
              ) : (
                <div className="h-full bg-card/30 rounded-lg" />
              )}
            </div>
          </div>

          {/* Mobile: Single page */}
          <div className="md:hidden">
            {currentPageData ? (
              <div className="aspect-[23/24] max-w-md mx-auto">
                <BookPage
                  page={currentPageData}
                  onSoundButtonClick={onSoundButtonClick}
                  characters={characters}
                  className="h-full"
                />
              </div>
            ) : (
              <div className="aspect-[23/24] max-w-md mx-auto">
                <div className="h-full bg-card/30 rounded-lg flex items-center justify-center">
                  <p className="text-muted-foreground">No page found</p>
                </div>
              </div>
            )}
          </div>

          {/* Navigation Arrows */}
          {canGoBack && (
            <Button
              size="icon"
              variant="secondary"
              onClick={() => handlePageTurn("back")}
              disabled={isAnimating}
              className="absolute left-0 top-1/2 -translate-y-1/2 rounded-full w-12 h-12 md:w-14 md:h-14 backdrop-blur-sm shadow-lg"
              data-testid="button-prev-page"
            >
              <ChevronLeft className="w-6 h-6" />
            </Button>
          )}

          {canGoForward && (
            <Button
              size="icon"
              variant="secondary"
              onClick={() => handlePageTurn("forward")}
              disabled={isAnimating}
              className="absolute right-0 top-1/2 -translate-y-1/2 rounded-full w-12 h-12 md:w-14 md:h-14 backdrop-blur-sm shadow-lg"
              data-testid="button-next-page"
            >
              <ChevronRight className="w-6 h-6" />
            </Button>
          )}
        </div>
      </div>

      {/* Read Page Button (Audio Playback) */}
      <Button
        size="icon"
        onClick={onReadPage}
        disabled={!currentPageData?.audioSegments || currentPageData.audioSegments.length === 0}
        className="fixed bottom-8 right-8 z-40 rounded-full w-16 h-16 bg-gradient-to-br from-primary to-blue-500 shadow-xl hover:shadow-2xl transition-all duration-300"
        data-testid="button-read-page"
      >
        {isPlayingAudio ? (
          <Pause className="w-7 h-7" />
        ) : (
          <Play className="w-7 h-7 ml-1" />
        )}
      </Button>
    </div>
  );
}
