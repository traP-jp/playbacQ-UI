export interface Video {
  video_id: string;
  user_id: string;
  title: string;
  description: string;
  video_url: string;
  thumbnail_url: string;
  uploadUrl: string;
  thumbUploadUrl: string;
  created_at: string;
  view_count: number;
  duration: number;
  like_count: number;
  status: number;
  type: string;
}

export interface Comment {
  comment_id: number;
  comment: string;
  created_at?: string;
  timestamp: number;
  command: string;
  user_id?: string;
  video_id: string;
}

export interface Progress {
  progress: number;
  // 0:pending, 1:processing, 2:completed, 3:failed
  status: number;
}
