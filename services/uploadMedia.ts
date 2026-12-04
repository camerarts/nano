// 媒体上传：把 blob 直接 POST 到 /api/upload，由 Worker 流式写入 R2。
// 不走 base64 塞进 /api/prompts，避免大视频把 Worker 内存撑爆（Cloudflare 1102）。

export type MediaKind = 'image' | 'video';

const fallbackMime = (kind: MediaKind) => (kind === 'video' ? 'video/mp4' : 'image/jpeg');

/** 上传二进制，成功返回公共 URL，失败返回 null（调用方可自行降级或报错） */
export const uploadBlob = async (
    blob: Blob,
    kind: MediaKind,
    id?: string,
): Promise<string | null> => {
    try {
        const params = new URLSearchParams({ kind });
        if (id) params.set('id', id);
        const res = await fetch(`/api/upload?${params.toString()}`, {
            method: 'POST',
            headers: { 'Content-Type': blob.type || fallbackMime(kind) },
            body: blob,
        });
        if (!res.ok) {
            console.warn('Upload failed', res.status, await res.text().catch(() => ''));
            return null;
        }
        const data = await res.json();
        return typeof data?.url === 'string' && data.url ? data.url : null;
    } catch (e) {
        console.warn('Upload error', e);
        return null;
    }
};

/** data URL 转 blob 后再上传 */
export const uploadDataUrl = async (
    dataUrl: string,
    kind: MediaKind,
    id?: string,
): Promise<string | null> => {
    try {
        const blob = await (await fetch(dataUrl)).blob();
        return await uploadBlob(blob, kind, id);
    } catch (e) {
        console.warn('Upload data url error', e);
        return null;
    }
};

/** 统一入口：远程地址直接用，data URL 才上传 */
export const ensureUploaded = async (
    src: string,
    kind: MediaKind,
    id?: string,
    file?: File | null,
): Promise<string | null> => {
    if (!src && !file) return null;
    if (file) return uploadBlob(file, kind, id);
    if (!src.startsWith('data:')) return src;
    return uploadDataUrl(src, kind, id);
};
