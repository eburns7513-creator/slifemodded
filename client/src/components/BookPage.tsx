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
    <div 
      className={`relative w-full h-full max-w-4xl rounded-lg overflow-hidden shadow-lg bg-card ${className}`}
      style={{ aspectRatio: '4/3' }}
    >
      {/* Subtle Paper Texture Overlay */}
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuOSIgbnVtT2N0YXZlcz0iNCIgLz48L2ZpbHRlcj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWx0ZXI9InVybCgjbm9pc2UpIiBvcGFjaXR5PSIwLjA1IiAvPjwvc3ZnPg==')] opacity-50 pointer-events-none" />
      
      {/* Positioned Images - using same coordinate system as editor */}
      {page.images && page.images.map((img, index) => (
        <div
          key={`img-${index}`}
          className="absolute z-10 pointer-events-none"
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

      {/* DEBUG: Coordinate Markers + Dialogue Boxes */}
      {sortedAudioSegments.map((segment, idx) => {
        if (segment.x == null || segment.y == null) return null;
        
        const isCurrentlyPlaying = idx === currentPlayingIndex;
        const isManualNarration = narrationMode === "manual-narration";
        
        return (
          <>
            {/* Debug marker */}
            <div
              key={`debug-marker-${idx}`}
              className="absolute pointer-events-none"
              style={{
                left: `${segment.x}%`,
                top: `${segment.y}%`,
                zIndex: 100
              }}
            >
              <div className="relative">
                <div className="absolute w-4 h-0.5 bg-red-500 -translate-x-1/2" />
                <div className="absolute w-0.5 h-4 bg-red-500 -translate-y-1/2" />
                <div className="absolute -top-6 left-2 bg-red-500 text-white text-xs px-1 rounded whitespace-nowrap">
                  {segment.x?.toFixed(0)},{segment.y?.toFixed(0)}
                </div>
              </div>
            </div>

            {/* Dialogue Box */}
            <div
              key={`dialogue-${idx}`}
              onClick={() => isManualNarration && onDialogueBoxClick?.(idx)}
              className={`absolute backdrop-blur-sm rounded-md shadow-lg border-2 p-3 ${
                isCurrentlyPlaying 
                  ? 'bg-green-100/95 dark:bg-green-900/95 border-green-500 ring-2 ring-green-400' 
                  : 'bg-white/90 dark:bg-gray-800/90 border-primary/50'
              } ${isManualNarration ? 'cursor-pointer hover-elevate active-elevate-2' : ''}`}
              style={{
                position: 'absolute',
                left: `${segment.x}%`,
                top: `${segment.y}%`,
                transform: 'translate(-50%, -50%)',
                width: `${segment.width || 200}px`,
                minHeight: `${segment.height || 100}px`,
                zIndex: 20,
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
          </>
        );
      })}

      {/* Sound Buttons - using same coordinate system as editor */}
      {page.soundButtons && page.soundButtons.length > 0 && page.soundButtons.map((soundButton, idx) => (
        <Button
          key={`sound-${idx}`}
          size="icon"
          variant="secondary"
          onClick={() => onSoundButtonClick(soundButton)}
          className="absolute rounded-full w-12 h-12 shadow-lg"
          style={{
            left: `${soundButton.x}%`,
            top: `${soundButton.y}%`,
            zIndex: 20,
          }}
          data-testid={`button-sound-${page.pageNumber}-${idx}`}
        >
          <Volume2 className="w-5 h-5" />
        </Button>
      ))}
    </div>
  );
}
