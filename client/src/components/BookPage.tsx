import { Page, SoundButton, Character } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Volume2, BookOpen } from "lucide-react";
import { NarrationMode } from "./BookSidebar";
import { useState, useEffect, useRef } from "react";
import { WordListPopover, DictionaryLookup } from "./DictionaryLookup";
import { extractWords } from "@/lib/dictionaryApi";

interface BookPageProps {
  page: Page;
  onSoundButtonClick: (soundButton: SoundButton) => void;
  characters?: Character[];
  className?: string;
  currentPlayingIndex?: number;
  currentWordIndex?: number;
  narrationMode: NarrationMode;
  onDialogueBoxClick?: (index: number) => void;
}

export function BookPage({ page, onSoundButtonClick, characters = [], className = "", currentPlayingIndex = -1, currentWordIndex = -1, narrationMode, onDialogueBoxClick }: BookPageProps) {
  const [wordListOpen, setWordListOpen] = useState(false);
  const [wordListPosition, setWordListPosition] = useState({ x: 0, y: 0 });
  const [wordListWords, setWordListWords] = useState<string[]>([]);
  const [dictionaryWord, setDictionaryWord] = useState<string>("");
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [gridSize, setGridSize] = useState(25); // Match editor GRID_SIZE_PX
  const pageRef = useRef<HTMLDivElement>(null);

  // Calculate grid size to match editor - fit full squares evenly
  useEffect(() => {
    if (!pageRef.current) return;
    
    const calculateGridSize = () => {
      if (!pageRef.current) return;
      
      const rect = pageRef.current.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      
      // Target approximately 25px squares but adjust to fit evenly (same as editor)
      const targetSize = 25;
      
      // Calculate how many squares can fit (minimum 1 to prevent division by zero)
      const cols = Math.max(1, Math.floor(width / targetSize));
      const rows = Math.max(1, Math.floor(height / targetSize));
      
      // Calculate exact size to fit full squares
      const exactWidthSize = width / cols;
      const exactHeightSize = height / rows;
      
      // Use the smaller size to ensure squares fit in both dimensions
      const finalSize = Math.min(exactWidthSize, exactHeightSize);
      
      setGridSize(finalSize);
    };
    
    calculateGridSize();
    
    // Use ResizeObserver to detect size changes
    const resizeObserver = new ResizeObserver(() => {
      calculateGridSize();
    });
    
    resizeObserver.observe(pageRef.current);
    
    // Also recalculate on window resize
    window.addEventListener('resize', calculateGridSize);
    
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', calculateGridSize);
    };
  }, []);

  const getCharacterName = (characterId: string | null) => {
    if (!characterId) return "Narrator";
    const char = characters.find(c => c.id === characterId);
    return char?.name || "Unknown";
  };

  const handleDictionaryClick = (e: React.MouseEvent, text: string | undefined) => {
    e.stopPropagation(); // Prevent dialogue box click
    if (!text) return;
    
    const words = extractWords(text, 4);
    setWordListWords(words);
    setWordListPosition({ x: e.clientX, y: e.clientY });
    setWordListOpen(true);
  };

  const handleWordSelect = (word: string) => {
    setDictionaryWord(word);
    setDictionaryOpen(true);
  };

  // Render text with word-by-word highlighting
  const renderHighlightedText = (text: string | undefined, isCurrentlyPlaying: boolean) => {
    if (!text) return null;
    
    // Strip HTML tags
    const plainText = text.replace(/<[^>]*>/g, '');
    const words = plainText.trim().split(/\s+/);
    
    if (!isCurrentlyPlaying || currentWordIndex === -1) {
      return <span dangerouslySetInnerHTML={{ __html: text }} />;
    }
    
    return (
      <span>
        {words.map((word, idx) => (
          <span
            key={idx}
            className={idx === currentWordIndex ? 'text-blue-600 dark:text-blue-400 font-bold' : ''}
          >
            {word}{idx < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </span>
    );
  };

  // Combine both legacy audioSegments and new dialogue box images into unified array with global indexes
  const legacySegments = (page.audioSegments || []).map(seg => ({
    ...seg,
    isLegacy: true,
  }));
  const imageSegments = (page.images || [])
    .filter(img => img.isDialogueBox)
    .map(img => ({
      order: img.order,
      x: img.x,
      y: img.y,
      text: img.dialogueText,
      characterId: img.characterId,
      useNarration: img.useNarration,
      voiceFileUrl: img.voiceFileUrl,
      url: img.url,
      width: img.width,
      height: img.height,
      fontFamily: img.fontFamily,
      fontSize: img.fontSize,
      isLegacy: false,
    }));
  
  // Combine and sort by order for consistent global indexing
  const allDialogueBoxes = [...legacySegments, ...imageSegments].sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <div 
      ref={pageRef}
      className={`relative w-full h-full max-w-4xl rounded-lg overflow-hidden shadow-lg bg-card ${className}`}
      style={{ aspectRatio: '4/3.45', maxHeight: '85vh' }}
    >
      {/* Subtle Paper Texture Overlay */}
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuOSIgbnVtT2N0YXZlcz0iNCIgLz48L2ZpbHRlcj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWx0ZXI9InVybCgjbm9pc2UpIiBvcGFjaXR5PSIwLjA1IiAvPjwvc3ZnPg==')] opacity-50 pointer-events-none" />
      
      {/* Grid Overlay - dynamically sized to match editor */}
      <div 
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(to right, hsl(var(--foreground) / 0.15) 1px, transparent 1px),
            linear-gradient(to bottom, hsl(var(--foreground) / 0.15) 1px, transparent 1px)
          `,
          backgroundSize: `${gridSize}px ${gridSize}px`
        }}
      />
      
      {/* Positioned Images (non-dialogue) - using same coordinate system as editor */}
      {page.images && page.images.filter(img => !img.isDialogueBox).map((img, index) => (
        <div
          key={`img-${index}`}
          className="absolute z-10 pointer-events-none"
          style={{
            left: `${img.x}%`,
            top: `${img.y}%`,
            transform: `scale(${img.scale || 1}) rotate(${img.rotate || 0}deg)`,
            transformOrigin: 'top left',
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

      {/* Unified Dialogue Boxes - both legacy and new with global indexing */}
      {allDialogueBoxes.map((dialogue, idx) => {
        if (dialogue.x == null || dialogue.y == null) return null;
        
        const isCurrentlyPlaying = idx === currentPlayingIndex;
        const isManualNarration = narrationMode === "manual-narration";
        
        // Render as image if it's a new dialogue box image
        if (!dialogue.isLegacy && 'url' in dialogue && dialogue.url) {
          const dialogueText = dialogue.text;
          const words = dialogueText ? dialogueText.replace(/<[^>]*>/g, '').trim().split(/\s+/) : [];
          
          return (
            <div
              key={`dialogue-${idx}`}
              onClick={() => isManualNarration && onDialogueBoxClick?.(idx)}
              className={`absolute ${isManualNarration ? 'cursor-pointer hover-elevate active-elevate-2' : ''}`}
              style={{
                left: `${dialogue.x}%`,
                top: `${dialogue.y}%`,
                zIndex: 20,
              }}
              data-testid={`dialogue-box-${page.pageNumber}-${idx}`}
            >
              <img
                src={dialogue.url}
                alt={`Dialogue ${idx + 1}`}
                className={`rounded ${isCurrentlyPlaying ? 'ring-4 ring-green-400' : ''}`}
                style={{
                  width: dialogue.width ? `${dialogue.width}px` : 'auto',
                  height: dialogue.height ? `${dialogue.height}px` : 'auto',
                  maxWidth: '400px',
                  filter: isCurrentlyPlaying ? 'brightness(1.1)' : 'none'
                }}
              />
              
              {/* Word highlighting overlay for image-based dialogue boxes */}
              {isCurrentlyPlaying && currentWordIndex !== -1 && words.length > 0 && dialogue.width && dialogue.height && (
                <div
                  className="absolute top-0 left-0 pointer-events-none select-none"
                  style={{
                    width: dialogue.width,
                    height: dialogue.height,
                    padding: '12px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                  }}
                >
                  <div 
                    className="w-full"
                    style={{
                      fontSize: `${dialogue.fontSize || 14}px`,
                      fontFamily: dialogue.fontFamily || 'Arial',
                      lineHeight: '1.5',
                      wordBreak: 'break-word',
                      paddingTop: dialogue.useNarration ? '20px' : '0',
                    }}
                  >
                    {words.map((word, wordIdx) => (
                      <span
                        key={wordIdx}
                        className={wordIdx === currentWordIndex ? 'text-blue-600 dark:text-blue-400 font-bold' : 'text-transparent'}
                        style={{
                          textShadow: wordIdx === currentWordIndex ? '0 0 8px rgba(59, 130, 246, 0.5)' : 'none'
                        }}
                      >
                        {word}{wordIdx < words.length - 1 ? ' ' : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Dictionary Button */}
              <Button
                size="icon"
                variant="secondary"
                onClick={(e) => handleDictionaryClick(e, dialogue.text)}
                className="absolute bottom-1 right-1 rounded-full w-7 h-7 shadow-lg z-10"
                data-testid={`button-dictionary-${page.pageNumber}-${idx}`}
              >
                <BookOpen className="w-3.5 h-3.5" />
              </Button>
            </div>
          );
        }
        
        // Render legacy dialogue box
        return (
          <div
            key={`dialogue-${idx}`}
            onClick={() => isManualNarration && onDialogueBoxClick?.(idx)}
            className={`absolute backdrop-blur-sm rounded-md shadow-lg border-2 p-3 ${
              isCurrentlyPlaying 
                ? 'bg-green-100/95 dark:bg-green-900/95 border-green-500 ring-2 ring-green-400' 
                : 'bg-white/90 dark:bg-gray-800/90 border-primary/50'
            } ${isManualNarration ? 'cursor-pointer hover-elevate active-elevate-2' : ''}`}
            style={{
              left: `${dialogue.x}%`,
              top: `${dialogue.y}%`,
              width: `${dialogue.width || 200}px`,
              minHeight: `${dialogue.height || 100}px`,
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
            {/* Dictionary Button */}
            <Button
              size="icon"
              variant="secondary"
              onClick={(e) => handleDictionaryClick(e, dialogue.text)}
              className="absolute bottom-1 right-1 rounded-full w-7 h-7 shadow-lg z-10"
              data-testid={`button-dictionary-${page.pageNumber}-${idx}`}
            >
              <BookOpen className="w-3.5 h-3.5" />
            </Button>
            {dialogue.useNarration && (
              <div className={`text-xs font-semibold mb-1 ${isCurrentlyPlaying ? 'text-green-700 dark:text-green-300' : 'text-primary'}`} data-testid={`dialogue-character-${page.pageNumber}-${idx}`}>
                {getCharacterName(dialogue.characterId || null)}
              </div>
            )}
            <div 
              className={`text-sm break-words prose prose-sm max-w-none ${isCurrentlyPlaying ? 'text-green-900 dark:text-green-100' : 'text-foreground'}`}
              data-testid={`dialogue-text-${page.pageNumber}-${idx}`}
            >
              {renderHighlightedText(dialogue.text, isCurrentlyPlaying)}
            </div>
          </div>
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

      {/* Word List Popover */}
      <WordListPopover
        words={wordListWords}
        isOpen={wordListOpen}
        onClose={() => setWordListOpen(false)}
        onWordSelect={handleWordSelect}
        position={wordListPosition}
      />

      {/* Dictionary Lookup Modal */}
      <DictionaryLookup
        word={dictionaryWord}
        isOpen={dictionaryOpen}
        onClose={() => setDictionaryOpen(false)}
      />
    </div>
  );
}
