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

    // Set canvas dimensions with some padding for border and shadow
    const padding = 20;
    canvas.width = config.width + padding * 2;
    canvas.height = config.height + padding * 2;

    // Enable text rendering options
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Draw backdrop blur effect (simulate with semi-transparent background)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillRect(
      padding,
      padding,
      config.width,
      config.height
    );

    // Draw border
    ctx.strokeStyle = config.borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(
      padding,
      padding,
      config.width,
      config.height
    );

    // Draw order number badge if not hidden
    if (!config.hideOrderNumber && config.orderNumber !== undefined) {
      const badgeSize = 16;
      const badgeX = padding + config.width - badgeSize - 2;
      const badgeY = padding + 2;
      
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
    let textY = padding + 12;
    if (config.useNarration && config.characterName) {
      ctx.fillStyle = '#2563eb'; // primary color
      ctx.font = '600 12px Arial';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        config.characterName,
        padding + 12,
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
    
    // Word wrap text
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

    // Draw each line
    const lineHeight = config.fontSize * 1.4;
    lines.forEach((line, index) => {
      ctx.fillText(
        line,
        padding + 12,
        textY + (index * lineHeight)
      );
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
