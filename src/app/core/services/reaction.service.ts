import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';
import { Reaction } from '../models/reaction.model';
import { Subject, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ReactionService {
  private http = inject(HttpClient);

  private socket$: WebSocketSubject<any> | null = null;
  private messagesSubject = new Subject<any>();
  public reactions$: Observable<any> = this.messagesSubject.asObservable();

  connect(videoId: string): void {
    if (this.socket$) return;
    const wsUrl = `${environment.wsUrl}/ws/reactions?video_id=${videoId}`;

    this.socket$ = webSocket(wsUrl);

    this.socket$.subscribe({
      next: (msg) => {
        // バックエンドからデータが来たら、ストリーム(reactions$)に流す
        this.messagesSubject.next(msg);
      },
      error: (err) => {
        console.error('WebSocket Error:', err);
        // TODO:必要に応じて再接続ロジックなどをここに書く
      },
      complete: () => {
        console.log('WebSocket Connection Closed');
        this.socket$ = null;
      },
    });
  }

  disconnect(): void {
    if (this.socket$) {
      this.socket$.complete();
      this.socket$ = null;
    }
  }

  getReactions(id: string): Observable<Reaction[]> {
    return this.http.get<Reaction[]>(`${environment.apiUrl}/api/videos/${id}/reactions`);
  }

  postReaction(id: string, reaction: string, timestamp: number): Observable<any> {
    return this.http.post(`${environment.apiUrl}/api/videos/${id}/reactions`, {
      reaction,
      timestamp,
    });
  }
}
