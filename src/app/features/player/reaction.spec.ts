import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Reactions } from './reactions';

describe('Reactions Class', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should initialize with correct properties', () => {
    const reaction = 'like';
    const timestamp = 1234567890;
    const mockStampService = {} as any;
    const reactions = new Reactions(reaction, timestamp, mockStampService);
    expect(reactions.reaction).toBe(reaction);
    expect(reactions.timestamp).toBe(timestamp);
  });
  describe('draw method', () => {
    let mockCtx: any;
    beforeEach(() => {
      mockCtx = {
        save: vi.fn(),
        restore: vi.fn(),
        canvas: { width: 1920, height: 1080 },
        globalAlpha: 1,
        drawImage: vi.fn(),
        fillRect: vi.fn(),
        fillStyle: '',
      };
    });
    it('should skip drawing if currentTime is before appearTime', () => {
      const reaction = new Reactions('like', 12.34, {} as any);
      reaction.draw(mockCtx, 12.33);
      expect(mockCtx.drawImage).not.toHaveBeenCalled();
      expect(mockCtx.fillRect).not.toHaveBeenCalled();
      expect(mockCtx.save).not.toHaveBeenCalled();
    });
    it('should skip drawing if currentTime is after disappearTime', () => {
      const reaction = new Reactions('like', 12.34, {} as any);
      reaction.draw(mockCtx, 12.34 + (reaction as any).duration + 0.01);
      expect(mockCtx.drawImage).not.toHaveBeenCalled();
      expect(mockCtx.fillRect).not.toHaveBeenCalled();
      expect(mockCtx.save).not.toHaveBeenCalled();
    });

    it('should draw at exact appearTime and disappearTime boundaries', () => {
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue(null),
      } as any;
      const reaction = new Reactions('like', 10, mockStampService);

      reaction.draw(mockCtx, 10);
      reaction.draw(mockCtx, 10 + (reaction as any).duration);

      expect(mockCtx.save).toHaveBeenCalledTimes(2);
      expect(mockCtx.restore).toHaveBeenCalledTimes(2);
      expect(mockCtx.fillRect).toHaveBeenCalledTimes(2);
    });

    it('should call save and restore even if drawing throws an error', () => {
      const mockStampService = {
        getStampImageByID: vi.fn(() => {
          throw new Error('stamp error');
        }),
      } as any;
      const reaction = new Reactions('like', 10, mockStampService);

      expect(() => reaction.draw(mockCtx, 11)).toThrow('stamp error');
      expect(mockCtx.save).toHaveBeenCalledTimes(1);
      expect(mockCtx.restore).toHaveBeenCalledTimes(1);
    });

    it('should draw static stamp image when loaded', () => {
      const mockStaticImage = { complete: true } as HTMLImageElement;
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue({
          isAnimated: false,
          staticImage: mockStaticImage,
        }),
      } as any;
      const reaction = new Reactions('stamp-id', 10, mockStampService);

      reaction.draw(mockCtx, 11);

      expect(mockStampService.getStampImageByID).toHaveBeenCalledWith('stamp-id');
      expect(mockCtx.save).toHaveBeenCalledTimes(1);
      expect(mockCtx.restore).toHaveBeenCalledTimes(1);
      expect(mockCtx.drawImage).toHaveBeenCalledWith(
        mockStaticImage,
        expect.any(Number),
        expect.any(Number),
        96,
        96,
      );
      expect(mockCtx.fillRect).not.toHaveBeenCalled();
    });

    it('should draw placeholder when stamp image is not loaded yet', () => {
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue({
          isAnimated: false,
          staticImage: { complete: false },
        }),
      } as any;
      const reaction = new Reactions('stamp-id', 10, mockStampService);

      reaction.draw(mockCtx, 11);

      expect(mockCtx.fillStyle).toBe('#cccccc');
      expect(mockCtx.fillRect).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), 96, 96);
      expect(mockCtx.drawImage).not.toHaveBeenCalled();
    });

    it('should draw placeholder when stampService is undefined or stampData is null', () => {
      const reactionWithoutService = new Reactions('stamp-id', 10, undefined as any);
      reactionWithoutService.draw(mockCtx, 11);
      expect(mockCtx.fillStyle).toBe('#cccccc');
      expect(mockCtx.fillRect).toHaveBeenCalledTimes(1);

      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue(null),
      } as any;
      const reactionWithoutData = new Reactions('stamp-id', 10, mockStampService);
      reactionWithoutData.draw(mockCtx, 11);
      expect(mockCtx.fillRect).toHaveBeenCalledTimes(2);
      expect(mockCtx.drawImage).not.toHaveBeenCalled();
    });

    it('should draw the correct frame for animated stamp based on performance.now()', () => {
      const bitmap0 = { id: 0 } as unknown as ImageBitmap;
      const bitmap1 = { id: 1 } as unknown as ImageBitmap;
      const bitmap2 = { id: 2 } as unknown as ImageBitmap;
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue({
          isAnimated: true,
          frames: [
            { bitmap: bitmap0, delay: 100 },
            { bitmap: bitmap1, delay: 150 },
            { bitmap: bitmap2, delay: 50 },
          ],
          totalDuration: 300,
        }),
      } as any;
      const reaction = new Reactions('anim-stamp', 10, mockStampService);

      const perfSpy = vi.spyOn(performance, 'now');

      // now % 300 = 50 -> frame 0 (delay 100)
      perfSpy.mockReturnValue(350);
      reaction.draw(mockCtx, 11);
      expect(mockCtx.drawImage).toHaveBeenLastCalledWith(
        bitmap0,
        expect.any(Number),
        expect.any(Number),
        96,
        96,
      );

      // now % 300 = 150 -> frame 1 (150 - 100 = 50 < 150)
      perfSpy.mockReturnValue(450);
      reaction.draw(mockCtx, 11);
      expect(mockCtx.drawImage).toHaveBeenLastCalledWith(
        bitmap1,
        expect.any(Number),
        expect.any(Number),
        96,
        96,
      );

      // now % 300 = 280 -> frame 2 (280 - 100 - 150 = 30 < 50)
      perfSpy.mockReturnValue(580);
      reaction.draw(mockCtx, 11);
      expect(mockCtx.drawImage).toHaveBeenLastCalledWith(
        bitmap2,
        expect.any(Number),
        expect.any(Number),
        96,
        96,
      );
    });

    it('should fallback to first frame if animated frame delays sum to less than totalDuration', () => {
      const bitmap0 = { id: 0 } as unknown as ImageBitmap;
      const bitmap1 = { id: 1 } as unknown as ImageBitmap;
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue({
          isAnimated: true,
          frames: [
            { bitmap: bitmap0, delay: 50 },
            { bitmap: bitmap1, delay: 50 },
          ],
          totalDuration: 200,
        }),
      } as any;
      const reaction = new Reactions('anim-stamp', 10, mockStampService);

      // now % 200 = 150 >= 50 + 50 -> falls back to frames[0].bitmap
      vi.spyOn(performance, 'now').mockReturnValue(150);
      reaction.draw(mockCtx, 11);
      expect(mockCtx.drawImage).toHaveBeenCalledWith(
        bitmap0,
        expect.any(Number),
        expect.any(Number),
        96,
        96,
      );
    });

    it('should draw placeholder if animated stamp is missing frames or totalDuration', () => {
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue({
          isAnimated: true,
          frames: undefined,
          totalDuration: 0,
        }),
      } as any;
      const reaction = new Reactions('anim-stamp', 10, mockStampService);

      reaction.draw(mockCtx, 11);
      expect(mockCtx.fillStyle).toBe('#cccccc');
      expect(mockCtx.fillRect).toHaveBeenCalled();
      expect(mockCtx.drawImage).not.toHaveBeenCalled();
    });

    it('should animate scale during the first 0.3 seconds', () => {
      const mockStaticImage = { complete: true } as HTMLImageElement;
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue({
          isAnimated: false,
          staticImage: mockStaticImage,
        }),
      } as any;
      const reaction = new Reactions('stamp-id', 10, mockStampService);

      // elapsed = 0 -> scale = 0.6 -> stampSize = 57.6
      reaction.draw(mockCtx, 10);
      const argsStart = mockCtx.drawImage.mock.calls[0];
      expect(argsStart[0]).toBe(mockStaticImage);
      expect(argsStart[3]).toBeCloseTo(57.6);
      expect(argsStart[4]).toBeCloseTo(57.6);

      // elapsed = 0.15 -> progress = 0.5 -> scale = 0.6 + 0.4 * (1 - 0.25) = 0.9 -> stampSize = 86.4
      reaction.draw(mockCtx, 10.15);
      const argsMid = mockCtx.drawImage.mock.calls[1];
      expect(argsMid[3]).toBeCloseTo(86.4);
      expect(argsMid[4]).toBeCloseTo(86.4);

      // elapsed = 0.3 -> scale = 1.0 -> stampSize = 96
      reaction.draw(mockCtx, 10.3);
      expect(mockCtx.drawImage).toHaveBeenLastCalledWith(
        mockStaticImage,
        expect.any(Number),
        expect.any(Number),
        96,
        96,
      );
    });

    it('should animate globalAlpha during fade-in, steady, and fade-out phases', () => {
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue(null),
      } as any;
      const reaction = new Reactions('stamp-id', 10, mockStampService);

      // elapsed = 0 -> alpha = 0 -> globalAlpha = 0
      reaction.draw(mockCtx, 10);
      expect(mockCtx.globalAlpha).toBe(0);

      // elapsed = 0.1 (fade-in) -> alpha = 0.5 -> globalAlpha = 0.475
      reaction.draw(mockCtx, 10.1);
      expect(mockCtx.globalAlpha).toBeCloseTo(0.475);

      // elapsed = 1.5 (steady, t = 0.5 <= 0.75) -> alpha = 1.0 -> globalAlpha = 0.95
      reaction.draw(mockCtx, 11.5);
      expect(mockCtx.globalAlpha).toBeCloseTo(0.95);

      // elapsed = 2.625 (fade-out, t = 0.875 > 0.75) -> alpha = 0.5 -> globalAlpha = 0.475
      reaction.draw(mockCtx, 12.625);
      expect(mockCtx.globalAlpha).toBeCloseTo(0.475);

      // elapsed = 3.0 (end, t = 1.0) -> alpha = 0 -> globalAlpha = 0
      reaction.draw(mockCtx, 13.0);
      expect(mockCtx.globalAlpha).toBe(0);
    });

    it('should calculate drawX and drawY accurately with deterministic random values', () => {
      // baseX = 0.5, shakeAmplitude = 8, shakeCycles = 1.15, shakePhase = pi, maxY = 0.55
      vi.spyOn(Math, 'random').mockReturnValue(0.5);
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue(null),
      } as any;
      const reaction = new Reactions('stamp-id', 10, mockStampService);

      // At elapsed = 1.5 (t = 0.5), scale = 1.0, stampSize = 96
      // riseDistance = min(1080 * 0.55, 1080 - 96 - 16) = 594
      // easeY = 1 - (1 - 0.5)^3 = 0.875
      // startY = 1080 - 96 - 16 = 968
      // drawY = 968 - 594 * 0.875 + 0 = 448.25
      reaction.draw(mockCtx, 11.5);

      const expectedShake = Math.sin(0.5 * Math.PI * 2 * 1.15 + Math.PI) * 8;
      const expectedX = 1920 * 0.5 - 96 / 2 + expectedShake;
      const expectedY = 968 - 594 * 0.875;

      const [drawX, drawY, width, height] = mockCtx.fillRect.mock.calls[0];
      expect(drawX).toBeCloseTo(expectedX);
      expect(drawY).toBeCloseTo(expectedY);
      expect(width).toBe(96);
      expect(height).toBe(96);
    });

    it('should clamp drawX within canvas horizontal padding and cap riseDistance on short canvas', () => {
      const mockStampService = {
        getStampImageByID: vi.fn().mockReturnValue(null),
      } as any;

      // Test left edge clamping: Math.random() = 0 -> baseX = 0.05
      vi.spyOn(Math, 'random').mockReturnValue(0);
      const reactionLeft = new Reactions('stamp-id', 10, mockStampService);
      mockCtx.canvas = { width: 200, height: 150 };
      reactionLeft.draw(mockCtx, 13.0);
      expect(mockCtx.fillRect.mock.calls[0][0]).toBe(8);

      // Test right edge clamping & riseDistance cap: Math.random() = 0.9999 -> baseX ~= 0.95, maxY ~= 0.9
      vi.spyOn(Math, 'random').mockReturnValue(0.9999);
      const reactionRight = new Reactions('stamp-id', 10, mockStampService);
      reactionRight.draw(mockCtx, 13.0);
      const [rightDrawX, rightDrawY] = mockCtx.fillRect.mock.calls[1];
      expect(rightDrawX).toBe(200 - 96 - 8);
      expect(rightDrawY).toBeCloseTo(0);
    });
  });
});
