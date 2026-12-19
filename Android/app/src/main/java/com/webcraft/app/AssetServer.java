package com.webcraft.app;

import android.net.Uri;

/** 应用内静态资源与项目文件使用的虚拟 HTTPS 域名，由 WebViewClient 拦截并直接读本地文件。 */
final class AssetServer {
    static final String HOST = "appassets.androidplatform.net";
    static final String BASE_URL = "https://" + HOST;
    static final String HOME_URL = BASE_URL + "/assets/www/index.html";

    private AssetServer() {}

    static String assetUrl(String assetPath) {
        return BASE_URL + "/assets/" + encodePath(assetPath);
    }

    static String projectBaseUrl(String folderName) {
        return BASE_URL + "/projects/" + Uri.encode(folderName) + "/";
    }

    static String userBackgroundUrl(String fileName) {
        return BASE_URL + "/user/backgrounds/" + Uri.encode(fileName);
    }

    private static String encodePath(String path) {
        String[] parts = path.split("/");
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) out.append('/');
            out.append(Uri.encode(parts[i]));
        }
        return out.toString();
    }
}
