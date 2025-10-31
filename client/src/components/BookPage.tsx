import { Page, SoundButton, Character, ReaderPage } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Volume2, BookOpen } from "lucide-react";
import { NarrationMode } from "./BookSidebar";
import { useState, useEffect, useRef } from "react";
import { WordListPopover, DictionaryLookup } from "./DictionaryLookup";
import { extractWords, extractWordsWithTranslation, WordWithTranslation } from "@/lib/dictionaryApi";
import { assignDialogueBoxNumbers } from "@/lib/dialogueBoxNumbering";

interface BookPageProps {
  page: ReaderPage;
  onSoundButtonClick: (soundButton: SoundButton) => void;
  characters?: Character[];
  className?: string;
  currentPlayingIndex?: number;
  currentWordIndex?: number;
  narrationMode: NarrationMode;
  onDialogueBoxClick?: (index: number) => void;
  highlightedDialogueImages?: Map<number, string[]>; // Map of dialogue index to array of highlighted image data URLs
  translateFrom?: string;
  translateTo?: string | null;
}

export function BookPage({ page, onSoundButtonClick, characters = [], className = "", currentPlayingIndex = -1, currentWordIndex = -1, narrationMode, onDialogueBoxClick, highlightedDialogueImages, translateFrom, translateTo }: BookPageProps) {
  const [wordListOpen, setWordListOpen] = useState(false);
  const [wordListPosition, setWordListPosition] = useState({ x: 0, y: 0 });
  const [wordListWords, setWordListWords] = useState<WordWithTranslation[]>([]);
  const [dictionaryWord, setDictionaryWord] = useState<string>("");
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [gridSize, setGridSize] = useState(25); // Match editor GRID_SIZE_PX
  const pageRef = useRef<HTMLDivElement>(null);
  const currentRequestTokenRef = useRef<string | null>(null);

  // Calculate grid size to match editor - FIXED to 28 columns × 24 rows
  useEffect(() => {
    if (!pageRef.current) return;
    
    const calculateGridSize = () => {
      if (!pageRef.current) return;
      
      const rect = pageRef.current.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      
      // FIXED grid dimensions to match editor: 28 columns × 24 rows
      const FIXED_COLS = 28;
      const FIXED_ROWS = 24;
      
      // Use the smaller of width-based and height-based calculations
      // to ensure the grid fits within the visible container
      const widthBasedSize = width / FIXED_COLS;
      const heightBasedSize = height / FIXED_ROWS;
      const finalSize = Math.min(widthBasedSize, heightBasedSize);
      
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

  const handleDictionaryClick = async (e: React.MouseEvent, text: string | undefined) => {
    e.stopPropagation(); // Prevent dialogue box click
    if (!text) return;
    
    // Extract words immediately and show the dropdown
    const extractedWords = extractWords(text, 4);
    const initialWords = extractedWords.map(word => ({ english: word }));
    
    // Generate a unique token for this request to prevent race conditions
    const requestToken = `${Date.now()}-${Math.random()}`;
    currentRequestTokenRef.current = requestToken;
    
    // Show the word list immediately
    setWordListWords(initialWords);
    setWordListPosition({ x: e.clientX, y: e.clientY });
    setWordListOpen(true);
    
    // Fetch translations in the background if both languages are set
    if (translateFrom && translateTo) {
      // Translate words in parallel and update as they complete
      extractedWords.forEach(async (word, index) => {
        try {
          const response = await fetch('/api/translate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              text: word,
              sourceLanguage: translateFrom,
              targetLanguage: translateTo,
            }),
          });
          
          if (response.ok) {
            const data = await response.json();
            // Only update if this request is still current (prevents race conditions)
            if (currentRequestTokenRef.current === requestToken) {
              setWordListWords(prev => {
                // Double-check the word still matches at this index
                if (prev[index]?.english === word) {
                  const updated = [...prev];
                  updated[index] = { english: word, translated: data.translatedText };
                  return updated;
                }
                return prev;
              });
            }
          }
        } catch (error) {
          console.error(`Failed to translate word: ${word}`, error);
        }
      });
    }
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

  // Prioritize new dialogue box images over legacy audioSegments
  // Only use legacy audioSegments if there are no dialogue box images
  // Apply proper sequential numbering to dialogue boxes
  const numberedImages = page.images ? assignDialogueBoxNumbers(page.images) : [];
  const dialogueBoxImages = numberedImages.filter(img => img.isDialogueBox);
  
  console.log(`[BookPage Raw Images] Page ${page.pageNumber}:`);
  dialogueBoxImages.forEach((img, i) => {
    console.log(`  [${i}] dialogueId=${img.dialogueId}, layerType=${img.layerType}, order=${img.order}, dialogueBoxOrderNumber=${img.dialogueBoxOrderNumber}, text="${img.dialogueText}"`);
  });
  
  // Group layered dialogue boxes by dialogueId
  const groupedDialogueBoxes: Array<{
    dialogueId?: string;
    layerType?: "box" | "text" | "legacy";
    order: number;
    x?: number;
    y?: number;
    text?: string;
    characterId?: string | null;
    useNarration?: boolean;
    voiceFileUrl?: string | null;
    boxUrl?: string; // URL for the box layer
    textUrl?: string; // URL for the text layer
    url?: string; // URL for legacy single-image dialogue boxes
    width?: number;
    height?: number;
    fontFamily?: string;
    fontSize?: number;
    hideOrderNumber?: boolean;
    dialogueBoxOrderNumber?: number;
    isLegacy: boolean;
  }> = [];
  
  // Group images by dialogueId (for layered dialogue boxes)
  const dialogueGroups = new Map<string, typeof dialogueBoxImages>();
  const singleImages: typeof dialogueBoxImages = [];
  
  dialogueBoxImages.forEach(img => {
    if (img.dialogueId && (img.layerType === "box" || img.layerType === "text")) {
      // Layered dialogue box with dialogueId - group by dialogueId
      if (!dialogueGroups.has(img.dialogueId)) {
        dialogueGroups.set(img.dialogueId, []);
      }
      dialogueGroups.get(img.dialogueId)!.push(img);
    } else {
      // Could be legacy or layered without dialogueId
      singleImages.push(img);
    }
  });
  
  // Process single images - look for box+text pairs without dialogueId
  const processedIndices = new Set<number>();
  
  singleImages.forEach((img, index) => {
    if (processedIndices.has(index)) return;
    
    // Check if this is a box or text layer without dialogueId
    if (img.layerType === "box" || img.layerType === "text") {
      // Look for a matching pair (box + text) at the same position with same dialogueBoxOrderNumber
      const matchIndex = singleImages.findIndex((other, otherIndex) => {
        if (otherIndex === index || processedIndices.has(otherIndex)) return false;
        
        // Check if it's the opposite layer type at the same position
        const isOppositeLayer = (img.layerType === "box" && other.layerType === "text") ||
                                (img.layerType === "text" && other.layerType === "box");
        
        return isOppositeLayer &&
               Math.abs((other.x || 0) - (img.x || 0)) < 0.1 &&
               Math.abs((other.y || 0) - (img.y || 0)) < 0.1 &&
               other.dialogueBoxOrderNumber === img.dialogueBoxOrderNumber;
      });
      
      if (matchIndex !== -1) {
        // Found a matching pair - only add one entry
        processedIndices.add(index);
        processedIndices.add(matchIndex);
        
        const boxLayer = img.layerType === "box" ? img : singleImages[matchIndex];
        const textLayer = img.layerType === "text" ? img : singleImages[matchIndex];
        const dialogueText = textLayer?.dialogueText || boxLayer?.dialogueText || img.dialogueText;
        
        groupedDialogueBoxes.push({
          order: img.order,
          x: img.x,
          y: img.y,
          text: dialogueText,
          characterId: img.characterId || singleImages[matchIndex].characterId,
          useNarration: img.useNarration || singleImages[matchIndex].useNarration,
          voiceFileUrl: img.voiceFileUrl || singleImages[matchIndex].voiceFileUrl,
          boxUrl: boxLayer.url,
          textUrl: textLayer.url,
          width: img.width,
          height: img.height,
          fontFamily: img.fontFamily,
          fontSize: img.fontSize,
          hideOrderNumber: img.hideOrderNumber,
          dialogueBoxOrderNumber: img.dialogueBoxOrderNumber,
          isLegacy: false,
          layerType: "box",
        });
        return;
      }
    }
    
    // No matching pair found or not a layered type - add as single image
    processedIndices.add(index);
    groupedDialogueBoxes.push({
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
      hideOrderNumber: img.hideOrderNumber,
      dialogueBoxOrderNumber: img.dialogueBoxOrderNumber,
      isLegacy: false,
      layerType: img.layerType || "legacy",
    });
  });
  
  // Convert grouped dialogue boxes into single entries
  dialogueGroups.forEach((layers, dialogueId) => {
    const boxLayer = layers.find(l => l.layerType === "box");
    const textLayer = layers.find(l => l.layerType === "text");
    
    if (boxLayer || textLayer) {
      // Use the first layer's properties as the base, but prefer text layer for text content
      const baseLayer = boxLayer || textLayer!;
      // Try to get text from both layers - prefer textLayer if it has text, otherwise use boxLayer
      const dialogueText = textLayer?.dialogueText || boxLayer?.dialogueText || baseLayer.dialogueText;
      
      groupedDialogueBoxes.push({
        dialogueId,
        order: baseLayer.order,
        x: baseLayer.x,
        y: baseLayer.y,
        text: dialogueText,
        characterId: baseLayer.characterId,
        useNarration: baseLayer.useNarration,
        voiceFileUrl: baseLayer.voiceFileUrl,
        boxUrl: boxLayer?.url,
        textUrl: textLayer?.url,
        width: baseLayer.width,
        height: baseLayer.height,
        fontFamily: baseLayer.fontFamily,
        fontSize: baseLayer.fontSize,
        hideOrderNumber: baseLayer.hideOrderNumber,
        dialogueBoxOrderNumber: baseLayer.dialogueBoxOrderNumber,
        isLegacy: false,
        layerType: "box", // Mark as layered
      });
    }
  });
  
  const legacySegments = groupedDialogueBoxes.length === 0 ? (page.audioSegments || []).map(seg => ({
    ...seg,
    isLegacy: true,
    layerType: "legacy" as const,
  })) : [];
  
  // Combine and sort by dialogueBoxOrderNumber for consistent indexing with translation
  const allDialogueBoxes = [...legacySegments, ...groupedDialogueBoxes].sort((a, b) => {
    const orderA = a.dialogueBoxOrderNumber !== undefined ? a.dialogueBoxOrderNumber : a.order || 0;
    const orderB = b.dialogueBoxOrderNumber !== undefined ? b.dialogueBoxOrderNumber : b.order || 0;
    return orderA - orderB;
  });
  
  console.log(`[BookPage Render] Page ${page.pageNumber} dialogue boxes:`);
  allDialogueBoxes.forEach((d, i) => {
    console.log(`  [${i}] order=${d.order}, dialogueBoxOrderNumber=${d.dialogueBoxOrderNumber}, text="${d.text}"`);
  });

  return (
    <div 
      ref={pageRef}
      className={`relative w-full max-w-full max-h-full mx-auto rounded-lg overflow-hidden shadow-lg bg-card ${className}`}
      style={{ aspectRatio: '4/3.45', maxWidth: '700px', maxHeight: '600px' }}
    >
      {/* Subtle Paper Texture Overlay */}
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuOSIgbnVtT2N0YXZlcz0iNCIgLz48L2ZpbHRlcj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWx0ZXI9InVybCgjbm9pc2UpIiBvcGFjaXR5PSIwLjA1IiAvPjwvc3ZnPg==')] opacity-50 pointer-events-none" />
      
      {/* Positioned Images (non-dialogue) - using same coordinate system as editor */}
      {numberedImages.filter(img => !img.isDialogueBox).map((img, index) => (
        <div
          key={`img-${index}`}
          className="absolute pointer-events-none"
          style={{
            left: `${img.x}%`,
            top: `${img.y}%`,
            transform: `scale(${img.scale || 1}) rotate(${img.rotate || 0}deg)`,
            transformOrigin: 'top left',
            zIndex: 10 + index,
          }}
          data-testid={`positioned-image-${page.pageNumber}-${index}`}
        >
          <img
            src={img.url}
            alt={`Image ${index + 1}`}
            className="block rounded"
            style={
              img.isTextField || img.isShape
                ? { width: `${img.width}px`, height: `${img.height}px` }
                : { maxHeight: `${gridSize * 12}px`, maxWidth: `${gridSize * 12}px` }
            }
          />
        </div>
      ))}

      {/* Unified Dialogue Boxes - both legacy and new with global indexing */}
      {allDialogueBoxes.map((dialogue, idx) => {
        if (dialogue.x == null || dialogue.y == null) return null;
        
        const isCurrentlyPlaying = idx === currentPlayingIndex;
        const isClickToPlay = false; // Click-to-play disabled
        
        // Render layered dialogue box (box + text layers)
        if (!dialogue.isLegacy && 'boxUrl' in dialogue && 'textUrl' in dialogue && dialogue.boxUrl && dialogue.textUrl) {
          // Get highlighted images for this dialogue box
          const highlightedImages = highlightedDialogueImages?.get(idx);
          
          // Determine which text layer image to display
          let textImageUrl = dialogue.textUrl;
          if (isCurrentlyPlaying && currentWordIndex >= 0 && highlightedImages && highlightedImages[currentWordIndex]) {
            // Show highlighted word during playback
            textImageUrl = highlightedImages[currentWordIndex];
          } else if (highlightedImages && highlightedImages.length > 0) {
            // Show first highlighted image (translated or original) when not playing
            textImageUrl = highlightedImages[0];
          }
          
          return (
            <div
              key={`dialogue-${idx}`}
              onClick={() => isClickToPlay && onDialogueBoxClick?.(idx)}
              className={`absolute ${isClickToPlay ? 'cursor-pointer hover-elevate active-elevate-2' : ''}`}
              style={{
                left: `${dialogue.x}%`,
                top: `${dialogue.y}%`,
                zIndex: 100 + (dialogue.order || idx),
                display: 'inline-block',
              }}
              data-testid={`dialogue-box-${page.pageNumber}-${idx}`}
            >
              <div className="relative inline-block">
                {/* Box layer - background and border */}
                <img
                  src={dialogue.boxUrl}
                  alt={`Dialogue box ${idx + 1}`}
                  className={`block rounded ${isCurrentlyPlaying ? 'ring-4 ring-green-400' : ''}`}
                  style={{
                    width: dialogue.width ? `${dialogue.width}px` : 'auto',
                    height: dialogue.height ? `${dialogue.height}px` : 'auto',
                    filter: isCurrentlyPlaying ? 'brightness(1.1)' : 'none'
                  }}
                />
                
                {/* Text layer - rendered on top of box layer */}
                <img
                  src={textImageUrl}
                  alt={`Dialogue text ${idx + 1}`}
                  className="block rounded absolute top-0 left-0 crisp-text"
                  style={{
                    width: dialogue.width ? `${dialogue.width}px` : 'auto',
                    height: dialogue.height ? `${dialogue.height}px` : 'auto',
                  }}
                />
                
                {/* DEBUG: Show full-resolution image when translated */}
                {translateFrom && translateTo && highlightedImages && highlightedImages.length > 0 && (
                  <div className="absolute top-full left-0 mt-2 bg-white border-2 border-red-500 p-2 z-[1000]">
                    <div className="text-xs font-bold mb-1 text-red-600">DEBUG: Full Resolution</div>
                    <img
                      src={textImageUrl}
                      alt="Debug full res"
                      className="block"
                      style={{
                        imageRendering: 'auto',
                      }}
                    />
                  </div>
                )}
                
                {/* Order Number Badge - Fixed Size Overlay */}
                {!dialogue.hideOrderNumber && (
                  <div 
                    className={`absolute top-1 right-1 rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold ${
                      isCurrentlyPlaying 
                        ? 'bg-green-500 text-white' 
                        : 'bg-primary text-primary-foreground'
                    }`}
                    data-testid={`dialogue-number-${page.pageNumber}-${idx}`}
                  >
                    {(dialogue.dialogueBoxOrderNumber !== undefined ? dialogue.dialogueBoxOrderNumber : idx) + 1}
                  </div>
                )}
                
                {/* Dictionary Button */}
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={(e) => handleDictionaryClick(e, dialogue.text)}
                  className="absolute rounded-full w-7 h-7 shadow-lg z-10"
                  style={{
                    bottom: '0.25rem',
                    right: '0.25rem',
                  }}
                  data-testid={`button-dictionary-${page.pageNumber}-${idx}`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          );
        }
        
        // Render single-image dialogue box (legacy layerType="legacy" or old format without layerType)
        if (!dialogue.isLegacy && 'url' in dialogue && dialogue.url) {
          // Determine which image to display: highlighted version, default highlighted, or original
          let imageUrl = dialogue.url;
          
          const highlightedImages = highlightedDialogueImages?.get(idx);
          
          if (isCurrentlyPlaying && currentWordIndex >= 0 && highlightedImages && highlightedImages[currentWordIndex]) {
            // Show highlighted word during playback
            imageUrl = highlightedImages[currentWordIndex];
          } else if (highlightedImages && highlightedImages.length > 0) {
            // Show first highlighted image (translated or original) when not playing
            imageUrl = highlightedImages[0];
          }
          
          return (
            <div
              key={`dialogue-${idx}`}
              onClick={() => isClickToPlay && onDialogueBoxClick?.(idx)}
              className={`absolute ${isClickToPlay ? 'cursor-pointer hover-elevate active-elevate-2' : ''}`}
              style={{
                left: `${dialogue.x}%`,
                top: `${dialogue.y}%`,
                zIndex: 100 + (dialogue.order || idx),
                display: 'inline-block',
              }}
              data-testid={`dialogue-box-${page.pageNumber}-${idx}`}
            >
              <div className="relative inline-block">
                <img
                  src={imageUrl}
                  alt={`Dialogue ${idx + 1}`}
                  className={`block rounded ${isCurrentlyPlaying ? 'ring-4 ring-green-400' : ''}`}
                  style={{
                    width: dialogue.width ? `${dialogue.width}px` : 'auto',
                    height: dialogue.height ? `${dialogue.height}px` : 'auto',
                    filter: isCurrentlyPlaying ? 'brightness(1.1)' : 'none'
                  }}
                />
                
                {/* Order Number Badge - Fixed Size Overlay */}
                {!dialogue.hideOrderNumber && (
                  <div 
                    className={`absolute top-1 right-1 rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold ${
                      isCurrentlyPlaying 
                        ? 'bg-green-500 text-white' 
                        : 'bg-primary text-primary-foreground'
                    }`}
                    data-testid={`dialogue-number-${page.pageNumber}-${idx}`}
                  >
                    {(dialogue.dialogueBoxOrderNumber !== undefined ? dialogue.dialogueBoxOrderNumber : idx) + 1}
                  </div>
                )}
                
                {/* Dictionary Button */}
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={(e) => handleDictionaryClick(e, dialogue.text)}
                  className="absolute rounded-full w-7 h-7 shadow-lg z-10"
                  style={{
                    bottom: '0.25rem',
                    right: '0.25rem',
                  }}
                  data-testid={`button-dictionary-${page.pageNumber}-${idx}`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          );
        }
        
        // Render legacy dialogue box
        return (
          <div
            key={`dialogue-${idx}`}
            onClick={() => isClickToPlay && onDialogueBoxClick?.(idx)}
            className={`absolute backdrop-blur-sm rounded-md shadow-lg border-2 p-3 ${
              isCurrentlyPlaying 
                ? 'bg-green-100/95 dark:bg-green-900/95 border-green-500 ring-2 ring-green-400' 
                : 'bg-white/90 dark:bg-gray-800/90 border-primary/50'
            } ${isClickToPlay ? 'cursor-pointer hover-elevate active-elevate-2' : ''}`}
            style={{
              left: `${dialogue.x}%`,
              top: `${dialogue.y}%`,
              width: `${dialogue.width || 200}px`,
              minHeight: `${dialogue.height || 100}px`,
              zIndex: 100 + (dialogue.order || idx),
            }}
            data-testid={`dialogue-box-${page.pageNumber}-${idx}`}
          >
            {!dialogue.hideOrderNumber && (
              <div className={`absolute top-0.5 right-0.5 rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold ${
                  isCurrentlyPlaying 
                    ? 'bg-green-500 text-white' 
                    : 'bg-primary text-primary-foreground'
                }`} data-testid={`dialogue-number-${page.pageNumber}-${idx}`}>
                {idx + 1}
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
        translateFrom={translateFrom}
        translateTo={translateTo}
      />
    </div>
  );
}
