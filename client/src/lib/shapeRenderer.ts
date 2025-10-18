export interface ShapeConfig {
  shapeType: 'rectangle' | 'square' | 'circle' | 'oval';
  width: number;
  height: number;
  color: string;
}

export async function renderShapeAsImage(config: ShapeConfig): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const SCALE_FACTOR = 3;
    const canvas = document.createElement('canvas');
    canvas.width = config.width * SCALE_FACTOR;
    canvas.height = config.height * SCALE_FACTOR;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      reject(new Error('Failed to get canvas context'));
      return;
    }
    
    ctx.scale(SCALE_FACTOR, SCALE_FACTOR);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    
    // Calculate stroke color (darker version of fill color)
    const darkerStroke = config.color.replace('#', '');
    const r = Math.max(0, parseInt(darkerStroke.substring(0, 2), 16) - 40);
    const g = Math.max(0, parseInt(darkerStroke.substring(2, 4), 16) - 40);
    const b = Math.max(0, parseInt(darkerStroke.substring(4, 6), 16) - 40);
    const strokeColor = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    
    ctx.fillStyle = config.color;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    
    if (config.shapeType === 'rectangle' || config.shapeType === 'square') {
      ctx.fillRect(0, 0, config.width, config.height);
      ctx.strokeRect(0, 0, config.width, config.height);
    } else {
      ctx.beginPath();
      const radiusX = config.width / 2;
      const radiusY = config.height / 2;
      ctx.ellipse(radiusX, radiusY, radiusX - 2, radiusY - 2, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    }
    
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to create blob from canvas'));
      }
    }, 'image/png');
  });
}
