import type { Character } from "@shared/schema";

export interface DialogueBoxConfig {
  text: string;
  characterId: string | null;
  characterName?: string;
  useNarration: boolean;
  borderColor: string;
  backgroundColor: string;
  fontFamily: string;
  fontColor: string;
  fontSize: number;
  width: number;
  height: number;
  orderNumber?: number;
  hideOrderNumber: boolean;
  highlightWordIndex?: number; // For word-by-word highlighting
}

export interface DialogueBoxSurfaceConfig {
  borderColor: string;
  backgroundColor: string;
  width: number;
  height: number;
  orderNumber?: number;
  hideOrderNumber: boolean;
  useNarration: boolean;
  characterName?: string;
}

export interface DialogueTextSurfaceConfig {
  text: string;
  fontFamily: string;
  fontColor: string;
  fontSize: number;
  width: number;
  height: number;
  padding: number;
  highlightWordIndex?: number;
  characterName?: string;
  useNarration: boolean;
}

/**
 * Generate multiple highlighted versions of TEXT LAYER ONLY for layered dialogue boxes
 * Each image has a different word highlighted for word-by-word narration
 * Returns array of data URLs for text layer images (transparent background)
 */
export async function generateHighlightedTextLayers(
  config: DialogueTextSurfaceConfig
): Promise<string[]> {
  const plainText = config.text.replace(/<[^>]*>/g, '');
  const words = plainText.trim().split(/\s+/).filter(w => w.length > 0);
  
  const highlightedImages: string[] = [];
  
  // Only generate word-by-word highlighting if narration is available
  if (config.useNarration) {
    // First image: plain text with no highlighting
    const plainConfig = { ...config, highlightWordIndex: -1 };
    const plainBlob = await renderDialogueTextSurface(plainConfig);
    const plainDataUrl = await blobToDataURL(plainBlob);
    highlightedImages.push(plainDataUrl);
    
    // Subsequent images: each word highlighted in sequence
    for (let i = 0; i < words.length; i++) {
      const configWithHighlight = { ...config, highlightWordIndex: i };
      const blob = await renderDialogueTextSurface(configWithHighlight);
      const dataUrl = await blobToDataURL(blob);
      highlightedImages.push(dataUrl);
    }
  } else {
    // No narration available: just generate plain text image
    const plainConfig = { ...config, highlightWordIndex: -1 };
    const plainBlob = await renderDialogueTextSurface(plainConfig);
    const plainDataUrl = await blobToDataURL(plainBlob);
    highlightedImages.push(plainDataUrl);
  }
  
  return highlightedImages;
}

/**
 * Calculate the optimal height for a dialogue box based on text content
 * @param config Dialogue box configuration
 * @returns number - The calculated height with 7px padding below text
 */
export function calculateDialogueBoxHeight(config: DialogueBoxConfig): number {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  if (!ctx) {
    return config.height; // fallback to provided height
  }

  ctx.font = `${config.fontSize}px ${config.fontFamily}`;
  
  // Remove HTML tags
  const plainText = config.text.replace(/<[^>]*>/g, '');
  
  // Word wrap to get line count
  const words = plainText.split(' ');
  const lines: string[] = [];
  let currentLine = '';
  const leftPadding = 8;
  // Add extra right padding if badge is visible (badge is 20px wide + 4px from edge = 24px)
  const rightPadding = (!config.hideOrderNumber && config.orderNumber !== undefined) ? 28 : 8;
  const maxWidth = config.width - leftPadding - rightPadding; // Even padding on both sides
  
  words.forEach(word => {
    // Check if the word itself is too long to fit on one line
    const wordWidth = ctx.measureText(word).width;
    
    if (wordWidth > maxWidth) {
      // Word is too long, need to break it up by characters
      if (currentLine) {
        lines.push(currentLine);
        currentLine = '';
      }
      
      // Break the long word character by character
      let charLine = '';
      for (let i = 0; i < word.length; i++) {
        const testChar = charLine + word[i];
        const charMetrics = ctx.measureText(testChar);
        
        if (charMetrics.width > maxWidth && charLine) {
          lines.push(charLine);
          charLine = word[i];
        } else {
          charLine = testChar;
        }
      }
      
      if (charLine) {
        currentLine = charLine;
      }
    } else {
      // Normal word wrapping
      const testLine = currentLine + (currentLine ? ' ' : '') + word;
      const metrics = ctx.measureText(testLine);
      
      if (metrics.width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
  });
  if (currentLine) {
    lines.push(currentLine);
  }

  // Calculate total height needed
  let textY = 12; // Initial padding
  if (config.useNarration && config.characterName) {
    textY += 20; // Space for character name
  }
  
  const lineHeight = config.fontSize * 1.4;
  const textHeight = lines.length * lineHeight;
  const totalHeight = textY + textHeight + 7; // 7px padding below text
  
  return Math.max(totalHeight, 60); // Minimum height of 60px
}

/**
 * Renders a dialogue box as an image using HTML5 canvas
 * @param config Dialogue box configuration
 * @returns Promise<Blob> - The rendered dialogue box as an image blob
 */
export async function renderDialogueBoxAsImage(
  config: DialogueBoxConfig
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const SCALE_FACTOR = 3;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error('Failed to get canvas context'));
      return;
    }

    // Set canvas dimensions with scale factor for high resolution
    canvas.width = config.width * SCALE_FACTOR;
    canvas.height = config.height * SCALE_FACTOR;

    // Enable text rendering options
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    
    // Scale the context
    ctx.scale(SCALE_FACTOR, SCALE_FACTOR);

    // Draw background color (unless transparent)
    if (config.backgroundColor !== 'transparent' && config.backgroundColor !== 'none') {
      ctx.fillStyle = config.backgroundColor;
      ctx.fillRect(
        0,
        0,
        config.width,
        config.height
      );
    }

    // Draw border (unless set to 'none')
    if (config.borderColor !== 'none') {
      ctx.strokeStyle = config.borderColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(
        0,
        0,
        config.width,
        config.height
      );
    }

    // Badge is now rendered separately as HTML overlay in editors
    // Skip rendering badge on canvas to avoid duplication

    // Define padding constants first
    const leftPadding = 8;
    // Add extra right padding if badge is visible (badge is 20px wide + 4px from edge = 24px)
    const rightPadding = (!config.hideOrderNumber && config.orderNumber !== undefined) ? 28 : 8;
    
    // Draw character name if narration is enabled
    let textY = 12;
    if (config.useNarration && config.characterName) {
      ctx.fillStyle = '#2563eb'; // primary color
      ctx.font = '600 12px Arial';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        config.characterName,
        leftPadding,
        textY
      );
      textY += 20;
    }

    // Remove HTML tags for canvas rendering
    const plainText = config.text.replace(/<[^>]*>/g, '');
    
    // Check if text is empty or whitespace only - show placeholder
    const isEmpty = !plainText || plainText.trim().length === 0;
    const displayText = isEmpty ? "Click to edit text..." : plainText;
    const isPlaceholder = isEmpty;
    
    // Set font BEFORE measuring text for word wrapping
    const fontFamilyWithFallback = config.fontFamily === 'Arial' ? 'Arial, sans-serif' : `${config.fontFamily}, sans-serif`;
    ctx.font = `${config.fontSize}px ${fontFamilyWithFallback}`;
    
    // Add letter spacing for better readability (same as text layer rendering)
    if ('letterSpacing' in ctx) {
      (ctx as any).letterSpacing = `${0.5 * SCALE_FACTOR}px`;
    }
    
    // Word wrap text with proper line break support and spacing
    const lineHeight = config.fontSize * 1.4;
    const maxWidth = config.width - leftPadding - rightPadding; // Even padding on both sides
    const maxHeight = config.height - textY - 5; // 5px bottom padding
    
    // Build word positions array for highlighting support
    interface WordPosition {
      word: string;
      lineIndex: number;
      wordIndexInLine: number;
    }
    
    const wordPositions: WordPosition[] = [];
    const lines: string[] = [];
    
    // Split by line breaks first to respect explicit breaks
    const paragraphs = displayText.split(/\n/);
    
    paragraphs.forEach((paragraph, pIdx) => {
      const words = paragraph.trim().split(/\s+/);
      let currentLine = '';
      let wordsInCurrentLine: string[] = [];
      
      words.forEach(word => {
        // Check if the word itself is too long to fit on one line
        const wordWidth = ctx.measureText(word).width;
        
        if (wordWidth > maxWidth) {
          // Word is too long, need to break it up by characters
          // First, finish current line if there's content
          if (currentLine) {
            lines.push(currentLine);
            wordsInCurrentLine.forEach((w, widx) => {
              wordPositions.push({
                word: w,
                lineIndex: lines.length - 1,
                wordIndexInLine: widx
              });
            });
            currentLine = '';
            wordsInCurrentLine = [];
          }
          
          // Break the long word character by character
          let charLine = '';
          for (let i = 0; i < word.length; i++) {
            const testChar = charLine + word[i];
            const charMetrics = ctx.measureText(testChar);
            
            if (charMetrics.width > maxWidth && charLine) {
              lines.push(charLine);
              charLine = word[i];
            } else {
              charLine = testChar;
            }
          }
          
          // Start new line with remaining characters
          if (charLine) {
            currentLine = charLine;
            wordsInCurrentLine = [charLine];
          }
        } else {
          // Normal word wrapping
          const testLine = currentLine + (currentLine ? ' ' : '') + word;
          const metrics = ctx.measureText(testLine);
          
          if (metrics.width > maxWidth && currentLine) {
            lines.push(currentLine);
            // Store word positions for this line
            wordsInCurrentLine.forEach((w, widx) => {
              wordPositions.push({
                word: w,
                lineIndex: lines.length - 1,
                wordIndexInLine: widx
              });
            });
            currentLine = word;
            wordsInCurrentLine = [word];
          } else {
            currentLine = testLine;
            wordsInCurrentLine.push(word);
          }
        }
      });
      
      if (currentLine) {
        lines.push(currentLine);
        // Store word positions for final line
        wordsInCurrentLine.forEach((w, widx) => {
          wordPositions.push({
            word: w,
            lineIndex: lines.length - 1,
            wordIndexInLine: widx
          });
        });
      }
      
      // Don't add extra line break after last paragraph
      if (pIdx < paragraphs.length - 1 && currentLine) {
        // Empty line to represent paragraph break - only if there's room
        const currentHeight = lines.length * lineHeight;
        if (currentHeight + lineHeight < maxHeight) {
          lines.push('');
        }
      }
    });

    // Draw dialogue text (font already set above for word wrapping)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // Draw each line with word-by-word highlighting support
    lines.forEach((line, lineIndex) => {
      const lineY = textY + (lineIndex * lineHeight);
      // Only draw if the line fits within the bottom margin
      if (lineY + lineHeight <= config.height - 5) {
        // Check if we need to highlight specific words in this line
        if (config.highlightWordIndex !== undefined && config.highlightWordIndex >= 0) {
          // Find which word should be highlighted
          const wordsInLine = line.trim().split(/\s+/);
          let currentX = leftPadding;
          
          wordsInLine.forEach((word, wordIdxInLine) => {
            // Find the global word index for this word
            const globalWordIdx = wordPositions.findIndex(
              wp => wp.lineIndex === lineIndex && wp.wordIndexInLine === wordIdxInLine
            );
            
            const isHighlighted = globalWordIdx === config.highlightWordIndex;
            
            // Set color based on highlight state
            if (isHighlighted) {
              ctx.fillStyle = '#2563eb'; // Blue highlight for current word
              ctx.font = `bold ${config.fontSize}px ${config.fontFamily}`;
            } else {
              ctx.fillStyle = isPlaceholder ? '#9ca3af' : config.fontColor; // Gray for placeholder
              ctx.font = `${config.fontSize}px ${config.fontFamily}`;
            }
            
            ctx.fillText(word, currentX, lineY);
            currentX += ctx.measureText(word).width + ctx.measureText(' ').width;
          });
        } else {
          // No highlighting - draw entire line normally
          ctx.fillStyle = isPlaceholder ? '#9ca3af' : config.fontColor; // Gray for placeholder
          ctx.fillText(line, leftPadding, lineY);
        }
      }
    });

    // Convert canvas to blob
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to create blob from canvas'));
        }
      },
      'image/png',
      1.0
    );
  });
}

/**
 * Generate all highlighted versions of a dialogue box for word-by-word highlighting
 * @param config Dialogue box configuration
 * @returns Promise<string[]> - Array of data URLs for each word highlight state
 */
export async function generateHighlightedDialogueBoxes(
  config: DialogueBoxConfig
): Promise<string[]> {
  const plainText = config.text.replace(/<[^>]*>/g, '');
  const words = plainText.trim().split(/\s+/).filter(w => w.length > 0);
  
  const highlightedImages: string[] = [];
  
  // Only generate word-by-word highlighting if narration is available
  if (config.useNarration) {
    // First image: plain text with no highlighting
    const plainConfig = { ...config, highlightWordIndex: -1 };
    const plainBlob = await renderDialogueBoxAsImage(plainConfig);
    const plainDataUrl = await blobToDataURL(plainBlob);
    highlightedImages.push(plainDataUrl);
    
    // Subsequent images: each word highlighted in sequence
    for (let i = 0; i < words.length; i++) {
      const configWithHighlight = { ...config, highlightWordIndex: i };
      const blob = await renderDialogueBoxAsImage(configWithHighlight);
      const dataUrl = await blobToDataURL(blob);
      highlightedImages.push(dataUrl);
    }
  } else {
    // No narration available: just generate plain text image
    const plainConfig = { ...config, highlightWordIndex: -1 };
    const plainBlob = await renderDialogueBoxAsImage(plainConfig);
    const plainDataUrl = await blobToDataURL(plainBlob);
    highlightedImages.push(plainDataUrl);
  }
  
  return highlightedImages;
}

/**
 * Convert Blob to data URL
 */
function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Renders only the dialogue box surface (background, border, badges, character name)
 * This is the "box" layer in the layered dialogue system
 * @param config Box surface configuration
 * @returns Promise<Blob> - The rendered box surface as an image blob
 */
export async function renderDialogueBoxSurface(
  config: DialogueBoxSurfaceConfig
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const SCALE_FACTOR = 3;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error('Failed to get canvas context'));
      return;
    }

    canvas.width = config.width * SCALE_FACTOR;
    canvas.height = config.height * SCALE_FACTOR;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.scale(SCALE_FACTOR, SCALE_FACTOR);

    // Draw background (unless transparent)
    if (config.backgroundColor !== 'transparent' && config.backgroundColor !== 'none') {
      ctx.fillStyle = config.backgroundColor;
      ctx.fillRect(0, 0, config.width, config.height);
    }

    // Draw border (unless set to 'none')
    if (config.borderColor !== 'none') {
      ctx.strokeStyle = config.borderColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, config.width, config.height);
    }

    // Badge is now rendered separately as HTML overlay in editors
    // Skip rendering badge on canvas to avoid duplication

    // Draw character name if narration is enabled
    if (config.useNarration && config.characterName) {
      const leftPadding = 8;
      ctx.fillStyle = '#2563eb';
      ctx.font = '600 12px Arial';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(config.characterName, leftPadding, 12);
    }

    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to create blob from canvas'));
        }
      },
      'image/png',
      1.0
    );
  });
}

/**
 * Renders only the dialogue text surface with wrapping, padding, and cropping
 * This is the "text" layer in the layered dialogue system
 * Font size remains fixed; text is cropped if it overflows
 * @param config Text surface configuration
 * @returns Promise<Blob> - The rendered text surface as an image blob
 */
export async function renderDialogueTextSurface(
  config: DialogueTextSurfaceConfig
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const SCALE_FACTOR = 6;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error('Failed to get canvas context'));
      return;
    }

    canvas.width = config.width * SCALE_FACTOR;
    canvas.height = config.height * SCALE_FACTOR;

    // Enable smooth rendering for high-quality text
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Transparent background
    ctx.clearRect(0, 0, config.width * SCALE_FACTOR, config.height * SCALE_FACTOR);

    // Calculate text area accounting for character name if present
    let textStartY = config.padding * SCALE_FACTOR;
    if (config.useNarration && config.characterName) {
      textStartY += 20 * SCALE_FACTOR; // Space for character name rendered in box layer
    }

    // Remove HTML tags
    const plainText = config.text.replace(/<[^>]*>/g, '');
    const isEmpty = !plainText || plainText.trim().length === 0;
    const displayText = isEmpty ? "Click to edit text..." : plainText;
    const isPlaceholder = isEmpty;

    // Set font with better rendering quality - use standard web-safe fonts for better rendering
    const fontFamily = config.fontFamily === 'Arial' ? 'Arial, sans-serif' : `${config.fontFamily}, sans-serif`;
    ctx.font = `${config.fontSize * SCALE_FACTOR}px ${fontFamily}`;
    
    // Add letter spacing for better readability when scaled down
    if ('letterSpacing' in ctx) {
      (ctx as any).letterSpacing = `${0.5 * SCALE_FACTOR}px`;
    }
    
    // Set text rendering for better quality
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // Word wrap with padding (scaled)
    const lineHeight = (config.fontSize * 1.4) * SCALE_FACTOR;
    const maxWidth = (config.width - (config.padding * 2)) * SCALE_FACTOR;
    const maxHeight = (config.height * SCALE_FACTOR) - textStartY - (config.padding * SCALE_FACTOR);

    interface WordPosition {
      word: string;
      lineIndex: number;
      wordIndexInLine: number;
    }

    const wordPositions: WordPosition[] = [];
    const lines: string[] = [];

    const paragraphs = displayText.split(/\n/);
    
    paragraphs.forEach((paragraph, pIdx) => {
      const words = paragraph.trim().split(/\s+/);
      let currentLine = '';
      let wordsInCurrentLine: string[] = [];
      
      words.forEach(word => {
        const wordWidth = ctx.measureText(word).width;
        
        if (wordWidth > maxWidth) {
          if (currentLine) {
            lines.push(currentLine);
            wordsInCurrentLine.forEach((w, widx) => {
              wordPositions.push({
                word: w,
                lineIndex: lines.length - 1,
                wordIndexInLine: widx
              });
            });
            currentLine = '';
            wordsInCurrentLine = [];
          }
          
          let charLine = '';
          for (let i = 0; i < word.length; i++) {
            const testChar = charLine + word[i];
            const charMetrics = ctx.measureText(testChar);
            
            if (charMetrics.width > maxWidth && charLine) {
              lines.push(charLine);
              charLine = word[i];
            } else {
              charLine = testChar;
            }
          }
          
          if (charLine) {
            currentLine = charLine;
            wordsInCurrentLine = [charLine];
          }
        } else {
          const testLine = currentLine + (currentLine ? ' ' : '') + word;
          const metrics = ctx.measureText(testLine);
          
          if (metrics.width > maxWidth && currentLine) {
            lines.push(currentLine);
            wordsInCurrentLine.forEach((w, widx) => {
              wordPositions.push({
                word: w,
                lineIndex: lines.length - 1,
                wordIndexInLine: widx
              });
            });
            currentLine = word;
            wordsInCurrentLine = [word];
          } else {
            currentLine = testLine;
            wordsInCurrentLine.push(word);
          }
        }
      });
      
      if (currentLine) {
        lines.push(currentLine);
        wordsInCurrentLine.forEach((w, widx) => {
          wordPositions.push({
            word: w,
            lineIndex: lines.length - 1,
            wordIndexInLine: widx
          });
        });
      }
      
      if (pIdx < paragraphs.length - 1 && currentLine) {
        const currentHeight = lines.length * lineHeight;
        if (currentHeight + lineHeight < maxHeight) {
          lines.push('');
        }
      }
    });

    // Clip to prevent overflow (CROP TEXT IF IT DOESN'T FIT)
    ctx.save();
    ctx.beginPath();
    ctx.rect(config.padding * SCALE_FACTOR, textStartY, maxWidth, maxHeight);
    ctx.clip();

    // Draw text
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    lines.forEach((line, lineIndex) => {
      const lineY = textStartY + (lineIndex * lineHeight);
      
      // Only draw lines that fit within the clipping region
      if (lineY + lineHeight <= textStartY + maxHeight) {
        if (config.highlightWordIndex !== undefined && config.highlightWordIndex >= 0) {
          const wordsInLine = line.trim().split(/\s+/);
          let currentX = config.padding * SCALE_FACTOR;
          
          wordsInLine.forEach((word, wordIdxInLine) => {
            const globalWordIdx = wordPositions.findIndex(
              wp => wp.lineIndex === lineIndex && wp.wordIndexInLine === wordIdxInLine
            );
            
            const isHighlighted = globalWordIdx === config.highlightWordIndex;
            
            if (isHighlighted) {
              ctx.fillStyle = '#2563eb';
              ctx.font = `bold ${config.fontSize * SCALE_FACTOR}px ${fontFamily}`;
            } else {
              ctx.fillStyle = isPlaceholder ? '#9ca3af' : config.fontColor;
              ctx.font = `${config.fontSize * SCALE_FACTOR}px ${fontFamily}`;
            }
            
            ctx.fillText(word, currentX, lineY);
            currentX += ctx.measureText(word).width + ctx.measureText(' ').width;
          });
        } else {
          ctx.fillStyle = isPlaceholder ? '#9ca3af' : config.fontColor;
          ctx.fillText(line, config.padding * SCALE_FACTOR, lineY);
        }
      }
    });

    ctx.restore();

    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to create blob from canvas'));
        }
      },
      'image/png',
      1.0
    );
  });
}
