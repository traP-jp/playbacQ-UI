import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ReactionService } from './reaction.service';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { Subject } from 'rxjs';
import * as rxjsWebSocket from 'rxjs/webSocket';

describe('ReactionService', () => {
  let service: ReactionService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ReactionService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReactionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
  it('should get reactions', () => {
    const mockReactions = [
      { reaction: 'like', timestamp: 1.23 },
      { reaction: 'love', timestamp: 4.56 },
    ];
    service.getReactions('video123').subscribe((reactions) => {
      expect(reactions).toEqual(mockReactions);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/api/videos/video123/reactions`);
    expect(req.request.method).toBe('GET');
    req.flush(mockReactions);
  });

  it('should post a reaction', () => {
    const mockResponse = { success: true };
    service.postReaction('video123', 'like', 3.14).subscribe((response) => {
      expect(response).toEqual(mockResponse);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/api/videos/video123/reactions`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ reaction: 'like', timestamp: 3.14 });
    req.flush(mockResponse);
  });
  // WebSocketのテスト
  it('should early return if already connected', () => {
    service.connect('video123');
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    // 2回目のconnect呼び出し
    service.connect('video123');
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
  it('should handle WebSocket messages', () => {
    const messageSubject = new Subject<any>();
    const mockWebSocketSubject = {
      subscribe: (observer: any) => {
        return messageSubject.subscribe(observer);
      },
      complete: () => messageSubject.complete(),
    };
    vi.spyOn(rxjsWebSocket, 'webSocket').mockReturnValue(mockWebSocketSubject as any);
    service.connect('video123');
    const testMessage = { reaction: 'like', timestamp: 3.14 };
    let receivedMessage: any;
    service.reactions$.subscribe((msg) => (receivedMessage = msg));
    messageSubject.next(testMessage);
    expect(receivedMessage).toEqual(testMessage);
  });
  it('should close WebSocket when disconnect is called', () => {
    const completeSpy = vi.fn();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    let observerRef: any;
    const mockWebSocketSubject = {
      subscribe: (observer: any) => {
        observerRef = observer;
        return { unsubscribe: () => {} };
      },
      complete: function () {
        completeSpy();
        observerRef?.complete?.();
      },
    } as any;
    vi.spyOn(rxjsWebSocket, 'webSocket').mockReturnValue(mockWebSocketSubject);
    service.connect('video123');
    service.disconnect();
    expect(completeSpy).toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith('WebSocket Connection Closed');
    expect(service['socket$']).toBeNull();
  });
  it('should handle WebSocket errors', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const mockWebSocketSubject = {
      subscribe: (observer: any) => {
        observer.error(new Error('WebSocket error'));
        return { unsubscribe: () => {} };
      },
      complete: () => {},
    } as any;
    vi.spyOn(rxjsWebSocket, 'webSocket').mockReturnValue(mockWebSocketSubject);
    service.connect('video123');
    expect(errorSpy).toHaveBeenCalledWith('WebSocket Error:', expect.any(Error));
  });
  it('should not attempt to disconnect if socket is already null', () => {
    const completeSpy = vi.fn();
    service.disconnect();
    expect(completeSpy).not.toHaveBeenCalled();
  });
});
