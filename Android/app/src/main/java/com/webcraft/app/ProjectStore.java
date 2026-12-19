package com.webcraft.app;

import android.content.ContentResolver;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.text.Html;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 项目工作区的读写、导入与图片资源管理。 */
final class ProjectStore {
    private static final Pattern TITLE_PATTERN = Pattern.compile("<title[^>]*>([\\s\\S]*?)</title>", Pattern.CASE_INSENSITIVE);
    private static final int MAX_IMPORT_FILES = 5000;
    private static final long MAX_IMPORT_BYTES = 300L * 1024 * 1024;
    private static final int MAX_IMPORT_DEPTH = 32;

    private final File root;
    private final AppSettings settings;
    private final ExportManager exporter;
    private final ContentResolver resolver;

    ProjectStore(File root, AppSettings settings, ExportManager exporter, ContentResolver resolver) throws IOException {
        this.root = root;
        this.settings = settings;
        this.exporter = exporter;
        this.resolver = resolver;
        FileUtil.ensureDir(root);
    }

    File getRoot() {
        return root;
    }

    private File ensureProjectDir(String path) throws IOException {
        if (path == null || path.trim().isEmpty()) throw new IllegalArgumentException("项目路径为空");
        File dir = new File(path);
        if (!dir.isDirectory()) throw new IllegalArgumentException("项目文件夹不存在");
        String rootPath = root.getCanonicalPath();
        String dirPath = dir.getCanonicalPath();
        if (!dirPath.startsWith(rootPath + File.separator)) throw new IllegalArgumentException("项目不在应用工作区内");
        return dir;
    }

    private static String readOrNull(File file) {
        if (!file.isFile()) return null;
        try {
            return FileUtil.readText(file);
        } catch (IOException e) {
            return null;
        }
    }

    private JSONObject rawProject(File dir, boolean isNew) {
        JSONObject out = new JSONObject();
        String folder = dir.getName();
        String html = readOrNull(new File(dir, "index.html"));
        String css = readOrNull(new File(dir, "styles.css"));
        String js = readOrNull(new File(dir, "script.js"));
        try {
            out.put("path", dir.getAbsolutePath());
            out.put("name", folder);
            out.put("folderName", folder);
            out.put("title", extractTitle(html, folder));
            out.put("baseHref", AssetServer.projectBaseUrl(folder));
            out.put("displayPath", "工作区 / " + folder);
            out.put("isNew", isNew);
            out.put("indexHtml", html == null ? "" : html);
            out.put("stylesCss", css == null ? JSONObject.NULL : css);
            out.put("scriptJs", js == null ? JSONObject.NULL : js);
        } catch (JSONException ignored) {
            // Fixed keys.
        }
        return out;
    }

    private static void writeFiles(File dir, JSONObject files) throws IOException {
        if (files == null || !files.has("html")) throw new IllegalArgumentException("缺少网页内容");
        FileUtil.ensureDir(dir);
        FileUtil.ensureDir(new File(dir, "assets"));
        FileUtil.writeText(new File(dir, "index.html"), files.optString("html", ""));
        FileUtil.writeText(new File(dir, "styles.css"), files.optString("css", ""));
        FileUtil.writeText(new File(dir, "script.js"), files.optString("js", ""));
    }

    synchronized JSONObject create(String name, String title, JSONObject files) throws IOException {
        String safeName = FileUtil.sanitizeName(name, "未命名网页");
        File dir = FileUtil.uniqueDir(root, safeName);
        FileUtil.ensureDir(dir);
        FileUtil.ensureDir(new File(dir, "assets"));
        writeFiles(dir, files);
        String actualTitle = title == null || title.trim().isEmpty()
                ? extractTitle(files.optString("html", ""), dir.getName())
                : title.trim();
        settings.recordRecent(dir, actualTitle, true, false, "");
        return rawProject(dir, true);
    }

    synchronized JSONObject open(String path) throws IOException {
        File dir = ensureProjectDir(path);
        File index = new File(dir, "index.html");
        if (!index.isFile()) throw new FileNotFoundException("项目文件夹中没有 index.html");
        JSONObject raw = rawProject(dir, false);
        String initialSavedAt = FileUtil.isoFromMillis(index.lastModified());
        settings.recordRecent(dir, raw.optString("title", dir.getName()), false, true, initialSavedAt);
        return raw;
    }

    synchronized JSONObject save(String path, String title, JSONObject files) throws IOException {
        File dir = ensureProjectDir(path);
        writeFiles(dir, files);
        String actualTitle = title == null || title.trim().isEmpty()
                ? extractTitle(files.optString("html", ""), dir.getName())
                : title.trim();
        settings.recordRecent(dir, actualTitle, true, false, "");
        ExportManager.Result result = exporter.exportProject(dir);
        JSONObject out = new JSONObject();
        try {
            out.put("savedAt", FileUtil.nowIso());
            out.put("exported", result.exported);
            out.put("path", result.exported ? result.displayPath : "工作区 / " + dir.getName());
            out.put("exportError", result.error == null ? "" : result.error);
        } catch (JSONException ignored) {
            // Fixed keys.
        }
        return out;
    }

    synchronized JSONArray list() {
        File[] dirs = root.listFiles();
        List<JSONObject> items = new ArrayList<>();
        if (dirs != null) {
            for (File dir : dirs) {
                if (!dir.isDirectory()) continue;
                File index = new File(dir, "index.html");
                if (!index.isFile()) continue;
                JSONObject item = new JSONObject();
                String title = extractTitle(readOrNull(index), dir.getName());
                try {
                    item.put("path", dir.getAbsolutePath());
                    item.put("folderName", dir.getName());
                    item.put("name", title);
                    item.put("title", title);
                    item.put("updatedAt", FileUtil.isoFromMillis(index.lastModified()));
                } catch (JSONException ignored) {
                    continue;
                }
                items.add(item);
            }
        }
        items.sort(Comparator.comparingLong((JSONObject o) -> new File(new File(o.optString("path", "")), "index.html").lastModified()).reversed());
        JSONArray out = new JSONArray();
        for (JSONObject item : items) out.put(item);
        return out;
    }

    JSONObject stat(String path) {
        JSONObject out = new JSONObject();
        try {
            File file = new File(path == null ? "" : path);
            boolean exists = file.exists();
            out.put("exists", exists);
            out.put("isDirectory", exists && file.isDirectory());
            out.put("isFile", exists && file.isFile());
            out.put("path", exists ? file.getCanonicalPath() : "");
        } catch (Exception e) {
            try {
                out.put("exists", false);
                out.put("isDirectory", false);
                out.put("isFile", false);
                out.put("path", "");
            } catch (JSONException ignored) {
                // Fixed keys.
            }
        }
        return out;
    }

    JSONObject readHtmlSource(String uriString) throws IOException {
        if (uriString == null || uriString.trim().isEmpty()) throw new IllegalArgumentException("未选择网页文件");
        Uri uri = Uri.parse(uriString);
        String displayName = FileUtil.displayNameFromUri(resolver, uri);
        try (InputStream in = openUri(uri)) {
            if (in == null) throw new IOException("无法读取所选网页文件");
            String html = FileUtil.readAll(in);
            JSONObject out = new JSONObject();
            try {
                out.put("html", html);
                out.put("fileName", displayName);
                out.put("stem", FileUtil.fileStem(displayName));
            } catch (JSONException ignored) {
                // Fixed keys.
            }
            return out;
        }
    }

    private InputStream openUri(Uri uri) throws IOException {
        String scheme = uri.getScheme();
        if (scheme == null || "file".equalsIgnoreCase(scheme)) {
            String path = uri.getPath();
            if (path == null || path.isEmpty()) return null;
            return new FileInputStream(path);
        }
        return resolver.openInputStream(uri);
    }

    synchronized JSONObject addImage(String projectPath, Uri uri) throws IOException {
        File dir = ensureProjectDir(projectPath);
        if (uri == null) throw new IllegalArgumentException("未选择图片");
        String displayName = FileUtil.displayNameFromUri(resolver, uri);
        String ext = FileUtil.extensionForUri(resolver, uri, displayName);
        if (!FileUtil.IMAGE_EXTS.contains(ext)) throw new IllegalArgumentException("不支持的图片格式");
        String withExt = FileUtil.fileStem(displayName) + "." + ext;
        File assets = new File(dir, "assets");
        FileUtil.ensureDir(assets);
        File target = FileUtil.uniqueFile(assets, withExt);
        try (InputStream in = resolver.openInputStream(uri)) {
            if (in == null) throw new IOException("无法读取所选图片");
            FileUtil.copy(in, target);
        }
        JSONObject out = new JSONObject();
        try {
            out.put("relPath", "assets/" + target.getName());
            out.put("fileName", target.getName());
        } catch (JSONException ignored) {
            // Fixed keys.
        }
        return out;
    }

    /* ============ 从 SAF 文件夹导入整个项目 ============ */

    private static final class DocItem {
        String id;
        String name;
        String mime;
        long size;
    }

    private static final class CopyState {
        int files;
        long bytes;
    }

    synchronized JSONObject importFolder(Uri treeUri) throws IOException {
        if (treeUri == null) throw new IllegalArgumentException("未选择项目文件夹");
        String rootDocId;
        try {
            rootDocId = DocumentsContract.getTreeDocumentId(treeUri);
        } catch (Exception e) {
            throw new IllegalArgumentException("无法读取所选文件夹");
        }
        String folderName = queryDocumentName(treeUri, rootDocId);
        List<DocItem> rootChildren = listChildren(treeUri, rootDocId);
        boolean hasIndex = false;
        for (DocItem item : rootChildren) {
            if (!isDirectory(item) && "index.html".equals(item.name)) {
                hasIndex = true;
                break;
            }
        }
        if (!hasIndex) throw new IllegalArgumentException("所选文件夹中没有 index.html，无法导入为网页项目");

        File target = FileUtil.uniqueDir(root, folderName);
        FileUtil.ensureDir(target);
        try {
            CopyState state = new CopyState();
            copyChildren(treeUri, rootChildren, target, state, 0);
            if (!new File(target, "index.html").isFile()) {
                throw new IOException("导入失败：未能复制 index.html");
            }
            String title = extractTitle(readOrNull(new File(target, "index.html")), target.getName());
            settings.recordRecent(target, title, true, false, "");
            return rawProject(target, true);
        } catch (Exception e) {
            FileUtil.deleteRecursive(target);
            if (e instanceof IOException) throw (IOException) e;
            if (e instanceof RuntimeException) throw (RuntimeException) e;
            throw new IOException("导入项目失败", e);
        }
    }

    private String queryDocumentName(Uri treeUri, String docId) {
        Uri docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId);
        try (Cursor cursor = resolver.query(docUri, new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                String name = cursor.getString(0);
                if (name != null && !name.trim().isEmpty()) return name;
            }
        } catch (Exception ignored) {
            // Fallback below.
        }
        String treeId = DocumentsContract.getTreeDocumentId(treeUri);
        String fallback = treeId == null ? "" : treeId;
        int colon = fallback.lastIndexOf(':');
        if (colon >= 0) fallback = fallback.substring(colon + 1);
        int slash = fallback.lastIndexOf('/');
        if (slash >= 0) fallback = fallback.substring(slash + 1);
        return fallback.isEmpty() ? "导入的网页" : fallback;
    }

    private static boolean isDirectory(DocItem item) {
        return DocumentsContract.Document.MIME_TYPE_DIR.equals(item.mime);
    }

    private List<DocItem> listChildren(Uri treeUri, String parentDocId) throws IOException {
        List<DocItem> out = new ArrayList<>();
        Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, parentDocId);
        String[] projection = {
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE
        };
        try (Cursor cursor = resolver.query(childrenUri, projection, null, null, null)) {
            if (cursor == null) return out;
            while (cursor.moveToNext()) {
                DocItem item = new DocItem();
                item.id = cursor.getString(0);
                item.name = cursor.getString(1);
                item.mime = cursor.getString(2);
                item.size = cursor.isNull(3) ? -1 : cursor.getLong(3);
                if (item.id != null) out.add(item);
            }
        } catch (SecurityException e) {
            throw new IOException("无法读取所选文件夹：" + e.getMessage(), e);
        }
        return out;
    }

    private void copyChildren(Uri treeUri, List<DocItem> children, File targetDir, CopyState state, int depth) throws IOException {
        if (depth > MAX_IMPORT_DEPTH) throw new IOException("文件夹层级过深");
        for (DocItem item : children) {
            if (item.name == null || item.name.equals(".") || item.name.equals("..")) continue;
            File target;
            if (isDirectory(item)) {
                target = FileUtil.uniqueImportedDir(targetDir, item.name);
                FileUtil.ensureDir(target);
                List<DocItem> nested = listChildren(treeUri, item.id);
                copyChildren(treeUri, nested, target, state, depth + 1);
            } else {
                state.files++;
                if (state.files > MAX_IMPORT_FILES) throw new IOException("导入的文件数量过多");
                target = FileUtil.uniqueImportedFile(targetDir, item.name);
                Uri docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, item.id);
                try (InputStream in = resolver.openInputStream(docUri)) {
                    if (in == null) throw new IOException("无法读取文件：" + item.name);
                    state.bytes = copyWithLimit(in, target, state.bytes);
                }
            }
        }
    }

    private static long copyWithLimit(InputStream in, File target, long bytesSoFar) throws IOException {
        File parent = target.getParentFile();
        if (parent != null) FileUtil.ensureDir(parent);
        long total = bytesSoFar;
        byte[] buffer = new byte[32 * 1024];
        try (java.io.OutputStream out = new java.io.FileOutputStream(target)) {
            int read;
            while ((read = in.read(buffer)) != -1) {
                total += read;
                if (total > MAX_IMPORT_BYTES) throw new IOException("导入内容过大（超过 300 MB）");
                out.write(buffer, 0, read);
            }
        }
        return total;
    }

    /* ============ 标题提取 ============ */

    static String extractTitle(String html, String fallback) {
        if (html == null) return fallback;
        Matcher matcher = TITLE_PATTERN.matcher(html);
        if (!matcher.find()) return fallback;
        String title = matcher.group(1);
        if (title == null) return fallback;
        try {
            title = Html.fromHtml(title, Html.FROM_HTML_MODE_LEGACY).toString();
        } catch (Exception ignored) {
            // Keep the raw title.
        }
        title = title.replace('\u00a0', ' ').replaceAll("\\s+", " ").trim();
        return title.isEmpty() ? fallback : title;
    }
}
