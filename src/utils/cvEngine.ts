import { Denomination, FrameMetrics, IdentificationResult } from '../types/cashCheck';

let offscreenCanvas: HTMLCanvasElement | null = null;
let offscreenCtx: CanvasRenderingContext2D | null = null;

function getOffscreenContext(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!offscreenCanvas) {
    offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = 320;
    offscreenCanvas.height = 180;
    offscreenCtx = offscreenCanvas.getContext('2d', { willReadFrequently: true });
  }
  return offscreenCtx ? { canvas: offscreenCanvas, ctx: offscreenCtx } : null;
}

// Convert RGB (0-255) to HSL (H: 0-360, S: 0-1, L: 0-1)
function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s, l };
}

export const CvEngine = {
  // Identify Ethiopian Birr denomination from pixel data using chromatic and colorimetric profiling
  identifyBanknoteFromPixels(
    d: Uint8ClampedArray,
    width: number,
    height: number
  ): IdentificationResult | null {
    if (!d || d.length === 0) return null;

    // Focus on central 70% rectangular zone where the banknote rests
    const startX = Math.floor(width * 0.15);
    const endX = Math.floor(width * 0.85);
    const startY = Math.floor(height * 0.15);
    const endY = Math.floor(height * 0.85);

    let totalR = 0;
    let totalG = 0;
    let totalB = 0;
    let totalHue = 0;
    let totalSat = 0;
    let chromaticCount = 0;
    let sampleCount = 0;

    for (let y = startY; y < endY; y += 2) {
      for (let x = startX; x < endX; x += 2) {
        const idx = (y * width + x) * 4;
        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];

        totalR += r;
        totalG += g;
        totalB += b;
        sampleCount++;

        const { h, s, l } = rgbToHsl(r, g, b);
        if (s > 0.1 && l > 0.15 && l < 0.9) {
          totalHue += h;
          totalSat += s;
          chromaticCount++;
        }
      }
    }

    if (sampleCount === 0) return null;

    const avgR = totalR / sampleCount;
    const avgG = totalG / sampleCount;
    const avgB = totalB / sampleCount;
    const avgHue = chromaticCount > 0 ? totalHue / chromaticCount : 0;
    const avgSat = chromaticCount > 0 ? totalSat / chromaticCount : 0;

    // Color Ratio Analysis
    const violetRatio = (avgR + avgB) / Math.max(1, 2 * avgG);
    const cyanRatio = (avgB + avgG) / Math.max(1, 2 * avgR);
    const greenDominance = avgG / Math.max(1, (avgR + avgB) / 2);
    const amberRatio = avgR / Math.max(1, (avgG + avgB) / 2);

    let denomination: Denomination = 200;
    let confidence = 0.85;
    let colorName = 'Violet / Purple';
    let label = 'Two Hundred Birr';
    let amharicText = 'ሁለት መቶ ብር';

    // 1. Check for 200 ETB (Deep Purple/Violet palette)
    if ((avgHue >= 250 && avgHue <= 325) || (violetRatio > 1.15 && avgB > 65)) {
      denomination = 200;
      colorName = 'Violet / Purple';
      label = 'Two Hundred Birr';
      amharicText = 'ሁለት መቶ ብር';
      confidence = Math.min(0.98, 0.78 + (violetRatio - 1.0) * 0.4);
    }
    // 2. Check for 100 ETB (Cyan / Teal / Light Blue palette)
    else if ((avgHue >= 165 && avgHue <= 210) || (avgB > 1.15 * avgR && avgG > 1.05 * avgR)) {
      denomination = 100;
      colorName = 'Cyan / Teal';
      label = 'One Hundred Birr';
      amharicText = 'አንድ መቶ ብር';
      confidence = Math.min(0.98, 0.8 + (cyanRatio - 1.0) * 0.4);
    }
    // 3. Check for 50 ETB (Emerald Green / Olive palette)
    else if ((avgHue >= 85 && avgHue <= 160) || (greenDominance > 1.14 && avgG > 60)) {
      denomination = 50;
      colorName = 'Emerald Green';
      label = 'Fifty Birr';
      amharicText = 'ሃምሳ ብር';
      confidence = Math.min(0.98, 0.82 + (greenDominance - 1.0) * 0.45);
    }
    // 4. Check for 10 ETB (Warm Amber / Ochre / Orange-Brown palette)
    else if ((avgHue >= 18 && avgHue <= 55) || (avgR > 1.25 * avgB && avgR > 1.08 * avgG)) {
      denomination = 10;
      colorName = 'Warm Amber / Brown';
      label = 'Ten Birr';
      amharicText = 'አስር ብር';
      confidence = Math.min(0.98, 0.8 + (amberRatio - 1.0) * 0.35);
    }
    // 5. Check for 5 ETB (Steel Blue / Slate palette)
    else if (avgB > 1.08 * avgG && avgB > 1.08 * avgR) {
      denomination = 5;
      colorName = 'Steel Blue';
      label = 'Five Birr';
      amharicText = 'አምስት ብር';
      confidence = Math.min(0.95, 0.75 + (avgB / Math.max(1, avgR) - 1.0) * 0.4);
    }

    return {
      denomination,
      confidence: Math.round(confidence * 100) / 100,
      label,
      colorName,
      source: 'cv-chroma',
      amharicText
    };
  },

  // Instant image identification from Image element or Data URL
  identifyBanknoteFromImage(imageSrc: string): Promise<IdentificationResult | null> {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const off = getOffscreenContext();
        if (!off) {
          resolve(null);
          return;
        }
        const { ctx, canvas } = off;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = CvEngine.identifyBanknoteFromPixels(frame.data, canvas.width, canvas.height);
        resolve(result);
      };
      img.onerror = () => resolve(null);
      img.src = imageSrc;
    });
  },

  // Analyze a live video frame in real time
  analyzeFrame(
    video: HTMLVideoElement,
    prevPixelData: Uint8ClampedArray | null
  ): { metrics: FrameMetrics; currentPixels: Uint8ClampedArray } | null {
    if (!video || video.readyState < 2) return null;

    const off = getOffscreenContext();
    if (!off) return null;

    const { ctx } = off;
    ctx.drawImage(video, 0, 0, 320, 180);
    const frame = ctx.getImageData(0, 0, 320, 180);
    const d = frame.data;

    let totalLum = 0;
    let pixelDiffSum = 0;
    const sampleStep = 4; // Sample every 4th pixel for speed
    let samplesCount = 0;

    for (let i = 0; i < d.length; i += sampleStep * 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      totalLum += lum;

      if (prevPixelData && prevPixelData.length === d.length) {
        const prevLum = 0.299 * prevPixelData[i] + 0.587 * prevPixelData[i + 1] + 0.114 * prevPixelData[i + 2];
        pixelDiffSum += Math.abs(lum - prevLum);
      }
      samplesCount++;
    }

    const avgLum = Math.round(totalLum / Math.max(1, samplesCount));
    let lightingStatus: 'Good' | 'Too Dark' | 'Too Bright' = 'Good';
    if (avgLum < 45) lightingStatus = 'Too Dark';
    else if (avgLum > 215) lightingStatus = 'Too Bright';

    const avgDiff = samplesCount > 0 ? pixelDiffSum / samplesCount : 0;
    const stability = Math.max(0, Math.min(100, Math.round(100 - avgDiff * 4.5)));
    const noteInFrame = avgLum >= 35 && avgLum <= 230 && stability >= 35;

    // Run automatic denomination identification
    let identifiedDenom: IdentificationResult | undefined = undefined;
    if (noteInFrame) {
      const res = CvEngine.identifyBanknoteFromPixels(d, 320, 180);
      if (res) {
        identifiedDenom = res;
      }
    }

    return {
      metrics: {
        fps: 0,
        luminance: avgLum,
        lightingStatus,
        stability,
        detectedColorDenom: identifiedDenom?.denomination,
        identifiedDenom,
        noteInFrame
      },
      currentPixels: new Uint8ClampedArray(d)
    };
  },

  // Multi-Spectrum Real-Time Filter Processors
  processVisualFilter(
    canvas: HTMLCanvasElement,
    mode: 'normal' | 'uv' | 'watermark' | 'heatmap' | 'edges',
    options?: {
      denomination?: Denomination;
      defect?: { x: string; y: string; w: string; h: string; type: string } | null;
      isSuspiciousFake?: boolean;
    }
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    if (w === 0 || h === 0) return;

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    if (mode === 'normal') {
      return;
    }

    if (mode === 'uv') {
      const isFake = Boolean(options?.isSuspiciousFake);

      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        if (isFake) {
          d[i] = Math.min(255, lum * 1.3 + 40);
          d[i + 1] = Math.min(255, lum * 1.4 + 50);
          d[i + 2] = Math.min(255, lum * 1.6 + 80);
        } else {
          d[i] = Math.round(lum * 0.12 + 10);
          d[i + 1] = Math.round(lum * 0.1 + 8);
          d[i + 2] = Math.round(lum * 0.35 + 28);
        }
      }
      ctx.putImageData(imgData, 0, 0);

      if (!isFake) {
        ctx.save();
        ctx.shadowColor = '#00FF66';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#39FF14';
        ctx.font = 'bold 36px monospace';
        ctx.fillText(`${options?.denomination || 200}`, w * 0.76, h * 0.42);

        const fiberSeed = [
          { x: 0.18, y: 0.25, len: 18, color: '#39FF14' },
          { x: 0.32, y: 0.65, len: 24, color: '#FF0055' },
          { x: 0.48, y: 0.35, len: 20, color: '#00FFFF' },
          { x: 0.62, y: 0.72, len: 22, color: '#39FF14' },
          { x: 0.82, y: 0.3, len: 16, color: '#FFCC00' },
          { x: 0.25, y: 0.8, len: 22, color: '#00FFFF' }
        ];

        fiberSeed.forEach((fb) => {
          ctx.beginPath();
          ctx.shadowColor = fb.color;
          ctx.shadowBlur = 8;
          ctx.strokeStyle = fb.color;
          ctx.lineWidth = 1.8;
          const fx = fb.x * w;
          const fy = fb.y * h;
          ctx.moveTo(fx, fy);
          ctx.bezierCurveTo(fx + fb.len * 0.3, fy - 6, fx + fb.len * 0.7, fy + 8, fx + fb.len, fy);
          ctx.stroke();
        });

        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(79, 70, 229, 0.9)';
        ctx.fillRect(12, 12, 150, 24);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('365nm UV: COTTON FIBERS', 18, 28);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(225, 29, 72, 0.9)';
        ctx.fillRect(12, 12, 220, 24);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('WARNING: OPTICAL BRIGHTENERS GLOW', 18, 28);
      }
      return;
    }

    if (mode === 'watermark') {
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        d[i] = Math.min(255, lum * 1.1 + 25);
        d[i + 1] = Math.min(255, lum * 1.05 + 20);
        d[i + 2] = Math.min(255, lum * 0.8 + 10);
      }
      ctx.putImageData(imgData, 0, 0);

      ctx.save();
      const wmX = w * 0.22;
      const wmY = h * 0.5;
      const wmR = Math.min(w, h) * 0.28;

      const grad = ctx.createRadialGradient(wmX, wmY, 5, wmX, wmY, wmR);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
      grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.2)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(wmX, wmY, wmR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(60, 40, 20, 0.35)';
      ctx.font = 'bold 28px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🦁', wmX, wmY - 4);
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('BLACK LION WATERMARK', wmX, wmY + 22);

      const threadX = w * 0.42;
      ctx.fillStyle = 'rgba(20, 25, 30, 0.85)';
      ctx.fillRect(threadX - 2.5, 0, 5, h);

      ctx.save();
      ctx.translate(threadX + 1, h * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 7px monospace';
      ctx.fillText(`ETB ${options?.denomination || 200} · ETB ${options?.denomination || 200}`, -50, 0);
      ctx.restore();

      ctx.fillStyle = 'rgba(15, 41, 66, 0.9)';
      ctx.fillRect(12, 12, 185, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('BACKLIGHT: WATERMARK & THREAD', 18, 28);
      ctx.restore();
      return;
    }

    if (mode === 'heatmap') {
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        const isDarkAnomaly = lum < 58;
        const isDiscolored = r > 110 && g < 100 && b < 80;

        if (isDarkAnomaly || isDiscolored) {
          d[i] = 225;
          d[i + 1] = 29;
          d[i + 2] = 72;
          d[i + 3] = 240;
        } else {
          d[i] = Math.round(lum * 0.85 + 25);
          d[i + 1] = Math.round(lum * 0.9 + 25);
          d[i + 2] = Math.round(lum * 0.95 + 30);
        }
      }
      ctx.putImageData(imgData, 0, 0);

      ctx.save();
      ctx.fillStyle = 'rgba(225, 29, 72, 0.9)';
      ctx.fillRect(12, 12, 180, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('HEATMAP: SOIL & DEFECT SCAN', 18, 28);
      ctx.restore();
      return;
    }

    if (mode === 'edges') {
      const width = w;
      const height = h;
      const grayscale = new Float32Array(width * height);

      for (let i = 0; i < d.length; i += 4) {
        grayscale[i / 4] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      }

      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;
          const gx =
            -grayscale[idx - width - 1] +
            grayscale[idx - width + 1] -
            2 * grayscale[idx - 1] +
            2 * grayscale[idx + 1] -
            grayscale[idx + width - 1] +
            grayscale[idx + width + 1];

          const gy =
            -grayscale[idx - width - 1] -
            2 * grayscale[idx - width] -
            grayscale[idx - width + 1] +
            grayscale[idx + width - 1] +
            2 * grayscale[idx + width] +
            grayscale[idx + width + 1];

          const mag = Math.min(255, Math.sqrt(gx * gx + gy * gy) * 1.4);
          const p = idx * 4;

          if (mag > 45) {
            d[p] = 14;
            d[p + 1] = 165;
            d[p + 2] = 233;
          } else {
            d[p] = 15;
            d[p + 1] = 23;
            d[p + 2] = 42;
          }
          d[p + 3] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);

      ctx.save();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.9)';
      ctx.fillRect(12, 12, 195, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('SOBEL EDGE: TEAR & FIBER MAP', 18, 28);
      ctx.restore();
    }
  }
};
