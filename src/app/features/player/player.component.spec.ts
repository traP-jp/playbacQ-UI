import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ElementRef } from '@angular/core';
import { provideRouter, Router, ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PlayerComponent } from './player.component';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TagService } from '../../core/services/tag.service';
import { VideoService } from '../../core/services/video.service';
import { CommentService } from '../../core/services/comment.service';
import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../core/services/user.service';
import { StampService } from '../../core/services/stamp.service';
import { ReactionService } from '../../core/services/reaction.service';
import { EditVideoDialogComponent } from './edit-video-dialog.component';
import { Comment } from './comment';
import { Reactions } from './reactions';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';
import { By } from '@angular/platform-browser';
import Hls from 'hls.js';
import { Video } from '../../core/models/video.model';
import { Stamp } from '../../core/models/stamp.model';
import { environment } from '../../../environments/environment';

vi.mock('@videojs/html/video/player', () => ({}));
vi.mock('@videojs/html/video/skin', () => ({}));
vi.mock('@videojs/html/ui/menu-checkbox-item', () => ({}));
vi.mock('@videojs/html/media/youtube-video', () => ({}));
vi.mock('@videojs/html/i18n/locales/ja/register', () => ({}));

describe('PlayerComponent', () => {
  let component: PlayerComponent;
  let fixture: ComponentFixture<PlayerComponent>;
  let tagService: TagService;
  let videoService: VideoService;
  let commentService: CommentService;
  let authService: AuthService;
  let userService: UserService;
  let stampService: StampService;
  let reactionService: ReactionService;
  let messagesSubject: Subject<any>;
  let reactionsSubject: Subject<any>;
  beforeEach(async () => {
    messagesSubject = new Subject<any>();
    reactionsSubject = new Subject<any>();
    const mockTagService = {
      getTag: vi.fn().mockReturnValue(of([])),
    };
    const mockVideoService = {
      addVideoTag: vi.fn().mockReturnValue(of(undefined)),
      getVideoById: vi.fn().mockReturnValue(
        of({
          video_id: 'ABCD1234',
          title: 'Test Video',
          user_id: 'user',
          description: 'A test video',
          duration: 40,
          type: 'internal',
        }),
      ),
      removeVideoTag: vi.fn().mockReturnValue(of(undefined)),
      incrementViewCount: vi.fn().mockReturnValue(of({} as any)),
      deleteVideo: vi.fn().mockReturnValue(of({} as any)),
      editVideo: vi.fn().mockReturnValue(of({} as any)),
      getVideoTags: vi.fn().mockReturnValue(of([])),
      getLikes: vi.fn().mockReturnValue(of([])),
      addLike: vi.fn().mockReturnValue(of({} as any)),
      removeLike: vi.fn().mockReturnValue(of({} as any)),
    };
    const mockCommentService = {
      postComment: vi.fn().mockReturnValue(of({})),
      deleteComment: vi.fn().mockReturnValue(of({})),
      patchComment: vi.fn().mockReturnValue(of({})),
      connect: vi.fn().mockReturnValue(of({} as any)),
      disconnect: vi.fn(),
      getComments: vi.fn().mockReturnValue(of([])),
      getEmbedComments: vi.fn().mockReturnValue(of([])),
      messages$: messagesSubject.asObservable(),
    };
    const mockAuthService = {
      isLoggedIn: vi.fn().mockReturnValue(true),
      getUserID: vi.fn().mockReturnValue(of({ userId: 'user' })),
    };
    const mockUserService = {
      getUserIcon: vi.fn().mockReturnValue(of(new Blob())),
    };
    const mockStampService = {
      loadStamps: vi.fn().mockReturnValue(of(new Map<string, string>())),
      getStamps: vi.fn().mockReturnValue([]),
      getStampImage: vi.fn().mockReturnValue(null),
      getStampURL: vi.fn().mockReturnValue(null),
      getStampBlobUrl: vi.fn().mockReturnValue(of('blob:mock-url')),
    };
    const mockReactionService = {
      getReactions: vi.fn().mockReturnValue(of([])),
      connect: vi.fn(),
      disconnect: vi.fn(),
      postReaction: vi.fn().mockReturnValue(of({})),
      reactions$: reactionsSubject.asObservable(),
    };
    const mockMatDialog = {
      open: vi.fn(),
    };
    const mockSnackBar = {
      open: vi.fn(),
    };
    const mockActivatedRoute = {
      paramMap: of({ get: (key: string) => (key === 'id' ? 'ABCD1234' : null) }),
      snapshot: {
        data: {},
        queryParamMap: { get: (key: string) => null },
      },
    };
    await TestBed.configureTestingModule({
      imports: [PlayerComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TagService, useValue: mockTagService },
        { provide: VideoService, useValue: mockVideoService },
        { provide: CommentService, useValue: mockCommentService },
        { provide: MatDialog, useValue: mockMatDialog },
        { provide: MatSnackBar, useValue: mockSnackBar },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: UserService, useValue: mockUserService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: StampService, useValue: mockStampService },
        { provide: ReactionService, useValue: mockReactionService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PlayerComponent);
    component = fixture.componentInstance;
    videoService = TestBed.inject(VideoService);
    commentService = TestBed.inject(CommentService);
    userService = TestBed.inject(UserService);
    authService = TestBed.inject(AuthService);
    stampService = TestBed.inject(StampService);
    reactionService = TestBed.inject(ReactionService);

    component.videoMetadata = {
      video_id: 'ABCD1234',
      title: 'Test Video',
      user_id: 'user',
      description: 'A test video',
      duration: 40,
      type: 'internal',
    } as any;
    tagService = TestBed.inject(TagService);
    vi.useFakeTimers();
    fixture.detectChanges();
    (component as any).videoId = 'ABCD1234';
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  // 初期化テスト
  it('should call initPlayer on ngAfterViewInit when embeded', () => {
    const initPlayerSpy = vi.spyOn(component as any, 'initPlayer').mockImplementation(() => {});
    component.isEmbed = true;
    component.ngAfterViewInit();

    expect(initPlayerSpy).toHaveBeenCalled();
  });
  it('should output error when playerElement is null', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    component.hlsRef!.nativeElement = null as any;
    component.initPlayer();

    expect(consoleErrorSpy).toHaveBeenCalled();
  });
  it('should skip HLS initialization when it is Youtube video', () => {
    component.videoMetadata = {
      video_id: 'ABCD1234',
      title: 'Test Video',
      user_id: 'user',
      description: 'A test video',
      duration: 40,
      type: 'youtube',
      video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    } as Video;
    fixture.changeDetectorRef.detectChanges();
    const initVideoJsSpy = vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});
    const hlsIsSupportedSpy = vi.spyOn(Hls, 'isSupported').mockReturnValue(true);

    component.initPlayer();
    expect(hlsIsSupportedSpy).not.toHaveBeenCalled();
    expect(initVideoJsSpy).toHaveBeenCalled();
    expect(component.ytRef?.nativeElement.source).toEqual({
      src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      engine: {
        youtube: {
          rel: 0,
          iv_load_policy: 3,
          origin: window.location.origin,
        },
      },
    });
  });
  // Hls.jsの初期化テスト
  it('should initialize Hls.js when supported', async () => {
    vi.spyOn(Hls, 'isSupported').mockReturnValue(true);
    const video = component.hlsRef!.nativeElement;
    const loadSourceSpy = vi.spyOn(Hls.prototype, 'loadSource').mockImplementation(() => {});
    const attachMediaSpy = vi.spyOn(Hls.prototype, 'attachMedia').mockImplementation(() => {});
    const onSpy = vi.spyOn(Hls.prototype, 'on').mockImplementation(() => {});
    const addEventListenerSpy = vi.spyOn(video, 'addEventListener').mockImplementation(() => {});
    const initVideoJsSpy = vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

    (component as any).initPlayer();

    expect(Hls.isSupported).toHaveBeenCalled();
    expect(loadSourceSpy).toHaveBeenCalledWith(`${environment.apiUrl}/api/videos/ABCD1234/play`);
    expect(attachMediaSpy).toHaveBeenCalledWith(component.hlsRef!.nativeElement);
    expect(onSpy).toHaveBeenCalledWith(Hls.Events.MANIFEST_PARSED, expect.any(Function));

    const manifestParsedCalls = onSpy.mock.calls.filter(
      (call) => call[0] === Hls.Events.MANIFEST_PARSED,
    );
    const ourCall = manifestParsedCalls[manifestParsedCalls.length - 1];
    if (ourCall && ourCall[1]) {
      (ourCall[1] as Function).call(component, Hls.Events.MANIFEST_PARSED, {});
    }

    expect(addEventListenerSpy).toHaveBeenCalledWith('loadedmetadata', expect.any(Function), {
      once: true,
    });

    const loadedMetadataCalls = addEventListenerSpy.mock.calls.filter(
      (call) => call[0] === 'loadedmetadata',
    );
    const loadedmetadataCallback = loadedMetadataCalls[
      loadedMetadataCalls.length - 1
    ][1] as Function;
    loadedmetadataCallback();

    expect(initVideoJsSpy).toHaveBeenCalled();
  });

  it('should refresh the page when Hls encounters a 403 error', () => {
    const mockTime = 1234567890;
    vi.setSystemTime(new Date(mockTime));

    vi.spyOn(Hls, 'isSupported').mockReturnValue(true);
    const loadSourceSpy = vi.spyOn(Hls.prototype, 'loadSource').mockImplementation(() => {});
    vi.spyOn(Hls.prototype, 'attachMedia').mockImplementation(() => {});
    const onSpy = vi.spyOn(Hls.prototype, 'on').mockImplementation(() => {});
    const onceSpy = vi.spyOn(Hls.prototype, 'once').mockImplementation(() => {});
    vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

    const video = component.hlsRef!.nativeElement;
    video.currentTime = 10;
    Object.defineProperty(video, 'paused', { value: false, configurable: true });
    const playSpy = vi.spyOn(video, 'play').mockImplementation(async () => {});

    (component as any).initPlayer();

    const errorCalls = onSpy.mock.calls.filter((call) => call[0] === Hls.Events.ERROR);
    const errorCallback = errorCalls[errorCalls.length - 1][1] as Function;
    const errorData = {
      type: Hls.ErrorTypes.NETWORK_ERROR,
      response: { code: 403 },
    };
    errorCallback(Hls.Events.ERROR, errorData);

    const expectedUrl = `${environment.apiUrl}/api/videos/ABCD1234/play?t=${mockTime}`;
    expect(loadSourceSpy).toHaveBeenLastCalledWith(expectedUrl);

    const onceCalls = onceSpy.mock.calls.filter((call) => call[0] === Hls.Events.MANIFEST_PARSED);
    const manifestParsedCallback = onceCalls[onceCalls.length - 1][1] as Function;

    video.currentTime = 0;
    manifestParsedCallback();

    expect(video.currentTime).toBe(10);
    expect(playSpy).toHaveBeenCalled();
  });
  it('should redirect to 404 page when Hls encounters a 404 error', () => {
    const mockRouter = TestBed.inject(Router);
    const navigateSpy = vi
      .spyOn(mockRouter, 'navigate')
      .mockImplementation(() => Promise.resolve(true));
    vi.spyOn(Hls, 'isSupported').mockReturnValue(true);
    vi.spyOn(Hls.prototype, 'loadSource').mockImplementation(() => {});
    vi.spyOn(Hls.prototype, 'attachMedia').mockImplementation(() => {});
    const onSpy = vi.spyOn(Hls.prototype, 'on').mockImplementation(() => {});
    vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

    (component as any).initPlayer();

    const errorCalls = onSpy.mock.calls.filter((call) => call[0] === Hls.Events.ERROR);
    const errorCallback = errorCalls[errorCalls.length - 1][1] as Function;
    const errorData = {
      type: Hls.ErrorTypes.NETWORK_ERROR,
      response: { code: 404 },
    };
    errorCallback(Hls.Events.ERROR, errorData);
    expect(navigateSpy).toHaveBeenCalledWith(['/404']);
  });
  it('should retry playing when Hls encounters a fatal network error other than 403 or 404', () => {
    const startLoadSpy = vi.spyOn(Hls.prototype, 'startLoad').mockImplementation(() => {});
    vi.spyOn(Hls, 'isSupported').mockReturnValue(true);
    vi.spyOn(Hls.prototype, 'loadSource').mockImplementation(() => {});
    vi.spyOn(Hls.prototype, 'attachMedia').mockImplementation(() => {});
    const onSpy = vi.spyOn(Hls.prototype, 'on').mockImplementation(() => {});
    vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

    (component as any).initPlayer();

    const errorCalls = onSpy.mock.calls.filter((call) => call[0] === Hls.Events.ERROR);
    const errorCallback = errorCalls[errorCalls.length - 1][1] as Function;
    const errorData = {
      type: Hls.ErrorTypes.NETWORK_ERROR,
      fatal: true,
      response: { code: 500 },
    };
    errorCallback(Hls.Events.ERROR, errorData);
    expect(startLoadSpy).toHaveBeenCalled();
  });
  it('should try to recover when Hls encounters a MEDIA_ERROR', () => {
    const recoverMediaErrorSpy = vi
      .spyOn(Hls.prototype, 'recoverMediaError')
      .mockImplementation(() => {});
    vi.spyOn(Hls, 'isSupported').mockReturnValue(true);
    vi.spyOn(Hls.prototype, 'loadSource').mockImplementation(() => {});
    vi.spyOn(Hls.prototype, 'attachMedia').mockImplementation(() => {});
    const onSpy = vi.spyOn(Hls.prototype, 'on').mockImplementation(() => {});
    vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

    (component as any).initPlayer();

    const errorCalls = onSpy.mock.calls.filter((call) => call[0] === Hls.Events.ERROR);
    const errorCallback = errorCalls[errorCalls.length - 1][1] as Function;
    const errorData = {
      type: Hls.ErrorTypes.MEDIA_ERROR,
      fatal: true,
    };
    errorCallback(Hls.Events.ERROR, errorData);
    expect(recoverMediaErrorSpy).toHaveBeenCalled();
  });
  it('should suecide when HlS encounters unknown fatal error', () => {
    const destroySpy = vi.spyOn(Hls.prototype, 'destroy').mockImplementation(() => {});
    vi.spyOn(Hls, 'isSupported').mockReturnValue(true);
    vi.spyOn(Hls.prototype, 'loadSource').mockImplementation(() => {});
    vi.spyOn(Hls.prototype, 'attachMedia').mockImplementation(() => {});
    const onSpy = vi.spyOn(Hls.prototype, 'on').mockImplementation(() => {});
    vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

    (component as any).initPlayer();

    const errorCalls = onSpy.mock.calls.filter((call) => call[0] === Hls.Events.ERROR);
    const errorCallback = errorCalls[errorCalls.length - 1][1] as Function;
    const errorData = {
      type: 'unknown_error',
      fatal: true,
    };
    errorCallback(Hls.Events.ERROR, errorData);
    expect(destroySpy).toHaveBeenCalled();
  });
  it('should use native HLS if supported', () => {
    const video = component.hlsRef!.nativeElement;
    const canPlayTypeSpy = vi.spyOn(video, 'canPlayType').mockReturnValue('probably');
    const addEventListenerSpy = vi.spyOn(video, 'addEventListener').mockImplementation(() => {});
    const initVideoJsSpy = vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});
    vi.spyOn(Hls, 'isSupported').mockReturnValue(false);

    (component as any).initPlayer();

    expect(canPlayTypeSpy).toHaveBeenCalledWith('application/vnd.apple.mpegurl');
    expect(video.src).toContain('ABCD1234/play');
    expect(addEventListenerSpy).toHaveBeenCalledWith('loadedmetadata', expect.any(Function));

    const loadedmetadataCalls = addEventListenerSpy.mock.calls.filter(
      (call) => call[0] === 'loadedmetadata',
    );
    const loadedmetadataCallback = loadedmetadataCalls[
      loadedmetadataCalls.length - 1
    ][1] as Function;
    loadedmetadataCallback();

    expect(initVideoJsSpy).toHaveBeenCalled();
  });
  it('should replay the video when native HLS encounters an error 3 or 4', () => {
    const mockTime = 1234567890;
    vi.setSystemTime(new Date(mockTime));
    const video = component.hlsRef!.nativeElement;
    vi.spyOn(video, 'canPlayType').mockReturnValue('probably');
    const addEventListenerSpy = vi.spyOn(video, 'addEventListener').mockImplementation(() => {});
    const playSpy = vi.spyOn(video, 'play').mockImplementation(async () => {});
    vi.spyOn(Hls, 'isSupported').mockReturnValue(false);

    (component as any).initPlayer();

    const errorCalls = addEventListenerSpy.mock.calls.filter((call) => call[0] === 'error');
    const errorCallback = errorCalls[errorCalls.length - 1][1] as Function;
    const errorEvent = new Event('error') as any;
    Object.defineProperty(video, 'error', {
      value: { code: 3 },
      writable: true,
      configurable: true,
    });
    errorCallback(errorEvent);
    expect(video.src).toContain('ABCD1234/play?t=' + mockTime);
    expect(playSpy).toHaveBeenCalled();

    Object.defineProperty(video, 'error', {
      value: { code: 4 },
      writable: true,
      configurable: true,
    });
    errorCallback(errorEvent);
    expect(video.currentTime).toBe(0);
    expect(playSpy).toHaveBeenCalledTimes(2);
  });
  it('should alert if HLS is not supported', () => {
    vi.spyOn(Hls, 'isSupported').mockReturnValue(false);
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

    (component as any).initPlayer();

    expect(alertSpy).toHaveBeenCalledWith(
      'このブラウザはHLS再生に対応していません。最新のブラウザを使用してください。',
    );
  });
  // Video.js 10の初期化テスト
  it('should toggle comment visibility via mat-icon control button and context menu', () => {
    const video = component.hlsRef!.nativeElement;
    component.initVideoJs(video);

    const toggleBtn = fixture.nativeElement.querySelector(
      '[data-vjs-control="comment-toggle"]',
    ) as HTMLButtonElement;
    const contextToggle = fixture.nativeElement.querySelector(
      '[data-vjs-control="context-comment-toggle"]',
    ) as HTMLElement;
    const loopBtn = fixture.nativeElement.querySelector(
      '[data-vjs-control="loop-toggle"]',
    ) as HTMLElement;

    expect(toggleBtn).toBeTruthy();
    expect(toggleBtn.querySelector('mat-icon')?.textContent?.trim()).toBe('chat');
    expect(loopBtn).toBeTruthy();
    expect(loopBtn.querySelector('mat-icon')?.textContent?.trim()).toBe('repeat');
    expect(contextToggle).toBeTruthy();

    expect(component.isCommentVisible).toBe(true);
    toggleBtn.click();
    expect(component.isCommentVisible).toBe(false);
    expect(component.commentCanvasRef.nativeElement.style.opacity).toBe('0');
    expect(toggleBtn.querySelector('mat-icon')?.textContent?.trim()).toBe('speaker_notes_off');

    contextToggle.dispatchEvent(new CustomEvent('checked-change', { detail: { checked: true } }));
    expect(component.isCommentVisible).toBe(true);
    expect(component.commentCanvasRef.nativeElement.style.opacity).toBe('0.9');
    expect(toggleBtn.querySelector('mat-icon')?.textContent?.trim()).toBe('chat');

    expect(component.isLoading).toBe(false);
  });

  it('should start view counting timer when playing and cancel when seeking', async () => {
    const video = component.hlsRef!.nativeElement;
    component.initVideoJs(video);
    const incrementSpy = vi.spyOn(videoService, 'incrementViewCount');

    video.dispatchEvent(new Event('playing'));

    await vi.advanceTimersByTimeAsync(5000);
    expect(incrementSpy).not.toHaveBeenCalled();
    video.dispatchEvent(new Event('seeking'));
    await vi.advanceTimersByTimeAsync(6000);
    expect(incrementSpy).not.toHaveBeenCalled();
    video.dispatchEvent(new Event('playing'));
    await vi.advanceTimersByTimeAsync(10000);
    expect(incrementSpy).toHaveBeenCalledWith('ABCD1234');
    expect((component as any).hasCountedView).toBe(true);
  });

  it('should unload YouTube captions on loadedmetadata and playing', () => {
    component.videoMetadata = {
      video_id: 'ABCD1234',
      title: 'Test Video',
      user_id: 'user',
      description: 'A test video',
      duration: 40,
      type: 'youtube',
    } as Video;
    const media = document.createElement('div') as any;
    const unloadModuleSpy = vi.fn();
    const setOptionSpy = vi.fn();
    media.engine = {
      unloadModule: unloadModuleSpy,
      setOption: setOptionSpy,
    };

    component.initVideoJs(media);
    media.dispatchEvent(new Event('loadedmetadata'));
    media.dispatchEvent(new Event('playing'));

    expect(unloadModuleSpy).toHaveBeenCalledWith('captions');
    expect(unloadModuleSpy).toHaveBeenCalledWith('cc');
    expect(setOptionSpy).toHaveBeenCalledWith('captions', 'track', {});
  });

  // タグ入力の開閉テスト
  it('Tag input opening and closing test', () => {
    expect(component.isTagInputOpen).toBe(false);
    component.openTagInput();
    expect(component.isTagInputOpen).toBe(true);
    component.openTagInput();
    expect(component.isTagInputOpen).toBe(false);
  });
  it('parseUtcDate function test', () => {
    const utcString = '2026-03-20 14:53:20';
    const date = (component as any).parseUtcDate(utcString);
    expect(date.getUTCFullYear()).toBe(2026);
    // 月は0始まりなので、3月は2になる
    expect(date.getUTCMonth()).toBe(2);
    expect(date.getUTCDate()).toBe(20);
    expect(date.getUTCHours()).toBe(14);
    expect(date.getUTCMinutes()).toBe(53);
    expect(date.getUTCSeconds()).toBe(20);
  });
  it('should return null if parseUtcDate receives empty date string', () => {
    const emptyUtcString = undefined;
    const date = (component as any).parseUtcDate(emptyUtcString);
    expect(date).toBeNull();
  });
  // タグのサジェストテスト
  it('should suggest tags based on input after 300ms', async () => {
    const getTagSpy = vi
      .spyOn(tagService, 'getTag')
      .mockReturnValue(of([{ tag_id: 1, name: 'test', status: 0 }]));
    component.onTagInput({ target: { value: 'test' } } as any);
    await vi.advanceTimersByTimeAsync(299);
    expect(getTagSpy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(getTagSpy).toHaveBeenCalledTimes(1);
    expect(getTagSpy).toHaveBeenCalledWith('test');
  });
  it('should cancel suggesting tags if input changes before 300ms', async () => {
    const getTagSpy = vi
      .spyOn(tagService, 'getTag')
      .mockReturnValue(of([{ tag_id: 1, name: 'test', status: 0 }]));
    component.onTagInput({ target: { value: 'te' } } as any);
    await vi.advanceTimersByTimeAsync(200);
    component.onTagInput({ target: { value: 'tes' } } as any);
    await vi.advanceTimersByTimeAsync(200);
    expect(getTagSpy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    expect(getTagSpy).toHaveBeenCalledTimes(1);
    expect(getTagSpy).toHaveBeenCalledWith('tes');
  });
  it('should not suggest tags if input is empty', async () => {
    const getTagSpy = vi
      .spyOn(tagService, 'getTag')
      .mockReturnValue(of([{ tag_id: 1, name: 'test', status: 0 }]));
    component.onTagInput({ target: { value: '   ' } } as any);
    await vi.advanceTimersByTimeAsync(300);
    expect(getTagSpy).not.toHaveBeenCalled();
  });
  it('should return empty array if tag service fails', async () => {
    vi.spyOn(tagService, 'getTag').mockReturnValue(throwError(() => new Error('Failed to fetch')));
    component.onTagInput({ target: { value: 'test' } } as any);
    await vi.advanceTimersByTimeAsync(300);
    expect(component.suggestTags).toEqual([]);
  });
  // タグの追加の確認テスト
  it('confirms tag selection', () => {
    const confirmTagSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const addVideoTagSpy = vi.spyOn(videoService, 'addVideoTag').mockReturnValue(of(undefined));
    component.addTag('test');
    expect(confirmTagSpy).toHaveBeenCalledWith('タグ test を追加しますか？');
    expect(addVideoTagSpy).toHaveBeenCalledWith('ABCD1234', 'test');
  });
  it('should refuse adding too long tag', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    component.addTag('a'.repeat(41));
    expect(alertSpy).toHaveBeenCalledWith(
      'あり得ないことが起きています。HTMLを改竄していませんか？',
    );
  });
  it('should not add tag if selection is cancelled', () => {
    const confirmTagSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const addVideoTagSpy = vi.spyOn(videoService, 'addVideoTag').mockReturnValue(of(undefined));
    component.addTag('test');
    expect(confirmTagSpy).toHaveBeenCalledWith('タグ test を追加しますか？');
    expect(addVideoTagSpy).not.toHaveBeenCalled();
  });
  it('should alert when failed to add tag', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const addVideoTagSpy = vi
      .spyOn(videoService, 'addVideoTag')
      .mockReturnValue(throwError(() => new Error('Failed to add tag')));
    component.addTag('test');
    expect(addVideoTagSpy).toHaveBeenCalledWith('ABCD1234', 'test');
    expect(alertSpy).toHaveBeenCalledWith('タグの追加に失敗しました。');
  });
  it('should early return if adding tag is empty', () => {
    const confirmTagSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const addVideoTagSpy = vi.spyOn(videoService, 'addVideoTag').mockReturnValue(of(undefined));
    component.addTag('  ');
    expect(confirmTagSpy).not.toHaveBeenCalled();
    expect(addVideoTagSpy).not.toHaveBeenCalled();
  });
  // タグ情報更新テスト
  it('should update tags', () => {
    const getVideoTagsSpy = vi
      .spyOn(videoService, 'getVideoTags')
      .mockReturnValue(of([{ tag_id: 1, name: 'test', status: 0 }]));
    component.updateTags();
    expect(getVideoTagsSpy).toHaveBeenCalledWith('ABCD1234');
    expect(component.tags).toEqual([{ tag_id: 1, name: 'test', status: 0 }]);
  });
  it('should early return if videoMetadata is null when updating tags', () => {
    const getVideoTagsSpy = vi
      .spyOn(videoService, 'getVideoTags')
      .mockReturnValue(of([{ tag_id: 1, name: 'test', status: 0 }]));
    component.videoMetadata = null;
    component.updateTags();
    expect(getVideoTagsSpy).not.toHaveBeenCalled();
    expect(component.tags).toEqual([]);
  });
  // タグの削除の確認テスト
  it('confirms tag deletion', () => {
    const confirmTagSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const deleteVideoTagSpy = vi
      .spyOn(videoService, 'removeVideoTag')
      .mockReturnValue(of(undefined));
    const mockTag = { tag_id: 1, name: 'test', status: 0 };
    component.removeTag(mockTag);
    expect(confirmTagSpy).toHaveBeenCalledWith('タグ test を削除しますか？');
    expect(deleteVideoTagSpy).toHaveBeenCalledWith('ABCD1234', mockTag);
  });
  it('should alert when failed to delete tag', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const deleteVideoTagSpy = vi
      .spyOn(videoService, 'removeVideoTag')
      .mockReturnValue(throwError(() => new Error('Failed to delete tag')));
    const mockTag = { tag_id: 1, name: 'test', status: 0 };
    component.removeTag(mockTag);
    expect(deleteVideoTagSpy).toHaveBeenCalledWith('ABCD1234', mockTag);
    expect(alertSpy).toHaveBeenCalledWith('タグの削除に失敗しました。');
  });
  it('should not delete tag if deletion is cancelled', () => {
    const confirmTagSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const deleteVideoTagSpy = vi
      .spyOn(videoService, 'removeVideoTag')
      .mockReturnValue(of(undefined));
    const mockTag = { tag_id: 1, name: 'test', status: 0 };
    component.removeTag(mockTag);
    expect(confirmTagSpy).toHaveBeenCalledWith('タグ test を削除しますか？');
    expect(deleteVideoTagSpy).not.toHaveBeenCalled();
  });
  // 共有リンクコピーテスト
  it('should copy share link to clipboard', async () => {
    const mockClipboard = {
      writeText: vi.fn().mockResolvedValue(undefined),
    };
    Object.defineProperty(navigator, 'clipboard', {
      value: mockClipboard,
      configurable: true,
    });
    const mockBarSpy = vi
      .spyOn((component as any).snackBar, 'open')
      .mockImplementation(() => null as any);
    component.copyShareUrl();
    await Promise.resolve();
    expect(mockClipboard.writeText).toHaveBeenCalledWith(
      `${window.location.origin}/share/ABCD1234`,
    );
    expect(mockBarSpy).toHaveBeenCalled();
  });
  it('should alert when failed to copy share link', async () => {
    const mockClipboard = {
      writeText: vi.fn().mockRejectedValue(new Error('Failed to copy')),
    };
    Object.defineProperty(navigator, 'clipboard', {
      value: mockClipboard,
      configurable: true,
    });
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    await component.copyShareUrl();
    expect(mockClipboard.writeText).toHaveBeenCalledWith(
      `${window.location.origin}/share/ABCD1234`,
    );
    expect(alertSpy).toHaveBeenCalledWith('共有リンクのコピーに失敗しました。');
  });
  // いいねテスト
  it('should toggle like', () => {
    const addLikeSpy = vi.spyOn(videoService, 'addLike').mockReturnValue(of({} as any));
    const removeLikeSpy = vi.spyOn(videoService, 'removeLike').mockReturnValue(of({} as any));
    component.isLiked = false;
    component.toggleLike();
    expect(addLikeSpy).toHaveBeenCalledWith('ABCD1234');
    component.isLiked = true;
    component.toggleLike();
    expect(removeLikeSpy).toHaveBeenCalledWith('ABCD1234');
  });
  it('should alert when failed to toggle like', () => {
    const addLikeSpy = vi
      .spyOn(videoService, 'addLike')
      .mockReturnValue(throwError(() => new Error('Failed to add like')));
    const removeLikeSpy = vi
      .spyOn(videoService, 'removeLike')
      .mockReturnValue(throwError(() => new Error('Failed to remove like')));
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    component.isLiked = false;
    component.toggleLike();
    expect(addLikeSpy).toHaveBeenCalledWith('ABCD1234');
    expect(alertSpy).toHaveBeenCalledWith('いいねの追加に失敗しました。');
    component.isLiked = true;
    component.toggleLike();
    expect(removeLikeSpy).toHaveBeenCalledWith('ABCD1234');
    expect(alertSpy).toHaveBeenCalledWith('いいねの削除に失敗しました。');
  });
  // コメント入力テスト
  it('should update command selection', () => {
    const commandInputEl = fixture.debugElement.query(By.css('.command-input'))
      .nativeElement as HTMLInputElement;
    component.toggleCommand('red', commandInputEl);
    expect(commandInputEl.value).toBe('red');
    component.toggleCommand('blue', commandInputEl);
    expect(commandInputEl.value).toBe('blue');
  });
  it('postComment test', () => {
    const commentInputEl = fixture.debugElement.query(By.css('.comment-input'))
      .nativeElement as HTMLInputElement;
    const commandInputEl = fixture.debugElement.query(By.css('.command-input'))
      .nativeElement as HTMLInputElement;
    commentInputEl.value = 'Test Comment';
    (component as any).inputCommentValue.set('Test Comment');
    commandInputEl.value = 'ue big red';
    const postCommentSpy = vi.spyOn(commentService, 'postComment').mockReturnValue(of({} as any));
    (component as any).player = { currentTime: 120 };
    component.sendComment();
    expect(postCommentSpy).toHaveBeenCalledWith(
      component['videoId'],
      'Test Comment',
      120,
      'ue big red',
    );
  });
  it('should cancel posting comment when comment or command is too long', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const commentInputEl = fixture.debugElement.query(By.css('.comment-input'))
      .nativeElement as HTMLInputElement;
    const commandInputEl = fixture.debugElement.query(By.css('.command-input'))
      .nativeElement as HTMLInputElement;
    (component as any).player = { currentTime: 120 };
    // maxlength属性は201文字を許可しないため、テスト用にsignalを直接設定する
    const longComment = 'a'.repeat(201);
    commentInputEl.value = longComment;
    (component as any).inputCommentValue.set(longComment);
    commandInputEl.value = 'red';
    component.sendComment();
    expect(alertSpy).toHaveBeenCalledWith(
      'あり得ないことが起きています。HTMLを改竄していませんか？',
    );
    const testComment = 'Test Comment';
    commentInputEl.value = testComment;
    (component as any).inputCommentValue.set(testComment);
    commandInputEl.value = 'a'.repeat(129);
    component.sendComment();
    expect(alertSpy).toHaveBeenCalledWith(
      'あり得ないことが起きています。HTMLを改竄していませんか？',
    );
  });
  it('should early return when posting empty comment', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const commentInputEl = fixture.debugElement.query(By.css('.comment-input'))
      .nativeElement as HTMLInputElement;
    const commandInputEl = fixture.debugElement.query(By.css('.command-input'))
      .nativeElement as HTMLInputElement;
    (component as any).player = { currentTime: 120 };
    commentInputEl.value = '   ';
    commandInputEl.value = '';
    (component as any).inputCommentValue.set('   ');
    const sendButton = fixture.debugElement.query(By.css('.send-btn')).nativeElement;
    fixture.detectChanges();
    sendButton.click();
    expect(alertSpy).not.toHaveBeenCalled();
    expect(commentService.postComment).not.toHaveBeenCalled();
  });
  it('should alert when failed to post comment', () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const commentInputEl = fixture.debugElement.query(By.css('.comment-input'))
      .nativeElement as HTMLInputElement;
    const commandInputEl = fixture.debugElement.query(By.css('.command-input'))
      .nativeElement as HTMLInputElement;
    (component as any).player = { currentTime: 120 };
    commentInputEl.value = 'Test Comment';
    (component as any).inputCommentValue.set('Test Comment');
    commandInputEl.value = '';
    const postCommentSpy = vi
      .spyOn(commentService, 'postComment')
      .mockReturnValue(throwError(() => new Error('Failed')));
    component.sendComment();
    expect(postCommentSpy).toHaveBeenCalledWith(component['videoId'], 'Test Comment', 120, '');
    expect(alertSpy).toHaveBeenCalledWith('コメントの投稿に失敗しました。');
  });
  it('should early return if player is not initialized when posting comment', () => {
    const commentInputEl = fixture.debugElement.query(By.css('.comment-input'))
      .nativeElement as HTMLInputElement;
    const commandInputEl = fixture.debugElement.query(By.css('.command-input'))
      .nativeElement as HTMLInputElement;
    commentInputEl.value = 'Test Comment';
    commandInputEl.value = '';
    const sendButton = fixture.debugElement.query(By.css('.send-btn')).nativeElement;
    fixture.detectChanges();
    sendButton.click();
    expect(commentService.postComment).not.toHaveBeenCalled();
  });
  it('should toggle command menu', () => {
    expect(component.isCommandMenuOpen).toBe(false);
    component.toggleCommandMenu();
    expect(component.isCommandMenuOpen).toBe(true);
    component.toggleCommandMenu();
    expect(component.isCommandMenuOpen).toBe(false);
  });
  // コメント受信テスト
  it('getComments test', () => {
    const mockApiResponse = [
      { comment: 'テスト', timestamp: 1500, command: 'shita red' },
      { comment: 'test', timestamp: 2000, command: 'big' },
    ];
    vi.spyOn(component, 'initPlayer').mockImplementation(() => {});
    vi.spyOn(component, 'startCommentLoop').mockImplementation(() => {});

    const getCommentsSpy = vi
      .spyOn(commentService, 'getComments')
      .mockReturnValue(of(mockApiResponse as any));
    const decideYPositionSpy = vi.spyOn(component, 'decideYPosition').mockImplementation(() => {});
    component.ngOnInit();
    expect(getCommentsSpy).toHaveBeenCalledWith('ABCD1234');
    const comments = component['comments'];
    expect(comments.length).toBe(2);
    expect(comments[0]).toBeInstanceOf(Comment);
    expect(comments[0].timestamp).toBe(1500);
    expect((comments[0] as any).text).toBe('テスト');
    expect(comments[1]).toBeInstanceOf(Comment);
    expect(comments[1].timestamp).toBe(2000);
    expect((comments[1] as any).text).toBe('test');
    expect(decideYPositionSpy).toHaveBeenCalledTimes(1);
  });
  it('getEmbedComments test', () => {
    const mockApiResponse = [
      { comment: 'テスト', timestamp: 1500, command: 'shita red' },
      { comment: 'test', timestamp: 2000, command: 'big' },
    ];
    vi.spyOn(component, 'initPlayer').mockImplementation(() => {});
    vi.spyOn(component, 'startCommentLoop').mockImplementation(() => {});
    const getEmbedCommentsSpy = vi
      .spyOn(commentService, 'getEmbedComments')
      .mockReturnValue(of(mockApiResponse as any));
    vi.spyOn(component['route'], 'snapshot', 'get').mockReturnValue({
      data: { embed: true },
      queryParamMap: {
        get: (key: string) => (key === 'token' ? 'hogehoge' : null),
      },
    } as any);
    const decideYPositionSpy = vi.spyOn(component, 'decideYPosition').mockImplementation(() => {});
    component.ngOnInit();
    expect(getEmbedCommentsSpy).toHaveBeenCalledWith('ABCD1234', 'hogehoge');
    const comments = component['comments'];
    expect(comments.length).toBe(2);
    expect(comments[0]).toBeInstanceOf(Comment);
    expect(comments[0].timestamp).toBe(1500);
    expect((comments[0] as any).text).toBe('テスト');
    expect(comments[1]).toBeInstanceOf(Comment);
    expect(comments[1].timestamp).toBe(2000);
    expect((comments[1] as any).text).toBe('test');
    expect(decideYPositionSpy).toHaveBeenCalledTimes(1);
  });
  it('should skip comment loop if player or ctx is not initialized', () => {
    let mockCtx = { clearRect: vi.fn() };
    vi.stubGlobal('requestAnimationFrame', vi.fn().mockReturnValue(12345));
    component['player'] = null;
    component.startCommentLoop();

    expect(mockCtx.clearRect).not.toHaveBeenCalled();
    expect(window.requestAnimationFrame).toHaveBeenCalledWith(expect.any(Function));
    expect(component['animationFrameId']).toBe(12345);
  });
  it('should call draw method of comments in comment loop', () => {
    let mockCtx = { clearRect: vi.fn() };
    let callCount = 0;
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn().mockImplementation((callback) => {
        // 最初の1回だけコールバックを実行
        if (callCount === 0) {
          callCount++;
          callback();
        }
        return 12345;
      }),
    );
    component['player'] = { currentTime: 1500 } as any;
    component['ctx'] = mockCtx as any;
    const mockComment1 = { draw: vi.fn() } as any;
    const mockComment2 = { draw: vi.fn() } as any;
    const mockReaction1 = { draw: vi.fn() } as any;
    component['comments'] = [mockComment1, mockComment2];
    component['reactions'] = [mockReaction1];
    component.startCommentLoop();
    expect(mockCtx.clearRect).toHaveBeenCalledWith(0, 0, 1920, 1080);
    expect(mockReaction1.draw).toHaveBeenCalledWith(mockCtx, 1500);
    expect(mockComment1.draw).toHaveBeenCalledWith(mockCtx, 1500);
    expect(mockComment2.draw).toHaveBeenCalledWith(mockCtx, 1500);
    expect(window.requestAnimationFrame).toHaveBeenCalled();
  });
  // WebSocketからのリアルタイム受信テスト
  it('should receive comments in real-time', () => {
    messagesSubject.next({ content: 'Real-time Comment', timestamp: 123, command: 'red' });
    expect((component as any).comments.length).toBe(1);
    expect((component as any).comments[0].text).toBe('Real-time Comment');
    expect((component as any).comments[0].timestamp).toBe(123);
    expect((component as any).comments[0].fillColor).toBe('#FF0000');
  });
  it('should load reactions in non-embed mode and skip in embed mode', () => {
    vi.spyOn(component, 'initPlayer').mockImplementation(() => {});
    vi.spyOn(component, 'startCommentLoop').mockImplementation(() => {});
    const getReactionsSpy = vi
      .spyOn(reactionService, 'getReactions')
      .mockReturnValue(of([{ reaction: 'stamp-1', timestamp: 12.5 }] as any));

    component.ngOnInit();

    expect(getReactionsSpy).toHaveBeenCalledWith('ABCD1234');
    expect((component as any).reactions.length).toBe(1);
    expect((component as any).reactions[0]).toBeInstanceOf(Reactions);
    expect((component as any).reactions[0].reaction).toBe('stamp-1');
    expect((component as any).reactions[0].timestamp).toBe(12.5);

    getReactionsSpy.mockClear();
    vi.spyOn(component['route'], 'snapshot', 'get').mockReturnValue({
      data: { embed: true },
      queryParamMap: { get: () => null },
    } as any);
    component.ngOnInit();
    expect(getReactionsSpy).not.toHaveBeenCalled();
  });
  it('should receive reactions in real-time via WebSocket', () => {
    reactionsSubject.next({ reaction: 'stamp-ws', timestamp: 45.5 });
    expect((component as any).reactions.length).toBe(1);
    expect((component as any).reactions[0]).toBeInstanceOf(Reactions);
    expect((component as any).reactions[0].reaction).toBe('stamp-ws');
    expect((component as any).reactions[0].timestamp).toBe(45.5);

    reactionsSubject.next({});
    expect((component as any).reactions.length).toBe(2);
    expect((component as any).reactions[1].reaction).toBe('');
    expect((component as any).reactions[1].timestamp).toBe(0.0);
  });
  // 再生数カウントテスト
  it('should count view when video is played', async () => {
    const incrementSpy = vi
      .spyOn(videoService, 'incrementViewCount')
      .mockReturnValue(of({} as any));
    const video = document.createElement('video');
    component.initVideoJs(video);
    video.dispatchEvent(new Event('playing'));
    await vi.advanceTimersByTimeAsync(9999);
    expect(incrementSpy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(incrementSpy).toHaveBeenCalledTimes(1);
    expect(incrementSpy).toHaveBeenCalledWith('ABCD1234');
  });
  it('should cancel view count if video is seeking before 10 seconds', async () => {
    const incrementSpy = vi
      .spyOn(videoService, 'incrementViewCount')
      .mockReturnValue(of({} as any));
    const video = document.createElement('video');
    component.initVideoJs(video);
    video.dispatchEvent(new Event('playing'));
    await vi.advanceTimersByTimeAsync(5000);
    video.dispatchEvent(new Event('seeking'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(incrementSpy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000);
    expect(incrementSpy).not.toHaveBeenCalled();
  });
  // 動画削除のテスト
  it('should delete video after confirmation', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const deleteVideoSpy = vi.spyOn(videoService, 'deleteVideo').mockReturnValue(of({} as any));
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate');
    component.deleteVideo();
    expect(confirmSpy).toHaveBeenCalledWith(
      '本当にこの動画を削除しますか？\nこの操作は取り消せません。',
    );
    expect(deleteVideoSpy).toHaveBeenCalledWith('ABCD1234');
    expect(navigateSpy).toHaveBeenCalledWith(['/']);
  });
  it('should not delete video if confirmation is cancelled', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const deleteVideoSpy = vi.spyOn(videoService, 'deleteVideo').mockReturnValue(of({} as any));
    component.deleteVideo();
    expect(confirmSpy).toHaveBeenCalledWith(
      '本当にこの動画を削除しますか？\nこの操作は取り消せません。',
    );
    expect(deleteVideoSpy).not.toHaveBeenCalled();
  });
  it('should alert when failed to delete video', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const deleteVideoSpy = vi
      .spyOn(videoService, 'deleteVideo')
      .mockReturnValue(throwError(() => new Error('Failed to delete')));
    component.deleteVideo();
    expect(deleteVideoSpy).toHaveBeenCalledWith('ABCD1234');
    expect(alertSpy).toHaveBeenCalledWith('動画の削除に失敗しました。');
  });
  // 動画編集のテスト
  it('should early return if videoMetadata is null when editing video', () => {
    const editVideoSpy = vi.spyOn(videoService, 'editVideo').mockReturnValue(of({} as any));
    component.videoMetadata = null;
    component.editVideo();
    expect(editVideoSpy).not.toHaveBeenCalled();
  });
  it('should call dialog with correct parameters when editing video', () => {
    const dialog = TestBed.inject(MatDialog);
    const afterClosedSubject = new Subject();
    vi.spyOn(dialog, 'open').mockReturnValue({
      afterClosed: () => afterClosedSubject.asObservable(),
    } as any);

    component.editVideo();
    expect(component.isMoreMenuOpen).toBe(false);
    expect(dialog.open).toHaveBeenCalledWith(EditVideoDialogComponent, {
      width: '600px',
      disableClose: true,
      data: {
        title: component.videoMetadata?.title,
        description: component.videoMetadata?.description,
      },
    });
  });
  it('should call editVideo API and update videoMetadata after editing video', () => {
    const dialog = TestBed.inject(MatDialog);
    const editVideoSpy = vi
      .spyOn(videoService, 'editVideo')
      .mockImplementation((videoId: string, title: string, description: string) =>
        of({
          video_id: videoId,
          title,
          description,
          user_id: 'user',
          duration: 40,
        } as Video),
      );
    const afterClosedSubject = new Subject<Video>();
    vi.spyOn(dialog, 'open').mockReturnValue({
      afterClosed: () => afterClosedSubject.asObservable(),
    } as any);
    component.editVideo();
    afterClosedSubject.next({ title: 'New Title', description: 'New Description' } as Video);
    expect(editVideoSpy).toHaveBeenCalledWith('ABCD1234', 'New Title', 'New Description');
    expect(component.videoMetadata?.title).toBe('New Title');
    expect(component.videoMetadata?.description).toBe('New Description');
  });
  it('should alert when failed to edit video', () => {
    const dialog = TestBed.inject(MatDialog);
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const editVideoSpy = vi
      .spyOn(videoService, 'editVideo')
      .mockReturnValue(throwError(() => new Error('Failed to edit video')));
    const afterClosedSubject = new Subject<Video>();
    vi.spyOn(dialog, 'open').mockReturnValue({
      afterClosed: () => afterClosedSubject.asObservable(),
    } as any);
    component.editVideo();
    afterClosedSubject.next({ title: 'New Title', description: 'New Description' } as Video);
    expect(editVideoSpy).toHaveBeenCalledWith('ABCD1234', 'New Title', 'New Description');
    expect(alertSpy).toHaveBeenCalledWith('動画の編集に失敗しました。');
  });
  it('should not call editVideo API if dialog is closed without data', () => {
    const dialog = TestBed.inject(MatDialog);
    const editVideoSpy = vi.spyOn(videoService, 'editVideo').mockReturnValue(of({} as any));
    const afterClosedSubject = new Subject<Video>();
    vi.spyOn(dialog, 'open').mockReturnValue({
      afterClosed: () => afterClosedSubject.asObservable(),
    } as any);
    component.editVideo();
    afterClosedSubject.next(null as any);
    expect(editVideoSpy).not.toHaveBeenCalled();
  });
  // スタンプピッカーの開閉テスト
  it('should toggle stamp picker', () => {
    vi.spyOn(stampService, 'getStamps').mockReturnValue([]);
    const mockLoadStampsSpy = vi.spyOn(stampService, 'loadStamps').mockReturnValue(of([]));
    mockLoadStampsSpy.mockClear();
    expect(component.isStampPickerOpen).toBe(false);
    // 開
    component.toggleStampPicker();
    expect(component.isStampPickerOpen).toBe(true);
    expect(mockLoadStampsSpy).toHaveBeenCalledTimes(1);
    // 閉
    mockLoadStampsSpy.mockClear();
    component.toggleStampPicker();
    expect(component.isStampPickerOpen).toBe(false);
    expect(mockLoadStampsSpy).not.toHaveBeenCalled();

    mockLoadStampsSpy.mockClear();
    vi.spyOn(stampService, 'getStamps').mockReturnValue([
      { id: 'id-1', name: 'stamp1' },
      { id: 'id-2', name: 'stamp2' },
    ]);
    // 開
    component.toggleStampPicker();
    expect(component.isStampPickerOpen).toBe(true);
    expect(mockLoadStampsSpy).not.toHaveBeenCalled();
  });
  it('should toggle reaction picker', () => {
    vi.spyOn(stampService, 'getStamps').mockReturnValue([]);
    const mockLoadStampsSpy = vi.spyOn(stampService, 'loadStamps').mockReturnValue(of([]));
    mockLoadStampsSpy.mockClear();
    expect(component.isReactionPickerOpen).toBe(false);
    component.toggleReactionPicker();
    expect(component.isReactionPickerOpen).toBe(true);
    expect(mockLoadStampsSpy).toHaveBeenCalledTimes(1);

    mockLoadStampsSpy.mockClear();
    component.toggleReactionPicker();
    expect(component.isReactionPickerOpen).toBe(false);
    expect(mockLoadStampsSpy).not.toHaveBeenCalled();

    mockLoadStampsSpy.mockClear();
    vi.spyOn(stampService, 'getStamps').mockReturnValue([{ id: 'id-1', name: 'stamp1' }]);
    component.toggleReactionPicker();
    expect(component.isReactionPickerOpen).toBe(true);
    expect(mockLoadStampsSpy).not.toHaveBeenCalled();
  });
  it('should send reaction on reaction stamp selection', () => {
    const stamp: Stamp = { id: 'id-1', name: 'stamp1' };
    const sendReactionSpy = vi.spyOn(component, 'sendReaction').mockImplementation(() => {});
    component.isReactionPickerOpen = true;

    component.onReactionStampSelected(stamp);

    expect(sendReactionSpy).toHaveBeenCalledWith(stamp);
  });
  describe('sendReaction and commentSize', () => {
    it('should warn and return early in sendReaction when player is not initialized', () => {
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const postReactionSpy = vi.spyOn(reactionService, 'postReaction');
      (component as any).player = null;

      component.sendReaction({ id: 'stamp-1', name: 'iine' });

      expect(consoleWarnSpy).toHaveBeenCalledWith(
        'Player is not initialized yet. Cannot send comment.',
      );
      expect(postReactionSpy).not.toHaveBeenCalled();
      expect((component as any).reactions.length).toBe(0);
    });

    it('should push reaction and call postReaction when player is initialized', () => {
      const postReactionSpy = vi
        .spyOn(reactionService, 'postReaction')
        .mockReturnValue(of({} as any));
      const stamp: Stamp = { id: 'stamp-1', name: 'iine' };
      (component as any).player = { currentTime: 42.5 };

      component.sendReaction(stamp);

      expect((component as any).reactions.length).toBe(1);
      expect((component as any).reactions[0]).toBeInstanceOf(Reactions);
      expect((component as any).reactions[0].reaction).toBe('stamp-1');
      expect((component as any).reactions[0].timestamp).toBe(42.5);
      expect(postReactionSpy).toHaveBeenCalledWith('ABCD1234', 'stamp-1', 42.5);
    });

    it('should fallback currentTime to 0 in sendReaction when player.currentTime is undefined', () => {
      const postReactionSpy = vi
        .spyOn(reactionService, 'postReaction')
        .mockReturnValue(of({} as any));
      (component as any).player = { currentTime: undefined };

      component.sendReaction({ id: 'stamp-2', name: 'pro' });

      expect(postReactionSpy).toHaveBeenCalledWith('ABCD1234', 'stamp-2', 0);
    });

    it('should alert when postReaction fails', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      vi.spyOn(reactionService, 'postReaction').mockReturnValue(
        throwError(() => new Error('Failed to post reaction')),
      );
      (component as any).player = { currentTime: 10 };

      component.sendReaction({ id: 'stamp-1', name: 'iine' });

      expect(consoleErrorSpy).toHaveBeenCalled();
      expect(alertSpy).toHaveBeenCalledWith('リアクションの投稿に失敗しました。');
    });

    it('should return current comments length from commentSize', () => {
      (component as any).comments = [];
      expect(component.commentSize()).toBe(0);

      (component as any).comments = [
        new Comment('c1', 1, '', stampService),
        new Comment('c2', 2, '', stampService),
      ];
      expect(component.commentSize()).toBe(2);
    });
  });
  it('should insert stamp into comment input when stamp is clicked', () => {
    const commentInputEl = fixture.debugElement.query(By.css('.comment-input'))
      .nativeElement as HTMLInputElement;
    commentInputEl.value = 'Hello ';
    component.insertStamp('stamp1');
    expect(commentInputEl.value).toBe('Hello :stamp1:');
  });
  // 枠外クリックでメニューを閉じるテスト
  it('should close more menu when clicking outside', async () => {
    const wrapperElement = document.createElement('div');
    const outsideElement = document.createElement('button');
    component.isTagInputOpen = true;
    component.tagActionWrapperRef = new ElementRef(wrapperElement);

    const mockEvent = { target: outsideElement } as unknown as MouseEvent;
    component.onDocumentClick(mockEvent);
    expect(component.isTagInputOpen).toBe(false);
  });
  it('should not close more menu when clicking inside', async () => {
    const wrapperElement = document.createElement('div');
    const insideElement = document.createElement('input');
    wrapperElement.appendChild(insideElement);
    component.isTagInputOpen = true;
    component.tagActionWrapperRef = new ElementRef(wrapperElement);

    const mockEvent = { target: insideElement } as unknown as MouseEvent;
    component.onDocumentClick(mockEvent);
    expect(component.isTagInputOpen).toBe(true);
  });
  it('should close more menu when clicking outside of more menu', async () => {
    const moreMenuElement = document.createElement('div');
    const outsideElement = document.createElement('button');
    component.isMoreMenuOpen = true;
    component.moreMenuWrapperRef = new ElementRef(moreMenuElement);
    const mockEvent = { target: outsideElement } as unknown as MouseEvent;
    component.onDocumentClick(mockEvent);
    expect(component.isMoreMenuOpen).toBe(false);
  });
  it('should not close more menu when clicking inside more menu', async () => {
    const moreMenuElement = document.createElement('div');
    const insideElement = document.createElement('input');
    moreMenuElement.appendChild(insideElement);
    component.isMoreMenuOpen = true;
    component.moreMenuWrapperRef = new ElementRef(moreMenuElement);
    const mockEvent = { target: insideElement } as unknown as MouseEvent;
    component.onDocumentClick(mockEvent);
    expect(component.isMoreMenuOpen).toBe(true);
  });
  it('should close stamp picker when clicking outside', async () => {
    const stampPickerElement = document.createElement('div');
    const outsideElement = document.createElement('button');
    component.isStampPickerOpen = true;
    component.stampActionWrapperRef = new ElementRef(stampPickerElement);
    const mockEvent = { target: outsideElement } as unknown as MouseEvent;
    component.onDocumentClick(mockEvent);
    expect(component.isStampPickerOpen).toBe(false);
  });
  it('should not close stamp picker when clicking inside', async () => {
    const stampPickerElement = document.createElement('div');
    const insideElement = document.createElement('input');
    stampPickerElement.appendChild(insideElement);
    component.isStampPickerOpen = true;
    component.stampActionWrapperRef = new ElementRef(stampPickerElement);
    const mockEvent = { target: insideElement } as unknown as MouseEvent;
    component.onDocumentClick(mockEvent);
    expect(component.isStampPickerOpen).toBe(true);
  });
  it('should close reaction picker when clicking outside', async () => {
    const reactionWrapperElement = document.createElement('div');
    const outsideElement = document.createElement('button');
    component.isReactionPickerOpen = true;
    component.reactionActionWrapperRef = new ElementRef(reactionWrapperElement);
    const mockEvent = { target: outsideElement } as unknown as MouseEvent;
    component.onDocumentClick(mockEvent);
    expect(component.isReactionPickerOpen).toBe(false);
  });
  it('should not close reaction picker when clicking inside', async () => {
    const reactionWrapperElement = document.createElement('div');
    const insideElement = document.createElement('input');
    reactionWrapperElement.appendChild(insideElement);
    component.isReactionPickerOpen = true;
    component.reactionActionWrapperRef = new ElementRef(reactionWrapperElement);
    const mockEvent = { target: insideElement } as unknown as MouseEvent;
    component.onDocumentClick(mockEvent);
    expect(component.isReactionPickerOpen).toBe(true);
  });
  it('should toggle more menu', () => {
    component.isMoreMenuOpen = false;
    component.toggleMoreMenu();
    expect(component.isMoreMenuOpen).toBe(true);
    component.toggleMoreMenu();
    expect(component.isMoreMenuOpen).toBe(false);
  });
  it('should clean up resources on destroy', () => {
    const disconnectSpy = vi.spyOn(commentService, 'disconnect');
    const hlsDestroySpy = vi.fn();
    (component as any).hls = { destroy: hlsDestroySpy };
    component.ngOnDestroy();
    expect(disconnectSpy).toHaveBeenCalled();
    expect(hlsDestroySpy).toHaveBeenCalled();
  });

  describe('Full branch and line coverage for PlayerComponent', () => {
    describe('decideYPosition coverage', () => {
      it('should handle sorting comments by timestamp', () => {
        const c1 = new Comment('c1', 10, '', stampService);
        const c2 = new Comment('c2', 5, '', stampService);
        const c3 = new Comment('c3', 5, '', stampService);
        (component as any).comments = [c1, c2, c3];
        component.decideYPosition();
        expect((component as any).comments[0].timestamp).toBe(5);
        expect((component as any).comments[2].timestamp).toBe(10);
      });

      it('should calculate y for shita comments, handle collision and expired slots', () => {
        const c1 = new Comment('shita1', 1, 'shita', stampService);
        c1.height = 30;
        c1.appearTime = 5;

        const c2 = new Comment('shita2', 2, 'shita', stampService);
        c2.height = 30;
        c2.appearTime = 5;

        const c3 = new Comment('shita3', 10, 'shita', stampService);
        c3.height = 30;
        c3.appearTime = 5;

        (component as any).comments = [c1, c2, c3];
        component.decideYPosition();
        expect(c1.y).toBeDefined();
        expect(c2.y).toBeDefined();
        expect(c3.y).toBeDefined();
      });

      it('should fallback to random y for shita comment when no space available', () => {
        const huge = new Comment('huge shita', 1, 'shita', stampService);
        huge.height = 2000;
        (component as any).comments = [huge];
        component.decideYPosition();
        expect(huge.y).toBeDefined();
      });

      it('should handle collision and expired slots for ue and default comments', () => {
        const c1 = new Comment('ue1', 1, 'ue', stampService);
        c1.height = 30;
        c1.appearTime = 5;

        const c2 = new Comment('ue2', 2, 'ue', stampService);
        c2.height = 30;
        c2.appearTime = 5;

        const c3 = new Comment('ue3', 10, 'ue', stampService);
        c3.height = 30;
        c3.appearTime = 5;

        (component as any).comments = [c1, c2, c3];
        component.decideYPosition();
        expect(c1.y).toBeDefined();
        expect(c2.y).toBeDefined();
        expect(c3.y).toBeDefined();
      });

      it('should fallback to random y for non-shita comment when no space available', () => {
        const huge = new Comment('huge ue', 1, 'ue', stampService);
        huge.height = 2000;
        (component as any).comments = [huge];
        component.decideYPosition();
        expect(huge.y).toBeDefined();
      });
    });

    describe('applyCommand and comment input coverage', () => {
      it('should handle hex color command and replace existing color, pos, and size commands', () => {
        const cmdInput = component.commandInputRef.nativeElement;

        cmdInput.value = 'red ue big';
        component.toggleCommand('#123456', cmdInput);
        expect(cmdInput.value).toBe('ue big #123456');

        component.toggleCommand('shita', cmdInput);
        expect(cmdInput.value).toBe('big #123456 shita');

        component.toggleCommand('small', cmdInput);
        expect(cmdInput.value).toBe('#123456 shita small');
      });

      it('should handle onInput event', () => {
        const event = { target: { value: 'typed comment' } } as unknown as Event;
        component.onInput(event);
        expect(component.inputCommentValue()).toBe('typed comment');
      });

      it('should validate comment length and presence of player in isValidComment', () => {
        (component as any).player = null as any;
        expect(component.isValidComment()).toBe(false);

        (component as any).player = {} as any;
        component.inputCommentValue.set('');
        expect(component.isValidComment()).toBe(false);

        component.inputCommentValue.set('valid');
        expect(component.isValidComment()).toBe(true);

        component.inputCommentValue.set('a'.repeat(141));
        expect(component.isValidComment()).toBe(false);
      });

      it('should handle sendComment guard conditions', () => {
        const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        (component as any).player = null as any;
        component.sendComment();
        expect(consoleWarnSpy).toHaveBeenCalledWith(
          'Player is not initialized yet. Cannot send comment.',
        );

        (component as any).player = { currentTime: undefined } as any;
        component.inputCommentValue.set('   ');
        component.sendComment();

        const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
        component.inputCommentValue.set('a'.repeat(141));
        component.sendComment();
        expect(alertSpy).toHaveBeenCalledWith(
          'あり得ないことが起きています。HTMLを改竄していませんか？',
        );

        vi.spyOn(commentService, 'postComment').mockReturnValue(of({} as any));
        component.inputCommentValue.set('valid comment');
        component.commandInputRef.nativeElement.value = '';
        component.sendComment();
        expect((component as any).comments.length).toBeGreaterThan(0);

        // Cover this.player?.currentTime ?? 0 when this.player becomes null mid-function
        (component as any).player = { currentTime: 10 } as any;
        component.inputCommentValue.set('test comment');
        Object.defineProperty(component.commandInputRef.nativeElement, 'value', {
          get: () => {
            (component as any).player = null as any;
            return '';
          },
          configurable: true,
        });
        component.sendComment();
      });
    });

    describe('deleteVideo, removeTag, and insertStamp edge cases', () => {
      it('should return early from deleteVideo and removeTag if videoMetadata is null', () => {
        component.videoMetadata = null;
        component.deleteVideo();
        component.removeTag({ tag_id: 1, name: 'tag', status: 0 });
      });

      it('should handle insertStamp when comment length would exceed 140 or selections are null', () => {
        const input = component.commentInputRef.nativeElement;
        input.value = 'a'.repeat(135);
        component.insertStamp('longstampname');
        expect(input.value).toBe('a'.repeat(135));

        input.value = 'test ';
        Object.defineProperty(input, 'selectionStart', { value: null, configurable: true });
        Object.defineProperty(input, 'selectionEnd', { value: null, configurable: true });
        component.insertStamp('stamp1');
        expect(input.value).toBe('test :stamp1:');
      });
    });

    describe('parseUtcDate and initMetadata branches', () => {
      it('should parse date without timezone and return null for invalid date', () => {
        const validWithoutTz = (component as any).parseUtcDate('2024-01-01T12:00:00');
        expect(validWithoutTz).toBeInstanceOf(Date);

        const invalid = (component as any).parseUtcDate('invalid-date');
        expect(invalid).toBeNull();
      });

      it('should handle user icon revoke and null user_id in initMetadata', () => {
        component.userIconUrl = 'blob:test';
        const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL');
        const mockBlob = new Blob(['icon']);
        vi.spyOn(userService, 'getUserIcon').mockReturnValue(of(mockBlob));

        const mockVideo = {
          video_id: 'v1',
          user_id: 'u1',
          created_at: '2024-01-01T00:00:00Z',
          type: 'internal',
        };
        vi.spyOn(videoService, 'getVideoById').mockReturnValue(of(mockVideo as any));
        vi.spyOn(videoService, 'getLikes').mockReturnValue(of([]));
        vi.spyOn(authService, 'getUserID').mockReturnValue(of({ userId: 'u1' } as any));
        component.isEmbed = false;
        component.ngOnInit();
        expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:test');

        const mockVideoNoUser = {
          video_id: 'v1',
          user_id: '',
          created_at: '2024-01-01T00:00:00Z',
          type: 'internal',
        };
        vi.spyOn(videoService, 'getVideoById').mockReturnValue(of(mockVideoNoUser as any));
        component.ngOnInit();
      });

      it('should handle WebSocket message variations and userId null', () => {
        messagesSubject.next({ content: 'content only', timestamp: 1 });
        expect(
          (component as any).comments.some((c: { text: string }) => c.text === 'content only'),
        ).toBe(true);

        messagesSubject.next({ timestamp: 2 });
        expect((component as any).comments.some((c: { text: string }) => c.text === '')).toBe(true);

        vi.spyOn(authService, 'getUserID').mockReturnValue(of(null as any));
        vi.spyOn(videoService, 'getLikes').mockReturnValue(of(['u1']));
        component.isEmbed = false;
        component.ngOnInit();
        expect((component as any).userId).toBeNull();
        expect(component.isLiked).toBe(false);

        vi.spyOn(authService, 'getUserID').mockReturnValue(of({} as any));
        vi.spyOn(videoService, 'getLikes').mockReturnValue(of(['']));
        component.ngOnInit();
        expect((component as any).userId).toBeNull();

        component.videoMetadata = null;
        expect(component.isVideoOwner()).toBe(false);
      });
    });

    describe('Player initialization and Video.js 10 UI branches', () => {
      it('should handle embed token null and non-null branches', () => {
        (component as any).route.snapshot.queryParamMap.get = vi.fn().mockReturnValue(null);
        component.isEmbed = true;
        vi.spyOn(commentService, 'getEmbedComments').mockReturnValue(of([]));
        component.ngOnInit();
      });

      it('should handle playerElement null branches in initPlayer', () => {
        const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        component.videoMetadata = { video_id: 'v1', type: 'youtube' } as any;
        component.ytRef = undefined as any;
        (component as any).initPlayer();
        expect(consoleErrorSpy).toHaveBeenCalledWith('Player element not found!');

        component.videoMetadata = { video_id: 'v1', type: 'internal' } as any;
        component.hlsRef = undefined as any;
        (component as any).initPlayer();
        expect(consoleErrorSpy).toHaveBeenCalledWith('Player element not found!');
      });

      it('should handle Hls events and errors', () => {
        const mockHlsInstance = {
          loadSource: vi.fn(),
          attachMedia: vi.fn(),
          on: vi.fn(),
          once: vi.fn(),
          startLoad: vi.fn(),
          recoverMediaError: vi.fn(),
          destroy: vi.fn(),
        };
        (component as any).hls = mockHlsInstance;

        const videoEl = document.createElement('video');
        component.hlsRef = new ElementRef(videoEl);
        component.videoMetadata = { video_id: 'v1', type: 'internal' } as any;
        (component as any).initPlayer();

        const manifestCallback = mockHlsInstance.once.mock.calls.find(
          (c) => c[0] === Hls.Events.MANIFEST_PARSED,
        )?.[1];
        if (manifestCallback) {
          vi.spyOn(videoEl, 'play').mockImplementation(async () => {});
          manifestCallback();
        }

        const errorCallback = mockHlsInstance.on.mock.calls.find(
          (c) => c[0] === Hls.Events.ERROR,
        )?.[1];
        if (errorCallback) {
          errorCallback(Hls.Events.ERROR, { type: Hls.ErrorTypes.NETWORK_ERROR, fatal: false });
          errorCallback(Hls.Events.ERROR, { type: Hls.ErrorTypes.MEDIA_ERROR, fatal: true });
          expect(mockHlsInstance.recoverMediaError).toHaveBeenCalled();
          errorCallback(Hls.Events.ERROR, { type: 'OTHER_ERROR', fatal: true });
          expect(mockHlsInstance.destroy).toHaveBeenCalled();
          errorCallback(Hls.Events.ERROR, { type: 'OTHER_ERROR', fatal: false });
        }

        videoEl.dispatchEvent(new Event('error'));
        Object.defineProperty(videoEl, 'error', { value: { code: 1 }, configurable: true });
        videoEl.dispatchEvent(new Event('error'));
      });

      it('should handle Video.js 10 setup branches: non-embed, view count timer caps and comment toggle', () => {
        component.isEmbed = false;
        component.videoMetadata = { video_id: 'v1', duration: 2000, type: 'youtube' } as any;

        const mediaEl = document.createElement('video');
        component.initVideoJs(mediaEl);

        (component as any).hasCountedView = true;
        mediaEl.dispatchEvent(new Event('playing'));

        component.toggleCommentVisibility();
        expect(component.isCommentVisible).toBe(false);

        component.commentCanvasRef = null as any;
        component.setCommentVisibility(true);
        expect(component.isCommentVisible).toBe(true);
      });

      it('should handle initVideoJs in embed mode', () => {
        component.isEmbed = true;
        component.videoMetadata = { video_id: 'v1', duration: 100, type: 'internal' } as any;
        const mediaEl = document.createElement('video');
        component.initVideoJs(mediaEl);
        expect(component.isLoading).toBe(false);
      });

      it('should return thumbnailVttUrl for embed and non-embed modes', () => {
        (component as any).videoId = '';
        expect(component.thumbnailVttUrl).toBe('');

        (component as any).videoId = 'ABCD1234';
        component.isEmbed = false;
        expect(component.thumbnailVttUrl).toBe(
          `${environment.apiUrl}/api/videos/ABCD1234/vtt?token=`,
        );

        component.isEmbed = true;
        expect(component.thumbnailVttUrl).toBe(
          `${environment.apiUrl}/unauthApi/embed/ABCD1234/vtt?token=`,
        );
      });

      it('should clean up subscriptions and timers on destroy', () => {
        const unsubscribeSpy = vi.fn();
        const reactionUnsubscribeSpy = vi.fn();
        (component as any).commentSubscription = { unsubscribe: unsubscribeSpy };
        (component as any).reactionSubscription = { unsubscribe: reactionUnsubscribeSpy };
        (component as any).animationFrameId = 12345;
        (component as any).userIconUrl = 'blob:test-icon';
        const cancelAnimationFrameSpy = vi.spyOn(window, 'cancelAnimationFrame');
        const revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL');

        component.ngOnDestroy();
        expect(unsubscribeSpy).toHaveBeenCalled();
        expect(reactionUnsubscribeSpy).toHaveBeenCalled();
        expect(cancelAnimationFrameSpy).toHaveBeenCalledWith(12345);
        expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:test-icon');
      });

      it('should handle destroy when all optional resources are null', () => {
        (component as any).hls = null;
        (component as any).commentSubscription = null;
        (component as any).reactionSubscription = null;
        (component as any).animationFrameId = 0;
        (component as any).userIconUrl = '';
        component.ngOnDestroy();
      });

      it('should handle getVideoById returning null or undefined videoMetadata', () => {
        vi.spyOn(videoService, 'getVideoById').mockReturnValue(of(null as any));
        component.isEmbed = false;
        component.ngOnInit();
        expect(component.videoMetadata).toBeNull();
      });

      it('should cover token branches when token is provided in query params', () => {
        (component as any).route.snapshot.data = { embed: true };
        (component as any).route.snapshot.queryParamMap.get = vi
          .fn()
          .mockReturnValue('sample-token');
        component.isEmbed = true;
        vi.spyOn(commentService, 'getEmbedComments').mockReturnValue(of([]));
        component.ngOnInit();

        component.videoMetadata = { video_id: 'v1', type: 'internal' } as any;
        (component as any).initPlayer();

        // Native HLS with token
        vi.spyOn(Hls, 'isSupported').mockReturnValue(false);
        const video = component.hlsRef!.nativeElement;
        vi.spyOn(video, 'canPlayType').mockReturnValue('probably');
        vi.spyOn(video, 'addEventListener').mockImplementation(() => {});
        (component as any).initPlayer();
        expect(video.src).toContain('sample-token');
      });

      it('should cover all Hls error and manifest parsed branches including null hls', () => {
        vi.spyOn(Hls, 'isSupported').mockReturnValue(true);
        const onSpy = vi.spyOn(Hls.prototype, 'on').mockImplementation(() => {});
        const onceSpy = vi.spyOn(Hls.prototype, 'once').mockImplementation(() => {});
        vi.spyOn(Hls.prototype, 'loadSource').mockImplementation(() => {});
        vi.spyOn(Hls.prototype, 'attachMedia').mockImplementation(() => {});
        vi.spyOn(Hls.prototype, 'startLoad').mockImplementation(() => {});
        vi.spyOn(Hls.prototype, 'recoverMediaError').mockImplementation(() => {});
        vi.spyOn(Hls.prototype, 'destroy').mockImplementation(() => {});
        vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

        component.videoMetadata = { video_id: 'v1', type: 'internal' } as any;
        (component as any).initPlayer();

        const errorCalls = onSpy.mock.calls.filter((call) => call[0] === Hls.Events.ERROR);
        const errorCallback = errorCalls[errorCalls.length - 1][1] as Function;

        (component as any).hls = null;
        errorCallback(Hls.Events.ERROR, {
          type: Hls.ErrorTypes.NETWORK_ERROR,
          response: { code: 403 },
        });
        errorCallback(Hls.Events.ERROR, { type: Hls.ErrorTypes.NETWORK_ERROR, fatal: false });
        errorCallback(Hls.Events.ERROR, { type: Hls.ErrorTypes.NETWORK_ERROR, fatal: true });
        errorCallback(Hls.Events.ERROR, { type: Hls.ErrorTypes.MEDIA_ERROR, fatal: true });
        errorCallback(Hls.Events.ERROR, { type: 'OTHER_ERROR', fatal: true });
        errorCallback(Hls.Events.ERROR, { type: 'OTHER_ERROR', fatal: false });

        const onceCalls = onceSpy.mock.calls.filter(
          (call) => call[0] === Hls.Events.MANIFEST_PARSED,
        );
        if (onceCalls.length > 0) {
          const manifestParsedCallback = onceCalls[onceCalls.length - 1][1] as Function;
          const video = component.hlsRef!.nativeElement;
          Object.defineProperty(video, 'paused', { value: true, configurable: true });
          manifestParsedCallback();
        }
      });

      it('should cover video.onerror branches', () => {
        vi.spyOn(Hls, 'isSupported').mockReturnValue(false);
        const video = component.hlsRef!.nativeElement;
        vi.spyOn(video, 'canPlayType').mockReturnValue('probably');
        vi.spyOn(video, 'addEventListener').mockImplementation(() => {});
        vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

        (component as any).initPlayer();

        Object.defineProperty(video, 'error', { value: null, configurable: true });
        video.onerror?.(new Event('error'));

        Object.defineProperty(video, 'error', { value: { code: 1 }, configurable: true });
        video.onerror?.(new Event('error'));

        Object.defineProperty(video, 'error', { value: { code: 2 }, configurable: true });
        video.onerror?.(new Event('error'));
      });
    });
  });

  describe('Comment list feature', () => {
    it('should be closed by default with timestamp asc sort and auto-scroll enabled', () => {
      expect(component.isCommentListOpen).toBe(false);
      expect(component.commentSortKey).toBe('timestamp');
      expect(component.commentSortOrder).toBe('asc');
      expect(component.isAutoScrollEnabled).toBe(true);
      expect(fixture.nativeElement.querySelector('.comment-list-panel')).toBeNull();
      expect(
        fixture.nativeElement
          .querySelector('.player-container')
          .classList.contains('comment-list-open'),
      ).toBe(false);
    });

    it('should open and close comment list via unified downward toggle bar without close button', () => {
      // Legacy PC side toggle and close button must not be rendered
      expect(fixture.nativeElement.querySelector('.comment-list-toggle-btn')).toBeNull();
      expect(fixture.nativeElement.querySelector('.comment-list-pc-toggle-bar')).toBeNull();
      expect(fixture.nativeElement.querySelector('.comment-list-close-btn')).toBeNull();

      const toggleBar = fixture.nativeElement.querySelector(
        '.comment-list-toggle-bar',
      ) as HTMLButtonElement;
      expect(toggleBar).toBeTruthy();
      expect(toggleBar.textContent).toContain('コメント一覧表示');
      expect(
        toggleBar.querySelector('.comment-list-toggle-chevron')?.textContent?.trim(),
      ).toBe('expand_more');
      expect(toggleBar.classList.contains('open')).toBe(false);

      // Click to expand downward
      toggleBar.click();
      fixture.detectChanges();
      expect(component.isCommentListOpen).toBe(true);
      expect(fixture.nativeElement.querySelector('.comment-list-panel')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('.comment-list-close-btn')).toBeNull();
      expect(toggleBar.classList.contains('open')).toBe(true);
      expect(
        toggleBar.querySelector('.comment-list-toggle-chevron')?.textContent?.trim(),
      ).toBe('expand_less');
      expect(
        fixture.nativeElement
          .querySelector('.player-container')
          .classList.contains('comment-list-open'),
      ).toBe(true);
      expect(fixture.nativeElement.querySelector('.comment-list-empty')?.textContent?.trim()).toBe(
        'コメントはまだありません',
      );

      // Click again to collapse -> animates closed until animationend
      toggleBar.click();
      fixture.detectChanges();
      expect(component.isCommentListOpen).toBe(false);
      expect(component.isCommentListClosing).toBe(true);
      const closingPanel = fixture.nativeElement.querySelector('.comment-list-panel') as HTMLElement;
      expect(closingPanel).toBeTruthy();
      expect(closingPanel.classList.contains('closing')).toBe(true);
      expect(toggleBar.classList.contains('open')).toBe(true);
      expect(
        toggleBar.querySelector('.comment-list-toggle-chevron')?.textContent?.trim(),
      ).toBe('expand_more');

      closingPanel.dispatchEvent(new Event('animationend'));
      fixture.detectChanges();
      expect(component.isCommentListClosing).toBe(false);
      expect(fixture.nativeElement.querySelector('.comment-list-panel')).toBeNull();
      expect(toggleBar.classList.contains('open')).toBe(false);
    });

    it('should render mat-select sort control and borderless SVG arrow-only order toggle button', () => {
      component.toggleCommentList();
      fixture.detectChanges();

      const matSelectDe = fixture.debugElement.query(By.css('.comment-sort-select mat-select'));
      expect(matSelectDe).toBeTruthy();

      const sortOrderBtn = fixture.nativeElement.querySelector(
        '.sort-order-btn',
      ) as HTMLButtonElement;
      const ascArrow = sortOrderBtn.querySelector('svg.sort-arrow-asc') as SVGElement;
      const descArrow = sortOrderBtn.querySelector('svg.sort-arrow-desc') as SVGElement;

      expect(ascArrow).toBeTruthy();
      expect(descArrow).toBeTruthy();
      expect(sortOrderBtn.textContent?.trim()).toBe('');
      expect(ascArrow.classList.contains('active')).toBe(true);
      expect(descArrow.classList.contains('active')).toBe(false);

      sortOrderBtn.click();
      fixture.detectChanges();
      expect(component.commentSortOrder).toBe('desc');
      expect(ascArrow.classList.contains('active')).toBe(false);
      expect(descArrow.classList.contains('active')).toBe(true);

      const setSortKeySpy = vi.spyOn(component, 'setCommentSortKey');
      matSelectDe.triggerEventHandler('selectionChange', { value: 'createdAt' });
      fixture.detectChanges();
      expect(setSortKeySpy).toHaveBeenCalledWith('createdAt');
      expect(component.commentSortKey).toBe('createdAt');
      expect(component.isAutoScrollEnabled).toBe(false);
    });

    it('should format timestamps properly including edge cases', () => {
      expect(component.formatTimestamp(0)).toBe('00:00');
      expect(component.formatTimestamp(-5)).toBe('00:00');
      expect(component.formatTimestamp(Number.NaN)).toBe('00:00');
      expect(component.formatTimestamp(5.9)).toBe('00:05');
      expect(component.formatTimestamp(65)).toBe('01:05');
      expect(component.formatTimestamp(3665)).toBe('1:01:05');
    });

    it('should render only comment content and playback time in each row', () => {
      const c1 = new Comment('最初のコメント', 5, 'red', stampService, '2026-01-01T00:00:02Z');
      const c2 = new Comment('次のコメント', 65, 'blue', stampService, '2026-01-01T00:00:01Z');
      (component as any).comments = [c2, c1];
      component.updateSortedComments();
      component.toggleCommentList();
      fixture.detectChanges();

      const items = Array.from(
        fixture.nativeElement.querySelectorAll('.comment-list-item'),
      ) as HTMLButtonElement[];
      expect(items.length).toBe(2);
      expect(items[0].children.length).toBe(2);
      expect(items[0].querySelector('.comment-list-text')?.textContent?.trim()).toBe(
        '最初のコメント',
      );
      expect(items[0].querySelector('.comment-list-time')?.textContent?.trim()).toBe('00:05');
      expect(items[1].children.length).toBe(2);
      expect(items[1].querySelector('.comment-list-text')?.textContent?.trim()).toBe(
        '次のコメント',
      );
      expect(items[1].querySelector('.comment-list-time')?.textContent?.trim()).toBe('01:05');
    });

    it('should seek video to clicked comment timestamp and guard null player / negative time', () => {
      const c1 = new Comment('jump here', 42.5, '', stampService, '2026-01-01T00:00:01Z');
      const cNeg = new Comment('negative', -3, '', stampService, '2026-01-01T00:00:02Z');
      (component as any).comments = [c1, cNeg];
      component.updateSortedComments();
      component.toggleCommentList();
      fixture.detectChanges();

      // Guard when player is null
      (component as any).player = null;
      component.seekToComment(c1);
      expect(component.activeCommentId).not.toBe(c1.id);

      const mockPlayer = { currentTime: 0 } as any;
      (component as any).player = mockPlayer;

      const items = Array.from(
        fixture.nativeElement.querySelectorAll('.comment-list-item'),
      ) as HTMLButtonElement[];
      // sortedComments: [cNeg (-3), c1 (42.5)]
      items[1].click();
      expect(mockPlayer.currentTime).toBe(42.5);
      expect(component.activeCommentId).toBe(c1.id);

      items[0].click();
      expect(mockPlayer.currentTime).toBe(0);
      expect(component.activeCommentId).toBe(cNeg.id);
    });

    it('should sort by timestamp and createdAt in both asc and desc orders with tie-breakers', () => {
      const cA = new Comment('A', 20, '', stampService, '2026-01-01T00:00:03Z');
      const cB = new Comment('B', 10, '', stampService, '2026-01-01T00:00:02Z');
      const cC = new Comment('C', 10, '', stampService, '2026-01-01T00:00:01Z');
      const cD = new Comment('D', 10, '', stampService, '2026-01-01T00:00:01Z');
      (component as any).comments = [cA, cB, cD, cC];
      component.updateSortedComments();

      // Default: timestamp asc, tie-break createdAt asc, id asc
      expect(component.sortedComments.map((c) => c.text)).toEqual(['C', 'D', 'B', 'A']);

      // Setting same key/order should be no-op
      component.setCommentSortKey('timestamp');
      component.setCommentSortOrder('asc');
      expect(component.sortedComments.map((c) => c.text)).toEqual(['C', 'D', 'B', 'A']);

      // Toggle order -> timestamp desc
      component.toggleCommentSortOrder();
      expect(component.commentSortOrder).toBe('desc');
      expect(component.sortedComments.map((c) => c.text)).toEqual(['A', 'B', 'D', 'C']);

      // Switch to createdAt (still desc) -> auto-scroll disabled
      component.setCommentSortKey('createdAt');
      expect(component.commentSortKey).toBe('createdAt');
      expect(component.isAutoScrollEnabled).toBe(false);
      expect(component.activeCommentId).toBeNull();
      expect(component.sortedComments.map((c) => c.text)).toEqual(['A', 'B', 'D', 'C']);

      // createdAt asc via setCommentSortOrder
      component.setCommentSortOrder('asc');
      expect(component.sortedComments.map((c) => c.text)).toEqual(['C', 'D', 'B', 'A']);

      // Verify tie-breaking for createdAt with same timestamp and createdAt
      const cE = new Comment('E', 5, '', stampService, '2026-01-01T00:00:01Z');
      const cF = new Comment('F', 5, '', stampService, '2026-01-01T00:00:01Z');
      (component as any).comments = [cF, cC, cE];
      component.updateSortedComments();
      expect(component.sortedComments.map((c) => c.text)).toEqual(['E', 'F', 'C']);

      // Switch back to timestamp -> auto-scroll re-enabled
      component.setCommentSortKey('timestamp');
      expect(component.isAutoScrollEnabled).toBe(true);
    });

    it('should update sortedComments when receiving WebSocket comment or sending comment', () => {
      const mockPlayer = { currentTime: 5 } as any;
      (component as any).player = mockPlayer;

      messagesSubject.next({
        comment: 'ws-late',
        timestamp: 30,
        command: '',
        created_at: '2026-01-01T00:00:10Z',
      });
      expect(component.sortedComments.map((c) => c.text)).toEqual(['ws-late']);

      vi.spyOn(commentService, 'postComment').mockReturnValue(of({} as any));
      component.inputCommentValue.set('sent-early');
      component.commandInputRef.nativeElement.value = '';
      component.sendComment();
      expect(component.sortedComments.map((c) => c.text)).toEqual(['sent-early', 'ws-late']);
    });

    it('should load comments with created_at into sortedComments in both normal and embed modes', () => {
      vi.spyOn(component, 'initPlayer').mockImplementation(() => {});
      vi.spyOn(component, 'startCommentLoop').mockImplementation(() => {});
      vi.spyOn(commentService, 'getComments').mockReturnValue(
        of([
          { comment: 'second', timestamp: 20, command: '', created_at: '2026-01-01T00:00:02Z' },
          { comment: 'first', timestamp: 5, command: '', created_at: '2026-01-01T00:00:01Z' },
        ] as any),
      );

      component.ngOnInit();
      expect(component.sortedComments.map((c) => c.text)).toEqual(['first', 'second']);

      (component as any).comments = [];
      vi.spyOn(commentService, 'getEmbedComments').mockReturnValue(
        of([
          {
            comment: 'embed-second',
            timestamp: 30,
            command: '',
            created_at: '2026-01-01T00:00:02Z',
          },
          {
            comment: 'embed-first',
            timestamp: 10,
            command: '',
            created_at: '2026-01-01T00:00:01Z',
          },
        ] as any),
      );
      vi.spyOn(component['route'], 'snapshot', 'get').mockReturnValue({
        data: { embed: true },
        queryParamMap: { get: () => 'tok' },
      } as any);
      component.ngOnInit();
      expect(component.sortedComments.map((c) => c.text)).toEqual(['embed-first', 'embed-second']);
    });

    it('should auto-scroll in timestamp asc and desc modes and disable auto-scroll in createdAt mode', () => {
      const c1 = new Comment('c1', 10, '', stampService, '2026-01-01T00:00:01Z');
      const c2 = new Comment('c2', 20, '', stampService, '2026-01-01T00:00:02Z');
      const c3 = new Comment('c3', 30, '', stampService, '2026-01-01T00:00:03Z');
      (component as any).comments = [c1, c2, c3];
      component.updateSortedComments();

      // When closed, syncCommentListScroll should do nothing
      component.syncCommentListScroll(25);
      expect(component.activeCommentId).toBeNull();

      // Open panel and mock scrollable dimensions
      component.toggleCommentList();
      fixture.detectChanges();
      const container = component.commentListBodyRef!.nativeElement;
      Object.defineProperty(container, 'clientHeight', { value: 100, configurable: true });
      Object.defineProperty(container, 'scrollHeight', { value: 300, configurable: true });
      const items = Array.from(
        container.querySelectorAll('.comment-list-item'),
      ) as HTMLElement[];
      items.forEach((el, idx) => {
        Object.defineProperty(el, 'offsetTop', { value: idx * 60, configurable: true });
        Object.defineProperty(el, 'offsetHeight', { value: 60, configurable: true });
      });

      // Before all comments in asc -> scrollTop = 0, activeCommentId = null
      container.scrollTop = 99;
      component.syncCommentListScroll(5, true);
      expect(component.activeCommentId).toBeNull();
      expect(container.scrollTop).toBe(0);

      // At 25s in asc -> targetIndex = 1 (c2, offsetTop=60, offsetHeight=60, clientHeight=100 => desired 20)
      component.syncCommentListScroll(25, true);
      expect(component.activeCommentId).toBe(c2.id);
      expect(container.scrollTop).toBe(20);

      // Redundant sync with same active comment should skip scrolling unless force = true
      container.scrollTop = 77;
      component.syncCommentListScroll(26);
      expect(container.scrollTop).toBe(77);
      component.syncCommentListScroll(26, true);
      expect(container.scrollTop).toBe(20);

      // Switch to desc: [c3(30), c2(20), c1(10)]
      component.setCommentSortOrder('desc');
      // Before all comments in desc -> scrollTop = maxScrollTop (200)
      component.syncCommentListScroll(5, true);
      expect(component.activeCommentId).toBeNull();
      expect(container.scrollTop).toBe(200);

      // At 25s in desc -> targetIndex = 1 (c2, offsetTop=60)
      component.syncCommentListScroll(25, true);
      expect(component.activeCommentId).toBe(c2.id);
      expect(container.scrollTop).toBe(60);

      // Switch to createdAt -> auto-scroll disabled
      component.setCommentSortKey('createdAt');
      container.scrollTop = 123;
      component.syncCommentListScroll(35, true);
      expect(component.isAutoScrollEnabled).toBe(false);
      expect(component.activeCommentId).toBeNull();
      expect(container.scrollTop).toBe(123);

      // Cover guard branches: missing commentListBodyRef and missing item element
      component.setCommentSortKey('timestamp');
      const originalRef = component.commentListBodyRef;
      component.commentListBodyRef = undefined;
      component.syncCommentListScroll(25, true);
      component.commentListBodyRef = originalRef;
      vi.spyOn(container, 'querySelectorAll').mockReturnValue([] as any);
      component.syncCommentListScroll(25, true);
    });

    it('should sync scroll via timeupdate/seeked events and startCommentLoop', () => {
      const c1 = new Comment('c1', 10, '', stampService, '2026-01-01T00:00:01Z');
      (component as any).comments = [c1];
      component.updateSortedComments();
      component.toggleCommentList();
      fixture.detectChanges();

      const syncSpy = vi.spyOn(component, 'syncCommentListScroll');
      const mediaEl = document.createElement('video');
      component.initVideoJs(mediaEl);

      Object.defineProperty(mediaEl, 'currentTime', { value: 12, configurable: true });
      mediaEl.dispatchEvent(new Event('timeupdate'));
      expect(syncSpy).toHaveBeenCalledWith(12);

      mediaEl.dispatchEvent(new Event('seeked'));
      expect(syncSpy).toHaveBeenCalledWith(12, true);

      // startCommentLoop also calls syncCommentListScroll when open & enabled
      syncSpy.mockClear();
      let called = false;
      vi.stubGlobal(
        'requestAnimationFrame',
        vi.fn().mockImplementation((cb) => {
          if (!called) {
            called = true;
            cb();
          }
          return 999;
        }),
      );
      (component as any).ctx = { clearRect: vi.fn() };
      (component as any).player = { currentTime: 15 };
      (component as any).comments = [{ draw: vi.fn() }];
      (component as any).reactions = [];
      component.startCommentLoop();
      expect(syncSpy).toHaveBeenCalledWith(15);
    });

    it('should re-sync auto-scroll when expand animation ends only if open and enabled', () => {
      const syncSpy = vi.spyOn(component, 'syncCommentListScroll');

      // Closed -> no-op
      component.onCommentListAnimationEnd();
      expect(syncSpy).not.toHaveBeenCalled();

      // Open with timestamp sort -> re-syncs with force = true
      (component as any).player = { currentTime: 22 };
      component.toggleCommentList();
      fixture.detectChanges();
      syncSpy.mockClear();

      const panel = fixture.nativeElement.querySelector('.comment-list-panel') as HTMLElement;
      expect(panel).toBeTruthy();
      panel.dispatchEvent(new Event('animationend'));
      expect(syncSpy).toHaveBeenCalledWith(22, true);

      // Cover null player fallback
      (component as any).player = null;
      syncSpy.mockClear();
      panel.dispatchEvent(new Event('animationend'));
      expect(syncSpy).toHaveBeenCalledWith(0, true);

      // Sorted by createdAt (auto-scroll disabled) -> no-op
      component.setCommentSortKey('createdAt');
      syncSpy.mockClear();
      panel.dispatchEvent(new Event('animationend'));
      expect(syncSpy).not.toHaveBeenCalled();

      // Bubbled child animationend event is ignored
      const childEl = document.createElement('div');
      panel.appendChild(childEl);
      component.isCommentListClosing = true;
      childEl.dispatchEvent(new Event('animationend', { bubbles: true }));
      expect(component.isCommentListClosing).toBe(true);
      expect(syncSpy).not.toHaveBeenCalled();
    });

    it('should handle reduced motion, null defaultView, and reopening while closing', () => {
      // Opening while auto-scroll is disabled (createdAt sort) skips sync
      component.setCommentSortKey('createdAt');
      const syncSpy = vi.spyOn(component, 'syncCommentListScroll');
      component.toggleCommentList();
      expect(component.isCommentListOpen).toBe(true);
      expect(syncSpy).not.toHaveBeenCalled();

      // Reduced motion skips closing animation immediately
      (component as any).document = {
        defaultView: {
          matchMedia: vi.fn().mockReturnValue({ matches: true }),
        },
      };
      component.toggleCommentList();
      expect(component.isCommentListOpen).toBe(false);
      expect(component.isCommentListClosing).toBe(false);

      // Re-open, then close with null defaultView -> falls back to animating closed
      component.toggleCommentList();
      (component as any).document = { defaultView: null };
      component.toggleCommentList();
      expect(component.isCommentListOpen).toBe(false);
      expect(component.isCommentListClosing).toBe(true);

      // Re-opening while closing cancels closing state cleanly
      component.toggleCommentList();
      expect(component.isCommentListOpen).toBe(true);
      expect(component.isCommentListClosing).toBe(false);
    });

    it('should render horizontal 3-dot menu only for comments owned by logged-in user', () => {
      const ownComment = new Comment(
        'mine',
        10,
        '',
        stampService,
        '2026-01-01T00:00:01Z',
        'user',
        1,
      );
      const otherComment = new Comment(
        'other',
        20,
        '',
        stampService,
        '2026-01-01T00:00:02Z',
        'another-user',
        2,
      );
      (component as any).userId = 'user';
      (component as any).comments = [ownComment, otherComment];
      component.updateSortedComments();
      component.toggleCommentList();
      fixture.detectChanges();

      const rows = Array.from(
        fixture.nativeElement.querySelectorAll('.comment-list-row'),
      ) as HTMLElement[];
      expect(rows.length).toBe(2);
      const ownMenuBtn = rows[0].querySelector('.comment-more-options-btn') as HTMLButtonElement;
      expect(ownMenuBtn).toBeTruthy();
      expect(ownMenuBtn.querySelector('mat-icon')?.textContent?.trim()).toBe('more_horiz');
      expect(rows[1].querySelector('.comment-more-options-btn')).toBeNull();

      // When userId is null, no menu buttons are shown
      (component as any).userId = null;
      fixture.changeDetectorRef.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('.comment-more-options-btn').length).toBe(0);
    });

    it('should toggle comment popup menu and close when clicking outside', () => {
      const ownComment = new Comment(
        'mine',
        10,
        '',
        stampService,
        '2026-01-01T00:00:01Z',
        'user',
        1,
      );
      (component as any).userId = 'user';
      (component as any).comments = [ownComment];
      component.updateSortedComments();
      component.toggleCommentList();
      fixture.detectChanges();

      const menuBtn = fixture.nativeElement.querySelector(
        '.comment-more-options-btn',
      ) as HTMLButtonElement;
      menuBtn.click();
      fixture.detectChanges();
      expect(component.openCommentMenuId).toBe(ownComment.id);
      expect(fixture.nativeElement.querySelector('.comment-more-popup')).toBeTruthy();

      // Clicking inside menu wrapper keeps it open
      const popupEl = fixture.nativeElement.querySelector('.comment-more-popup') as HTMLElement;
      component.onDocumentClick({ target: popupEl } as unknown as MouseEvent);
      expect(component.openCommentMenuId).toBe(ownComment.id);

      // Clicking outside closes it
      const outsideEl = document.createElement('div');
      component.onDocumentClick({ target: outsideEl } as unknown as MouseEvent);
      expect(component.openCommentMenuId).toBeNull();

      // Clicking toggle button twice opens then closes
      menuBtn.click();
      expect(component.openCommentMenuId).toBe(ownComment.id);
      menuBtn.click();
      expect(component.openCommentMenuId).toBeNull();
    });

    it('should delete comment after confirmation and handle cancel, error, and null commentId', () => {
      const c1 = new Comment('mine', 10, '', stampService, '2026-01-01T00:00:01Z', 'user', 101);
      const cNoId = new Comment(
        'no-id',
        15,
        '',
        stampService,
        '2026-01-01T00:00:02Z',
        'user',
        null,
      );
      (component as any).userId = 'user';
      (component as any).comments = [c1, cNoId];
      component.updateSortedComments();
      component.toggleCommentList();
      fixture.detectChanges();

      // Early return when commentId is null
      const deleteSpy = vi.spyOn(commentService, 'deleteComment').mockReturnValue(of({}));
      const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
      component.deleteComment(cNoId);
      expect(confirmSpy).not.toHaveBeenCalled();
      expect(deleteSpy).not.toHaveBeenCalled();

      // Cancel confirmation
      confirmSpy.mockReturnValue(false);
      component.deleteComment(c1);
      expect(confirmSpy).toHaveBeenCalledWith(
        '本当にこのコメントを削除しますか？\nこの操作は取り消せません。',
      );
      expect(deleteSpy).not.toHaveBeenCalled();

      // Error handling
      confirmSpy.mockReturnValue(true);
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      deleteSpy.mockReturnValueOnce(throwError(() => new Error('Delete failed')));
      component.deleteComment(c1);
      expect(errorSpy).toHaveBeenCalled();
      expect(alertSpy).toHaveBeenCalledWith('コメントの削除に失敗しました。');
      expect((component as any).comments.length).toBe(2);

      // Success removes comment and clears activeCommentId & editingCommentId
      component.activeCommentId = c1.id;
      component.editingCommentId = c1.id;
      deleteSpy.mockReturnValueOnce(of({}));
      component.deleteComment(c1);
      expect(deleteSpy).toHaveBeenCalledWith('ABCD1234', 101);
      expect((component as any).comments.map((c: Comment) => c.id)).toEqual([cNoId.id]);
      expect(component.sortedComments.map((c) => c.id)).toEqual([cNoId.id]);
      expect(component.activeCommentId).toBeNull();
      expect(component.editingCommentId).toBeNull();
    });

    it('should support inline editing with check button visibility, Enter, Escape, IME guard, and close cleanup', () => {
      const c1 = new Comment('original', 10, '', stampService, '2026-01-01T00:00:01Z', 'user', 55);
      (component as any).userId = 'user';
      (component as any).comments = [c1];
      component.updateSortedComments();
      component.toggleCommentList();
      fixture.detectChanges();

      // Open menu and click edit button
      const menuBtn = fixture.nativeElement.querySelector(
        '.comment-more-options-btn',
      ) as HTMLButtonElement;
      menuBtn.click();
      fixture.detectChanges();

      const editBtn = fixture.nativeElement.querySelector('.edit-comment-btn') as HTMLButtonElement;
      editBtn.click();
      fixture.detectChanges();

      expect(component.openCommentMenuId).toBeNull();
      expect(component.editingCommentId).toBe(c1.id);
      const inputEl = fixture.nativeElement.querySelector(
        '.comment-edit-input',
      ) as HTMLInputElement;
      expect(inputEl).toBeTruthy();
      expect(inputEl.value).toBe('original');
      // Unchanged -> check button hidden
      expect(fixture.nativeElement.querySelector('.comment-edit-confirm-btn')).toBeNull();

      // Modified -> check button shown
      inputEl.value = 'modified';
      inputEl.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(component.editingCommentText).toBe('modified');
      expect(fixture.nativeElement.querySelector('.comment-edit-confirm-btn')).toBeTruthy();

      // Reverted to original -> check button hidden
      inputEl.value = 'original';
      inputEl.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.comment-edit-confirm-btn')).toBeNull();
      // Confirm while unmodified is a no-op
      component.confirmEditComment(c1);
      expect(component.editingCommentId).toBe(c1.id);

      // Whitespace only -> check button hidden
      inputEl.value = '   ';
      inputEl.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.comment-edit-confirm-btn')).toBeNull();

      // IME composing Enter should not confirm
      inputEl.value = 'changed';
      inputEl.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      component.onEditCommentEnter(
        { isComposing: true, preventDefault: vi.fn() } as unknown as Event,
        c1,
      );
      expect(component.editingCommentId).toBe(c1.id);

      // Non-composing Enter confirms and exits edit mode
      const preventDefault = vi.fn();
      component.onEditCommentEnter({ isComposing: false, preventDefault } as unknown as Event, c1);
      expect(preventDefault).toHaveBeenCalled();
      expect(component.editingCommentId).toBeNull();

      // Confirm via check button click
      component.startEditComment(c1);
      fixture.detectChanges();
      const inputEl2 = fixture.nativeElement.querySelector(
        '.comment-edit-input',
      ) as HTMLInputElement;
      inputEl2.value = 'updated again';
      inputEl2.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      const confirmBtn = fixture.nativeElement.querySelector(
        '.comment-edit-confirm-btn',
      ) as HTMLButtonElement;
      confirmBtn.click();
      fixture.detectChanges();
      expect(component.editingCommentId).toBeNull();
      expect(c1.text).toBe('updated again');
      expect(fixture.nativeElement.querySelector('.comment-list-text')?.textContent?.trim()).toBe(
        'updated again',
      );

      // Escape cancels edit mode
      component.startEditComment(c1);
      fixture.detectChanges();
      const inputEl3 = fixture.nativeElement.querySelector(
        '.comment-edit-input',
      ) as HTMLInputElement;
      inputEl3.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(component.editingCommentId).toBeNull();

      // Closing comment list cancels edit mode and closes open menu
      component.startEditComment(c1);
      component.openCommentMenuId = c1.id;
      component.toggleCommentList();
      expect(component.isCommentListOpen).toBe(false);
      expect(component.openCommentMenuId).toBeNull();
      expect(component.editingCommentId).toBeNull();
    });

    it('should preserve edited text on async patchComment, update canvas draw, and guard null/error', () => {
      const c1 = new Comment('before', 10, '', stampService, '2026-01-01T00:00:01Z', 'user', 77);
      const cNoId = new Comment(
        'no-id',
        20,
        '',
        stampService,
        '2026-01-01T00:00:02Z',
        'user',
        null,
      );
      (component as any).userId = 'user';
      (component as any).comments = [c1, cNoId];
      component.updateSortedComments();
      component.toggleCommentList();
      fixture.detectChanges();

      // Guard when commentId is null
      const patchSpy = vi.spyOn(commentService, 'patchComment');
      component.startEditComment(cNoId);
      component.editingCommentText = 'edited no id';
      component.confirmEditComment(cNoId);
      expect(patchSpy).not.toHaveBeenCalled();

      // Async success preserves text (never empty) and updates rendered segments
      const patchSubject = new Subject<any>();
      patchSpy.mockReturnValueOnce(patchSubject.asObservable());
      component.startEditComment(c1);
      component.editingCommentText = 'after async edit';
      component.confirmEditComment(c1);
      expect(patchSpy).toHaveBeenCalledWith('ABCD1234', 77, 'after async edit');
      // Still editing until API responds
      expect(component.editingCommentId).toBe(c1.id);

      patchSubject.next({});
      patchSubject.complete();
      fixture.detectChanges();

      expect(component.editingCommentId).toBeNull();
      expect(c1.text).toBe('after async edit');
      expect(fixture.nativeElement.querySelector('.comment-list-text')?.textContent?.trim()).toBe(
        'after async edit',
      );
      const mockCtx = {
        save: vi.fn(),
        restore: vi.fn(),
        strokeText: vi.fn(),
        fillText: vi.fn(),
        measureText: vi.fn().mockReturnValue({ width: 50 }),
      } as unknown as CanvasRenderingContext2D;
      c1.draw(mockCtx, 10);
      expect(mockCtx.strokeText).toHaveBeenCalledWith(
        'after async edit',
        expect.any(Number),
        expect.any(Number),
      );
      expect(mockCtx.fillText).toHaveBeenCalledWith(
        'after async edit',
        expect.any(Number),
        expect.any(Number),
      );

      // Error branch alerts and keeps previous comment text
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      patchSpy.mockReturnValueOnce(throwError(() => new Error('Patch failed')));
      component.startEditComment(c1);
      component.editingCommentText = 'will fail';
      component.confirmEditComment(c1);
      expect(errorSpy).toHaveBeenCalled();
      expect(alertSpy).toHaveBeenCalledWith('コメントの編集に失敗しました。');
      expect(c1.text).toBe('after async edit');
    });

    it('should assign userId and returned comment_id when sending a comment', () => {
      (component as any).userId = 'me';
      (component as any).player = { currentTime: 12 };
      (component as any).comments = [];
      vi.spyOn(commentService, 'postComment').mockReturnValue(of({ comment_id: 999 } as any));

      component.inputCommentValue.set('my comment');
      component.commandInputRef.nativeElement.value = '';
      component.sendComment();

      const created = (component as any).comments[0] as Comment;
      expect(created.userId).toBe('me');
      expect(created.commentId).toBe(999);
    });
  });

  describe('Remaining branch coverage for 100%', () => {
    it('should omit origin on YouTube source when document.defaultView is null', () => {
      component.videoMetadata = {
        video_id: 'ABCD1234',
        title: 'Test YouTube',
        user_id: 'user',
        description: 'desc',
        duration: 40,
        type: 'youtube',
        video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      } as Video;
      fixture.changeDetectorRef.detectChanges();
      vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

      (component as any).document = { defaultView: null };
      component.initPlayer();

      const ytConfig = (component.ytRef?.nativeElement.source as any)?.engine?.youtube;
      expect(ytConfig).toEqual({ rel: 0, iv_load_policy: 3 });
      expect('origin' in ytConfig).toBe(false);
    });

    it('should not call video.play after HLS 403 recovery when video was paused', () => {
      vi.spyOn(Hls, 'isSupported').mockReturnValue(true);
      vi.spyOn(Hls.prototype, 'loadSource').mockImplementation(() => {});
      vi.spyOn(Hls.prototype, 'attachMedia').mockImplementation(() => {});
      const onSpy = vi.spyOn(Hls.prototype, 'on').mockImplementation(() => {});
      const onceSpy = vi.spyOn(Hls.prototype, 'once').mockImplementation(() => {});
      vi.spyOn(component as any, 'initVideoJs').mockImplementation(() => {});

      const video = component.hlsRef!.nativeElement;
      video.currentTime = 12;
      Object.defineProperty(video, 'paused', { value: true, configurable: true });
      const playSpy = vi.spyOn(video, 'play').mockImplementation(async () => {});

      component.initPlayer();

      const errorCallback = onSpy.mock.calls.filter((call) => call[0] === Hls.Events.ERROR).at(-1)![1] as Function;
      errorCallback(Hls.Events.ERROR, {
        type: Hls.ErrorTypes.NETWORK_ERROR,
        response: { code: 403 },
      });

      const manifestParsedCallback = onceSpy.mock.calls
        .filter((call) => call[0] === Hls.Events.MANIFEST_PARSED)
        .at(-1)![1] as Function;
      video.currentTime = 0;
      manifestParsedCallback();

      expect(video.currentTime).toBe(12);
      expect(playSpy).not.toHaveBeenCalled();
    });

    it('should ignore native HLS error events when video.error is null or non-expiry code', () => {
      const video = component.hlsRef!.nativeElement;
      vi.spyOn(Hls, 'isSupported').mockReturnValue(false);
      vi.spyOn(video, 'canPlayType').mockReturnValue('probably');
      const addEventListenerSpy = vi.spyOn(video, 'addEventListener').mockImplementation(() => {});
      const playSpy = vi.spyOn(video, 'play').mockImplementation(async () => {});

      component.initPlayer();

      const errorCallback = addEventListenerSpy.mock.calls
        .filter((call) => call[0] === 'error')
        .at(-1)![1] as Function;

      Object.defineProperty(video, 'error', { value: null, configurable: true });
      errorCallback(new Event('error'));
      Object.defineProperty(video, 'error', { value: { code: 1 }, configurable: true });
      errorCallback(new Event('error'));

      expect(playSpy).not.toHaveBeenCalled();
    });

    it('should fallback video duration to 0 in initVideoJs when videoMetadata is null', () => {
      component.isEmbed = false;
      component.videoMetadata = null;
      const mediaEl = document.createElement('video');
      component.initVideoJs(mediaEl);
      expect(component.isLoading).toBe(false);
    });

    it('should toggle commentSortOrder from desc back to asc', () => {
      component.commentSortOrder = 'desc';
      component.toggleCommentSortOrder();
      expect(component.commentSortOrder).toBe('asc');
    });

    it('should delete comment cleanly when editingCommentId and activeCommentId do not match', () => {
      const c1 = new Comment('target', 10, '', stampService, '2026-01-01T00:00:01Z', 'user', 201);
      (component as any).comments = [c1];
      component.editingCommentId = 99999;
      component.activeCommentId = 88888;
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      vi.spyOn(commentService, 'deleteComment').mockReturnValue(of({}));

      component.deleteComment(c1);

      expect((component as any).comments.length).toBe(0);
      expect(component.editingCommentId).toBe(99999);
      expect(component.activeCommentId).toBe(88888);
    });

    it('should set scrollTop to itemEl.offsetTop in desc order when maxScrollTop is 0', () => {
      const c1 = new Comment('c1', 10, '', stampService, '2026-01-01T00:00:01Z');
      const c2 = new Comment('c2', 20, '', stampService, '2026-01-01T00:00:02Z');
      (component as any).comments = [c1, c2];
      component.updateSortedComments();
      component.setCommentSortOrder('desc');
      component.toggleCommentList();
      fixture.detectChanges();

      const container = component.commentListBodyRef!.nativeElement;
      Object.defineProperty(container, 'clientHeight', { value: 100, configurable: true });
      Object.defineProperty(container, 'scrollHeight', { value: 100, configurable: true });
      const items = Array.from(container.querySelectorAll('.comment-list-item')) as HTMLElement[];
      items.forEach((el, idx) => {
        Object.defineProperty(el, 'offsetTop', { value: idx * 40, configurable: true });
        Object.defineProperty(el, 'offsetHeight', { value: 40, configurable: true });
      });

      component.syncCommentListScroll(15, true);
      expect(component.activeCommentId).toBe(c1.id);
      expect(container.scrollTop).toBe(40);
    });
  });

  describe('WebSocket comment deduplication', () => {
    it('should not duplicate when WebSocket arrives before HTTP postComment resolves', () => {
      const postSubject = new Subject<any>();
      vi.spyOn(commentService, 'postComment').mockReturnValue(postSubject.asObservable());
      (component as any).userId = 'me';
      (component as any).player = { currentTime: 12.345 };
      (component as any).comments = [];
      (component as any).pendingComments = [];

      component.inputCommentValue.set('hello ws');
      component.commandInputRef.nativeElement.value = 'red';
      component.sendComment();

      expect((component as any).comments.length).toBe(1);
      expect((component as any).comments[0].commentId).toBeNull();

      // WebSocket arrives first with the same user/content/timestamp/command
      messagesSubject.next({
        comment_id: 501,
        comment: 'hello ws',
        timestamp: 12.345,
        command: 'red',
        user_id: 'me',
        created_at: '2026-12-31 16:00:00',
      });

      expect((component as any).comments.length).toBe(1);
      expect((component as any).comments[0].commentId).toBe(501);
      expect((component as any).pendingComments.length).toBe(0);

      // HTTP resolves afterward with the same comment_id
      postSubject.next({ comment_id: 501 });
      postSubject.complete();

      expect((component as any).comments.length).toBe(1);
      expect((component as any).comments[0].commentId).toBe(501);
    });

    it('should not duplicate when HTTP postComment resolves before WebSocket arrives', () => {
      const postSubject = new Subject<any>();
      vi.spyOn(commentService, 'postComment').mockReturnValue(postSubject.asObservable());
      (component as any).userId = 'me';
      (component as any).player = { currentTime: 20 };
      (component as any).comments = [];
      (component as any).pendingComments = [];

      component.inputCommentValue.set('http first');
      component.commandInputRef.nativeElement.value = '';
      component.sendComment();

      // HTTP resolves first
      postSubject.next({ comment_id: 601 });
      postSubject.complete();

      expect((component as any).comments.length).toBe(1);
      expect((component as any).comments[0].commentId).toBe(601);
      expect((component as any).pendingComments.length).toBe(0);

      // WebSocket echoes the same comment_id afterward
      messagesSubject.next({
        comment_id: 601,
        comment: 'http first',
        timestamp: 20,
        command: '',
        user_id: 'me',
        created_at: '2026-12-31 16:00:00',
      });

      expect((component as any).comments.length).toBe(1);
      expect((component as any).comments[0].commentId).toBe(601);
    });

    it('should keep another user comment with identical text/timestamp/command while own post is pending', () => {
      const postSubject = new Subject<any>();
      vi.spyOn(commentService, 'postComment').mockReturnValue(postSubject.asObservable());
      (component as any).userId = 'me';
      (component as any).player = { currentTime: 10 };
      (component as any).comments = [];
      (component as any).pendingComments = [];

      component.inputCommentValue.set('same text');
      component.commandInputRef.nativeElement.value = '';
      component.sendComment();

      // Another user posts the exact same comment at the exact same timestamp
      messagesSubject.next({
        comment_id: 701,
        comment: 'same text',
        timestamp: 10,
        command: '',
        user_id: 'other-user',
        created_at: '2026-12-31 16:00:00',
      });

      expect((component as any).comments.length).toBe(2);
      expect((component as any).pendingComments.length).toBe(1);

      // Now own comment echoes back via WebSocket
      messagesSubject.next({
        comment_id: 702,
        comment: 'same text',
        timestamp: 10,
        command: '',
        user_id: 'me',
        created_at: '2026-12-31 16:00:01',
      });

      expect((component as any).comments.length).toBe(2);
      expect((component as any).pendingComments.length).toBe(0);
      expect(
        (component as any).comments.map((c: Comment) => [c.userId, c.commentId]),
      ).toEqual([
        ['me', 702],
        ['other-user', 701],
      ]);

      postSubject.next({ comment_id: 702 });
      postSubject.complete();
      expect((component as any).comments.length).toBe(2);
    });

    it('should reconcile two identical pending comments 1-to-1 with distinct commentIds', () => {
      const postSubject1 = new Subject<any>();
      const postSubject2 = new Subject<any>();
      vi.spyOn(commentService, 'postComment')
        .mockReturnValueOnce(postSubject1.asObservable())
        .mockReturnValueOnce(postSubject2.asObservable());
      (component as any).userId = 'me';
      (component as any).player = { currentTime: 15 };
      (component as any).comments = [];
      (component as any).pendingComments = [];

      component.inputCommentValue.set('dup');
      component.commandInputRef.nativeElement.value = '';
      component.sendComment();

      component.inputCommentValue.set('dup');
      component.commandInputRef.nativeElement.value = '';
      component.sendComment();

      expect((component as any).comments.length).toBe(2);
      expect((component as any).pendingComments.length).toBe(2);

      messagesSubject.next({
        comment_id: 801,
        comment: 'dup',
        timestamp: 15,
        command: '',
        user_id: 'me',
      });
      messagesSubject.next({
        comment_id: 802,
        comment: 'dup',
        timestamp: 15,
        command: '',
        user_id: 'me',
      });

      expect((component as any).comments.length).toBe(2);
      expect((component as any).pendingComments.length).toBe(0);
      expect((component as any).comments.map((c: Comment) => c.commentId)).toEqual([801, 802]);

      postSubject1.next({ comment_id: 801 });
      postSubject1.complete();
      postSubject2.next({ comment_id: 802 });
      postSubject2.complete();

      expect((component as any).comments.length).toBe(2);
      expect((component as any).comments.map((c: Comment) => c.commentId)).toEqual([801, 802]);
    });

    it('should remove optimistic comment if WebSocket already inserted same comment_id with mismatched timestamp', () => {
      const postSubject = new Subject<any>();
      vi.spyOn(commentService, 'postComment').mockReturnValue(postSubject.asObservable());
      (component as any).userId = 'me';
      (component as any).player = { currentTime: 30 };
      (component as any).comments = [];
      (component as any).pendingComments = [];

      component.inputCommentValue.set('rounded ts');
      component.commandInputRef.nativeElement.value = '';
      component.sendComment();

      // WebSocket arrives with timestamp differing by > 1e-3 so pending match fails
      messagesSubject.next({
        comment_id: 901,
        comment: 'rounded ts',
        timestamp: 30.5,
        command: '',
        user_id: 'me',
      });

      expect((component as any).comments.length).toBe(2);

      // HTTP resolves with comment_id 901 -> optimistic entry is removed
      postSubject.next({ comment_id: 901 });
      postSubject.complete();

      expect((component as any).comments.length).toBe(1);
      expect((component as any).comments[0].commentId).toBe(901);
      expect((component as any).comments[0].timestamp).toBe(30.5);
      expect((component as any).pendingComments.length).toBe(0);
    });

    it('should rollback optimistic comment and remove pending entry on postComment error', () => {
      vi.spyOn(window, 'alert').mockImplementation(() => {});
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(commentService, 'postComment').mockReturnValue(
        throwError(() => new Error('Network error')),
      );
      (component as any).userId = 'me';
      (component as any).player = { currentTime: 40 };
      (component as any).comments = [];
      (component as any).pendingComments = [];

      component.inputCommentValue.set('will fail');
      component.commandInputRef.nativeElement.value = '';
      component.sendComment();

      expect((component as any).comments.length).toBe(0);
      expect(component.sortedComments.length).toBe(0);
      expect((component as any).pendingComments.length).toBe(0);
    });

    it('should populate snake_case created_at and user_id from WebSocket and deduplicate when comment_id is omitted', () => {
      (component as any).userId = null;
      (component as any).comments = [];
      (component as any).pendingComments = [];

      messagesSubject.next({
        comment: 'from snake case',
        timestamp: 5,
        command: '',
        user_id: 'alice',
        created_at: '2026-12-31 12:34:56',
      });

      expect((component as any).comments.length).toBe(1);
      const added = (component as any).comments[0] as Comment;
      expect(added.userId).toBe('alice');
      expect(added.createdAt).toBe(new Date('2026-12-31T12:34:56Z').getTime());
      expect(added.commentId).toBeNull();

      // Pending comment with omitted comment_id in WebSocket message still deduplicates
      const postSubject = new Subject<any>();
      vi.spyOn(commentService, 'postComment').mockReturnValue(postSubject.asObservable());
      (component as any).player = { currentTime: 7 };
      component.inputCommentValue.set('no id ws');
      component.commandInputRef.nativeElement.value = '';
      component.sendComment();

      messagesSubject.next({
        comment: 'no id ws',
        timestamp: 7,
        command: '',
        user_id: 'bob',
      });

      expect((component as any).comments.length).toBe(2);
      expect((component as any).pendingComments.length).toBe(0);

      // Post already removed from pendingComments; resolving removes nothing extra
      postSubject.next({ comment_id: 999 });
      postSubject.complete();
      expect((component as any).comments.length).toBe(2);
      expect((component as any).comments[1].commentId).toBe(999);
    });
  });
});
