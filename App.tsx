import React, { useState, useEffect, useMemo, useRef } from 'react';
import { User as UserIcon, LogOut, Search, Plus, Sparkles, Star, Languages, Upload, Image as ImageIcon, ClipboardPaste, Loader2, ArrowUpDown, Eye, Trash2, CheckCircle, XCircle, Inbox, Bell, Wand2, Download } from 'lucide-react';
import { Prompt, User, ModalType } from './types';
import { downloadImage } from './services/downloadImage';
import { ensureUploaded } from './services/uploadMedia';
import { NeoButton } from './components/ui/NeoButton';
import { PromptCard } from './components/PromptCard';
import MasonryColumns from './components/MasonryColumns';
import { Modal } from './components/Modal';
import { Lightbox } from './components/Lightbox';
import { ImageCropper, ImageCropperRef } from './components/ImageCropper';

// --- MOCK USER (Auth handled simply) ---
const MOCK_USER: User = {
  username: 'AdminUser',
  avatar: 'https://picsum.photos/100/100',
  isAdmin: true
};

const SESSION_KEY = 'nano_admin_session';
const SESSION_DURATION = 30 * 60 * 1000; // 30 minutes

const DEFAULT_CONTENT = {
  zh: "在此处输入提示词...",
  en: "Enter prompt here..."
};

const TEXT = {
  zh: {
    subtitle: "提示词库",
    login: "登陆",
    heroTitle: "提示词精选网站",
    quality: "高质量",
    curated: "精选",
    ver: "V 1.0",
    public: "公开",
    newPrompt: "新增提示词",
    latest: "最新提示词",
    sortRating: "星级排序",
    total: "总计",
    adminTitle: "管理员登陆",
    adminDesc: "请输入管理员密码以编辑内容。",
    passPlaceholder: "请输入密码",
    passError: "密码错误",
    confirm: "确认登陆",
    editTitle: "编辑提示词",
    submitTitle: "提交提示词",
    lblTitle: "标题",
    lblImgMode: "图片模式",
    modeSingle: "单个图片",
    modeCompare: "2张对比图",
    layoutTitle: "排列方式",
    layoutLR: "左右",
    layoutTB: "上下",
    autoAlignHeight: "对齐样式：高度对齐（自动）",
    autoAlignWidth: "对齐样式：宽度对齐（自动）",
    lblImg: "图片链接",
    lblUpload: "或上传图片 (自动裁剪16:9)",
    lblBefore: "修改前 (Before)",
    lblAfter: "修改后 (After)",
    lblPreview: "图片预览 (Prompt Image)",
    btnGenerate: "生成对比图",
    download: "下载图片",
    generating: "生成中...",
    lblContent: "提示词文本",
    lblDate: "上传日期 (精确到小时)",
    lblRating: "评级",
    lblAuthor: "上传者信息",
    cancel: "取消",
    save: "保存修改",
    submit: "提交提示词",
    preview: "预览",
    langName: "EN",
    paste: "粘贴",
    loading: "加载数据中...",
    saving: "正在保存...",
    visitPrefix: "您是本网站第",
    visitSuffix: "位访客",
    visitorSubmit: "提交提示词",
    submitSuccess: "提交成功！您的提示词正在审核中。",
    statusPending: "待审核",
    approve: "批准 (公开)",
    delete: "删除",
    confirmDelete: "确定要删除这个提示词吗？此操作无法撤销。",
    userSubmissions: "用户提交提示词",
    noSubmissions: "暂无待审核的提交。",
    review: "审核",
    submissionsTitle: "待审核列表",
  },
  en: {
    subtitle: "PROMPT LIBRARY",
    login: "Login",
    heroTitle: "Curated Prompts",
    quality: "High Quality",
    curated: "Curated",
    ver: "V 1.0",
    public: "PUBLIC",
    newPrompt: "New Prompt",
    latest: "Latest Prompts",
    sortRating: "Sort by Stars",
    total: "Total",
    adminTitle: "Admin Login",
    adminDesc: "Enter admin password to edit content.",
    passPlaceholder: "Enter password",
    passError: "Incorrect password",
    confirm: "Login",
    editTitle: "Edit Prompt",
    submitTitle: "Submit Prompt",
    lblTitle: "Title",
    lblImgMode: "Image Mode",
    modeSingle: "Single Image",
    modeCompare: "Comparison (2 Imgs)",
    layoutTitle: "Layout",
    layoutLR: "Left / Right",
    layoutTB: "Top / Bottom",
    autoAlignHeight: "Alignment: by height (auto)",
    autoAlignWidth: "Alignment: by width (auto)",
    lblImg: "Image URL",
    lblUpload: "Or Upload Image (Auto-crop 16:9)",
    lblBefore: "Before Image",
    lblAfter: "After Image",
    lblPreview: "Image Preview",
    btnGenerate: "Generate Comparison",
    download: "Download image",
    generating: "Generating...",
    lblContent: "Prompt Content",
    lblDate: "Date (Hour precision)",
    lblRating: "Rating",
    lblAuthor: "Uploader Info",
    cancel: "Cancel",
    save: "Save Changes",
    submit: "Submit Prompt",
    preview: "PREVIEW",
    langName: "中",
    paste: "Paste",
    loading: "Loading data...",
    saving: "Saving...",
    visitPrefix: "You are visitor #",
    visitSuffix: "",
    visitorSubmit: "Submit Prompt",
    submitSuccess: "Submitted successfully! Your prompt is pending review.",
    statusPending: "Pending Review",
    approve: "Approve (Public)",
    delete: "Delete",
    confirmDelete: "Are you sure you want to delete this prompt? This cannot be undone.",
    userSubmissions: "User Submissions",
    noSubmissions: "No pending submissions.",
    review: "Review",
    submissionsTitle: "Pending Submissions",
  }
};

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [modalType, setModalType] = useState<ModalType>(null);
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null);
  const [lang, setLang] = useState<'zh' | 'en'>('zh');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  // 灯箱里放的是图片还是视频（视频用带控制条的播放器，可放大看、有声音）
  const [lightboxIsVideo, setLightboxIsVideo] = useState(false);
  const openLightbox = (url: string, isVideo = false) => {
      setLightboxIsVideo(isVideo);
      setLightboxUrl(url);
  };
  const [sortBy, setSortBy] = useState<'date' | 'rating'>('date');
  // 同一排序按钮二次点击反向；切换按钮时回到默认降序
  const [sortAsc, setSortAsc] = useState(false);
  const handleSort = (type: 'date' | 'rating') => {
      if (sortBy === type) {
          setSortAsc(prev => !prev);
      } else {
          setSortBy(type);
          setSortAsc(false);
      }
  };
  const [visitorCount, setVisitorCount] = useState<number | null>(null);
  
  const t = TEXT[lang];

  // Login State
  const [loginPassword, setLoginPassword] = useState('');
  const [sessionPassword, setSessionPassword] = useState(''); // Store verified password for API calls
  const [loginError, setLoginError] = useState('');

  // Edit/Submit Modal State
  const [editFormTitle, setEditFormTitle] = useState('');
  const [editFormContent, setEditFormContent] = useState('');
  const [editFormImage, setEditFormImage] = useState('');
  const [editFormVideo, setEditFormVideo] = useState('');
  const [editFormDate, setEditFormDate] = useState('');
  const [editFormRating, setEditFormRating] = useState(0);
  const [editFormAuthor, setEditFormAuthor] = useState('');
  const [editFormStatus, setEditFormStatus] = useState<'approved' | 'pending' | 'rejected'>('approved');

  // New Image Gen State
  const [imageMode, setImageMode] = useState<'single' | 'compare'>('single');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [hasCompareImg1, setHasCompareImg1] = useState(false);
  const [hasCompareImg2, setHasCompareImg2] = useState(false);
  const [activeCompareBox, setActiveCompareBox] = useState<1 | 2 | null>(null);
  // 对比图排列：可选，null = 默认左右并排；对齐由后台按排列自动决定
  const [compareLayout, setCompareLayout] = useState<'lr' | 'tb' | null>(null);
  // 合成图的实际宽高比，预览按这个比例显示，不再强制 16:9 裁切
  const [comparePreviewRatio, setComparePreviewRatio] = useState(16 / 9);
  
  // Cropper Refs
  const crop1Ref = useRef<ImageCropperRef>(null);
  const crop2Ref = useRef<ImageCropperRef>(null);
  const singleCropRef = useRef<ImageCropperRef>(null);


  // Restore Session on Mount
  useEffect(() => {
    const stored = localStorage.getItem(SESSION_KEY);
    if (stored) {
      try {
        const { password, timestamp } = JSON.parse(stored);
        if (Date.now() - timestamp < SESSION_DURATION) {
          // Session is valid
          setUser(MOCK_USER);
          setSessionPassword(password);
        } else {
          // Session expired
          localStorage.removeItem(SESSION_KEY);
        }
      } catch (e) {
        localStorage.removeItem(SESSION_KEY);
      }
    }
  }, []);

  // Record Visit and Fetch Count
  useEffect(() => {
    const recordVisit = async () => {
      try {
        const res = await fetch('/api/visit');
        if (res.ok) {
          const data = await res.json();
          setVisitorCount(data.count);
        }
      } catch (e) {
        console.error("Failed to record visit", e);
      }
    };
    // We only want to run this once on mount
    recordVisit();
  }, []);

  // Fetch Prompts from Cloudflare API
  // Re-fetch when sessionPassword changes (to switch between Public/Admin views)
  useEffect(() => {
    const fetchPrompts = async () => {
      setIsLoading(true);
      try {
        // Pass session password in header to identify admin
        const headers: Record<string, string> = {};
        if (sessionPassword) {
            headers['X-Admin-Pass'] = sessionPassword;
        }

        const res = await fetch('/api/prompts', { headers });
        if (res.ok) {
          const data = await res.json();
          setPrompts(data);
        }
      } catch (error) {
        console.error("Failed to fetch prompts", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPrompts();
  }, [sessionPassword]);

  // Load image/video into single cropper when in single mode and modal is open
  useEffect(() => {
    if ((modalType === 'EDIT' || modalType === 'SUBMIT') && imageMode === 'single') {
        // We rely on the ImageCropper's internal ResizeObserver to handle layout.
        // We just need to ensure the image/video data is passed.
        if (singleCropRef.current) {
            if (editFormVideo) {
                singleCropRef.current.setVideo(editFormVideo);
            } else if (editFormImage) {
                singleCropRef.current.setImage(editFormImage);
            }
        }
    }
  }, [modalType, imageMode, editingPrompt, editFormImage, editFormVideo]);

  // Derived State
  const pendingPrompts = useMemo(() => prompts.filter(p => p.status === 'pending'), [prompts]);
  const pendingCount = pendingPrompts.length;

  // Memoized Sorted Prompts
  const sortedPrompts = useMemo(() => {
    const p = [...prompts];
    const dir = sortAsc ? 1 : -1; // 默认降序；同一按钮再点一次升序
    if (sortBy === 'rating') {
      // 按星级排序：星级 → 点赞数 → 时间，二次点击整体反向
      return p.sort((a, b) => {
        const ratingDiff = (a.rating || 0) - (b.rating || 0);
        if (ratingDiff !== 0) return dir * ratingDiff;
        const likeDiff = a.likes - b.likes;
        if (likeDiff !== 0) return dir * likeDiff;
        return dir * (new Date(a.date).getTime() - new Date(b.date).getTime());
      });
    }
    // 按时间排序：默认最新在前，二次点击最旧在前
    return p.sort((a, b) => dir * (new Date(a.date).getTime() - new Date(b.date).getTime()));
  }, [prompts, sortBy, sortAsc]);

  const handleLogin = async () => {
    if (!loginPassword.trim()) return;
    
    setIsLoading(true);
    setLoginError('');
    
    try {
      // Verify password with backend
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: loginPassword.trim() })
      });

      if (res.ok) {
        const pass = loginPassword.trim();
        setUser(MOCK_USER);
        setSessionPassword(pass);
        
        // Save Session
        localStorage.setItem(SESSION_KEY, JSON.stringify({
          password: pass,
          timestamp: Date.now()
        }));

        setModalType(null);
        setLoginPassword('');
      } else {
        setLoginError(t.passError);
      }
    } catch (error) {
      setLoginError("Connection failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    setUser(null);
    setSessionPassword('');
    localStorage.removeItem(SESSION_KEY);
  };

  const handleLike = async (id: string) => {
    const today = new Date().toISOString().split('T')[0];
    const storageKey = `nano_banana_likes_${today}`;
    
    let dailyLikesMap: Record<string, number> = {};
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        dailyLikesMap = JSON.parse(stored);
      }
    } catch (e) {
      console.error("Local storage error", e);
    }

    const currentLikesForThisPrompt = dailyLikesMap[id] || 0;

    if (currentLikesForThisPrompt >= 5) {
      return;
    }

    setPrompts(prevPrompts => 
      prevPrompts.map(p => 
        p.id === id ? { ...p, likes: p.likes + 1 } : p
      )
    );

    try {
      await fetch('/api/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      
      dailyLikesMap[id] = currentLikesForThisPrompt + 1;
      localStorage.setItem(storageKey, JSON.stringify(dailyLikesMap));
    } catch (error) {
      console.error("Failed to like", error);
    }
  };

  const openEditModal = (prompt: Prompt) => {
    setEditingPrompt(prompt);
    setEditFormTitle(prompt.title);
    setEditFormContent(prompt.content);
    setEditFormImage(prompt.imageUrl || '');
    setEditFormVideo(prompt.videoUrl || '');
    setEditFormRating(prompt.rating || 0);
    setEditFormAuthor(prompt.author || '');
    setEditFormStatus(prompt.status || 'approved');
    const formattedDate = prompt.date.length > 16 ? prompt.date.substring(0, 16) : prompt.date;
    setEditFormDate(formattedDate);
    
    // Reset image mode
    setImageMode('single');
    setHasCompareImg1(false);
    setHasCompareImg2(false);
    setActiveCompareBox(null);
    
    setModalType('EDIT');
  };

  const handleDeletePrompt = async (targetId?: string) => {
      const idToDelete = targetId || editingPrompt?.id;
      if (!idToDelete || !user) return;
      if (!window.confirm(t.confirmDelete)) return;

      setIsSaving(true);
      try {
          const res = await fetch('/api/prompts', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ 
                  id: idToDelete, 
                  authPassword: sessionPassword 
              })
          });

          if (res.ok) {
              setPrompts(prev => prev.filter(p => p.id !== idToDelete));
              // Close modals if open
              if (modalType === 'EDIT' && editingPrompt?.id === idToDelete) {
                  setModalType(null);
                  setEditingPrompt(null);
              }
          } else {
              alert("Delete failed");
          }
      } catch (e) {
          console.error("Delete failed", e);
          alert("Error deleting");
      } finally {
          setIsSaving(false);
      }
  };

  const handleSaveEdit = async () => {
    if (!editingPrompt) return;
    setIsSaving(true);

    let finalImageUrl = editFormImage;
    let finalVideoUrl = editFormVideo;
    if (imageMode === 'single' && singleCropRef.current) {
        // 单图模式下，视频与图片二选一：当前裁剪框里有视频就走视频，没有就走图片裁剪结果
        const crop = singleCropRef.current;
        const video = crop.getVideo();
        if (video) {
            // 视频先二进制直传 R2，库里只存地址（base64 走 JSON 会撑爆 Worker 内存）
            const uploaded = await ensureUploaded(video, 'video', editingPrompt.id, crop.getVideoFile());
            if (!uploaded) {
                setIsSaving(false);
                alert(lang === 'zh'
                    ? '视频上传失败：文件可能过大或网络中断，请换一个更小的视频后重试。'
                    : 'Video upload failed: file may be too large or the network dropped. Try a smaller video.');
                return;
            }
            finalVideoUrl = uploaded;
            finalImageUrl = '';
        } else {
            finalVideoUrl = '';
            try {
                const cropped = await crop.getResult();
                // If cropped is null (e.g. tainted canvas/CORS), keep original image
                if (cropped) {
                    // 新裁剪图同样先直传 R2，失败则退回原来的 base64 行为
                    finalImageUrl = (await ensureUploaded(cropped, 'image', editingPrompt.id)) || cropped;
                }
            } catch (e) {
                console.error("Error cropping single image", e);
            }
        }
    }

    const updatedPromptData = {
      ...editingPrompt,
      title: editFormTitle,
      content: editFormContent,
      imageUrl: finalImageUrl,
      videoUrl: finalVideoUrl,
      date: editFormDate,
      rating: editFormRating,
      author: editFormAuthor,
      status: editFormStatus,
      authPassword: sessionPassword // Send the verified session password
    };

    try {
      const res = await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedPromptData)
      });

      if (res.ok) {
        const savedData = await res.json();
        
        setPrompts(prev => {
          const exists = prev.find(p => p.id === savedData.id);
          if (exists) {
            return prev.map(p => p.id === savedData.id ? savedData : p);
          } else {
            return [savedData, ...prev];
          }
        });
        
        if (sessionPassword) {
            localStorage.setItem(SESSION_KEY, JSON.stringify({
              password: sessionPassword,
              timestamp: Date.now()
            }));
        }

        setModalType(null);
        setEditingPrompt(null);
      } else {
        if (res.status === 401) {
            alert("Session expired. Please login again.");
            handleLogout();
        } else {
            const detail = await res.text().catch(() => '');
            alert(`Failed to save. (HTTP ${res.status})${detail ? '\n' + detail.slice(0, 300) : ''}`);
        }
      }
    } catch (error) {
      console.error("Save failed", error);
      alert("Error saving data");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateNew = () => {
    initNewPrompt('EDIT');
  };

  const handlePublicSubmit = () => {
    initNewPrompt('SUBMIT');
  };

  const initNewPrompt = (type: ModalType) => {
    const now = new Date();
    const localIso = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);

    const newPrompt: Prompt = {
        id: Date.now().toString(),
        title: lang === 'zh' ? "新提示词" : "New Prompt",
        content: lang === 'zh' ? DEFAULT_CONTENT.zh : DEFAULT_CONTENT.en,
        author: type === 'SUBMIT' ? (lang === 'zh' ? "匿名" : "Anonymous") : (user?.username || "Admin"),
        date: localIso,
        tags: ["New"],
        likes: 0,
        imageUrl: '', 
        rating: 5,
        status: type === 'SUBMIT' ? 'pending' : 'approved'
    };
    
    setEditingPrompt(newPrompt);
    setEditFormTitle(newPrompt.title);
    setEditFormContent(newPrompt.content);
    setEditFormImage('');
    setEditFormVideo('');
    setEditFormRating(newPrompt.rating || 5);
    setEditFormAuthor(newPrompt.author);
    setEditFormDate(localIso);
    setEditFormStatus(newPrompt.status || 'approved');
    
    // Reset image mode
    setImageMode('single');
    setHasCompareImg1(false);
    setHasCompareImg2(false);
    setActiveCompareBox(null);
    setCompareLayout(null);

    setModalType(type);
  };

  const handlePublicSubmitAction = async () => {
      if (!editingPrompt) return;
      setIsSaving(true);
      
      let finalImageUrl = editFormImage;
      let finalVideoUrl = editFormVideo;
      if (imageMode === 'single' && singleCropRef.current) {
          const crop = singleCropRef.current;
          const video = crop.getVideo();
          if (video) {
              const uploaded = await ensureUploaded(video, 'video', editingPrompt.id, crop.getVideoFile());
              if (!uploaded) {
                  setIsSaving(false);
                  alert(lang === 'zh'
                      ? '视频上传失败：文件可能过大或网络中断，请换一个更小的视频后重试。'
                      : 'Video upload failed: file may be too large or the network dropped. Try a smaller video.');
                  return;
              }
              finalVideoUrl = uploaded;
              finalImageUrl = '';
          } else {
              finalVideoUrl = '';
              try {
                  const cropped = await crop.getResult();
                  if (cropped) {
                      finalImageUrl = (await ensureUploaded(cropped, 'image', editingPrompt.id)) || cropped;
                  }
              } catch (e) {
                  console.error("Error cropping single image", e);
              }
          }
      }

      const submitData = {
          ...editingPrompt,
          title: editFormTitle,
          content: editFormContent,
          imageUrl: finalImageUrl,
          videoUrl: finalVideoUrl,
          date: editFormDate,
          rating: editFormRating,
          author: editFormAuthor,
      };

      try {
          const res = await fetch('/api/prompts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(submitData)
          });
          
          if (res.ok) {
              alert(t.submitSuccess);
              setModalType(null);
              setEditingPrompt(null);
          } else {
              alert("Submission failed.");
          }
      } catch (e) {
          console.error("Submission error", e);
          alert("Error submitting.");
      } finally {
          setIsSaving(false);
      }
  };


  const selectCompareLayout = (layout: 'lr' | 'tb') => setCompareLayout(layout);

  const optionClass = (active: boolean) =>
      `px-2 py-1 border-2 border-black text-[11px] font-bold transition-colors ${
          active ? 'bg-banana-yellow shadow-neo-sm' : 'bg-gray-100 hover:bg-gray-200'
      }`;

  const generateComparisonImage = async () => {
      if (!crop1Ref.current || !crop2Ref.current) return;
      
      setIsGeneratingImage(true);
      
      try {
        const img1Base64 = await crop1Ref.current.getResult('png');
        const img2Base64 = await crop2Ref.current.getResult('png');
        
        if (!img1Base64 || !img2Base64) {
            setIsGeneratingImage(false);
            return;
        }

        const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.src = src;
        });

        const img1 = await loadImage(img1Base64);
        const img2 = await loadImage(img2Base64);

        // 按原图分辨率合成，不做任何缩放；只对超大画布做等比保护，避免超出浏览器画布上限
        const GAP = 6;   // 两图之间只留一条细白缝（参考图样式）
        const PAD = 0;   // 四周贴合图片边缘，不留白边
        const n1 = { w: img1.naturalWidth || 1, h: img1.naturalHeight || 1 };
        const n2 = { w: img2.naturalWidth || 1, h: img2.naturalHeight || 1 };

        type Placed = {
            img: HTMLImageElement;
            x: number; y: number; w: number; h: number;
            label: string;
            labelSide: 'left' | 'right'; // BEFORE 贴图片左上，AFTER 贴图片右上
        };
        let placed: Placed[] = [];
        let canvasW = 0;
        let canvasH = 0;
        let divider: { x: number; y: number; w: number; h: number } | null = null;

        if (compareLayout === 'tb') {
            // 上下排列：宽度对齐，取两图中更宽的那张为准，绝不缩小原图
            const targetW = Math.max(1, n1.w, n2.w);
            const h1 = Math.max(1, Math.round(n1.h * targetW / n1.w));
            const h2 = Math.max(1, Math.round(n2.h * targetW / n2.w));
            const y1 = PAD;
            const y2 = y1 + h1 + GAP;
            canvasW = PAD * 2 + targetW;
            canvasH = PAD * 2 + GAP + h1 + h2;
            placed = [
                { img: img1, x: PAD, y: y1, w: targetW, h: h1, label: 'BEFORE', labelSide: 'left' },
                { img: img2, x: PAD, y: y2, w: targetW, h: h2, label: 'AFTER', labelSide: 'right' },
            ];
            divider = { x: PAD, y: y1 + h1 + GAP / 2 - 1, w: targetW, h: 2 };
        } else {
            // 默认 / 左右排列：高度对齐，取两图中更高的那张为准，绝不缩小原图
            const targetH = Math.max(1, n1.h, n2.h);
            const w1 = Math.max(1, Math.round(n1.w * targetH / n1.h));
            const w2 = Math.max(1, Math.round(n2.w * targetH / n2.h));
            canvasW = PAD * 2 + w1 + GAP + w2;
            canvasH = PAD * 2 + targetH;
            const x2 = PAD + w1 + GAP;
            placed = [
                { img: img1, x: PAD, y: PAD, w: w1, h: targetH, label: 'BEFORE', labelSide: 'left' },
                { img: img2, x: x2, y: PAD, w: w2, h: targetH, label: 'AFTER', labelSide: 'right' },
            ];
            divider = { x: PAD + w1 + GAP / 2 - 1, y: PAD, w: 2, h: targetH };
        }

        // 极端情况保护：单边 ≤ 8192、总像素 ≤ 1600 万（兼容移动端 Safari 画布上限），超出才整体等比缩小
        const MAX_SIDE = 8192;
        const MAX_PIXELS = 16000000;
        const guard = Math.min(
            1,
            MAX_SIDE / Math.max(canvasW, canvasH),
            Math.sqrt(MAX_PIXELS / (canvasW * canvasH)),
        );
        if (guard < 1) {
            const k = guard;
            canvasW = Math.max(1, Math.round(canvasW * k));
            canvasH = Math.max(1, Math.round(canvasH * k));
            placed = placed.map(p => ({
                ...p,
                x: Math.round(p.x * k),
                y: Math.round(p.y * k),
                w: Math.max(1, Math.round(p.w * k)),
                h: Math.max(1, Math.round(p.h * k)),
            }));
            divider = divider
                ? { x: Math.round(divider.x * k), y: Math.round(divider.y * k), w: divider.w, h: divider.h }
                : null;
        }

        const canvas = document.createElement('canvas');
        canvas.width = canvasW;
        canvas.height = canvasH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            setIsGeneratingImage(false);
            return;
        }

        // 高质量缩放（缩小画布时也尽量保住细节）
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        for (const item of placed) {
            ctx.drawImage(item.img, item.x, item.y, item.w, item.h);
            // 标签压在图片内部：BEFORE 左上、AFTER 右上，绝不落在图片外
            // 尺寸随图片分辨率放大，高清图上也清晰可读
            const k = Math.max(1, item.h / 280);
            const fontPx = Math.min(96, Math.max(10, Math.round(13 * k)));
            const inset = Math.max(2, Math.round(4 * k));
            const chipH = Math.round(fontPx * 1.85);
            const chipW = Math.min(
                Math.max(24, item.w - inset * 2),
                Math.round(fontPx * 6.2),
            );
            const chipX = item.labelSide === 'left'
                ? item.x + inset
                : item.x + item.w - inset - chipW;
            const chipY = item.y + inset;
            ctx.fillStyle = 'rgba(0,0,0,0.65)';
            ctx.fillRect(chipX, chipY, chipW, chipH);
            ctx.font = `bold ${fontPx}px sans-serif`;
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(item.label, chipX + chipW / 2, chipY + chipH / 2, chipW - fontPx * 0.3);
        }

        if (divider) {
            // 中间只保留细白缝，不加深色分割线（与参考图一致）
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(divider.x, divider.y, divider.w, divider.h);
        }

        setComparePreviewRatio(canvas.width / canvas.height);
        // 原分辨率输出，JPEG 0.95 高质量，不再降到缩略图尺寸
        setEditFormImage(canvas.toDataURL('image/jpeg', 0.95));
      } catch (e) {
          console.error("Gen fail", e);
          alert("Error generating comparison");
      } finally {
          setIsGeneratingImage(false);
      }
  };

  const isDefaultContent = (text: string) => {
    return text === DEFAULT_CONTENT.zh || text === DEFAULT_CONTENT.en;
  };

  const handleClipboardPasteButton = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setEditFormContent(prev => {
        if (isDefaultContent(prev)) return text;
        return prev + text;
      });
    } catch (error) {
      console.error('Failed to read clipboard', error);
    }
  };

  // Global Paste Handler Hook
  useEffect(() => {
    if (modalType !== 'EDIT' && modalType !== 'SUBMIT') return;

    const handlePaste = (e: ClipboardEvent) => {
        // Prevent default only if we handle it
        const items = e.clipboardData?.items;
        if (!items) return;

        let hasImage = false;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.startsWith('image/')) {
                hasImage = true;
                e.preventDefault();
                e.stopPropagation();

                if (imageMode === 'single') {
                     // Route to single cropper
                     const file = items[i].getAsFile();
                     if (file) {
                         const reader = new FileReader();
                         reader.onload = (evt) => {
                            const data = evt.target?.result as string;
                            singleCropRef.current?.setImage(data);
                         };
                         reader.readAsDataURL(file);
                     }
                } else if (imageMode === 'compare') {
                     if (activeCompareBox) {
                         const file = items[i].getAsFile();
                         if (file) {
                            const reader = new FileReader();
                            reader.onload = (evt) => {
                                const data = evt.target?.result as string;
                                if (activeCompareBox === 1 && crop1Ref.current) {
                                    crop1Ref.current.setImage(data);
                                } else if (activeCompareBox === 2 && crop2Ref.current) {
                                    crop2Ref.current.setImage(data);
                                }
                            };
                            reader.readAsDataURL(file);
                         }
                     }
                }
                return;
            }
        }

        if (!hasImage) {
            const activeEl = document.activeElement;
            const isInputFocused = activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement || activeEl?.getAttribute('contenteditable') === 'true';
            
            // If not focused on an input field, append text to description
            if (!isInputFocused) {
                const text = e.clipboardData?.getData('text');
                if (text) {
                    e.preventDefault();
                    setEditFormContent(prev => {
                        if (prev === DEFAULT_CONTENT.zh || prev === DEFAULT_CONTENT.en) return text;
                        return prev + (prev ? '\n' : '') + text;
                    });
                }
            }
        }
    };

    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [modalType, imageMode, activeCompareBox, lang]);

  // 弹窗打开时，防止图片被拖到上传框以外的地方时浏览器直接打开图片、把正在编辑的内容顶掉
  useEffect(() => {
    if (modalType !== 'EDIT' && modalType !== 'SUBMIT') return;

    const isFileDrag = (e: DragEvent) => {
      const types = e.dataTransfer?.types;
      return !!types && Array.from(types).includes('Files');
    };
    const prevent = (e: DragEvent) => {
      if (isFileDrag(e)) e.preventDefault();
    };

    document.addEventListener('dragover', prevent);
    document.addEventListener('drop', prevent);
    return () => {
      document.removeEventListener('dragover', prevent);
      document.removeEventListener('drop', prevent);
    };
  }, [modalType]);


  return (
    <div className="min-h-screen pb-20 font-sans">
      {/* --- HEADER --- */}
      <header className="bg-neo-red border-b-4 border-black sticky top-0 z-40">
        <div className="w-full px-4 md:px-8 h-20 flex items-center justify-between">
          <div 
             className="flex flex-col select-none group cursor-pointer"
             onClick={() => window.location.reload()}
             title="Refresh Page"
          >
             <h1 className="text-2xl sm:text-3xl md:text-4xl whitespace-nowrap font-black text-white drop-shadow-[3px_3px_0px_rgba(0,0,0,1)] tracking-tighter italic group-hover:-translate-y-1 motion-lift transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]">
               NANO BANANA PRO
             </h1>
             <span className="bg-black text-white text-xs px-2 py-0.5 w-fit font-mono -mt-1 transform -rotate-1 ml-4 border border-white">
               {t.subtitle}
             </span>
          </div>

          <div className="flex items-center gap-4">
            {user && (
                 <NeoButton variant="primary" onClick={handleCreateNew} className="flex items-center gap-2 md:mr-2">
                    <Plus size={20} /> <span className="hidden sm:inline">{t.newPrompt}</span>
                 </NeoButton>
            )}

            <div className="flex items-center gap-2">
                <NeoButton 
                    variant="white" 
                    size="sm" 
                    onClick={() => setLang(l => l === 'zh' ? 'en' : 'zh')} 
                    className="!px-3 !shadow-neo-sm font-bold flex items-center gap-2"
                >
                    <Languages size={18} /> {t.langName}
                </NeoButton>

                {user && (
                  <div className="relative">
                    <NeoButton 
                        variant="white" 
                        size="sm" 
                        onClick={() => setModalType('SUBMISSIONS')}
                        className="!px-3 !shadow-neo-sm font-bold flex items-center gap-2"
                        title={t.userSubmissions}
                    >
                        <Inbox size={18} /> 
                        <span className="hidden lg:inline">{t.userSubmissions}</span>
                    </NeoButton>
                    {pendingCount > 0 && (
                        <span className="absolute -top-2 -right-2 bg-red-600 text-white text-[10px] font-bold rounded-md px-1.5 py-0.5 border-2 border-white shadow-sm z-10 min-w-[20px] text-center">
                            {pendingCount}
                        </span>
                    )}
                  </div>
                )}
            </div>

            {user ? (
              <div className="flex items-center gap-3 bg-white px-3 py-1 border-2 border-black shadow-neo">
                 <span className="font-bold hidden md:block">@{user.username}</span>
                 <NeoButton variant="white" size="sm" onClick={handleLogout} className="!px-2 !shadow-none border-none hover:!bg-gray-200">
                    <LogOut size={18} />
                 </NeoButton>
              </div>
            ) : (
              <NeoButton variant="white" onClick={() => setModalType('LOGIN')} className="hidden md:flex items-center gap-2">
                 <UserIcon size={18} /> {t.login}
              </NeoButton>
            )}
            <NeoButton variant="white" onClick={() => setModalType('LOGIN')} className="md:hidden !px-2">
                 <UserIcon size={18} />
            </NeoButton>
          </div>
        </div>
      </header>

      {/* --- HERO SECTION --- */}
      <section className="bg-neo-red px-4 pt-10 pb-20 border-b-4 border-black relative overflow-hidden">
        <div className="absolute top-10 left-10 w-24 h-24 border-4 border-black bg-banana-yellow rounded-full opacity-100 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] -z-0"></div>
        <div className="absolute bottom-10 right-10 w-40 h-40 border-4 border-black bg-blue-400 rotate-12 opacity-100 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] -z-0 flex items-center justify-center">
            <Star size={64} className="text-white fill-current" />
        </div>
        <div className="absolute top-1/2 left-1/4 w-4 h-4 bg-black rounded-full"></div>
        <div className="absolute bottom-20 left-20 w-8 h-8 border-2 border-black bg-white transform rotate-45"></div>

        <div className="container mx-auto max-w-6xl relative z-10">
           <div className="bg-white border-4 border-black shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] p-8 md:p-14 relative overflow-hidden group hover:translate-x-1 hover:translate-y-1 hover:shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] motion-lift transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]">
              <div className="absolute top-0 left-0 w-full h-2 bg-black"></div>
              <div className="absolute bottom-0 left-0 w-full h-2 bg-black"></div>
              <div className="absolute top-0 left-0 h-full w-2 bg-black"></div>
              <div className="absolute top-0 right-0 h-full w-2 bg-black"></div>
              <Sparkles className="absolute top-6 right-6 text-banana-yellow w-12 h-12" />
              <Sparkles className="absolute bottom-6 left-6 text-neo-red w-8 h-8" />

              <div className="flex flex-col items-center justify-center text-center">
                 <h1 className="text-5xl md:text-8xl lg:text-9xl font-black italic text-black tracking-tighter leading-none mb-4 drop-shadow-[5px_5px_0px_rgba(255,255,255,1)] select-none scale-y-105">
                   {t.heroTitle}
                 </h1>
                 <div className="flex gap-4 items-center flex-wrap justify-center mb-0">
                    <span className="bg-black text-white px-4 py-1 font-bold text-lg rotate-2 shadow-[2px_2px_0px_#fff]">{t.quality}</span>
                    <span className="bg-banana-yellow border-2 border-black px-4 py-1 font-bold text-lg -rotate-2 shadow-[2px_2px_0px_#000]">{t.curated}</span>
                 </div>
              </div>
           </div>

           <div className="mt-6 md:mt-8 relative flex flex-row items-center justify-between w-full">
              <div className="flex gap-2 text-white font-bold text-shadow-sm z-10 md:w-auto shrink-0">
                 <span className="bg-black border-2 border-white px-2 py-0.5 md:px-3 md:py-1 text-[10px] md:text-base shadow-neo-sm">{t.ver}</span>
                 <span className="bg-black border-2 border-white px-2 py-0.5 md:px-3 md:py-1 text-[10px] md:text-base shadow-neo-sm">{t.public}</span>
              </div>
              
              <div className="flex items-center gap-4 z-10">
                 {visitorCount !== null && (
                    <div className="flex items-center justify-end gap-1 md:gap-2 select-none shrink-0">
                        <span className="text-white font-black italic tracking-wider drop-shadow-[1px_1px_0px_rgba(0,0,0,1)] md:drop-shadow-[2px_2px_0px_rgba(0,0,0,1)] text-[8px] sm:text-[10px] md:text-base lg:text-lg">
                            {t.visitPrefix}
                        </span>
                        <span className="bg-black text-banana-yellow px-1.5 py-0.5 md:px-3 border md:border-2 border-white shadow-[2px_2px_0px_rgba(0,0,0,0.4)] md:shadow-[3px_3px_0px_rgba(0,0,0,0.4)] font-black text-xs md:text-2xl -rotate-2 mx-0.5 md:mx-2 inline-block font-mono">
                            {visitorCount}
                        </span>
                        <span className="text-white font-black italic tracking-wider drop-shadow-[1px_1px_0px_rgba(0,0,0,1)] md:drop-shadow-[2px_2px_0px_rgba(0,0,0,1)] text-[8px] sm:text-[10px] md:text-base lg:text-lg">
                            {t.visitSuffix}
                        </span>
                    </div>
                 )}

                 {!user && (
                    <NeoButton 
                        variant="secondary" 
                        size="sm" 
                        onClick={handlePublicSubmit}
                        className="!shadow-neo-sm font-bold text-[10px] md:text-sm whitespace-nowrap"
                    >
                        {t.visitorSubmit}
                    </NeoButton>
                 )}
              </div>
           </div>
        </div>
      </section>

      {/* --- CONTENT GRID --- */}
      <main className="w-full px-2 md:px-8 -mt-10 relative z-20">
        <div className="flex justify-between items-center mb-8 bg-banana-bg flex-wrap gap-4">
           <div className="flex items-center gap-2 md:gap-4">
              <button 
                onClick={() => handleSort('date')}
                className={`text-sm md:text-2xl font-black border-2 border-black px-2 md:px-4 py-2 flex items-center gap-1 md:gap-2 transition-[background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]
                  ${sortBy === 'date' 
                    ? 'bg-white shadow-neo scale-100 z-10' 
                    : 'bg-gray-200 text-gray-500 shadow-none hover:bg-gray-100'}
                `}
              >
                 <Search className="w-4 h-4 md:w-6 md:h-6" strokeWidth={3} /> {t.latest}
                 {sortBy === 'date' && <span className="text-xs">{sortAsc ? '↑' : '↓'}</span>}
              </button>

              <button 
                onClick={() => handleSort('rating')}
                className={`text-sm md:text-2xl font-black border-2 border-black px-2 md:px-4 py-2 flex items-center gap-1 md:gap-2 transition-[background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]
                  ${sortBy === 'rating' 
                    ? 'bg-white shadow-neo scale-100 z-10' 
                    : 'bg-gray-200 text-gray-500 shadow-none hover:bg-gray-100'}
                `}
              >
                 <ArrowUpDown className="w-4 h-4 md:w-6 md:h-6" strokeWidth={3} /> {t.sortRating}
                 {sortBy === 'rating' && <span className="text-xs">{sortAsc ? '↑' : '↓'}</span>}
              </button>
           </div>
           
           <div className="bg-banana-yellow border-2 border-black px-2 md:px-4 py-2 font-bold shadow-neo text-sm md:text-base">
              {t.total}: {isLoading ? '...' : sortedPrompts.length}
           </div>
        </div>

        {isLoading && !user && !loginError ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 font-bold">
             <Loader2 size={48} className="animate-spin mb-4 text-black" />
             {t.loading}
          </div>
        ) : null}

        {/* 瀑布流：按列排布，卡片在各自列内紧贴上一张，不留空隙；按顺序轮流分配到各列，保持从左到右的阅读顺序 */}
        <MasonryColumns
          items={sortedPrompts}
          renderItem={(prompt: (typeof sortedPrompts)[number]) => (
            <PromptCard 
                key={prompt.id} 
                prompt={prompt} 
                canEdit={!!user} 
                onEdit={openEditModal}
                onLike={handleLike}
                onImageClick={openLightbox}
                lang={lang}
            />
          )}
        />
      </main>

      {/* --- MODALS --- */}

      <Lightbox mediaUrl={lightboxUrl} isVideo={lightboxIsVideo} onClose={() => setLightboxUrl(null)} />
      
      <Modal 
        isOpen={modalType === 'LOGIN'} 
        onClose={() => { setModalType(null); setLoginError(''); setLoginPassword(''); }}
        title={t.adminTitle}
      >
         <div className="flex flex-col gap-4">
            <p className="font-mono text-sm text-gray-600 mb-2">{t.adminDesc}</p>
            <input 
              type="password" 
              placeholder={t.passPlaceholder}
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              className="w-full border-2 border-black p-3 outline-none focus:bg-yellow-50 font-bold text-lg" 
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              disabled={isLoading}
            />
            {loginError && <div className="text-red-600 font-bold text-sm bg-red-100 p-2 border border-red-500">{loginError}</div>}
            
            <NeoButton variant="dark" className="w-full mt-2" onClick={handleLogin} disabled={isLoading}>
               {isLoading ? <Loader2 className="animate-spin mx-auto"/> : t.confirm}
            </NeoButton>
         </div>
      </Modal>

      <Modal
        isOpen={modalType === 'SUBMISSIONS'}
        onClose={() => setModalType(null)}
        title={t.submissionsTitle}
      >
        <div className="flex flex-col gap-4 max-h-[80vh] overflow-y-auto pr-2">
            {pendingCount === 0 ? (
                <div className="text-center py-10 text-gray-500 font-bold">
                    <CheckCircle size={48} className="mx-auto mb-2 text-green-500 opacity-50"/>
                    {t.noSubmissions}
                </div>
            ) : (
                <div className="flex flex-col gap-3">
                    {pendingPrompts.map(prompt => (
                        <div key={prompt.id} className="bg-white border-2 border-black p-3 shadow-neo-sm flex gap-3 items-start">
                             <div className="w-20 h-20 border border-black bg-gray-100 shrink-0">
                                {prompt.imageUrl ? (
                                    <img src={prompt.imageUrl} alt="" className="w-full h-full object-cover"/>
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-gray-300"><ImageIcon size={16}/></div>
                                )}
                             </div>
                             <div className="flex-1 min-w-0">
                                 <h4 className="font-bold text-sm truncate mb-1">{prompt.title}</h4>
                                 <div className="text-xs text-gray-600 mb-2">@{prompt.author} • {prompt.date.substring(5,16)}</div>
                                 <div className="flex gap-2">
                                     <button 
                                        onClick={() => openEditModal(prompt)}
                                        className="bg-banana-yellow border border-black px-2 py-1 text-xs font-bold hover:bg-yellow-400 flex items-center gap-1"
                                     >
                                         <Eye size={12}/> {t.review}
                                     </button>
                                     <button 
                                        onClick={() => handleDeletePrompt(prompt.id)}
                                        className="bg-red-500 text-white border border-black px-2 py-1 text-xs font-bold hover:bg-red-600 flex items-center gap-1"
                                     >
                                         <Trash2 size={12}/> {t.delete}
                                     </button>
                                 </div>
                             </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
      </Modal>

      <Modal
        isOpen={modalType === 'EDIT' || modalType === 'SUBMIT'}
        onClose={() => !isSaving && setModalType(null)}
        title={modalType === 'SUBMIT' ? t.submitTitle : t.editTitle}
      >
         <div className="flex flex-col gap-4 max-h-[80vh] overflow-y-auto pr-2 relative">
            {isSaving && (
               <div className="absolute inset-0 bg-white/80 z-10 flex items-center justify-center font-black text-xl">
                  <Loader2 className="animate-spin mr-2"/> {t.saving}
               </div>
            )}
         
            <div>
               <label className="block text-xs font-bold uppercase mb-1 bg-black text-white w-fit px-1">{t.lblTitle}</label>
               <input 
                  type="text" 
                  value={editFormTitle} 
                  onChange={(e) => setEditFormTitle(e.target.value)}
                  className="w-full border-2 border-black p-2 outline-none font-bold text-lg focus:shadow-neo-sm transition-shadow" 
               />
            </div>

            <div className="flex gap-4">
                <div className="flex-1">
                   <label className="block text-xs font-bold uppercase mb-1 bg-black text-white w-fit px-1">{t.lblRating}</label>
                   <div className="flex gap-1 border-2 border-black w-fit p-1 bg-white">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button 
                          key={star} 
                          onClick={() => setEditFormRating(star)}
                          className="transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-110 active:scale-95"
                        >
                           <Star 
                             size={24} 
                             className={star <= editFormRating ? "fill-banana-yellow text-black" : "text-gray-300"} 
                           />
                        </button>
                      ))}
                   </div>
                </div>

                <div className="flex-1">
                    <label className="block text-xs font-bold uppercase mb-1 bg-black text-white w-fit px-1">{t.lblAuthor}</label>
                    <input 
                      type="text" 
                      value={editFormAuthor} 
                      onChange={(e) => setEditFormAuthor(e.target.value)}
                      className="w-full border-2 border-black p-2 outline-none font-bold focus:shadow-neo-sm transition-shadow" 
                    />
                </div>
            </div>

            <div>
               <label className="block text-xs font-bold uppercase mb-1 bg-black text-white w-fit px-1">{t.lblImgMode}</label>
               
               <div className="flex gap-2 mb-2">
                   <button 
                      onClick={() => setImageMode('single')}
                      className={`flex-1 py-1 px-2 border-2 border-black font-bold text-sm flex items-center justify-center gap-2 ${imageMode === 'single' ? 'bg-banana-yellow shadow-neo-sm' : 'bg-gray-100 hover:bg-gray-200'}`}
                   >
                       <ImageIcon size={16}/> {t.modeSingle}
                   </button>
                   <button 
                      onClick={() => setImageMode('compare')}
                      className={`flex-1 py-1 px-2 border-2 border-black font-bold text-sm flex items-center justify-center gap-2 ${imageMode === 'compare' ? 'bg-banana-yellow shadow-neo-sm' : 'bg-gray-100 hover:bg-gray-200'}`}
                   >
                       <Wand2 size={16}/> {t.modeCompare}
                   </button>
               </div>

               {imageMode === 'single' && (
                <div className="flex flex-col gap-2 motion-enter">
                    <ImageCropper 
                        ref={singleCropRef} 
                        label={t.lblPreview} 
                        isActive={true}
                        // 单图也保留上传原图比例：显示框与导出画布都跟随图片自然宽高比
                        preserveAspect={true}
                        // 竖版长图显示框最高 420px，等比缩小显示，不影响导出比例
                        maxPreviewHeight={420}
                        // 未上传时仍用 16:9 作为占位框样式
                        aspectClass="aspect-video"
                        // 单图模式允许拖拽/选择上传视频，与图片二选一
                        allowVideo={true}
                    />
                </div>
               )}

               {imageMode === 'compare' && (
                   <div className="flex flex-col gap-2 motion-enter">
                       <div className="flex gap-2">
                           <div className="flex-1">
                               <ImageCropper 
                                  ref={crop1Ref} 
                                  label={t.lblBefore} 
                                  onImageChange={setHasCompareImg1}
                                  isActive={activeCompareBox === 1}
                                  onClick={() => setActiveCompareBox(1)}
                                  // 上传图是什么比例就按什么比例显示/导出，不裁切
                                  preserveAspect={true}
                               />
                           </div>
                           <div className="flex-1">
                               <ImageCropper 
                                  ref={crop2Ref} 
                                  label={t.lblAfter} 
                                  onImageChange={setHasCompareImg2}
                                  isActive={activeCompareBox === 2}
                                  onClick={() => setActiveCompareBox(2)}
                                  // 上传图是什么比例就按什么比例显示/导出，不裁切
                                  preserveAspect={true}
                               />
                           </div>
                       </div>

                       {/* 排列方式 / 对齐样式：均为可选；左右只能配高度对齐，上下只能配宽度对齐 */}
                       <div className="flex flex-col gap-1.5 border-t-2 border-black/10 pt-2">
                           <div className="flex items-center gap-2">
                               <span className="text-[10px] font-bold uppercase text-gray-600 shrink-0 w-14">{t.layoutTitle}</span>
                               <button type="button"
                                   className={optionClass(compareLayout === 'lr')}
                                   onClick={() => selectCompareLayout('lr')}>{t.layoutLR}</button>
                               <button type="button"
                                   className={optionClass(compareLayout === 'tb')}
                                   onClick={() => selectCompareLayout('tb')}>{t.layoutTB}</button>
                           </div>
                           <p className="text-[10px] text-gray-500 pl-16">
                               {compareLayout === 'tb' ? t.autoAlignWidth : t.autoAlignHeight}
                           </p>
                       </div>
                       
                       <NeoButton 
                          variant="dark" 
                          size="sm" 
                          onClick={generateComparisonImage} 
                          disabled={!hasCompareImg1 || !hasCompareImg2 || isGeneratingImage}
                          className="w-full flex items-center justify-center gap-2"
                       >
                           {isGeneratingImage ? <Loader2 className="animate-spin" size={16}/> : <Wand2 size={16}/>}
                           {isGeneratingImage ? t.generating : t.btnGenerate}
                       </NeoButton>
                   </div>
               )}
               
               {/* Only show preview for Compare mode, as Single mode *is* the preview */}
               {imageMode === 'compare' && (
                   editFormImage ? (
                     <div className="mt-2 w-full border-2 border-black bg-gray-100 overflow-hidden relative" style={{ aspectRatio: String(comparePreviewRatio) }}>
                        <img
                           src={editFormImage}
                           alt="Preview"
                           title="双击放大查看"
                           onDoubleClick={() => openLightbox(editFormImage, false)}
                           className="w-full h-full object-contain cursor-zoom-in"
                        />
                        <span className="absolute top-0 left-0 bg-black text-white text-xs px-1">{t.preview}</span>
                        <button
                           type="button"
                           title={t.download}
                           aria-label={t.download}
                           onClick={(e) => {
                               e.stopPropagation();
                               void downloadImage(editFormImage, `对比图-${Date.now()}.jpg`);
                           }}
                           className="absolute bottom-2 right-2 z-10 p-1.5 bg-banana-yellow border-2 border-black shadow-neo-sm hover:shadow-neo hover:-translate-y-[1px] motion-lift transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        >
                           <Download size={16} strokeWidth={3} />
                        </button>
                     </div>
                   ) : (
                     <div className="mt-2 w-full border-2 border-black border-dashed bg-gray-50 flex items-center justify-center text-gray-400 text-sm" style={{ aspectRatio: String(comparePreviewRatio) }}>
                        No Comparison Generated
                     </div>
                   )
               )}
            </div>

            <div>
               <div className="flex justify-between items-end mb-1">
                  <label className="block text-xs font-bold uppercase bg-black text-white w-fit px-1">{t.lblContent}</label>
                  <button onClick={handleClipboardPasteButton} className="text-xs flex items-center gap-1 font-bold hover:bg-gray-200 px-2 py-0.5 rounded border border-gray-300">
                     <ClipboardPaste size={12} /> {t.paste}
                  </button>
               </div>
               <textarea 
                  value={editFormContent} 
                  onChange={(e) => setEditFormContent(e.target.value)}
                  onFocus={() => {
                     if (isDefaultContent(editFormContent)) {
                        setEditFormContent('');
                     }
                  }}
                  className="w-full border-2 border-black p-2 h-32 resize-none outline-none font-mono text-sm leading-relaxed focus:shadow-neo-sm transition-shadow" 
               />
            </div>

            {modalType === 'EDIT' && user && (
                <div className="bg-gray-50 p-2 border-2 border-black border-dashed flex items-center justify-between gap-2">
                   
                   <div className="flex items-center gap-2">
                       <span className="font-bold text-xs uppercase bg-black text-white px-1">STATUS</span>
                       <button 
                         onClick={() => setEditFormStatus(s => s === 'approved' ? 'pending' : 'approved')}
                         className={`flex items-center gap-1 px-2 py-1 border-2 border-black font-bold text-xs transition-colors ${editFormStatus === 'approved' ? 'bg-green-400 text-black' : 'bg-yellow-200 text-black'}`}
                       >
                           {editFormStatus === 'approved' ? <CheckCircle size={14}/> : <XCircle size={14}/>}
                           {editFormStatus === 'approved' ? t.approve : t.statusPending}
                       </button>
                   </div>

                   <button 
                      onClick={() => handleDeletePrompt()}
                      className="bg-red-500 hover:bg-red-600 text-white border-2 border-black p-1 shadow-sm"
                      title={t.delete}
                   >
                       <Trash2 size={16} />
                   </button>
                </div>
            )}
            
            <div>
               <label className="block text-xs font-bold uppercase mb-1 bg-black text-white w-fit px-1">{t.lblDate}</label>
               <input 
                  type="datetime-local" 
                  value={editFormDate} 
                  onChange={(e) => setEditFormDate(e.target.value)}
                  className="w-full border-2 border-black p-2 outline-none font-mono font-bold focus:shadow-neo-sm transition-shadow" 
               />
            </div>

            <div className="flex justify-end gap-2 mt-4 pt-4 border-t-2 border-black border-dashed">
               <NeoButton variant="white" onClick={() => setModalType(null)} disabled={isSaving}>{t.cancel}</NeoButton>
               {modalType === 'SUBMIT' ? (
                   <NeoButton variant="secondary" onClick={handlePublicSubmitAction} disabled={isSaving}>{t.submit}</NeoButton>
               ) : (
                   <NeoButton variant="primary" onClick={handleSaveEdit} disabled={isSaving}>{t.save}</NeoButton>
               )}
            </div>
         </div>
      </Modal>

    </div>
  );
};

export default App;
