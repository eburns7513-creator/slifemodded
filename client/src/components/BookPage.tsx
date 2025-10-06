import { Page, SoundButton, Character } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Volume2 } from "lucide-react";
import { NarrationMode } from "./BookSidebar";
import { useRef, useEffect } from "react";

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
  const containerRef = useRef<HTMLDivElement>(null);
  
  const getCharacterName = (characterId: string | null) => {
    if (!characterId) return "Narrator";
    const char = characters.find(c => c.id === characterId);
    return char?.name || "Unknown";
  };

  const sortedAudioSegments = [...(page.audioSegments || [])].sort((a, b) => (a.order || 0) - (b.order || 0));

  // Debug: Log container dimensions when narration mode changes
  useEffect(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      console.log(`[${narrationMode}] BookPage container:`, {
        width: rect.width,
        height: rect.height,
        className,
        pageNumber: page.pageNumber
      });
    }
  }, [narrationMode, page.pageNumber, className]);

  return (
    <div 
      ref={containerRef}
      className={`relative w-full h-full bg-card rounded-lg shadow-inner overflow-hidden ${className}`}
    >
      {/* Subtle Paper Texture Overlay */}
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuOSIgbnVtT2N0YXZlcz0iNCIgLz48L2ZpbHRlcj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWx0ZXI9InVybCgjbm9pc2UpIiBvcGFjaXR5PSIwLjA1IiAvPjwvc3ZnPg==')] opacity-50 pointer-events-none" />
      
      {/* Page Content - for display only, doesn't affect positioning */}
      <div className="absolute inset-0 flex flex-col pointer-events-none z-0">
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
        <div className="flex-1 overflow-auto pointer-events-auto">
          <p className="font-reading text-lg md:text-xl leading-relaxed text-foreground whitespace-pre-wrap" data-testid={`text-page-content-${page.pageNumber}`}>
            {page.content}
          </p>
        </div>

        {/* Page Number */}
        <div className="absolute bottom-4 right-4 text-sm text-muted-foreground font-reading" data-testid={`text-page-number-${page.pageNumber}`}>
          {page.pageNumber}
        </div>
      </div>

      {/* Positioned Images - using same coordinate system as editor */}
      {page.images && page.images.map((img, index) => (
        <div
          key={`img-${index}`}
          className="absolute z-10"
          style={{
            left: `${img.x}%`,
            top: `${img.y}%`,
            transform: `translate(-50%, -50%) scale(${img.scale || 1}) rotate(${img.rotate || 0}deg)`,
            maxWidth: '40%',
            maxHeight: '40%',
          }}
          data-testid={`positioned-image-${page.pageNumber}-${index}`}
        >
          <img
            src={img.url}
            alt={`Image ${index + 1}`}
            className="w-auto h-auto max-w-full max-h-full object-contain rounded"
            style={{ maxHeight: '300px', maxWidth: '300px' }}
          />
        </div>
      ))}

      {/* Dialogue Boxes - IDENTICAL rendering for ALL narration modes */}
      {sortedAudioSegments.map((segment, idx) => {
        if (segment.x == null || segment.y == null) return null;
        
        const isCurrentlyPlaying = idx === currentPlayingIndex;
        const isManualNarration = narrationMode === "manual-narration";
        
        return (
          <div
            key={idx}
            onClick={() => isManualNarration && onDialogueBoxClick?.(idx)}
            className={`absolute backdrop-blur-sm rounded-md shadow-lg border-2 p-3 z-20 ${
              isCurrentlyPlaying 
                ? 'bg-green-100/95 dark:bg-green-900/95 border-green-500 ring-2 ring-green-400' 
                : 'bg-white/90 dark:bg-gray-800/90 border-primary/50'
            } ${isManualNarration ? 'cursor-pointer hover-elevate active-elevate-2' : ''}`}
            style={{
              left: `${segment.x}%`,
              top: `${segment.y}%`,
              transform: 'translate(-50%, -50%)',
              width: segment.width ? `${segment.width}px` : '200px',
              minHeight: segment.height ? `${segment.height}px` : '100px',
            }}
            data-testid={`dialogue-box-${page.pageNumber}-${idx}`}
          >
            <div className={`absolute top-0.5 right-0.5 rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold ${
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
              dangerouslySetInnerHTML={{ __html: segment.text || '' }}
            />
          </div>
        );
      })}

      {/* Sound Buttons - using same coordinate system as editor */}
      {page.soundButtons && page.soundButtons.length > 0 && page.soundButtons.map((soundButton, idx) => (
        <Button
          key={idx}
          size="icon"
          variant="secondary"
          onClick={() => onSoundButtonClick(soundButton)}
          className="absolute rounded-full w-12 h-12 shadow-lg z-20"
          style={{
            left: `${soundButton.x}%`,
            top: `${soundButton.y}%`,
          }}
          data-testid={`button-sound-${page.pageNumber}-${idx}`}
        >
          <Volume2 className="w-5 h-5" />
        </Button>
      ))}
    </div>
  );
}
