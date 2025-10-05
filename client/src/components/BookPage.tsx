import { useState } from "react";
import { Page, SoundButton, Character } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Volume2, VolumeX } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface BookPageProps {
  page: Page;
  onSoundButtonClick: (soundButton: SoundButton) => void;
  characters?: Character[];
  className?: string;
}

export function BookPage({ page, onSoundButtonClick, characters = [], className = "" }: BookPageProps) {
  const [showNarration, setShowNarration] = useState(true);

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
      
      {/* Narration Toggle */}
      {sortedAudioSegments.length > 0 && (
        <div className="absolute top-4 left-4 z-20 flex items-center gap-2 bg-background/80 backdrop-blur-sm px-3 py-2 rounded-lg shadow-md">
          {showNarration ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          <Switch
            checked={showNarration}
            onCheckedChange={setShowNarration}
            data-testid={`switch-narration-${page.pageNumber}`}
          />
          <Label className="text-xs cursor-pointer" onClick={() => setShowNarration(!showNarration)}>
            Narration
          </Label>
        </div>
      )}
      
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
          
          return (
            <div
              key={idx}
              className="absolute bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-lg shadow-lg p-3 border-2 border-primary/50 overflow-hidden"
              style={{
                left: `${segment.x}%`,
                top: `${segment.y}%`,
                width: segment.width ? `${segment.width}px` : '200px',
                minHeight: segment.height ? `${segment.height}px` : '80px',
              }}
              data-testid={`dialogue-box-${page.pageNumber}-${idx}`}
            >
              {showNarration && (
                <div className="text-xs font-semibold text-primary mb-1" data-testid={`dialogue-character-${page.pageNumber}-${idx}`}>
                  {getCharacterName(segment.characterId)}
                </div>
              )}
              <div className="text-sm text-foreground break-words" data-testid={`dialogue-text-${page.pageNumber}-${idx}`}>
                {segment.text}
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
