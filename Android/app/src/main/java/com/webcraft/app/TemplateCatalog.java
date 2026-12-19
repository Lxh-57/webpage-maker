package com.webcraft.app;

import android.content.res.AssetManager;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** 读取 APK 内置的模板元数据与原始文件。 */
final class TemplateCatalog {
    private static final List<String> ORDER = Arrays.asList("portfolio", "landing", "personal", "blog", "resume", "event");
    private final AssetManager assets;

    TemplateCatalog(AssetManager assets) {
        this.assets = assets;
    }

    private String[] templateDirs() {
        try {
            String[] entries = assets.list("templates");
            return entries == null ? new String[0] : entries;
        } catch (IOException e) {
            return new String[0];
        }
    }

    private JSONObject readMeta(String dirName) {
        try (InputStream in = assets.open("templates/" + dirName + "/template.json")) {
            return new JSONObject(FileUtil.readAll(in));
        } catch (Exception e) {
            return null;
        }
    }

    JSONArray list() {
        List<JSONObject> items = new ArrayList<>();
        for (String dirName : templateDirs()) {
            JSONObject meta = readMeta(dirName);
            if (meta == null) continue;
            try {
                String thumb = meta.optString("thumb", "thumb.svg");
                if (thumb.isEmpty()) thumb = "thumb.svg";
                JSONObject item = new JSONObject();
                item.put("id", dirName);
                item.put("name", meta.optString("name", dirName));
                item.put("description", meta.optString("description", ""));
                item.put("tags", meta.optJSONArray("tags") == null ? new JSONArray() : meta.optJSONArray("tags"));
                item.put("accent", meta.optString("accent", "#4f46e5"));
                item.put("thumbUrl", AssetServer.assetUrl("templates/" + dirName + "/" + thumb));
                items.add(item);
            } catch (JSONException ignored) {
                // Skip malformed entries.
            }
        }
        items.sort((a, b) -> {
            int ia = ORDER.indexOf(a.optString("id", ""));
            int ib = ORDER.indexOf(b.optString("id", ""));
            return Integer.compare(ia == -1 ? 99 : ia, ib == -1 ? 99 : ib);
        });
        JSONArray out = new JSONArray();
        for (JSONObject item : items) out.put(item);
        return out;
    }

    JSONObject read(String id) throws IOException {
        if (id == null || !id.matches("[a-zA-Z0-9-]+")) throw new IllegalArgumentException("模板不存在");
        JSONObject meta = readMeta(id);
        if (meta == null) throw new IllegalArgumentException("模板不存在");
        JSONObject out = new JSONObject();
        try (InputStream in = assets.open("templates/" + id + "/index.html")) {
            out.put("id", id);
            out.put("html", FileUtil.readAll(in));
            out.put("meta", meta);
        } catch (JSONException e) {
            throw new IOException("模板数据损坏", e);
        }
        String css = readOptional("templates/" + id + "/styles.css");
        String js = readOptional("templates/" + id + "/script.js");
        try {
            out.put("css", css == null ? JSONObject.NULL : css);
            out.put("js", js == null ? JSONObject.NULL : js);
        } catch (JSONException e) {
            throw new IOException("模板数据损坏", e);
        }
        return out;
    }

    private String readOptional(String path) {
        try (InputStream in = assets.open(path)) {
            return FileUtil.readAll(in);
        } catch (IOException e) {
            return null;
        }
    }
}
