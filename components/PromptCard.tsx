
import React from 'react';
import { Prompt } from '../types';
import { Heart, Copy, Edit2, CornerDownRight, Star, Clock, Download, Maximize2 } from 'lucide-react';
import { NeoButton } from './ui/NeoButton';
import { downloadImage, getImageExtension } from '../services/downloadImage';

interface PromptCardProps {
  prompt: Prompt;
  canEdit: boolean;
  onEdit: (prompt: Prompt) => void;
  onLike: (id: string) => void;
  onImageClick?: (url: string, isVideo?: boolean) => void;
  lang: 'zh' | 'en';
}

/** 复制提示词：Clipboard API 不可用时退回传统选区复制，全程不向外抛异常 */
const copyTextSafely = async (text: string): Promise<boolean> => {
  const clipboard = navigator.clipboard;
  if (clipboard && typeof clipboard.writeText === 'function') {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        clipboard.writeText(text),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('clipboard timeout')), 1500);
        })
      ]);
      return true;
    } catch {
      // 权限被拒 / 非安全上下文 / 浏览器卡住，降级到传统复制
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    // 直接在 copy 事件里写入文本，避免选区失效时复制到空内容
    const onCopy = (e: ClipboardEvent) => {
      e.clipboardData?.setData('text/plain', text);
      e.preventDefault();
    };
    document.addEventListener('copy', onCopy);
    let ok = false;
    try { ok = document.execCommand('copy'); } finally {
      document.removeEventListener('copy', onCopy);
      document.body.removeChild(ta);
      if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
    }
    return ok;
  } catch {
    return false;
  }
};

const LABELS = {
  zh: {
    official: "官方",
    copy: "复制",
    copied: "已复制!",
    copyFailed: "复制失败",
    download: "下载图片",
    justNow: "刚刚",
    minsAgo: "分钟前",
    hoursAgo: "小时前",
    daysAgo: "天前",
    monthsAgo: "个月前",
    yearsAgo: "年前",
    pending: "待审核",
    enlarge: "点击放大",
  },
  en: {
    official: "OFFICIAL",
    copy: "COPY",
    copied: "COPIED!",
    copyFailed: "FAILED",
    download: "Download image",
    justNow: "Just now",
    minsAgo: "mins ago",
    hoursAgo: "hours ago",
    daysAgo: "days ago",
    monthsAgo: "months ago",
    yearsAgo: "years ago",
    pending: "PENDING",
    enlarge: "Zoom",
  }
};

export const PromptCard: React.FC<PromptCardProps> = ({ prompt, canEdit, onEdit, onLike, onImageClick, lang }) => {
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyLabelRef = React.useRef<HTMLSpanElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const t = LABELS[lang];

  React.useEffect(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
  }, []);

  // 浏览器翻译插件可能改写按钮内的文本节点，导致 React 更新文案失效；这里直接校正显示文本
  React.useEffect(() => {
    const el = copyLabelRef.current;
    if (!el) return;
    const expected = copyState === 'copied' ? t.copied : copyState === 'failed' ? t.copyFailed : t.copy;
    if (el.textContent !== expected) el.textContent = expected;
  }, [copyState, lang]);

  // 元数据还没加载完成时设置 currentTime 可能抛错，统一兜住，不影响播放
  const seekToStart = (v: HTMLVideoElement) => {
    try { v.currentTime = 0; } catch { /* ignore */ }
  };

  // 悬停播放：优先带声音；浏览器若因“未经用户操作”拒绝，则退回静音播放，保证画面能动
  const handleVideoEnter = () => {
    const v = videoRef.current;
    if (!v) return;
    seekToStart(v);
    v.muted = false;
    v.volume = 1;
    const p = v.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        v.muted = true;
        void v.play().catch(() => { /* 仍然失败就保持静帧 */ });
      });
    }
  };

  const handleVideoLeave = () => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    seekToStart(v);
  };

  // 点击视频：交给灯箱放大观看（灯箱里带控制条、有声音、可全屏）
  const handleVideoClick = () => {
    const v = videoRef.current;
    if (v) v.pause(); // 避免与灯箱里的播放重叠
    if (onImageClick && prompt.videoUrl) onImageClick(prompt.videoUrl, true);
  };

  const handleCopy = async () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    const ok = await copyTextSafely(String(prompt.content ?? ''));
    setCopyState(ok ? 'copied' : 'failed');
    copyTimerRef.current = setTimeout(() => setCopyState('idle'), 2000);
  };

  // Helper to format full date for tooltip
  const getFullDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US');
    } catch {
      return dateStr;
    }
  };

  // Helper for relative time
  const getRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffSec = Math.floor(diffMs / 1000);
      const diffMin = Math.floor(diffSec / 60);
      const diffHour = Math.floor(diffMin / 60);
      const diffDay = Math.floor(diffHour / 24);
      const diffMonth = Math.floor(diffDay / 30);
      const diffYear = Math.floor(diffDay / 365);

      if (diffSec < 60) return t.justNow;
      if (diffMin < 60) return `${diffMin} ${t.minsAgo}`;
      if (diffHour < 24) return `${diffHour} ${t.hoursAgo}`;
      if (diffDay < 30) return `${diffDay} ${t.daysAgo}`;
      if (diffMonth < 12) return `${diffMonth} ${t.monthsAgo}`;
      return `${diffYear} ${t.yearsAgo}`;
    } catch (e) {
      return dateStr;
    }
  };

  const rating = prompt.rating || 0;
  const isPending = prompt.status === 'pending';

  return (
    <div className={`bg-white border-2 border-black shadow-neo flex flex-col hover:-translate-y-1 motion-lift transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] relative group ${isPending ? 'opacity-75 bg-gray-50 border-dashed' : ''}`}>
      
      {/* 标题独占整行，最多两行；时间/标记/评级统一放到第二行，标题可用宽度翻倍 */}
      <div className="p-2 md:p-3 border-b-2 border-black bg-gray-50">
        <h3 className="font-bold text-xs md:text-xl leading-[1.25] line-clamp-2 break-words">{prompt.title}</h3>

        <div className="mt-1.5 md:mt-2 flex items-center justify-between gap-2">
          {/* 左侧：待审核 / 官方标记 + 更新时间 */}
          <div className="flex items-center gap-1 md:gap-2 min-w-0">
            {isPending && (
               <span className="bg-yellow-300 text-black text-[8px] md:text-[10px] px-1 md:px-2 py-0.5 border-2 border-black font-bold flex items-center gap-1 shrink-0">
                  <Clock size={10} /> {t.pending}
               </span>
            )}
            {prompt.isOfficial && (
              <span className="bg-neo-red text-white text-[8px] md:text-[10px] px-1 md:px-2 py-0.5 border-2 border-black font-bold rotate-[2deg] shadow-[1px_1px_0px_rgba(0,0,0,1)] md:shadow-[2px_2px_0px_rgba(0,0,0,1)] select-none shrink-0">
                {t.official}
              </span>
            )}
            <span
              className="text-[10px] md:text-xs font-bold text-gray-600 cursor-help truncate"
              title={getFullDate(prompt.date)}
            >
              {getRelativeTime(prompt.date)}
            </span>
          </div>

          {/* 右侧：星级贴纸（缩小到 12px，去掉夸张旋转，避免抢标题） */}
          {rating > 0 && !isPending && (
            <div className="flex items-center gap-px md:gap-0.5 shrink-0 bg-banana-yellow border-2 border-black px-1 py-0.5 shadow-[2px_2px_0px_rgba(0,0,0,1)] rotate-[-2deg] select-none transform hover:scale-105 transition-transform duration-200 cursor-default">
              {[...Array(5)].map((_, i) => (
                <Star 
                  key={i} 
                  className={`w-2.5 h-2.5 md:w-3 md:h-3 ${i < rating ? "fill-black text-black" : "fill-transparent text-black/20"}`}
                  strokeWidth={2.5}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Image / Content Area */}
      <div className="p-2 md:p-4 flex-grow flex flex-col gap-2 md:gap-4">
        
        {prompt.videoUrl ? (
          <div
            className="w-full border-2 border-black overflow-hidden bg-gray-100 relative group cursor-zoom-in shadow-sm"
            onMouseEnter={handleVideoEnter}
            onMouseLeave={handleVideoLeave}
            onClick={handleVideoClick}
          >
             <video
               ref={videoRef}
               src={prompt.videoUrl}
               loop
               playsInline
               preload="metadata"
               className="block w-full h-auto pointer-events-none"
             />
             {/* 右下角提示：点击放大；悬停播放时浮出，触屏常显 */}
             <span className="absolute bottom-2 right-2 z-10 p-1.5 bg-banana-yellow border-2 border-black shadow-neo-sm text-[10px] font-bold flex items-center gap-1 hover-reveal opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
               <Maximize2 size={12} strokeWidth={3} />
               {t.enlarge}
             </span>
          </div>
        ) : prompt.imageUrl && (
          <div 
            className="w-full border-2 border-black overflow-hidden bg-gray-100 relative group cursor-zoom-in shadow-sm"
            onClick={() => onImageClick && onImageClick(prompt.imageUrl!)}
          >
             {/* 宽度撑满、高度按图片原始比例自适应：完整显示，无裁切、无留白 */}
             <img 
               src={prompt.imageUrl} 
               alt={prompt.title} 
               loading="lazy"
               className="block w-full h-auto" 
             />
             <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none">
             </div>
             {/* 鼠标移到图片上时右下角浮出下载按钮；阻止冒泡，避免同时打开灯箱 */}
             <button
               type="button"
               title={t.download}
               aria-label={t.download}
               onClick={(e) => {
                 e.stopPropagation();
                 void downloadImage(prompt.imageUrl!, `${prompt.title}.${getImageExtension(prompt.imageUrl!)}`);
               }}
               className="absolute bottom-2 right-2 z-10 p-1.5 bg-banana-yellow border-2 border-black shadow-neo-sm hover-reveal opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-110 active:scale-95"
             >
               <Download size={14} strokeWidth={3} />
             </button>
          </div>
        )}

        {/* The Prompt Box */}
        <div className="relative bg-gray-100 border-2 border-black p-2 md:p-3 text-xs md:text-sm font-mono mt-auto shadow-[2px_2px_0px_rgba(0,0,0,0.1)]">
           <CornerDownRight className="absolute top-1.5 left-1.5 w-3 h-3 md:top-2 md:left-2 md:w-4 md:h-4 text-gray-400" />
           <p className="pl-4 md:pl-6 pt-0.5 line-clamp-1 md:line-clamp-4 text-gray-700">
             {prompt.content}
           </p>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-2 md:p-3 border-t-2 border-black bg-white flex justify-between items-center gap-2">
         {/* 结构保持稳定：图标常驻、文案只更新同一个文本节点，避免被翻译插件改写 DOM 后 React 删节点报错 */}
         <NeoButton type="button" variant="dark" size="sm" onClick={handleCopy} className="flex items-center gap-1 flex-1 justify-center text-[10px] md:text-sm px-1 py-1 h-8 md:h-auto">
            <Copy className="w-3 h-3 md:w-4 md:h-4 shrink-0" />
            <span ref={copyLabelRef} className="truncate">{copyState === 'copied' ? t.copied : copyState === 'failed' ? t.copyFailed : t.copy}</span>
         </NeoButton>
         
         <div className="flex gap-2">
            <button 
                onClick={() => onLike(prompt.id)}
                className="p-1 md:p-2 border-2 border-black shadow-neo-sm hover:shadow-neo hover:-translate-y-[1px] motion-lift transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] bg-white flex items-center gap-1 text-[10px] md:text-xs font-bold active:bg-red-50 group h-8 md:h-auto min-w-[36px] md:min-w-[44px] justify-center"
            >
               <Heart className={`w-3 h-3 md:w-4 md:h-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 ${prompt.likes > 0 ? "fill-red-500 text-red-500" : "text-black"}`} />
               {prompt.likes}
            </button>
            
            {canEdit && (
              <button 
                onClick={() => onEdit(prompt)}
                className="p-1 md:p-2 border-2 border-black shadow-neo-sm hover:shadow-neo hover:-translate-y-[1px] motion-lift transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] bg-banana-yellow h-8 md:h-auto min-w-[30px] md:min-w-[40px] flex items-center justify-center"
              >
                <Edit2 className="w-3 h-3 md:w-4 md:h-4" />
              </button>
            )}
         </div>
      </div>
    </div>
  );
};
