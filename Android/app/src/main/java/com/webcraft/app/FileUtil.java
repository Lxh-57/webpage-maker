package com.webcraft.app;

import android.content.ContentResolver;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/** 文件、命名与 MIME 工具，尽量与桌面版 project.js 的行为保持一致。 */
final class FileUtil {
    static final Set<String> IMAGE_EXTS = new HashSet<>(Arrays.asList(
            "png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif"
    ));

    static final Set<String> BACKGROUND_EXTS = new HashSet<>(Arrays.asList(
            "png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"
    ));

    private static final Pattern INVALID_NAME_CHARS = Pattern.compile("[<>:\"/\\\\|?*\\u0000-\\u001f]");
    private static final Pattern RESERVED_NAMES = Pattern.compile("^(con|prn|aux|nul|com[1-9]|lpt[1-9])$", Pattern.CASE_INSENSITIVE);

    private FileUtil() {}

    static String sanitizeName(String name, String fallback) {
        String out = INVALID_NAME_CHARS.matcher(String.valueOf(name == null ? "" : name)).replaceAll(" ");
        out = out.replaceAll("\\s+", " ").trim();
        out = out.replaceAll("^\\.+|\\.+$", "").trim();
        if (out.isEmpty()) out = fallback == null ? "未命名网页" : fallback;
        if (RESERVED_NAMES.matcher(out).matches()) out = out + "-项目";
        if (out.length() > 60) out = out.substring(0, 60);
        return out;
    }

    /**
     * 导入已有项目文件夹时尽量保留原始文件名，避免 HTML 中的相对路径失效。
     * 只去除路径分隔符、控制字符与 "." / ".."。
     */
    static String safeImportName(String name) {
        String out = String.valueOf(name == null ? "" : name);
        out = out.replace('/', '_').replace('\\', '_').replace('\u0000', '_');
        out = out.replaceAll("[\\u0000-\\u001f]", "_");
        if (out.isEmpty() || out.equals(".") || out.equals("..")) out = "_";
        return out;
    }

    static String sanitizeFileBase(String base, String fallback) {
        String out = INVALID_NAME_CHARS.matcher(String.valueOf(base == null ? "" : base)).replaceAll(" ");
        out = out.replaceAll("\\s+", "-").replaceAll("-+", "-").replaceAll("^-+|-+$", "");
        if (out.isEmpty()) out = fallback == null ? "file" : fallback;
        if (out.length() > 60) out = out.substring(0, 60);
        return out;
    }

    static File uniqueDir(File parent, String baseName) {
        String safe = sanitizeName(baseName, "未命名网页");
        File candidate = new File(parent, safe);
        int index = 2;
        while (candidate.exists()) {
            candidate = new File(parent, safe + "-" + index);
            index++;
        }
        return candidate;
    }

    /** 目录导入专用：保留原始名称中的空格与符号，只在重名时追加序号。 */
    static File uniqueImportedDir(File parent, String originalName) {
        String safe = safeImportName(originalName);
        File candidate = new File(parent, safe);
        int index = 2;
        while (candidate.exists()) {
            candidate = new File(parent, safe + "-" + index);
            index++;
        }
        return candidate;
    }

    /** 文件导入专用：保留原始名称，确保 HTML 中的相对路径继续有效。 */
    static File uniqueImportedFile(File dir, String originalName) {
        String safe = safeImportName(originalName);
        File candidate = new File(dir, safe);
        if (!candidate.exists()) return candidate;
        String stem = fileStem(safe);
        String ext = extOf(safe);
        String suffix = ext.isEmpty() ? "" : "." + ext;
        int index = 2;
        while (candidate.exists()) {
            candidate = new File(dir, stem + "-" + index + suffix);
            index++;
        }
        return candidate;
    }

    static String fileStem(String name) {
        int i = name == null ? -1 : name.lastIndexOf('.');
        return i > 0 ? name.substring(0, i) : String.valueOf(name == null ? "" : name);
    }

    static String extOf(String name) {
        int i = name == null ? -1 : name.lastIndexOf('.');
        if (i < 0 || i == name.length() - 1) return "";
        return name.substring(i + 1).toLowerCase(Locale.ROOT);
    }

    static File uniqueFile(File dir, String originalName) {
        String name = originalName == null ? "file" : originalName;
        String stem = fileStem(name);
        String ext = extOf(name);
        String base = sanitizeFileBase(stem, "file").replaceAll("\\s+", "-");
        if (base.isEmpty()) base = "file";
        String suffix = ext.isEmpty() ? "" : "." + ext;
        File candidate = new File(dir, base + suffix);
        int index = 2;
        while (candidate.exists()) {
            candidate = new File(dir, base + "-" + index + suffix);
            index++;
        }
        return candidate;
    }

    static void ensureDir(File dir) throws IOException {
        if (dir == null) throw new IOException("目录不存在");
        if (!dir.exists() && !dir.mkdirs() && !dir.isDirectory()) {
            throw new IOException("无法创建目录：" + dir.getName());
        }
        if (!dir.isDirectory()) throw new IOException("不是目录：" + dir.getName());
    }

    static String readText(File file) throws IOException {
        if (file == null || !file.isFile()) return null;
        try (InputStream in = new FileInputStream(file)) {
            return readAll(in);
        }
    }

    static String readTextIfExists(File file) {
        try {
            return readText(file);
        } catch (IOException e) {
            return null;
        }
    }

    static String readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16 * 1024];
        int read;
        while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
        String text = out.toString(StandardCharsets.UTF_8.name());
        if (!text.isEmpty() && text.charAt(0) == '\uFEFF') text = text.substring(1);
        return text;
    }

    static void writeText(File file, String text) throws IOException {
        File parent = file.getParentFile();
        if (parent != null) ensureDir(parent);
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(String.valueOf(text == null ? "" : text).getBytes(StandardCharsets.UTF_8));
        }
    }

    static void copy(InputStream in, File dest) throws IOException {
        File parent = dest.getParentFile();
        if (parent != null) ensureDir(parent);
        try (OutputStream out = new FileOutputStream(dest)) {
            byte[] buffer = new byte[32 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
        }
    }

    static void copyFile(File src, File dest) throws IOException {
        try (InputStream in = new FileInputStream(src)) {
            copy(in, dest);
        }
    }

    static void deleteRecursive(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) for (File child : children) deleteRecursive(child);
        }
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }

    static String mimeFromName(String name) {
        String ext = extOf(name);
        switch (ext) {
            case "html":
            case "htm":
                return "text/html";
            case "css":
                return "text/css";
            case "js":
                return "text/javascript";
            case "json":
                return "application/json";
            case "xml":
                return "application/xml";
            case "svg":
                return "image/svg+xml";
            case "png":
                return "image/png";
            case "jpg":
            case "jpeg":
                return "image/jpeg";
            case "gif":
                return "image/gif";
            case "webp":
                return "image/webp";
            case "bmp":
                return "image/bmp";
            case "ico":
                return "image/x-icon";
            case "avif":
                return "image/avif";
            case "txt":
                return "text/plain";
            case "md":
                return "text/markdown";
            default:
                return "application/octet-stream";
        }
    }

    static String extensionForMime(String mime) {
        if (mime == null) return "";
        switch (mime.toLowerCase(Locale.ROOT)) {
            case "image/png":
                return "png";
            case "image/jpeg":
            case "image/jpg":
                return "jpg";
            case "image/gif":
                return "gif";
            case "image/webp":
                return "webp";
            case "image/svg+xml":
                return "svg";
            case "image/bmp":
                return "bmp";
            case "image/x-icon":
            case "image/vnd.microsoft.icon":
                return "ico";
            case "image/avif":
                return "avif";
            case "text/html":
            case "application/xhtml+xml":
                return "html";
            default:
                return "";
        }
    }

    static String extensionForUri(ContentResolver resolver, Uri uri, String displayName) {
        String ext = extOf(displayName);
        if (!ext.isEmpty()) return ext;
        if (uri != null) {
            String mime = null;
            try {
                mime = resolver.getType(uri);
            } catch (Exception ignored) {
                // Some providers throw for unknown URIs.
            }
            ext = extensionForMime(mime);
        }
        return ext;
    }

    static String displayNameFromUri(ContentResolver resolver, Uri uri) {
        if (uri == null) return "";
        String name = null;
        try (Cursor cursor = resolver.query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) name = cursor.getString(idx);
            }
        } catch (Exception ignored) {
            // Fall back to the URI path below.
        }
        if (name == null || name.trim().isEmpty()) {
            name = uri.getLastPathSegment();
            if (name == null) name = "file";
            int slash = name.lastIndexOf('/');
            if (slash >= 0) name = name.substring(slash + 1);
        }
        return name;
    }

    static String nowIso() {
        return Instant.now().toString();
    }

    static String isoFromMillis(long millis) {
        return Instant.ofEpochMilli(millis).toString();
    }
}
