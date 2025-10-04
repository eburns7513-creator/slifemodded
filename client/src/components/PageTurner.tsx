import { useState } from "react";
import { Page, SoundButton } from "@shared/schema";
import { BookPage } from "./BookPage";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Menu, Play, Pause, Loader2 } from "lucide-react";

interface PageTurnerProps {
  pages: Page[];
  currentPage: number;
  onPageChange: (pageNumber: number) => void;
  onReadPage: () => void;
  isPlayingAudio: boolean;
  onOpenTOC: () => void;
  onSoundButtonClick: (soundButton: SoundButton) => void;
}

export function PageTurner({
  pages,
  currentPage,
  onPageChange,
  onReadPage,
  isPlayingAudio,
  onOpenTOC,
  onSoundButtonClick,
}: PageTurnerProps) {
  const [isAnimating, setIsAnimating] = useState(false);

  const currentPageData = pages.find((p) => p.pageNumber === currentPage);
  const nextPageData = pages.find((p) => p.pageNumber === currentPage + 1);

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
    <div className="min-h-screen w-full bg-background relative overflow-hidden">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-muted z-50">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${(currentPage / pages.length) * 100}%` }}
        />
      </div>

      {/* Table of Contents Button */}
      <Button
        size="icon"
        variant="ghost"
        onClick={onOpenTOC}
        className="fixed top-4 left-4 z-40 rounded-full w-12 h-12"
        data-testid="button-open-toc"
      >
        <Menu className="w-5 h-5" />
      </Button>

      {/* Book Pages Container */}
      <div className="flex items-center justify-center min-h-screen p-4 md:p-8">
        <div className="relative w-full max-w-7xl">
          {/* Desktop: Two-page spread */}
          <div className="hidden md:flex gap-8 items-stretch">
            {/* Left Page */}
            <div className="flex-1 aspect-[3/4]">
              {currentPageData && currentPage % 2 === 0 && (
                <BookPage
                  page={currentPageData}
                  onSoundButtonClick={onSoundButtonClick}
                  className="h-full"
                />
              )}
            </div>

            {/* Spine Shadow */}
            <div className="w-1 bg-gradient-to-b from-transparent via-border to-transparent" />

            {/* Right Page */}
            <div className="flex-1 aspect-[3/4]">
              {currentPageData && currentPage % 2 === 1 ? (
                <BookPage
                  page={currentPageData}
                  onSoundButtonClick={onSoundButtonClick}
                  className="h-full"
                />
              ) : nextPageData ? (
                <BookPage
                  page={nextPageData}
                  onSoundButtonClick={onSoundButtonClick}
                  className="h-full"
                />
              ) : null}
            </div>
          </div>

          {/* Mobile: Single page */}
          <div className="md:hidden">
            {currentPageData && (
              <div className="aspect-[3/4] max-w-md mx-auto">
                <BookPage
                  page={currentPageData}
                  onSoundButtonClick={onSoundButtonClick}
                  className="h-full"
                />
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
