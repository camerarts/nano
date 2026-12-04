
export interface Prompt {
  id: string;
  title: string;
  content: string;
  author: string;
  date: string;
  tags: string[];
  likes: number;
  imageUrl?: string;
  /** 单图模式下可选的视频素材；存在时首页优先用视频展示（悬停自动播放） */
  videoUrl?: string;
  isOfficial?: boolean;
  rating?: number; // 1-5
  status?: 'approved' | 'pending' | 'rejected';
}

export interface User {
  username: string;
  avatar: string;
  isAdmin: boolean;
}

export type ModalType = 'LOGIN' | 'EDIT' | 'SUBMIT' | 'SUBMISSIONS' | null;

export interface EditModalProps {
  prompt: Prompt;
  onSave: (updatedPrompt: Prompt) => void;
  onClose: () => void;
}
