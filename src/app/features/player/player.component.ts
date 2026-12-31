import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  ViewChild,
  ElementRef,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  AfterViewInit,
  HostListener,
  signal,
  ChangeDetectionStrategy,
  DOCUMENT,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import Hls, { ErrorData, Events } from 'hls.js';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatChipsModule } from '@angular/material/chips';
import { MatIcon } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Subscription, Subject, of, forkJoin } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';
import { VideoService } from '../../core/services/video.service';
import { CommentService } from '../../core/services/comment.service';
import { AuthService } from '../../core/services/auth.service';
import { TagService } from '../../core/services/tag.service';
import { UserService } from '../../core/services/user.service';
import { StampService } from '../../core/services/stamp.service';
import { ReactionService } from '../../core/services/reaction.service';
import { Video } from '../../core/models/video.model';
import { Tag } from '../../core/models/tag.model';
import { Stamp } from '../../core/models/stamp.model';
import { Reactions } from './reactions';
import { environment } from '../../../environments/environment';
import { Comment } from './comment';
import { EditVideoDialogComponent } from './edit-video-dialog.component';
import { LinkifyPipe } from '../../shared/pipes/linkify-pipe';
import { StampImageComponent } from './stamp-image.component';
import { StampPickerComponent } from './stamp-picker.component';
import '@videojs/html/video/player';
import '@videojs/html/video/skin';
import '@videojs/html/ui/menu-checkbox-item';
import '@videojs/html/media/youtube-video';
import '@videojs/html/i18n/locales/ja/register';
import type { YouTubeSource } from '@videojs/youtube-video';

export type CommentSortKey = 'timestamp' | 'createdAt';
export type CommentSortOrder = 'asc' | 'desc';

interface YouTubeEngineLike {
  unloadModule?: (module: string) => void;
  setOption?: (module: string, option: string, value: unknown) => void;
}

interface VideoJsMediaElement extends HTMLElement {
  currentTime: number;
  loop: boolean;
  source?: YouTubeSource | null;
  engine?: YouTubeEngineLike | null;
}

interface PendingComment {
  comment: Comment;
  text: string;
  timestamp: number;
  command: string;
  userId: string | null;
}

@Component({
  selector: 'app-video-player',
  imports: [
    CommonModule,
    MatProgressSpinnerModule,
    MatCardModule,
    MatDividerModule,
    MatChipsModule,
    MatIcon,
    MatAutocompleteModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    LinkifyPipe,
    RouterLink,
    StampImageComponent,
    StampPickerComponent,
    MatSnackBarModule,
  ],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './player.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./player.component.css'],
})
export class PlayerComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('hlsElement') hlsRef?: ElementRef<HTMLVideoElement>;
  @ViewChild('ytElement') ytRef?: ElementRef<VideoJsMediaElement>;
  @ViewChild('videoContainer') videoContainerRef?: ElementRef<HTMLElement>;
  @ViewChild('commentInput') commentInputRef!: ElementRef<HTMLInputElement>;
  @ViewChild('commandInput') commandInputRef!: ElementRef<HTMLInputElement>;
  @ViewChild('commentCanvas') commentCanvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('tagActionWrapper') tagActionWrapperRef!: ElementRef<HTMLDivElement>;
  @ViewChild('moreMenuWrapper') moreMenuWrapperRef!: ElementRef<HTMLDivElement>;
  @ViewChild('stampActionWrapper') stampActionWrapperRef!: ElementRef<HTMLDivElement>;
  @ViewChild('reactionActionWrapper') reactionActionWrapperRef!: ElementRef<HTMLDivElement>;
  @ViewChild('commentListBody') commentListBodyRef?: ElementRef<HTMLDivElement>;

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private videoService = inject(VideoService);
  private commentService = inject(CommentService);
  private tagService = inject(TagService);
  private userService = inject(UserService);
  private cdr = inject(ChangeDetectorRef);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private authService = inject(AuthService);
  private stampService = inject(StampService);
  private reactionService = inject(ReactionService);
  private document = inject(DOCUMENT);
  private hls: Hls | null = null;
  private videoId: string = '';
  private player: VideoJsMediaElement | null = null;
  private playerAbortController: AbortController | null = null;
  private viewTimer: any;
  private hasCountedView = false;
  private commentSubscription: Subscription | null = null;
  private reactionSubscription: Subscription | null = null;
  private ctx!: CanvasRenderingContext2D;
  private animationFrameId: number = 0;
  private comments: Comment[] = [];
  private pendingComments: PendingComment[] = [];
  private reactions: Reactions[] = [];
  private tagSearchSubject = new Subject<string>();
  private userId: string | null = null;
  private lastAutoScrollKey: string | null = null;

  isEmbed = false;
  isLoading = true;
  videoMetadata: Video | null = null;
  createdAtUtc: Date | null = null;
  tags: Tag[] = [];
  suggestTags: Tag[] = [];
  isTagInputOpen = false;
  isCommentVisible = true;
  isCommentListOpen = false;
  isCommentListClosing = false;
  commentSortKey: CommentSortKey = 'timestamp';
  commentSortOrder: CommentSortOrder = 'asc';
  sortedComments: Comment[] = [];
  activeCommentId: number | null = null;
  openCommentMenuId: number | null = null;
  editingCommentId: number | null = null;
  editingCommentText = '';
  editingOriginalText = '';
  isMoreMenuOpen = false;
  isStampPickerOpen = false;
  isReactionPickerOpen = false;
  isLiked = false;
  likeCount = 0;
  userIconUrl: string | null = null;
  defaultReactionStamps: Stamp[] = [
    { id: 'ea41ed1e-455a-4902-95ad-b1fb39570f72', name: 'amazed_fuzzy' },
    { id: '1ffcf76f-3d46-4386-9daf-ff9c807127c7', name: 'god' },
    { id: 'b1f11ef6-d4c5-4a8f-a630-94b7acccb1c0', name: 'iine' },
    { id: '6c48c755-3d19-4d5e-ae1b-f6f4d1bf7d0a', name: 'person_facepalming' },
    { id: 'fa5ce69d-b00a-45e6-a516-5f5e1549fbef', name: 'pro' },
    { id: '551cd654-33ec-4e7d-8d22-ac0fc7f799d4', name: 'star_struck' },
    { id: '8bfd4032-18d1-477f-894c-08855b46fd2f', name: 'tada' },
    { id: '6308a443-69f0-45e5-866f-56cc2c93578f', name: 'w' },
  ];

  inputCommentValue = signal<string>('');

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      this.videoId = params.get('id') as string;
      this.isEmbed = this.route.snapshot.data['embed'] ?? false;
      if (!this.isEmbed) {
        this.videoService.getVideoById(this.videoId).subscribe((video) => {
          this.videoMetadata = video;
          this.createdAtUtc = this.parseUtcDate(video.created_at);
          if (this.videoMetadata?.user_id) {
            this.userService.getUserIcon(this.videoMetadata.user_id).subscribe((icon: Blob) => {
              if (this.userIconUrl) {
                URL.revokeObjectURL(this.userIconUrl);
              }
              this.userIconUrl = URL.createObjectURL(icon);
              this.cdr.detectChanges();
            });
          }
          this.cdr.detectChanges();
          this.initPlayer();
        });
      }
      if (this.isEmbed) {
        const token = this.route.snapshot.queryParamMap.get('token') ?? '';
        this.commentService.getEmbedComments(this.videoId, token).subscribe((comments) => {
          comments.map((c) => {
            this.comments.push(
              new Comment(
                c.comment,
                c.timestamp,
                c.command,
                this.stampService,
                c.created_at ?? c.created_at,
                c.user_id ?? c.user_id,
                c.comment_id,
              ),
            );
          });
          this.decideYPosition();
          this.updateSortedComments();
        });
      } else {
        forkJoin({
          stamps: this.stampService.loadStamps(),
          comments: this.commentService.getComments(this.videoId),
        }).subscribe(({ comments }) => {
          comments.forEach((c) => {
            this.comments.push(
              new Comment(
                c.comment,
                c.timestamp,
                c.command,
                this.stampService,
                c.created_at ?? c.created_at,
                c.user_id ?? c.user_id,
                c.comment_id,
              ),
            );
          });
          this.decideYPosition();
          this.updateSortedComments();
        });
        this.reactionService.getReactions(this.videoId).subscribe((reactions) => {
          this.reactions = reactions.map(
            (r) => new Reactions(r.reaction, r.timestamp, this.stampService),
          );
        });
      }

      this.startCommentLoop();
      this.commentService.connect(this.videoId);
      this.commentSubscription = this.commentService.messages$.subscribe((msg) => {
        console.log('Received comment via WebSocket:', msg);
        const text = msg.comment ?? msg.content ?? '';
        const command = msg.command ?? '';
        const timestamp = msg.timestamp;
        const createdAt = msg.created_at ?? msg.createdAt;
        const msgUserId = msg.user_id ?? msg.userId ?? null;
        const commentId = msg.comment_id ?? null;

        if (commentId !== null && this.comments.some((c) => c.commentId === commentId)) {
          return;
        }

        const pendingIndex = this.pendingComments.findIndex(
          (pending) =>
            pending.text === text &&
            pending.command === command &&
            Math.abs(pending.timestamp - timestamp) < 1e-3 &&
            (pending.userId === null || msgUserId === null || pending.userId === msgUserId),
        );
        if (pendingIndex !== -1) {
          const [matched] = this.pendingComments.splice(pendingIndex, 1);
          if (commentId !== null) {
            matched.comment.commentId = commentId;
          }
          return;
        }

        this.comments.push(
          new Comment(
            text,
            timestamp,
            command,
            this.stampService,
            createdAt,
            msgUserId,
            commentId,
          ),
        );
        this.decideYPosition();
        this.updateSortedComments();
      });
      this.reactionService.connect(this.videoId);
      this.reactionSubscription = this.reactionService.reactions$.subscribe((msg) => {
        console.log('Received reaction via WebSocket:', msg);
        const reaction = msg.reaction ?? '';
        const timestamp = msg.timestamp ?? 0.0;
        this.reactions.push(new Reactions(reaction, timestamp, this.stampService));
      });
      // タグのサジェスト機能
      this.tagSearchSubject
        .pipe(
          debounceTime(300), // 入力がピタッと止まってから300ミリ秒待つ（タイピング中の連打防止！）
          distinctUntilChanged(), // 前回の検索キーワードと全く同じなら無視する
          switchMap((keyword) => {
            // キーワードが空っぽならAPIを叩かずに空の配列を返す
            if (!keyword.trim()) {
              return of([]);
            }
            return this.tagService.getTag(keyword).pipe(
              catchError(() => of([])), // エラーが起きてもストリームが死なないように保護する
            );
          }),
        )
        .subscribe((tags) => {
          this.suggestTags = tags;
          this.cdr.detectChanges();
        });
    });

    if (!this.isEmbed) {
      // いいねの状態を取得
      this.videoService.getLikes(this.videoId).subscribe((likes) => {
        this.authService.getUserID().subscribe((userId) => {
          this.userId = userId?.userId ?? null;
          this.isLiked = likes.includes(this.userId ?? '');
          this.likeCount = likes.length;
          this.cdr.detectChanges();
        });
      });
    }
  }

  isVideoOwner(): boolean {
    return this.userId === this.videoMetadata?.user_id;
  }

  private parseUtcDate(value: string): Date | null {
    if (!value) {
      return null;
    }

    const normalized = value.replace(' ', 'T');
    const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);
    const date = new Date(hasTimezone ? normalized : `${normalized}Z`);

    return Number.isNaN(date.getTime()) ? null : date;
  }

  ngAfterViewInit(): void {
    const canvas = this.commentCanvasRef.nativeElement;
    canvas.width = 1920;
    canvas.height = 1080;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.ctx = canvas.getContext('2d')!;
    if (this.isEmbed) {
      this.initPlayer();
    }
  }

  startCommentLoop(): void {
    const loop = () => {
      if (!this.ctx || !this.player) {
        this.animationFrameId = requestAnimationFrame(loop);
        return;
      }

      this.ctx.clearRect(0, 0, 1920, 1080);

      for (const reaction of this.reactions) {
        reaction.draw(this.ctx, this.player.currentTime);
      }
      for (const comment of this.comments) {
        comment.draw(this.ctx, this.player.currentTime);
      }
      if (this.isCommentListOpen && this.isAutoScrollEnabled) {
        this.syncCommentListScroll(this.player.currentTime);
      }
      // 次のフレームを予約
      this.animationFrameId = requestAnimationFrame(loop);
    };
    this.animationFrameId = requestAnimationFrame(loop);
  }

  get isExternalVideo(): boolean {
    return this.videoMetadata != null && this.videoMetadata.type !== 'internal';
  }

  get thumbnailVttUrl(): string {
    if (!this.videoId) {
      return '';
    }
    const token = this.route.snapshot.queryParamMap.get('token') ?? '';
    return `${environment.apiUrl}/${this.isEmbed ? 'unauthApi/embed' : 'api/videos'}/${this.videoId}/vtt?token=${token}`;
  }

  initPlayer(): void {
    const isYouTube = this.isExternalVideo;
    const playerElement = isYouTube ? this.ytRef?.nativeElement : this.hlsRef?.nativeElement;

    if (!playerElement) {
      console.error('Player element not found!');
      return;
    }

    if (isYouTube) {
      const ytElement = playerElement as VideoJsMediaElement;
      const origin = this.document.defaultView?.location.origin;
      // @videojs/youtube-video v10.10.0 の #pendingLoad 二重ロード（onReady 後の cueVideoById 再実行）を回避する
      const iframe = ytElement.shadowRoot?.querySelector('iframe');
      if (iframe && !iframe.getAttribute('src')) {
        iframe.setAttribute('src', 'about:blank');
      }
      ytElement.source = {
        src: this.videoMetadata?.video_url,
        engine: {
          youtube: {
            rel: 0,
            iv_load_policy: 3,
            ...(origin ? { origin } : {}),
          },
        },
      };
      this.initVideoJs(ytElement);
      return;
    }

    const video = playerElement as HTMLVideoElement;
    const token = this.route.snapshot.queryParamMap.get('token') ?? '';
    const manifestUrl = this.isEmbed
      ? `${environment.apiUrl}/unauthApi/embed/${this.videoId}?token=${token}`
      : `${environment.apiUrl}/api/videos/${this.videoId}/play`;

    // Apple系以外のブラウザではHLS.jsを使用して動画を再生
    if (Hls.isSupported()) {
      this.hls = new Hls();
      this.hls.loadSource(manifestUrl);
      this.hls.attachMedia(video);

      this.hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.addEventListener(
          'loadedmetadata',
          () => {
            this.initVideoJs(video);
          },
          { once: true },
        );
      });

      this.hls.on(Hls.Events.ERROR, (event: Events.ERROR, data: ErrorData) => {
        console.warn('HLS.js error:', data);
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          // 403エラーは署名付きURLの有効期限切れの可能性が高いため、URLをリフレッシュして再試行
          if (data.response && data.response.code === 403) {
            console.warn(
              'The video URL may have expired. Attempting to refresh the URL and recover...',
            );

            // 現在の再生位置と再生状態（停止中か再生中か）を退避
            const currentTime = video.currentTime;
            const isPlaying = !video.paused;

            const newManifestUrl = `${manifestUrl}?t=${Date.now()}`;
            this.hls?.loadSource(newManifestUrl);

            // 読み込みが終わったら、元の位置から再開
            this.hls?.once(Hls.Events.MANIFEST_PARSED, () => {
              video.currentTime = currentTime;
              if (isPlaying) {
                video.play();
              }
            });
            return;
          } else if (data.response && data.response.code === 404) {
            console.warn('The video file was not found on the server. It may have been deleted.');
            this.router.navigate(['/404']);
            return;
          }

          if (data.fatal) {
            console.log('FATAL error encountered, trying to recover...');
            this.hls?.startLoad();
          }
        } else if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.MEDIA_ERROR:
              console.log('MEDIA_ERROR encountered, trying to recover...');
              this.hls?.recoverMediaError();
              break;
            default:
              this.hls?.destroy();
              break;
          }
        }
      });
      // Apple系ブラウザではネイティブにHLSがサポートされているため、直接動画URLを設定して再生
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = manifestUrl;
      video.addEventListener('loadedmetadata', () => {
        this.initVideoJs(video);
      });

      video.addEventListener('error', (e) => {
        const error = video.error;
        console.warn('Error was occurred on native HLS:', error);
        // エラーコード3 (MEDIA_ERR_DECODE) や 4 (MEDIA_ERR_SRC_NOT_SUPPORTED)
        // これらのエラーは署名付きURLの有効期限切れである可能性が高い
        if (error && (error.code === 3 || error.code === 4)) {
          console.log(
            '動画のURLの有効期限が切れている可能性があります。新しいURLを取得して再試行します。',
          );
          const currentTime = video.currentTime;
          video.src = `${manifestUrl}?t=${Date.now()}`;
          video.currentTime = currentTime;
          video.play();
        }
      });
    } else {
      console.error('HLS is not supported in this browser');
      alert('このブラウザはHLS再生に対応していません。最新のブラウザを使用してください。');
    }
  }

  initVideoJs(media: VideoJsMediaElement): void {
    this.playerAbortController?.abort();
    this.playerAbortController = new AbortController();
    const { signal } = this.playerAbortController;

    this.player = media;

    media.addEventListener(
      'timeupdate',
      () => {
        this.syncCommentListScroll(media.currentTime);
      },
      { signal },
    );
    media.addEventListener(
      'seeked',
      () => {
        this.syncCommentListScroll(media.currentTime, true);
      },
      { signal },
    );

    if (this.isExternalVideo) {
      const disableYouTubeCaptions = () => {
        try {
          media.engine?.unloadModule?.('captions');
          media.engine?.unloadModule?.('cc');
          media.engine?.setOption?.('captions', 'track', {});
        } catch {}
      };
      media.addEventListener('loadedmetadata', disableYouTubeCaptions, { signal, once: true });
      media.addEventListener('playing', disableYouTubeCaptions, { signal, once: true });
    }

    if (!this.isEmbed) {
      const countViewTime = Math.min((this.videoMetadata?.duration ?? 0) / 4, 300) * 1000;
      media.addEventListener(
        'playing',
        () => {
          if (!this.hasCountedView) {
            this.viewTimer = setTimeout(() => {
              this.videoService.incrementViewCount(this.videoId).subscribe(() => {
                console.log('View count incremented for video ID:', this.videoId);
                this.hasCountedView = true;
              });
            }, countViewTime);
          }
        },
        { signal },
      );

      // シーク（飛ばし）を検知したらタイマーを潰す
      media.addEventListener('seeking', () => clearTimeout(this.viewTimer), { signal });
    }

    this.isLoading = false;
    this.updateTags();
    this.cdr.detectChanges();
  }

  toggleCommentVisibility(): void {
    this.setCommentVisibility(!this.isCommentVisible);
  }

  setCommentVisibility(visible: boolean): void {
    this.isCommentVisible = visible;
    if (this.commentCanvasRef) {
      this.commentCanvasRef.nativeElement.style.opacity = this.isCommentVisible ? '0.9' : '0';
    }
    this.cdr.detectChanges();
  }

  decideYPosition(): void {
    this.comments.sort((a, b) => a.timestamp - b.timestamp);
    const experimentTime = Array.from({ length: 3 }, () => new Float64Array(1080));
    const heightOfComment = Array.from({ length: 3 }, () => new Float64Array(1080));
    const vaild = Array.from({ length: 3 }, () => new Int8Array(1080).fill(0));
    for (const comment of this.comments) {
      // 注：上端は4
      let y = 4;
      let breakFlag = false;
      let index = 0;
      if (comment.position === 'ue') {
        index = 1;
      } else if (comment.position === 'shita') {
        index = 2;
      }
      if (comment.position !== 'shita') {
        for (let empty_y = 0; y < 1050; y++) {
          empty_y++;
          if (vaild[index][y]) {
            // 消費期限切れはリセット
            if (experimentTime[index][y] < comment.timestamp) {
              vaild[index][y] = 0;
            } else {
              empty_y = 0;
              y += heightOfComment[index][y] + 1;
            }
          }
          if (empty_y >= comment.height) {
            comment.y = y - comment.height + 1;
            breakFlag = true;
            break;
          }
        }
        if (breakFlag) {
          for (let fill_y = Math.floor(comment.y); fill_y < comment.y + comment.height; fill_y++) {
            experimentTime[index][fill_y] = comment.timestamp + comment.appearTime;
            heightOfComment[index][fill_y] = comment.height - (fill_y - comment.y);
            vaild[index][fill_y] = 1;
          }
        } else {
          comment.y = Math.random() * (1080 - comment.height - 8) + 4;
        }
      } else {
        y = 1076;
        for (let empty_y = 0; y >= 0; y--) {
          empty_y++;
          if (vaild[index][y]) {
            // 消費期限切れはリセット
            if (experimentTime[index][y] < comment.timestamp) {
              vaild[index][y] = 0;
            } else {
              empty_y = 0;
              y -= heightOfComment[index][y] + 1;
            }
          }
          if (empty_y >= comment.height) {
            comment.y = y;
            breakFlag = true;
            break;
          }
        }
        if (breakFlag) {
          for (let fill_y = Math.floor(comment.y); fill_y < comment.y + comment.height; fill_y++) {
            experimentTime[index][fill_y] = comment.timestamp + comment.appearTime;
            heightOfComment[index][fill_y] = fill_y - comment.y;
            vaild[index][fill_y] = 1;
          }
        } else {
          comment.y = Math.random() * (1080 - comment.height - 8) + 4;
        }
      }
    }
  }

  updateTags(): void {
    if (!this.videoMetadata) return;
    this.videoService.getVideoTags(this.videoMetadata.video_id).subscribe((tags) => {
      this.tags = tags;
      this.cdr.detectChanges();
    });
  }

  isCommandMenuOpen = false;
  toggleCommandMenu(): void {
    this.isCommandMenuOpen = !this.isCommandMenuOpen;
  }

  // コマンドの定義一覧
  private readonly CMD_COLORS = [
    'white',
    'black',
    'gray',
    'brown',
    'green',
    'cyan',
    'blue',
    'yellow',
    'orange',
    'red',
  ];
  private readonly CMD_POSITIONS = ['ue', 'shita', 'naka'];
  private readonly CMD_SIZES = ['big', 'medium', 'small'];

  toggleCommand(cmd: string, cmdInput: HTMLInputElement): void {
    let currentCmds = cmdInput.value
      .toLowerCase()
      .split(/\s+/)
      .filter((c) => c !== '');
    const isColor = this.CMD_COLORS.includes(cmd) || cmd.startsWith('#');
    const isPos = this.CMD_POSITIONS.includes(cmd);
    const isSize = this.CMD_SIZES.includes(cmd);

    if (isColor)
      currentCmds = currentCmds.filter((c) => !this.CMD_COLORS.includes(c) && !c.startsWith('#'));
    if (isPos) currentCmds = currentCmds.filter((c) => !this.CMD_POSITIONS.includes(c));
    if (isSize) currentCmds = currentCmds.filter((c) => !this.CMD_SIZES.includes(c));

    currentCmds.push(cmd);
    cmdInput.value = currentCmds.join(' ');
  }

  onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.inputCommentValue.set(input.value);
  }

  isValidComment(): boolean {
    if (!this.player) {
      return false;
    }
    return this.inputCommentValue().trim().length > 0 && this.inputCommentValue().length <= 140;
  }

  private removePendingComment(entry: PendingComment): void {
    const index = this.pendingComments.indexOf(entry);
    if (index !== -1) {
      this.pendingComments.splice(index, 1);
    }
  }

  sendComment(): void {
    if (!this.player) {
      console.warn('Player is not initialized yet. Cannot send comment.');
      return;
    }
    const commentText = this.inputCommentValue().trim();
    const commandText = this.commandInputRef.nativeElement.value.trim();
    if (!commentText) {
      return;
    }
    if (commentText.length > 140 || commandText.length > 128) {
      alert('あり得ないことが起きています。HTMLを改竄していませんか？');
      return;
    }
    const currentTime = this.player?.currentTime ?? 0;
    const newComment = new Comment(
      commentText,
      currentTime,
      commandText,
      this.stampService,
      Date.now(),
      this.userId,
      null,
    );
    const pendingEntry: PendingComment = {
      comment: newComment,
      text: commentText,
      timestamp: currentTime,
      command: commandText,
      userId: this.userId,
    };
    this.comments.push(newComment);
    this.pendingComments.push(pendingEntry);
    this.decideYPosition();
    this.updateSortedComments();
    this.commentService.postComment(this.videoId, commentText, currentTime, commandText).subscribe({
      next: (res) => {
        this.removePendingComment(pendingEntry);
        const commentId = res?.comment_id ?? null;
        if (commentId !== null && newComment.commentId === null) {
          if (this.comments.some((c) => c !== newComment && c.commentId === commentId)) {
            this.comments = this.comments.filter((c) => c !== newComment);
            this.decideYPosition();
            this.updateSortedComments();
          } else {
            newComment.commentId = commentId;
          }
        }
        console.log('Comment:', commentText, 'at', currentTime, 'with commands:', commandText);
      },
      error: (err: any) => {
        this.removePendingComment(pendingEntry);
        this.comments = this.comments.filter((c) => c !== newComment);
        this.decideYPosition();
        this.updateSortedComments();
        console.error('Failed to post comment:', err);
        alert('コメントの投稿に失敗しました。');
      },
    });
    this.commentInputRef.nativeElement.value = '';
    this.inputCommentValue.set('');
  }

  sendReaction(stamp: Stamp): void {
    if (!this.player) {
      console.warn('Player is not initialized yet. Cannot send comment.');
      return;
    }
    const currentTime = this.player?.currentTime ?? 0;
    this.reactions.push(new Reactions(stamp.id, currentTime, this.stampService));
    this.reactionService.postReaction(this.videoId, stamp.id, currentTime).subscribe({
      next: () => {
        console.log('Reaction:', stamp.name, 'at', currentTime);
      },
      error: (err: any) => {
        console.error('Failed to post reaction:', err);
        alert('リアクションの投稿に失敗しました。');
      },
    });
  }

  commentSize(): number {
    return this.comments.length;
  }

  get isAutoScrollEnabled(): boolean {
    return this.commentSortKey === 'timestamp';
  }

  formatTimestamp(seconds: number): string {
    const safeSeconds = !Number.isFinite(seconds) || seconds <= 0 ? 0 : seconds;
    const totalSeconds = Math.floor(safeSeconds);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    const mm = String(minutes).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  updateSortedComments(): void {
    const dir = this.commentSortOrder === 'asc' ? 1 : -1;
    this.sortedComments = [...this.comments].sort((a, b) => {
      let diff = 0;
      if (this.commentSortKey === 'timestamp') {
        diff = a.timestamp - b.timestamp || a.createdAt - b.createdAt || a.id - b.id;
      } else {
        diff = a.createdAt - b.createdAt || a.timestamp - b.timestamp || a.id - b.id;
      }
      return diff * dir;
    });
    this.lastAutoScrollKey = null;
    this.cdr.detectChanges();
    if (this.isCommentListOpen && this.isAutoScrollEnabled) {
      this.syncCommentListScroll(this.player?.currentTime ?? 0, true);
    }
  }

  setCommentSortKey(key: CommentSortKey): void {
    if (this.commentSortKey === key) {
      return;
    }
    this.commentSortKey = key;
    if (!this.isAutoScrollEnabled) {
      this.activeCommentId = null;
    }
    this.updateSortedComments();
  }

  toggleCommentSortOrder(): void {
    this.commentSortOrder = this.commentSortOrder === 'asc' ? 'desc' : 'asc';
    this.updateSortedComments();
  }

  setCommentSortOrder(order: CommentSortOrder): void {
    if (this.commentSortOrder === order) {
      return;
    }
    this.commentSortOrder = order;
    this.updateSortedComments();
  }

  toggleCommentList(): void {
    if (this.isCommentListOpen) {
      this.isCommentListOpen = false;
      this.openCommentMenuId = null;
      this.cancelEditComment();
      this.lastAutoScrollKey = null;
      const prefersReducedMotion =
        this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches ?? false;
      this.isCommentListClosing = !prefersReducedMotion;
      this.cdr.detectChanges();
      return;
    }

    this.isCommentListClosing = false;
    this.isCommentListOpen = true;
    this.lastAutoScrollKey = null;
    this.cdr.detectChanges();
    if (this.isAutoScrollEnabled) {
      this.syncCommentListScroll(this.player?.currentTime ?? 0, true);
    }
  }

  isCommentOwner(comment: Comment): boolean {
    return Boolean(this.userId) && comment.userId === this.userId;
  }

  toggleCommentMenu(comment: Comment, event: MouseEvent): void {
    event.stopPropagation();
    this.openCommentMenuId = this.openCommentMenuId === comment.id ? null : comment.id;
  }

  deleteComment(comment: Comment): void {
    this.openCommentMenuId = null;
    if (comment.commentId === null) {
      return;
    }
    if (!confirm('本当にこのコメントを削除しますか？\nこの操作は取り消せません。')) {
      return;
    }
    this.commentService.deleteComment(this.videoId, comment.commentId).subscribe({
      next: () => {
        this.comments = this.comments.filter((c) => c.id !== comment.id);
        if (this.editingCommentId === comment.id) {
          this.cancelEditComment();
        }
        if (this.activeCommentId === comment.id) {
          this.activeCommentId = null;
        }
        this.decideYPosition();
        this.updateSortedComments();
      },
      error: (err) => {
        console.error('Failed to delete comment:', err);
        alert('コメントの削除に失敗しました。');
      },
    });
  }

  startEditComment(comment: Comment): void {
    this.openCommentMenuId = null;
    this.editingCommentId = comment.id;
    this.editingCommentText = comment.text;
    this.editingOriginalText = comment.text;
    this.cdr.detectChanges();
    const input =
      this.commentListBodyRef?.nativeElement.querySelector<HTMLInputElement>('.comment-edit-input');
    input?.focus();
  }

  onEditCommentInput(event: Event): void {
    this.editingCommentText = (event.target as HTMLInputElement).value;
  }

  isEditingCommentModified(): boolean {
    return (
      this.editingCommentText.trim().length > 0 &&
      this.editingCommentText.length <= 140 &&
      this.editingCommentText !== this.editingOriginalText
    );
  }

  onEditCommentEnter(event: Event, comment: Comment): void {
    if ((event as KeyboardEvent).isComposing) {
      return;
    }
    event.preventDefault();
    this.confirmEditComment(comment);
  }

  confirmEditComment(comment: Comment): void {
    if (
      this.editingCommentId !== comment.id ||
      !this.isEditingCommentModified() ||
      comment.commentId === null
    ) {
      return;
    }
    const editedText = this.editingCommentText;
    this.commentService.patchComment(this.videoId, comment.commentId, editedText).subscribe({
      next: () => {
        comment.updateText(editedText);
        this.cancelEditComment();
        this.decideYPosition();
        this.updateSortedComments();
      },
      error: (err) => {
        console.error('Failed to edit comment:', err);
        alert('コメントの編集に失敗しました。');
      },
    });
  }

  cancelEditComment(): void {
    this.editingCommentId = null;
    this.editingCommentText = '';
    this.editingOriginalText = '';
  }

  onCommentListAnimationEnd(event?: Event): void {
    if (event && event.target !== event.currentTarget) {
      return;
    }
    if (this.isCommentListClosing) {
      this.isCommentListClosing = false;
      this.cdr.detectChanges();
      return;
    }
    if (this.isCommentListOpen && this.isAutoScrollEnabled) {
      this.syncCommentListScroll(this.player?.currentTime ?? 0, true);
    }
  }

  seekToComment(comment: Comment): void {
    if (!this.player) {
      return;
    }
    this.player.currentTime = Math.max(0, comment.timestamp);
    this.activeCommentId = comment.id;
    this.lastAutoScrollKey = null;
    this.cdr.detectChanges();
  }

  syncCommentListScroll(currentTime: number, force = false): void {
    if (!this.isCommentListOpen || !this.isAutoScrollEnabled) {
      return;
    }

    let targetIndex = -1;
    if (this.commentSortOrder === 'asc') {
      for (let i = this.sortedComments.length - 1; i >= 0; i--) {
        if (this.sortedComments[i].timestamp <= currentTime) {
          targetIndex = i;
          break;
        }
      }
    } else {
      for (let i = 0; i < this.sortedComments.length; i++) {
        if (this.sortedComments[i].timestamp <= currentTime) {
          targetIndex = i;
          break;
        }
      }
    }

    const targetComment = targetIndex >= 0 ? this.sortedComments[targetIndex] : null;
    const nextActiveId = targetComment ? targetComment.id : null;
    const scrollKey = `${this.commentSortKey}:${this.commentSortOrder}:${nextActiveId ?? 'none'}`;
    if (!force && scrollKey === this.lastAutoScrollKey) {
      return;
    }
    this.lastAutoScrollKey = scrollKey;

    if (this.activeCommentId !== nextActiveId) {
      this.activeCommentId = nextActiveId;
      this.cdr.detectChanges();
    }

    const container = this.commentListBodyRef?.nativeElement;
    if (!container) {
      return;
    }
    const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
    if (targetIndex < 0) {
      container.scrollTop = this.commentSortOrder === 'asc' ? 0 : maxScrollTop;
      return;
    }
    const items = container.querySelectorAll<HTMLElement>('.comment-list-item');
    const itemEl = items[targetIndex];
    if (!itemEl) {
      return;
    }
    if (this.commentSortOrder === 'asc') {
      const desiredTop = itemEl.offsetTop - container.clientHeight + itemEl.offsetHeight;
      container.scrollTop = Math.max(0, desiredTop);
    } else {
      container.scrollTop =
        maxScrollTop > 0
          ? Math.min(maxScrollTop, Math.max(0, itemEl.offsetTop))
          : Math.max(0, itemEl.offsetTop);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    // タグ入力のドロップダウンが開いている状態で、ドロップダウンの外側がクリックされたら閉じる
    if (this.isTagInputOpen && this.tagActionWrapperRef) {
      const clickedInside = this.tagActionWrapperRef.nativeElement.contains(event.target as Node);
      if (!clickedInside) {
        this.isTagInputOpen = false;
      }
    }
    // その他のメニューが開いている状態で、メニューの外側がクリックされたら閉じる
    if (this.isMoreMenuOpen && this.moreMenuWrapperRef) {
      const clickedInside = this.moreMenuWrapperRef.nativeElement.contains(event.target as Node);
      if (!clickedInside) {
        this.isMoreMenuOpen = false;
      }
    }
    // スタンプピッカーが開いている状態で、スタンプピッカーの外側がクリックされたら閉じる
    if (this.isStampPickerOpen && this.stampActionWrapperRef) {
      const clickedInside = this.stampActionWrapperRef.nativeElement.contains(event.target as Node);
      if (!clickedInside) {
        this.isStampPickerOpen = false;
      }
    }
    // リアクションスタンプピッカーが開いている状態で、ピッカーの外側がクリックされたら閉じる
    if (this.isReactionPickerOpen && this.reactionActionWrapperRef) {
      const clickedInside = this.reactionActionWrapperRef.nativeElement.contains(
        event.target as Node,
      );
      if (!clickedInside) {
        this.isReactionPickerOpen = false;
      }
    }
    // コメント一覧のメニューが開いている状態で、メニューの外側がクリックされたら閉じる
    if (this.openCommentMenuId !== null) {
      const clickedInside = Boolean(
        (event.target as Element | null)?.closest?.('.comment-menu-wrapper'),
      );
      if (!clickedInside) {
        this.openCommentMenuId = null;
      }
    }
  }

  toggleMoreMenu(): void {
    this.isMoreMenuOpen = !this.isMoreMenuOpen;
  }

  toggleLike(): void {
    this.isLiked = !this.isLiked;
    if (this.isLiked) {
      this.likeCount++;
      this.videoService.addLike(this.videoId).subscribe({
        next: () => {
          console.log('Liked video ID:', this.videoId);
        },
        error: (err) => {
          console.error('Failed to like video:', err);
          alert('いいねの追加に失敗しました。');
        },
      });
    } else {
      this.likeCount = Math.max(0, this.likeCount - 1);
      this.videoService.removeLike(this.videoId).subscribe({
        next: () => {
          console.log('Unliked video ID:', this.videoId);
        },
        error: (err) => {
          console.error('Failed to unlike video:', err);
          alert('いいねの削除に失敗しました。');
        },
      });
    }
  }

  deleteVideo(): void {
    this.isMoreMenuOpen = false;
    if (!this.videoMetadata) return;

    if (confirm('本当にこの動画を削除しますか？\nこの操作は取り消せません。')) {
      console.log('動画削除処理を実行:', this.videoId);
      this.videoService.deleteVideo(this.videoId).subscribe({
        next: () => {
          alert('動画を削除しました。');
          this.router.navigate(['/']);
        },
        error: (err) => {
          console.error('Failed to delete video:', err);
          alert('動画の削除に失敗しました。');
        },
      });
    }
  }

  editVideo(): void {
    this.isMoreMenuOpen = false;
    if (!this.videoMetadata) return;

    const dialogRef = this.dialog.open(EditVideoDialogComponent, {
      width: '600px',
      disableClose: true,
      data: {
        title: this.videoMetadata.title,
        description: this.videoMetadata.description,
      },
    });

    dialogRef
      .afterClosed()
      .subscribe((result: { title: string; description: string } | undefined) => {
        if (result) {
          this.videoService
            .editVideo(this.videoMetadata!.video_id, result.title, result.description)
            .subscribe({
              next: (updatedVideo) => {
                this.videoMetadata = updatedVideo;
                alert('動画情報を更新しました。');
                this.cdr.detectChanges();
              },
              error: (err) => {
                console.error('Failed to edit video:', err);
                alert('動画の編集に失敗しました。');
              },
            });
        }
      });
  }

  openTagInput(): void {
    this.isTagInputOpen = !this.isTagInputOpen;
  }

  onTagInput(event: Event): void {
    const inputKeyword = (event.target as HTMLInputElement).value;
    this.tagSearchSubject.next(inputKeyword);
  }

  addTag(tagName: string): void {
    if (!tagName.trim() || !this.videoMetadata) {
      return;
    }
    if (tagName.length > 40) {
      alert('あり得ないことが起きています。HTMLを改竄していませんか？');
      return;
    }
    if (!confirm('タグ ' + tagName + ' を追加しますか？')) {
      return;
    }
    this.videoService.addVideoTag(this.videoMetadata.video_id, tagName.trim()).subscribe({
      next: () => {
        this.updateTags();
        console.log('Added tag:', tagName);
      },
      error: (err: any) => {
        console.error('Failed to add tag:', err);
        alert('タグの追加に失敗しました。');
      },
    });
    this.isTagInputOpen = false;
  }

  removeTag(tag: Tag): void {
    if (!this.videoMetadata) return;
    if (!confirm('タグ ' + tag.name + ' を削除しますか？')) {
      return;
    }
    this.videoService.removeVideoTag(this.videoMetadata.video_id, tag).subscribe({
      next: () => {
        this.updateTags();
        console.log('Removed tag:', tag.name);
      },
      error: (err: any) => {
        console.error('Failed to remove tag:', err);
        alert('タグの削除に失敗しました。');
      },
    });
  }

  copyShareUrl(): void {
    const shareUrl = `${window.location.origin}/share/${this.videoId}`;
    navigator.clipboard.writeText(shareUrl).then(
      () => {
        console.log('Share URL copied to clipboard:', shareUrl);
        this.snackBar.open('共有リンクをコピーしました！', '閉じる', {
          duration: 3000,
          horizontalPosition: 'left',
          verticalPosition: 'bottom',
        });
      },
      (err) => {
        console.error('Failed to copy share URL:', err);
        alert('共有リンクのコピーに失敗しました。');
      },
    );
  }

  toggleStampPicker(): void {
    this.isStampPickerOpen = !this.isStampPickerOpen;
    if (this.isStampPickerOpen && this.stampService.getStamps().length === 0) {
      this.stampService.loadStamps().subscribe();
    }
  }

  toggleReactionPicker(): void {
    this.isReactionPickerOpen = !this.isReactionPickerOpen;
    if (this.isReactionPickerOpen && this.stampService.getStamps().length === 0) {
      this.stampService.loadStamps().subscribe();
    }
  }

  onReactionStampSelected(stamp: Stamp): void {
    this.sendReaction(stamp);
  }

  insertStamp(stampName: string): void {
    const stampText = `:${stampName}:`;
    const input = this.commentInputRef.nativeElement;
    // コメントが140文字を超えないようにする
    if (input.value.length + stampText.length > 140) {
      return;
    }
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = input.value.substring(0, start) + stampText + input.value.substring(end);
    const newPos = start + stampText.length;
    input.focus();
    input.setSelectionRange(newPos, newPos);
    this.inputCommentValue.set(input.value);
  }

  ngOnDestroy(): void {
    this.playerAbortController?.abort();
    clearTimeout(this.viewTimer);
    if (this.hls) {
      this.hls.destroy();
    }
    if (this.commentSubscription) {
      this.commentSubscription.unsubscribe();
    }
    if (this.reactionSubscription) {
      this.reactionSubscription.unsubscribe();
    }
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    if (this.userIconUrl) {
      URL.revokeObjectURL(this.userIconUrl);
    }
    this.pendingComments = [];
    this.commentService.disconnect();
  }
}
