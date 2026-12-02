import { StampService } from '../../core/services/stamp.service';

export class Reactions {
  // 3秒間表示する
  private readonly duration: number = 3.0;

  reaction: string;
  timestamp: number;
  private posX: number = 0;
  private posY: number = 0;

  constructor(
    reaction: string,
    timestamp: number,
    private stampService?: StampService,
  ) {
    this.reaction = reaction;
    this.timestamp = timestamp;
    // TODO: 初期座標決定
  }

  draw(ctx: CanvasRenderingContext2D, currentTime: number): void {
    if (currentTime < this.timestamp || currentTime > this.timestamp + this.duration) {
      return;
    }
    const elapsed = currentTime - this.timestamp;
    // TODO: いい感じに座標計算
    let StampSize = 50;
    let drawX = this.posX;
    let drawY = this.posY;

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
      ctx.drawImage(targetBitmap, drawX, drawY, StampSize, StampSize);
    } else if (stampData?.staticImage && stampData.staticImage.complete) {
      ctx.drawImage(stampData.staticImage, drawX, drawY, StampSize, StampSize);
    } else {
      // 画像がまだ読み込まれていない場合は、プレースホルダーを描画する
      ctx.fillStyle = '#cccccc';
      ctx.fillRect(drawX, drawY, StampSize, StampSize);
    }
  }
}
