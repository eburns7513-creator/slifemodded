import { Page, SoundButton, Character } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Volume2 } from "lucide-react";
import { NarrationMode } from "./BookSidebar";
import { useState, useEffect, useRef } from "react";
import { DictionaryLookup, ClickableTextPopover } from "./DictionaryLookup";
import { assignDialogueBoxNumbers } from "@/lib/dialogueBoxNumbering";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";

interface BookPageProps {
  page: Page;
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
  translatedTextMap?: Map<string, string>;
  dyslexicFont?: boolean;
}

export function BookPage({ page, onSoundButtonClick, characters = [], className = "", currentPlayingIndex = -1, currentWordIndex = -1, narrationMode, onDialogueBoxClick, highlightedDialogueImages, translateFrom, translateTo, translatedTextMap, children, dyslexicFont = false }: BookPageProps & { children?: React.ReactNode }) {
  const [dictionaryWord, setDictionaryWord] = useState<string>("");
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [clickableTextOpen, setClickableTextOpen] = useState(false);
  const [clickableTextPosition, setClickableTextPosition] = useState({ x: 0, y: 0 });
  const [clickableText, setClickableText] = useState<string>("");
  const [clickableTextDialogueKey, setClickableTextDialogueKey] = useState<string>("");
  const [gridSize, setGridSize] = useState(25); // Match editor GRID_SIZE_PX
  const [loadedImageIndices, setLoadedImageIndices] = useState<Record<number, boolean>>({});
  const [fontUpdating, setFontUpdating] = useState(false);
  const [testImage, setTestImage] = useState<string | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);

  // Generate a test image on each page for debugging
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(0, 0, 800, 200);
      ctx.font = dyslexicFont ? 'bold 48px font-dyslexic' : 'bold 48px Arial';
      ctx.fillStyle = 'black';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.letterSpacing = '1.5px';
      ctx.fillText(`DEBUG: Font=${dyslexicFont ? 'Dyslexic' : 'Arial'}`, 400, 100);
      setTestImage(canvas.toDataURL());
    }
  }, [dyslexicFont, page.pageNumber]);

  // Re-generate image-based text boxes when dyslexic font changes
  useEffect(() => {
    if (!page.id) return;

    const updateFontImages = async () => {
      setFontUpdating(true);
      try {
        console.log(`[Dyslexia] Re-rendering text boxes for page ${page.pageNumber}, font: ${dyslexicFont}`);
        await apiRequest("POST", `/api/pages/${page.id}/regenerate-font-images`, { dyslexicFont });
      } catch (error) {
        console.error("Failed to re-render font images:", error);
      } finally {
        setFontUpdating(false);
      }
    };

    updateFontImages();
  }, [dyslexicFont, page.id]);

  // Reset loaded images when page changes or font updates
  useEffect(() => {
    setLoadedImageIndices({});
  }, [page.pageNumber, fontUpdating]);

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

  // Extract word at click position
  const getClickedWord = (e: React.MouseEvent<HTMLDivElement>, text: string | undefined): string | null => {
    if (!text) return null;
    
    const selection = window.getSelection();
    const clickedText = selection?.toString().trim();
    
    // If user selected text, use that
    if (clickedText && clickedText.length > 0) {
      // Extract only alphabetic characters from selection
      const word = clickedText.match(/[a-zA-Z]+/)?.[0];
      return word || null;
    }
    
    // Otherwise, try to detect word at cursor position
    // This is a fallback for when clicking without selecting
    const range = document.caretRangeFromPoint?.(e.clientX, e.clientY);
    if (range?.startContainer.nodeType === Node.TEXT_NODE) {
      const textNode = range.startContainer.textContent || '';
      const offset = range.startOffset;
      
      // Find word boundaries around the click position
      let start = offset;
      let end = offset;
      
      // Go backwards to find start of word
      while (start > 0 && /[a-zA-Z]/.test(textNode[start - 1])) {
        start--;
      }
      
      // Go forwards to find end of word
      while (end < textNode.length && /[a-zA-Z]/.test(textNode[end])) {
        end++;
      }
      
      const word = textNode.substring(start, end);
      return word.length >= 1 ? word : null;
    }
    
    return null;
  };

  // Handle word click in text-based dialogue box (legacy)
  const handleDialogueWordClick = (e: React.MouseEvent<HTMLDivElement>, text: string | undefined) => {
    e.stopPropagation(); // Prevent dialogue box click
    
    const word = getClickedWord(e, text);
    if (word && word.length >= 1) {
      setDictionaryWord(word);
      setDictionaryOpen(true);
    }
  };

  // Handle click on image-based dialogue box - show word list
  const handleImageDialogueClick = (e: React.MouseEvent<HTMLDivElement>, text: string | undefined, dialogueIndex: number) => {
    e.stopPropagation(); // Prevent dialogue box click
    
    // Create dialogue key for this specific dialogue box
    const dialogueKey = `${page.pageNumber}-${dialogueIndex}`;
    
    // Check if we have translated text for this dialogue box
    const translatedText = translatedTextMap?.get(dialogueKey);
    
    // Display translated text if available, otherwise original text
    setClickableText(translatedText || text || "");
    setClickableTextDialogueKey(dialogueKey);
    setClickableTextPosition({ x: e.clientX, y: e.clientY });
    setClickableTextOpen(true);
  };

  const handleClickableTextWordClick = async (word: string) => {
    // Check if this dialogue box has been translated
    const hasTranslation = translatedTextMap?.has(clickableTextDialogueKey);
    
    if (hasTranslation && translateFrom && translateTo) {
      // We're showing translated text, so we need to reverse translate the clicked word back to English
      try {
        const response = await fetch('/api/translate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text: word,
            sourceLanguage: translateTo, // Reverse: from target language
            targetLanguage: translateFrom, // to source language (English)
          }),
        });
        
        if (response.ok) {
          const data = await response.json();
          const englishWord = data.translatedText;
          console.log(`[Dictionary] Reverse translated "${word}" (${translateTo}) -> "${englishWord}" (${translateFrom})`);
          setDictionaryWord(englishWord);
          setDictionaryOpen(true);
        } else {
          // Fallback to original word if translation fails
          setDictionaryWord(word);
          setDictionaryOpen(true);
        }
      } catch (error) {
        console.error("Failed to reverse translate word:", error);
        // Fallback to original word if translation fails
        setDictionaryWord(word);
        setDictionaryOpen(true);
      }
    } else {
      // No translation, use word as-is
      setDictionaryWord(word);
      setDictionaryOpen(true);
    }
  };

  // Render text with word-by-word highlighting
  const renderHighlightedText = (text: string | undefined, isCurrentlyPlaying: boolean) => {
    if (!text) return null;
    
    // Strip HTML tags
    const plainText = text.replace(/<[^>]*>/g, '');
    const words = plainText.trim().split(/\s+/);
    
    if (!isCurrentlyPlaying || currentWordIndex === -1) {
      return <span className={cn(dyslexicFont && "font-dyslexic")} dangerouslySetInnerHTML={{ __html: text }} />;
    }
    
    return (
      <span className={cn(dyslexicFont && "font-dyslexic")}>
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
  
  const legacySegments = groupedDialogueBoxes.length === 0 ? (page.audioSegments || []).map((seg: any) => ({
    ...seg,
    isLegacy: true,
    layerType: "legacy" as const,
  })) : [];
  
  // Combine and sort by dialogueBoxOrderNumber for consistent indexing with translation
  const allDialogueBoxes = [...legacySegments, ...groupedDialogueBoxes].sort((a, b) => {
    const orderA = ('dialogueBoxOrderNumber' in a && a.dialogueBoxOrderNumber !== undefined) ? a.dialogueBoxOrderNumber : a.order || 0;
    const orderB = ('dialogueBoxOrderNumber' in b && b.dialogueBoxOrderNumber !== undefined) ? b.dialogueBoxOrderNumber : b.order || 0;
    return orderA - orderB;
  });
  
  console.log(`[BookPage Render] Page ${page.pageNumber} dialogue boxes:`);
  allDialogueBoxes.forEach((d, i) => {
    const orderNum = ('dialogueBoxOrderNumber' in d) ? d.dialogueBoxOrderNumber : undefined;
    console.log(`  [${i}] order=${d.order}, dialogueBoxOrderNumber=${orderNum}, text="${d.text}"`);
  });

  console.log(`[BookPage] Page ${page.pageNumber} backgroundColor: ${page.backgroundColor}, isSectionPage: ${(page as any).isSectionPage}`);

  return (
    <div 
      ref={pageRef}
      className={cn(
        "relative w-full max-w-full max-h-full mx-auto rounded-lg overflow-hidden shadow-lg",
        dyslexicFont && "font-dyslexic",
        className
      )}
      key={`book-page-${page.id}-${dyslexicFont}`}
      style={{ 
        aspectRatio: '4/3.45', 
        maxWidth: '700px', 
        maxHeight: '600px',
        backgroundColor: page.backgroundColor || '#ffffff'
      }}
    >
      {/* Debug Test Image */}
      {testImage && (
        <div 
          className="absolute top-4 left-4 z-50 pointer-events-none shadow-xl border-4 border-red-500 rounded-lg overflow-hidden bg-white"
          style={{ width: '400px', height: '100px' }}
        >
          <img src={testImage} alt="Debug font test" className="w-full h-full object-contain" />
        </div>
      )}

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
            transformOrigin: 'center',
            zIndex: 10 + index,
          }}
          data-testid={`positioned-image-${page.pageNumber}-${index}`}
        >
          <img
            src={img.url}
            alt={`Image ${index + 1}`}
            className="block rounded"
            loading="eager"
            fetchPriority="high"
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
              onClick={(e) => {
                if (isClickToPlay) {
                  onDialogueBoxClick?.(idx);
                } else {
                  handleImageDialogueClick(e, dialogue.text, idx);
                }
              }}
              className={`absolute dictionary-cursor ${isClickToPlay ? 'hover-elevate active-elevate-2' : ''}`}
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
                  loading="eager"
                  fetchPriority="high"
                  onLoad={() => {
                    setLoadedImageIndices(prev => ({ ...prev, [idx]: true }));
                  }}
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
                  loading="eager"
                  fetchPriority="high"
                  style={{
                    width: dialogue.width ? `${dialogue.width}px` : 'auto',
                    height: dialogue.height ? `${dialogue.height}px` : 'auto',
                  }}
                />
                
                {/* Order Number Badge - Only show after image loads */}
                {!dialogue.hideOrderNumber && loadedImageIndices[idx] && (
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
              onClick={(e) => {
                if (isClickToPlay) {
                  onDialogueBoxClick?.(idx);
                } else {
                  handleImageDialogueClick(e, dialogue.text, idx);
                }
              }}
              className={`absolute dictionary-cursor ${isClickToPlay ? 'hover-elevate active-elevate-2' : ''}`}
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
                  loading="eager"
                  fetchPriority="high"
                  onLoad={() => {
                    setLoadedImageIndices(prev => ({ ...prev, [idx]: true }));
                  }}
                  style={{
                    width: dialogue.width ? `${dialogue.width}px` : 'auto',
                    height: dialogue.height ? `${dialogue.height}px` : 'auto',
                    filter: isCurrentlyPlaying ? 'brightness(1.1)' : 'none'
                  }}
                />
                
                {/* Order Number Badge - Only show after image loads */}
                {!dialogue.hideOrderNumber && loadedImageIndices[idx] && (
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
              </div>
            </div>
          );
        }
        
        // Render legacy dialogue box
        return (
          <div
            key={`dialogue-${idx}`}
            onClick={(e) => {
              if (isClickToPlay) {
                onDialogueBoxClick?.(idx);
              } else {
                handleDialogueWordClick(e, dialogue.text);
              }
            }}
            className={cn(
              "absolute backdrop-blur-sm rounded-md shadow-lg border-2 p-3 dictionary-cursor",
              isCurrentlyPlaying 
                ? 'bg-green-100/95 dark:bg-green-900/95 border-green-500 ring-2 ring-green-400' 
                : 'bg-white/90 dark:bg-gray-800/90 border-primary/50',
              isClickToPlay && 'hover-elevate active-elevate-2',
              dyslexicFont && "font-dyslexic"
            )}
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
            {dialogue.useNarration && (
              <div className={`text-xs font-semibold mb-1 ${isCurrentlyPlaying ? 'text-green-700 dark:text-green-300' : 'text-primary'}`} data-testid={`dialogue-character-${page.pageNumber}-${idx}`}>
                {getCharacterName(dialogue.characterId || null)}
              </div>
            )}
            <div 
              className={`text-sm break-words prose prose-sm max-w-none dictionary-clickable-text ${isCurrentlyPlaying ? 'text-green-900 dark:text-green-100' : 'text-foreground'}`}
              data-testid={`dialogue-text-${page.pageNumber}-${idx}`}
            >
              {renderHighlightedText(dialogue.text, isCurrentlyPlaying)}
            </div>
          </div>
        );
      })}

      {/* Sound Buttons - using same coordinate system as editor */}
      {page.soundButtons && page.soundButtons.length > 0 && page.soundButtons.map((soundButton: SoundButton, idx: number) => (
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

      {/* Clickable Text Popover for image-based dialogue boxes */}
      <ClickableTextPopover
        text={clickableText}
        isOpen={clickableTextOpen}
        onClose={() => setClickableTextOpen(false)}
        onWordClick={handleClickableTextWordClick}
        position={clickableTextPosition}
        dyslexicFont={dyslexicFont}
      />

      {/* Dictionary Lookup Modal */}
      <DictionaryLookup
        word={dictionaryWord}
        isOpen={dictionaryOpen}
        onClose={() => setDictionaryOpen(false)}
        translateFrom={translateFrom}
        translateTo={translateTo}
      />

      {children}
    </div>
  );
}
