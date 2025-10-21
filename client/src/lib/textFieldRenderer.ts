export interface TextFieldConfig {
  text: string;
  fontFamily: string;
  fontColor: string;
  fontSize: number;
  width: number;
  height: number;
  backgroundColor?: string;
}

export async function renderTextFieldAsImage(
  config: TextFieldConfig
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

    if (config.backgroundColor) {
      ctx.fillStyle = config.backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.scale(SCALE_FACTOR, SCALE_FACTOR);

    const plainText = config.text.replace(/<[^>]*>/g, '');
    
    // Check if text is empty or whitespace only - show placeholder
    const isEmpty = !plainText || plainText.trim().length === 0;
    const displayText = isEmpty ? "Click to edit text..." : plainText;
    const isPlaceholder = isEmpty;
    
    ctx.font = `${config.fontSize}px ${config.fontFamily}`;
    ctx.fillStyle = isPlaceholder ? '#9ca3af' : config.fontColor; // Gray for placeholder
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    
    const lineHeight = config.fontSize * 1.4;
    const maxWidth = config.width - 8;
    
    const words = displayText.split(/\s+/);
    const lines: string[] = [];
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

    lines.forEach((line, index) => {
      const y = 4 + (index * lineHeight);
      if (y + lineHeight <= config.height) {
        ctx.fillText(line, 4, y);
      }
    });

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

export function calculateTextFieldHeight(text: string, fontSize: number, fontFamily: string, width: number): number {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  if (!ctx) return 100;
  
  ctx.font = `${fontSize}px ${fontFamily}`;
  
  const plainText = text.replace(/<[^>]*>/g, '');
  const words = plainText.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';
  const maxWidth = width - 8;
  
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
  
  const lineHeight = fontSize * 1.4;
  return Math.max(8 + (lines.length * lineHeight), fontSize + 8);
}
