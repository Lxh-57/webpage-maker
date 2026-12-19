package com.webcraft.app;

import android.annotation.TargetApi;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/** 把项目同步导出到用户可见的下载目录。Android 10+ 使用 MediaStore，旧版本使用应用外部目录。 */
final class ExportManager {
    static final class Result {
        final boolean exported;
        final String displayPath;
        final String error;

        Result(boolean exported, String displayPath, String error) {
            this.exported = exported;
            this.displayPath = displayPath;
            this.error = error;
        }
    }

    private static final class Entry {
        final File file;
        final String relativePath;

        Entry(File file, String relativePath) {
            this.file = file;
            this.relativePath = relativePath;
        }
    }

    private final Context context;

    ExportManager(Context context) {
        this.context = context.getApplicationContext();
    }

    Result exportProject(File projectDir) {
        String folder = projectDir.getName();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                exportMediaStore(projectDir, folder);
                return new Result(true, "下载/WebCraft/" + folder, "");
            } catch (Exception e) {
                android.util.Log.e("WebCraft", "导出到下载目录失败", e);
                return new Result(false, "工作区 / " + folder, messageOf(e));
            }
        }
        try {
            File base = new File(context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "WebCraft/" + folder);
            FileUtil.deleteRecursive(base);
            List<Entry> entries = collect(projectDir);
            for (Entry entry : entries) {
                File target = new File(base, entry.relativePath);
                FileUtil.ensureDir(target.getParentFile());
                FileUtil.copyFile(entry.file, target);
            }
            return new Result(true, "应用存储/Download/WebCraft/" + folder, "");
        } catch (Exception e) {
            android.util.Log.e("WebCraft", "导出到应用外部目录失败", e);
            return new Result(false, "工作区 / " + folder, messageOf(e));
        }
    }

    private static String messageOf(Exception e) {
        String message = e.getMessage();
        if (message == null || message.trim().isEmpty()) message = "存储空间不可用或没有写入权限";
        return message;
    }

    private static List<Entry> collect(File dir) {
        List<Entry> out = new ArrayList<>();
        collectInto(dir, "", out);
        return out;
    }

    private static void collectInto(File dir, String prefix, List<Entry> out) {
        File[] children = dir.listFiles();
        if (children == null) return;
        for (File child : children) {
            String relative = prefix.isEmpty() ? child.getName() : prefix + "/" + child.getName();
            if (child.isDirectory()) {
                collectInto(child, relative, out);
            } else if (child.isFile()) {
                out.add(new Entry(child, relative));
            }
        }
    }

    @TargetApi(Build.VERSION_CODES.Q)
    private void exportMediaStore(File projectDir, String folder) throws IOException {
        ContentResolver resolver = context.getContentResolver();
        Uri collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        String baseRel = Environment.DIRECTORY_DOWNLOADS + "/WebCraft/" + folder;
        List<Entry> entries = collect(projectDir);
        if (entries.isEmpty()) throw new IOException("项目文件为空");
        for (Entry entry : entries) {
            String relative = entry.relativePath;
            int slash = relative.lastIndexOf('/');
            String parent = slash >= 0 ? relative.substring(0, slash) : "";
            String displayName = slash >= 0 ? relative.substring(slash + 1) : relative;
            String relDir = parent.isEmpty() ? baseRel + "/" : baseRel + "/" + parent + "/";
            Uri existing = findExisting(resolver, collection, relDir, displayName);
            if (existing != null) {
                try (OutputStream out = resolver.openOutputStream(existing, "wt");
                     InputStream in = new FileInputStream(entry.file)) {
                    if (out == null) throw new IOException("无法写入导出文件：" + displayName);
                    copy(in, out);
                }
            } else {
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, displayName);
                values.put(MediaStore.MediaColumns.MIME_TYPE, FileUtil.mimeFromName(displayName));
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, relDir);
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri uri = resolver.insert(collection, values);
                if (uri == null) throw new IOException("无法创建导出文件：" + displayName);
                try (OutputStream out = resolver.openOutputStream(uri, "w");
                     InputStream in = new FileInputStream(entry.file)) {
                    if (out == null) throw new IOException("无法写入导出文件：" + displayName);
                    copy(in, out);
                } catch (Exception e) {
                    try {
                        resolver.delete(uri, null, null);
                    } catch (Exception ignored) {
                        // Best effort cleanup.
                    }
                    throw e;
                }
                ContentValues done = new ContentValues();
                done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                resolver.update(uri, done, null, null);
            }
        }
    }

    private static Uri findExisting(ContentResolver resolver, Uri collection, String relDir, String displayName) {
        String[] projection = {MediaStore.MediaColumns._ID};
        String selection = MediaStore.MediaColumns.RELATIVE_PATH + "=? AND " + MediaStore.MediaColumns.DISPLAY_NAME + "=?";
        try (Cursor cursor = resolver.query(collection, projection, selection, new String[]{relDir, displayName}, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                long id = cursor.getLong(0);
                return ContentUris.withAppendedId(collection, id);
            }
        } catch (Exception e) {
            android.util.Log.w("WebCraft", "查询已有导出文件失败，将尝试新建", e);
        }
        return null;
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[32 * 1024];
        int read;
        while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
        out.flush();
    }
}
