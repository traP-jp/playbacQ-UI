import { StampService } from '../../core/services/stamp.service';

export class Reactions {
  // 3秒間表示する
  private readonly duration: number = 3.0;

  reaction: string;
  timestamp: number;
  private readonly baseX: number;
  private readonly shakeAmplitude: number;
  private readonly shakeCycles: number;
  private readonly shakePhase: number;
  private readonly maxY: number;

  constructor(
    reaction: string,
    timestamp: number,
    private stampService: StampService,
  ) {
    this.reaction = reaction;
    this.timestamp = timestamp;

    this.baseX = 0.05 + Math.random() * 0.9;
    this.shakeAmplitude = 5 + Math.random() * 6;
    this.shakeCycles = 0.8 + Math.random() * 0.7;
    this.shakePhase = Math.random() * 2 * Math.PI;
    this.maxY = 0.2 + Math.random() * 0.7;
  }

  draw(ctx: CanvasRenderingContext2D, currentTime: number): void {
    if (currentTime < this.timestamp || currentTime > this.timestamp + this.duration) {
      return;
    }
    const elapsed = currentTime - this.timestamp;
    const t = elapsed / this.duration;
    // 出現時の拡大
    const progress = Math.min(elapsed / 0.3, 1.0);
    const scale = 0.6 + 0.4 * (1.0 - Math.pow(1.0 - progress, 2));
    const baseStampSize = 96;
    const stampSize = baseStampSize * scale;
    // 透明度
    let alpha = 1.0;
    if (elapsed < 0.2) {
      alpha = elapsed / 0.2;
    } else if (t > 0.75) {
      alpha = 1.0 - (t - 0.75) / 0.25;
    }
    // Y座標
    const canvasWidth = ctx.canvas.width;
    const canvasHeight = ctx.canvas.height;
    const riseDistance = Math.min(canvasHeight * this.maxY, canvasHeight - baseStampSize - 16);
    const easeY = 1.0 - Math.pow(1.0 - t, 3);
    const startY = canvasHeight - baseStampSize - 16;
    const drawY = startY - riseDistance * easeY + (baseStampSize - stampSize) / 2;
    // X座標
    const shakeOffset =
      Math.sin(t * Math.PI * 2 * this.shakeCycles + this.shakePhase) * this.shakeAmplitude;
    const posX = canvasWidth * this.baseX - stampSize / 2 + shakeOffset;
    const drawX = Math.max(8, Math.min(canvasWidth - stampSize - 8, posX));

    ctx.save();
    try {
      ctx.globalAlpha = Math.max(0, Math.min(0.95, alpha * 0.95));

      const stampData = this.stampService?.getStampImageByID(this.reaction);
      if (stampData?.isAnimated && stampData.frames && stampData.totalDuration) {
        const now = performance.now();
        let currentFrameTime = now % stampData.totalDuration;

        let targetBitmap: ImageBitmap = stampData.frames[0].bitmap;
        for (const frame of stampData.frames) {
          if (currentFrameTime < frame.delay) {
            targetBitmap = frame.bitmap;
            break;
          }
          currentFrameTime -= frame.delay;
        }
        ctx.drawImage(targetBitmap, drawX, drawY, stampSize, stampSize);
      } else if (stampData?.staticImage && stampData.staticImage.complete) {
        ctx.drawImage(stampData.staticImage, drawX, drawY, stampSize, stampSize);
      } else {
        // 画像がまだ読み込まれていない場合は、プレースホルダーを描画する
        ctx.fillStyle = '#cccccc';
        ctx.fillRect(drawX, drawY, stampSize, stampSize);
      }
    } finally {
      ctx.restore();
    }
  }
}
