// 二进制上传接口：直接把文件流写进 R2，返回公共地址。
// 之前走 /api/prompts 用 base64 传，视频一大就会撑爆 Worker 内存（Cloudflare 1102 -> 503），
// 所以视频/图片统一从这里以 raw body 上传，请求体里只带最终 URL。

const MIME_EXT = {
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
    'video/x-m4v': 'm4v',
    'video/ogg': 'ogv',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/avif': 'avif',
};

// 视频上限 100MB（Cloudflare 请求体上限），图片 40MB
const MAX_VIDEO = 100 * 1024 * 1024;
const MAX_IMAGE = 40 * 1024 * 1024;

const json = (body, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });

const sanitize = (s, fallback) =>
    (String(s || '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60) || fallback);

export async function onRequestPost({ request, env }) {
    try {
        const url = new URL(request.url);
        const isVideo = url.searchParams.get('kind') === 'video';
        const folder = isVideo ? 'videos' : 'images';

        const contentType = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        const typeOk = isVideo ? contentType.startsWith('video/') : contentType.startsWith('image/');
        if (!typeOk) {
            return json({ error: `Unsupported content-type: ${contentType || '(empty)'}` }, 415);
        }

        const declared = Number(request.headers.get('content-length') || 0);
        const limit = isVideo ? MAX_VIDEO : MAX_IMAGE;
        if (declared && declared > limit) {
            return json({ error: `File too large (${Math.round(declared / 1048576)}MB > ${Math.round(limit / 1048576)}MB)` }, 413);
        }
        if (!request.body) return json({ error: 'Empty body' }, 400);

        const ext = MIME_EXT[contentType] || (isVideo ? 'mp4' : 'jpg');
        const id = sanitize(url.searchParams.get('id'), 'upload');
        const key = `${folder}/${id}-${Date.now()}.${ext}`;

        // 流式写入 R2，不在 Worker 内存里拼 base64
        await env.NANO_BUCKET.put(key, request.body, {
            httpMetadata: {
                contentType,
                cacheControl: 'public, max-age=31536000, immutable',
            },
        });

        const r2Domain = env.PUBLIC_R2_DOMAIN || '';
        const cleanDomain = r2Domain.endsWith('/') ? r2Domain.slice(0, -1) : r2Domain;
        return json({ url: `${cleanDomain}/${key}` });
    } catch (err) {
        return json({ error: String(err && err.message || err) }, 500);
    }
}
