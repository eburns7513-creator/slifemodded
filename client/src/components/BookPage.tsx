import { Page, SoundButton, Character } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Volume2 } from "lucide-react";
import { NarrationMode } from "./BookSidebar";

interface BookPageProps {
  page: Page;
  onSoundButtonClick: (soundButton: SoundButton) => void;
  characters?: Character[];
  className?: string;
  currentPlayingIndex?: number;
  narrationMode: NarrationMode;
  onDialogueBoxClick?: (index: number) => void;
}

export function BookPage({ page, onSoundButtonClick, characters = [], className = "", currentPlayingIndex = -1, narrationMode, onDialogueBoxClick }: BookPageProps) {
  const getCharacterName = (characterId: string | null) => {
    if (!characterId) return "Narrator";
    const char = characters.find(c => c.id === characterId);
    return char?.name || "Unknown";
  };

  const sortedAudioSegments = [...(page.audioSegments || [])].sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <div className={`relative h-full bg-card rounded-lg shadow-inner overflow-hidden ${className}`}>
      {/* Subtle Paper Texture Overlay */}
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuOSIgbnVtT2N0YXZlcz0iNCIgLz48L2ZpbHRlcj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWx0ZXI9InVybCgjbm9pc2UpIiBvcGFjaXR5PSIwLjA1IiAvPjwvc3ZnPg==')] opacity-50" />
      
      {/* Page Content */}
      <div className="relative z-10 h-full p-8 md:p-12 flex flex-col" data-testid={`page-${page.pageNumber}`}>
        {/* Page Image */}
        {page.imageUrl && (
          <div className="flex-shrink-0 mb-6">
            <img
              src={page.imageUrl}
              alt={`Page ${page.pageNumber}`}
              className="max-w-full h-auto max-h-64 mx-auto rounded-lg shadow-md"
              data-testid={`img-page-${page.pageNumber}`}
            />
          </div>
        )}

        {/* Page Text */}
        <div className="flex-1 overflow-auto">
          <p className="font-reading text-lg md:text-xl leading-relaxed text-foreground whitespace-pre-wrap" data-testid={`text-page-content-${page.pageNumber}`}>
            {page.content}
          </p>
        </div>

        {/* Dialogue Boxes */}
        {sortedAudioSegments.map((segment, idx) => {
          if (segment.x == null || segment.y == null) return null;
          
          const isCurrentlyPlaying = idx === currentPlayingIndex;
          
          return (
            <div
              key={idx}
              onClick={() => narrationMode === "manual-narration" && onDialogueBoxClick?.(idx)}
              className={`absolute backdrop-blur-sm rounded-lg shadow-lg border-2 overflow-hidden transition-all duration-300 ${
                isCurrentlyPlaying 
                  ? 'bg-green-100/95 dark:bg-green-900/95 border-green-500 ring-2 ring-green-400' 
                  : 'bg-white/90 dark:bg-gray-800/90 border-primary/50'
              } ${narrationMode === "manual-narration" ? 'cursor-pointer hover-elevate active-elevate-2' : ''}`}
              style={{
                left: `${segment.x}%`,
                top: `${segment.y}%`,
                width: segment.width ? `${segment.width}px` : '200px',
                minHeight: segment.height ? `${segment.height}px` : '80px',
              }}
              data-testid={`dialogue-box-${page.pageNumber}-${idx}`}
            >
              <div className="relative p-3">
                <div className={`absolute -top-2 -left-2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  isCurrentlyPlaying 
                    ? 'bg-green-500 text-white' 
                    : 'bg-primary text-primary-foreground'
                }`} data-testid={`dialogue-number-${page.pageNumber}-${idx}`}>
                  {idx + 1}
                </div>
                {segment.useNarration && (
                  <div className={`text-xs font-semibold mb-1 ${isCurrentlyPlaying ? 'text-green-700 dark:text-green-300' : 'text-primary'}`} data-testid={`dialogue-character-${page.pageNumber}-${idx}`}>
                    {getCharacterName(segment.characterId)}
                  </div>
                )}
                <div 
                  className={`text-sm break-words prose prose-sm max-w-none ${isCurrentlyPlaying ? 'text-green-900 dark:text-green-100' : 'text-foreground'}`}
                  data-testid={`dialogue-text-${page.pageNumber}-${idx}`}
                  dangerouslySetInnerHTML={{ __html: segment.text || "" }}
                />
              </div>
            </div>
          );
        })}

        {/* Sound Buttons */}
        {page.soundButtons && page.soundButtons.length > 0 && page.soundButtons.map((soundButton, idx) => (
          <Button
            key={idx}
            size="icon"
            variant="secondary"
            onClick={() => onSoundButtonClick(soundButton)}
            className="absolute rounded-full w-12 h-12 shadow-lg"
            style={{
              left: `${soundButton.x}%`,
              top: `${soundButton.y}%`,
            }}
            data-testid={`button-sound-${page.pageNumber}-${idx}`}
          >
            <Volume2 className="w-5 h-5" />
          </Button>
        ))}

        {/* Page Number */}
        <div className="absolute bottom-4 right-4 text-sm text-muted-foreground font-reading" data-testid={`text-page-number-${page.pageNumber}`}>
          {page.pageNumber}
        </div>
      </div>
    </div>
  );
}
