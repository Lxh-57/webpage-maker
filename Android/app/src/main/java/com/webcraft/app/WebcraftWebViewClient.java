package com.webcraft.app;

import android.content.Context;
import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** 提供 appassets.androidplatform.net 上的虚拟文件服务，避免 file:// 跨源访问限制。 */
final class WebcraftWebViewClient extends WebViewClient {
    private static final String EMPTY_MIME = "text/plain";

    private final AssetManager assets;
    private final File projectsRoot;
    private final File backgroundsRoot;

    WebcraftWebViewClient(Context context, File projectsRoot, File backgroundsRoot) {
        this.assets = context.getAssets();
        this.projectsRoot = projectsRoot;
        this.backgroundsRoot = backgroundsRoot;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        if (request == null || request.getUrl() == null) return null;
        Uri uri = request.getUrl();
        if (!"https".equalsIgnoreCase(uri.getScheme()) || !AssetServer.HOST.equalsIgnoreCase(uri.getHost())) {
            return null;
        }
        try {
            List<String> segments = uri.getPathSegments();
            if (segments == null || segments.isEmpty()) return notFound();

            String first = segments.get(0);
            if ("assets".equals(first)) {
                if (segments.size() < 2) return notFound();
                String path = joinSegments(segments, 1);
                if (!safeRelative(path)) return notFound();
                try {
                    InputStream in = assets.open(path);
                    return response(FileUtil.mimeFromName(path), in);
                } catch (IOException e) {
                    return notFound();
                }
            }

            if ("projects".equals(first)) {
                if (segments.size() < 3) return notFound();
                String folder = segments.get(1);
                if (folder.isEmpty() || folder.equals(".") || folder.equals("..")) return notFound();
                String relative = joinSegments(segments, 2);
                if (!safeRelative(relative)) return notFound();
                File base = new File(projectsRoot, folder);
                File target = new File(base, relative);
                if (!isInside(base, target) || !target.isFile()) return notFound();
                return response(FileUtil.mimeFromName(target.getName()), new FileInputStream(target));
            }

            if ("user".equals(first) && segments.size() >= 3 && "backgrounds".equals(segments.get(1))) {
                String name = segments.get(2);
                if (segments.size() != 3 || name.isEmpty() || name.equals(".") || name.equals("..")) return notFound();
                File target = new File(backgroundsRoot, name);
                if (!isInside(backgroundsRoot, target) || !target.isFile()) return notFound();
                return response(FileUtil.mimeFromName(target.getName()), new FileInputStream(target));
            }
        } catch (Exception e) {
            android.util.Log.e("WebCraft", "读取应用内资源失败", e);
            return notFound();
        }
        return notFound();
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        if (request == null || request.getUrl() == null) return true;
        Uri uri = request.getUrl();
        // 只允许在当前应用页面内导航；画布里的链接由渲染层自行拦截。
        if ("about".equalsIgnoreCase(uri.getScheme()) && "blank".equalsIgnoreCase(uri.getSchemeSpecificPart())) {
            return false;
        }
        return !("https".equalsIgnoreCase(uri.getScheme()) && AssetServer.HOST.equalsIgnoreCase(uri.getHost()));
    }

    private static String joinSegments(List<String> segments, int from) {
        StringBuilder out = new StringBuilder();
        for (int i = from; i < segments.size(); i++) {
            if (i > from) out.append('/');
            out.append(segments.get(i));
        }
        return out.toString();
    }

    private static boolean safeRelative(String path) {
        if (path == null || path.isEmpty()) return false;
        String normalized = path.replace('\\', '/');
        if (normalized.startsWith("/")) return false;
        String[] parts = normalized.split("/");
        for (String part : parts) {
            if (part.equals("..") || part.equals(".")) return false;
        }
        return true;
    }

    private static boolean isInside(File root, File target) throws IOException {
        String rootPath = root.getCanonicalPath();
        String targetPath = target.getCanonicalPath();
        return targetPath.equals(rootPath) || targetPath.startsWith(rootPath + File.separator);
    }

    private static WebResourceResponse response(String mime, InputStream stream) {
        String safeMime = mime == null || mime.isEmpty() ? "application/octet-stream" : mime;
        String encoding = isTextMime(safeMime) ? "utf-8" : null;
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache, no-store");
        headers.put("X-Content-Type-Options", "nosniff");
        return new WebResourceResponse(safeMime, encoding, 200, "OK", headers, stream);
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse(EMPTY_MIME, "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    private static boolean isTextMime(String mime) {
        String m = mime.toLowerCase(Locale.ROOT);
        return m.startsWith("text/") || m.equals("application/json") || m.equals("application/xml")
                || m.equals("application/javascript") || m.equals("image/svg+xml");
    }
}
