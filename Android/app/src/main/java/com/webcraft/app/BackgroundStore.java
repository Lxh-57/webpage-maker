package com.webcraft.app;

import android.content.ContentResolver;
import android.content.res.AssetManager;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** 欢迎页内置背景与自定义背景，对应桌面版 backgrounds.js。 */
final class BackgroundStore {
    private static final List<String> PRESET_ORDER = Arrays.asList("aurora", "ocean", "sunset", "forest", "dusk", "paper");
    private static final Map<String, String> PRESET_NAMES = new HashMap<>();

    static {
        PRESET_NAMES.put("aurora", "极光");
        PRESET_NAMES.put("ocean", "深海");
        PRESET_NAMES.put("sunset", "落日");
        PRESET_NAMES.put("forest", "林间");
        PRESET_NAMES.put("dusk", "暮色");
        PRESET_NAMES.put("paper", "素纸");
    }

    private final AssetManager assets;
    private final File customDir;
    private final AppSettings settings;
    private final ContentResolver resolver;

    BackgroundStore(AssetManager assets, File customDir, AppSettings settings, ContentResolver resolver) {
        this.assets = assets;
        this.customDir = customDir;
        this.settings = settings;
        this.resolver = resolver;
    }

    private JSONArray listPresets() {
        JSONArray out = new JSONArray();
        List<String> files = new ArrayList<>();
        try {
            String[] names = assets.list("backgrounds");
            if (names != null) {
                for (String name : names) {
                    if (FileUtil.BACKGROUND_EXTS.contains(FileUtil.extOf(name))) files.add(name);
                }
            }
        } catch (IOException ignored) {
            // No presets bundled.
        }
        files.sort((a, b) -> {
            String iaName = FileUtil.fileStem(a);
            String ibName = FileUtil.fileStem(b);
            int ia = PRESET_ORDER.indexOf(iaName);
            int ib = PRESET_ORDER.indexOf(ibName);
            if (ia != ib) return Integer.compare(ia == -1 ? 99 : ia, ib == -1 ? 99 : ib);
            return iaName.compareTo(ibName);
        });
        for (String file : files) {
            String id = FileUtil.fileStem(file);
            try {
                JSONObject item = new JSONObject();
                item.put("id", id);
                item.put("name", PRESET_NAMES.containsKey(id) ? PRESET_NAMES.get(id) : id);
                item.put("url", AssetServer.assetUrl("backgrounds/" + file));
                item.put("type", "preset");
                out.put(item);
            } catch (JSONException ignored) {
                // Fixed keys.
            }
        }
        return out;
    }

    private JSONArray listCustom() {
        JSONArray out = new JSONArray();
        File[] files = customDir.isDirectory() ? customDir.listFiles() : null;
        if (files == null) return out;
        List<File> sorted = new ArrayList<>(Arrays.asList(files));
        sorted.sort(Comparator.comparing(File::getName));
        for (File file : sorted) {
            if (!file.isFile() || !FileUtil.BACKGROUND_EXTS.contains(FileUtil.extOf(file.getName()))) continue;
            try {
                JSONObject item = new JSONObject();
                item.put("id", file.getName());
                item.put("name", FileUtil.fileStem(file.getName()));
                item.put("url", AssetServer.userBackgroundUrl(file.getName()));
                item.put("type", "custom");
                out.put(item);
            } catch (JSONException ignored) {
                // Fixed keys.
            }
        }
        return out;
    }

    synchronized JSONObject list() {
        JSONArray presets = listPresets();
        JSONArray custom = listCustom();
        JSONArray all = new JSONArray();
        for (int i = 0; i < presets.length(); i++) all.put(presets.opt(i));
        for (int i = 0; i < custom.length(); i++) all.put(custom.opt(i));
        JSONObject out = new JSONObject();
        try {
            out.put("presets", presets);
            out.put("custom", custom);
            out.put("all", all);
        } catch (JSONException ignored) {
            // Fixed keys.
        }
        return out;
    }

    JSONObject resolveCurrent(JSONObject background) {
        JSONObject bg = background == null ? new JSONObject() : background;
        JSONArray presets = listPresets();
        JSONArray custom = listCustom();
        String customFile = bg.optString("customFile", "");
        if (!customFile.isEmpty()) {
            JSONObject item = find(custom, customFile);
            if (item != null) return item;
        }
        String preset = bg.optString("preset", "");
        if (!preset.isEmpty()) {
            JSONObject item = find(presets, preset);
            if (item != null) return item;
        }
        if (presets.length() > 0) return presets.optJSONObject(0);
        if (custom.length() > 0) return custom.optJSONObject(0);
        return null;
    }

    private static JSONObject find(JSONArray list, String id) {
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            if (item != null && id.equals(item.optString("id", ""))) return item;
        }
        return null;
    }

    synchronized JSONObject addCustom(Uri uri) throws IOException {
        if (uri == null) throw new IOException("未选择背景图片");
        String displayName = FileUtil.displayNameFromUri(resolver, uri);
        String ext = FileUtil.extensionForUri(resolver, uri, displayName);
        if (!FileUtil.BACKGROUND_EXTS.contains(ext)) throw new IllegalArgumentException("不支持的背景图片格式");
        String base = FileUtil.sanitizeFileBase(FileUtil.fileStem(displayName), "background");
        String fileName = base + "." + ext;
        File target = new File(customDir, fileName);
        int index = 2;
        while (target.exists()) {
            target = new File(customDir, base + "-" + index + "." + ext);
            index++;
        }
        try (InputStream in = resolver.openInputStream(uri)) {
            if (in == null) throw new IOException("无法读取所选图片");
            FileUtil.copy(in, target);
        }
        JSONObject item = new JSONObject();
        try {
            item.put("id", target.getName());
            item.put("name", FileUtil.fileStem(target.getName()));
            item.put("url", AssetServer.userBackgroundUrl(target.getName()));
            item.put("type", "custom");
        } catch (JSONException ignored) {
            // Fixed keys.
        }
        return item;
    }

    JSONObject listWithCurrent() {
        JSONObject list = list();
        JSONObject current = resolveCurrent(settings.get().optJSONObject("background"));
        try {
            list.put("current", current == null ? JSONObject.NULL : current);
        } catch (JSONException ignored) {
            // Fixed key.
        }
        return list;
    }
}
