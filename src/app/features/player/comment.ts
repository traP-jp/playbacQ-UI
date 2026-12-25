import { parseComment, CommentSegment } from '../../shared/utils/stamp-parser';
import { StampService } from '../../core/services/stamp.service';

export class Comment {
  private static nextId = 1;
  private duration: number = 4000;
  private font = '';
  readonly id: number;
  text: string;
  private readonly command: string;
  readonly createdAt: number;
  readonly userId: string | null;
  commentId: number | null;
  private fillColor: string = '#ffffff';
  private strokeColor: string = '#000000';
  private speed: number = 480;
  private textXsize: number = 0;
  private commentSegments: CommentSegment[] = [];
  private fontSize: number = 34;
  position: 'ue' | 'naka' | 'shita' = 'naka';
  height: number = 0;
  y: number;
  timestamp: number;
  appearTime: number = 0;

  constructor(
    text: string = '',
    timestamp: number = 0,
    command: string = '',
    private stampService?: StampService,
    createdAt?: string | number | Date,
    userId?: string | null,
    commentId?: number | null,
  ) {
    this.id = Comment.nextId++;
    this.timestamp = timestamp;
    this.text = text;
    this.command = command;
    this.createdAt = Comment.parseCreatedAt(createdAt);
    this.userId = userId ?? null;
    this.commentId = commentId ?? null;
    this.y = 4;
    this.applyTextAndCommand();
  }

  updateText(newText: string): void {
    this.text = newText;
    this.applyTextAndCommand();
  }

  private applyTextAndCommand(): void {
    // 参考：3文字=約480px/s
    this.speed = 480;
    this.duration = 4000; // コメントが画面を横切るのにかかる時間（ms）
    this.fontSize = 34;
    this.font = 'bold 36px sans-serif';
    this.position = 'naka';
    this.fillColor = '#ffffff';
    this.strokeColor = '#000000';

    const commentLineLength = this.text.split('\n').length;
    const cmds = this.command.toLowerCase().split(/\s+/);
    let fontName = 'sans-serif';
    for (const cmd of cmds) {
      switch (cmd) {
        // size
        case 'big':
          if (commentLineLength < 3) this.fontSize = 45 * commentLineLength + 5;
          else this.fontSize = 24 * commentLineLength + 3;
          break;
        case 'medium':
          if (commentLineLength < 5) this.fontSize = 29 * commentLineLength + 5;
          else this.fontSize = 15 * commentLineLength + 3;
          break;
        case 'small':
          if (commentLineLength < 7) this.fontSize = 18 * commentLineLength + 5;
          else this.fontSize = 10 * commentLineLength + 3;
          break;
        // font
        case 'gothic':
          fontName = 'sans-serif';
          break;
        case 'mincho':
          fontName = 'serif';
          break;
        // position
        case 'ue':
          this.position = 'ue';
          break;
        case 'naka':
          this.position = 'naka';
          break;
        case 'shita':
          this.position = 'shita';
          break;
        // color
        case 'white':
          this.fillColor = '#ffffff';
          break;
        case 'black':
          this.fillColor = '#000000';
          this.strokeColor = '#ffffff';
          break;
        case 'gray':
          this.fillColor = '#808080';
          break;
        case 'brown':
          this.fillColor = '#01407F';
          break;
        case 'green':
          this.fillColor = '#238F23';
          break;
        case 'cyan':
          this.fillColor = '#B2ECED';
          break;
        case 'blue':
          this.fillColor = '#0000FF';
          break;
        case 'yellow':
          this.fillColor = '#FFFF00';
          break;
        case 'orange':
          this.fillColor = '#FF8000';
          break;
        case 'red':
          this.fillColor = '#FF0000';
          break;
        // カラーコードでの指定の場合
        default:
          if (/^#([0-9A-F]{3}){1,2}$/i.test(cmd)) {
            this.fillColor = cmd;
          }
      }
    }
    this.fontSize *= 2.3;
    this.fontSize = Math.round(this.fontSize);
    this.font = `bold ${this.fontSize}px ${fontName}`;
    this.height = this.fontSize * commentLineLength;
    // パース
    if (this.stampService) {
      this.commentSegments = parseComment(this.text, (name) =>
        this.stampService!.getStampImage(name),
      );
    } else {
      this.commentSegments = [{ type: 'text', text: this.text }];
    }
    // 文字数に応じて横幅を計算
    let textLength = 0;
    for (const segment of this.commentSegments) {
      if (segment.type === 'text') {
        textLength += segment.text.length;
      } else if (segment.type === 'stamp') {
        // スタンプは文字数換算で1.2文字分とする
        let defaultStampSize = 1.2;
        if (segment.effects?.includes('ex-large')) defaultStampSize *= 2.0;
        if (segment.effects?.includes('large')) defaultStampSize *= 1.5;
        if (segment.effects?.includes('small')) defaultStampSize *= 0.6;
        textLength += defaultStampSize;
      }
    }

    this.textXsize = Math.round(this.fontSize * textLength);
    if (this.position === 'naka') {
      // 文字数に応じて速度を調整
      this.speed = 372 + textLength * 36;
      // 2文字分空白を入れる
      this.appearTime = (this.textXsize + this.fontSize * 2) / this.speed;
      this.duration = (1920 + this.textXsize) / this.speed;
    } else {
      this.speed = 0;
      this.appearTime = 3.0;
      this.duration = 3.0;
    }
  }

  draw(ctx: CanvasRenderingContext2D, currentTime: number): void {
    if (currentTime < this.timestamp || currentTime > this.timestamp + this.duration) {
      return;
    }
    const elapsed = currentTime - this.timestamp;
    const currentX =
      this.position === 'naka' ? 1920 - this.speed * elapsed : (1920 - this.textXsize) / 2;
    ctx.font = this.font;
    ctx.fillStyle = this.fillColor;
    ctx.strokeStyle = this.strokeColor;
    ctx.lineWidth = 4;
    ctx.textBaseline = 'top';

    let drawX = currentX;
    ctx.save();
    try {
      ctx.globalAlpha = 0.95;

      for (const segment of this.commentSegments) {
        if (segment.type === 'text') {
          ctx.strokeText(segment.text, drawX, this.y);
          ctx.fillText(segment.text, drawX, this.y);
          drawX += ctx.measureText(segment.text).width;
        } else if (segment.type === 'stamp') {
          const stampData = this.stampService?.getStampImage(segment.name);
          let StampSize = this.fontSize;
          if (segment.effects?.includes('ex-large')) StampSize *= 2.0;
          if (segment.effects?.includes('large')) StampSize *= 1.5;
          if (segment.effects?.includes('small')) StampSize *= 0.6;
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
            ctx.drawImage(targetBitmap, drawX, this.y, StampSize, StampSize);
            drawX += StampSize;
          } else if (stampData?.staticImage && stampData.staticImage.complete) {
            ctx.drawImage(stampData.staticImage, drawX, this.y, StampSize, StampSize);
            drawX += StampSize;
          } else {
            // 画像がまだ読み込まれていない場合は、プレースホルダーを描画する
            ctx.fillStyle = '#cccccc';
            ctx.fillRect(drawX, this.y, StampSize, StampSize);
            drawX += StampSize;
          }
        }
      }
    } finally {
      ctx.restore();
    }
  }

  private static parseCreatedAt(value?: string | number | Date): number {
    if (value instanceof Date) {
      const time = value.getTime();
      return Number.isNaN(time) ? Date.now() : time;
    }
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : Date.now();
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        return Date.now();
      }
      const normalized = trimmed.replace(' ', 'T');
      const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);
      const parsed = new Date(hasTimezone ? normalized : `${normalized}Z`).getTime();
      return Number.isNaN(parsed) ? Date.now() : parsed;
    }
    return Date.now();
  }
}
