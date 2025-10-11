import type { Character } from "@shared/schema";

export interface DialogueBoxConfig {
  text: string;
  characterId: string | null;
  characterName?: string;
  useNarration: boolean;
  borderColor: string;
  fontFamily: string;
  fontColor: string;
  fontSize: number;
  width: number;
  height: number;
  orderNumber?: number;
  hideOrderNumber: boolean;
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
  const maxWidth = config.width - 24; // padding on both sides
  
  words.forEach(word => {
    const testLine = currentLine + (currentLine ? ' ' : '') + word;
    const metrics = ctx.measureText(testLine);
    
    if (metrics.width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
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
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error('Failed to get canvas context'));
      return;
    }

    // Set canvas dimensions to exact size (no padding)
    const padding = 0;
    canvas.width = config.width;
    canvas.height = config.height;

    // Enable text rendering options
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Draw backdrop blur effect (simulate with semi-transparent background)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillRect(
      0,
      0,
      config.width,
      config.height
    );

    // Draw border
    ctx.strokeStyle = config.borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(
      0,
      0,
      config.width,
      config.height
    );

    // Draw order number badge if not hidden
    if (!config.hideOrderNumber && config.orderNumber !== undefined) {
      const badgeSize = 16;
      const badgeX = config.width - badgeSize - 2;
      const badgeY = 2;
      
      // Badge background
      ctx.fillStyle = '#2563eb'; // primary color
      ctx.beginPath();
      ctx.arc(
        badgeX + badgeSize / 2,
        badgeY + badgeSize / 2,
        badgeSize / 2,
        0,
        Math.PI * 2
      );
      ctx.fill();
      
      // Badge text
      ctx.fillStyle = 'white';
      ctx.font = 'bold 10px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        String(config.orderNumber + 1),
        badgeX + badgeSize / 2,
        badgeY + badgeSize / 2
      );
    }

    // Draw character name if narration is enabled
    let textY = 12;
    if (config.useNarration && config.characterName) {
      ctx.fillStyle = '#2563eb'; // primary color
      ctx.font = '600 12px Arial';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        config.characterName,
        12,
        textY
      );
      textY += 20;
    }

    // Draw dialogue text
    ctx.fillStyle = config.fontColor;
    ctx.font = `${config.fontSize}px ${config.fontFamily}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // Remove HTML tags for canvas rendering
    const plainText = config.text.replace(/<[^>]*>/g, '');
    
    // Word wrap text with proper line break support and spacing
    const lineHeight = config.fontSize * 1.4;
    const maxWidth = config.width - 17; // 12px left + 5px right padding
    const maxHeight = config.height - textY - 5; // 5px bottom padding
    const lines: string[] = [];
    
    // Split by line breaks first to respect explicit breaks
    const paragraphs = plainText.split(/\n/);
    
    paragraphs.forEach((paragraph, pIdx) => {
      const words = paragraph.trim().split(' ');
      let currentLine = '';
      
      words.forEach(word => {
        const testLine = currentLine + (currentLine ? ' ' : '') + word;
        const metrics = ctx.measureText(testLine);
        
        if (metrics.width > maxWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      });
      
      if (currentLine) {
        lines.push(currentLine);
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

    // Draw each line, but only if it fits within the height constraint
    lines.forEach((line, index) => {
      const lineY = textY + (index * lineHeight);
      // Only draw if the line fits within the bottom margin
      if (lineY + lineHeight <= config.height - 5) {
        ctx.fillText(
          line,
          12,
          lineY
        );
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
