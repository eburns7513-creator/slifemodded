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
    <div className="h-screen w-full bg-background relative flex items-center justify-center">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-muted z-50">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${pages.length > 0 ? (currentPage / pages.length) * 100 : 0}%` }}
        />
      </div>

      {/* Single Page Container - 75% width of right panel, full height */}
      <div className="h-full w-full flex items-center justify-center p-8">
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
