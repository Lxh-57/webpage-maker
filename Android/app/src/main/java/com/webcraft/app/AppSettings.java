package com.webcraft.app;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** settings.json 的读写、最近项目与背景配置，对应桌面版 settings.js。 */
final class AppSettings {
    private final File userDataDir;
    private final File file;
    private JSONObject data;

    AppSettings(File filesDir) {
        this.userDataDir = new File(filesDir, "webcraft");
        this.file = new File(userDataDir, "settings.json");
        this.data = defaultSettings();
        load();
    }

    File getUserDataDir() {
        return userDataDir;
    }

    File getBackgroundsDir() {
        return new File(userDataDir, "backgrounds");
    }

    File getProjectsDir() {
        return new File(userDataDir, "projects");
    }

    private static JSONObject defaultSettings() {
        JSONObject out = new JSONObject();
        try {
            out.put("nickname", "");
            out.put("onboardingComplete", false);
            out.put("defaultMode", "simple");
            JSONObject bg = new JSONObject();
            bg.put("preset", "aurora");
            bg.put("customFile", "");
            bg.put("blur", 8);
            out.put("background", bg);
            out.put("recentProjects", new JSONArray());
        } catch (JSONException ignored) {
            // Fixed keys never fail.
        }
        return out;
    }

    private static int clampBlur(Object value) {
        if (value == null) return 8;
        double n;
        try {
            n = Double.parseDouble(String.valueOf(value));
        } catch (Exception e) {
            return 8;
        }
        if (Double.isNaN(n) || Double.isInfinite(n)) return 8;
        return (int) Math.max(0, Math.min(30, Math.round(n)));
    }

    private static JSONArray sanitizeRecent(Object raw) {
        JSONArray out = new JSONArray();
        if (!(raw instanceof JSONArray)) return out;
        JSONArray list = (JSONArray) raw;
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < list.length() && out.length() < 12; i++) {
            JSONObject item = list.optJSONObject(i);
            if (item == null) continue;
            String path = item.optString("path", "");
            if (path.isEmpty()) continue;
            File f = new File(path);
            String normalized;
            try {
                normalized = f.getCanonicalPath();
            } catch (IOException e) {
                normalized = f.getAbsolutePath();
            }
            if (!seen.add(normalized)) continue;
            JSONObject entry = new JSONObject();
            try {
                entry.put("path", normalized);
                String name = item.optString("name", "");
                if (name.isEmpty()) name = f.getName();
                entry.put("name", name);
                entry.put("lastSavedAt", item.optString("lastSavedAt", ""));
                entry.put("lastOpenedAt", item.optString("lastOpenedAt", ""));
            } catch (JSONException ignored) {
                // Fixed keys never fail.
            }
            out.put(entry);
        }
        return out;
    }

    private static JSONObject sanitize(JSONObject source) {
        JSONObject out = new JSONObject();
        JSONObject src = source == null ? new JSONObject() : source;
        String nickname = src.optString("nickname", "").trim();
        if (nickname.length() > 20) nickname = nickname.substring(0, 20);

        JSONObject bgSrc = src.optJSONObject("background");
        if (bgSrc == null) bgSrc = new JSONObject();
        String preset = bgSrc.optString("preset", "");
        if (preset.isEmpty()) preset = "aurora";
        String customFile = bgSrc.optString("customFile", "");
        int blur = clampBlur(bgSrc.has("blur") ? bgSrc.opt("blur") : null);

        try {
            out.put("nickname", nickname);
            out.put("onboardingComplete", src.optBoolean("onboardingComplete", false) && !nickname.isEmpty());
            out.put("defaultMode", "developer".equals(src.optString("defaultMode", "simple")) ? "developer" : "simple");
            JSONObject bg = new JSONObject();
            bg.put("preset", preset);
            bg.put("customFile", customFile);
            bg.put("blur", blur);
            out.put("background", bg);
            out.put("recentProjects", sanitizeRecent(src.opt("recentProjects")));
        } catch (JSONException ignored) {
            // Fixed keys never fail.
        }
        return out;
    }

    synchronized void load() {
        try {
            String raw = FileUtil.readText(file);
            if (raw != null) data = sanitize(new JSONObject(raw));
            else data = defaultSettings();
        } catch (Exception e) {
            data = defaultSettings();
        }
    }

    private void save() {
        try {
            FileUtil.ensureDir(userDataDir);
            File tmp = new File(userDataDir, "settings.json.tmp");
            FileUtil.writeText(tmp, data.toString(2));
            if (file.exists() && !file.delete()) {
                // Rename may still succeed on some file systems; ignore here and try.
            }
            if (!tmp.renameTo(file)) {
                FileUtil.writeText(file, data.toString(2));
                //noinspection ResultOfMethodCallIgnored
                tmp.delete();
            }
        } catch (Exception e) {
            android.util.Log.e("WebCraft", "保存设置失败", e);
        }
    }

    synchronized JSONObject get() {
        try {
            return new JSONObject(data.toString());
        } catch (JSONException e) {
            return defaultSettings();
        }
    }

    synchronized JSONObject update(JSONObject patch) {
        JSONObject next;
        try {
            next = new JSONObject(data.toString());
        } catch (JSONException e) {
            next = defaultSettings();
        }
        if (patch == null) patch = new JSONObject();
        if (patch.has("nickname") && patch.opt("nickname") instanceof String) {
            try {
                next.put("nickname", ((String) patch.opt("nickname")).trim());
            } catch (JSONException ignored) {
                // Fixed key.
            }
        }
        if (patch.has("onboardingComplete") && patch.opt("onboardingComplete") instanceof Boolean) {
            try {
                next.put("onboardingComplete", patch.optBoolean("onboardingComplete"));
            } catch (JSONException ignored) {
                // Fixed key.
            }
        }
        String mode = patch.optString("defaultMode", "");
        if ("simple".equals(mode) || "developer".equals(mode)) {
            try {
                next.put("defaultMode", mode);
            } catch (JSONException ignored) {
                // Fixed key.
            }
        }
        JSONObject bgPatch = patch.optJSONObject("background");
        if (bgPatch != null) {
            JSONObject bg;
            try {
                bg = next.optJSONObject("background");
                if (bg == null) bg = new JSONObject();
                if (bgPatch.has("preset")) bg.put("preset", bgPatch.optString("preset", ""));
                if (bgPatch.has("customFile")) bg.put("customFile", bgPatch.optString("customFile", ""));
                if (bgPatch.has("blur")) bg.put("blur", clampBlur(bgPatch.opt("blur")));
                next.put("background", bg);
            } catch (JSONException ignored) {
                // Fixed keys.
            }
        }
        data = sanitize(next);
        save();
        return get();
    }

    private static JSONObject findEntry(JSONArray list, String path) {
        if (list == null) return null;
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            if (item != null && path.equals(item.optString("path", ""))) return item;
        }
        return null;
    }

    synchronized JSONObject recordRecent(File projectDir, String name, boolean saved, boolean opened, String initialSavedAt) {
        String path;
        try {
            path = projectDir.getCanonicalPath();
        } catch (IOException e) {
            path = projectDir.getAbsolutePath();
        }
        String now = FileUtil.nowIso();
        JSONArray list = new JSONArray();
        JSONArray old = data.optJSONArray("recentProjects");
        JSONObject entry = findEntry(old, path);
        if (entry == null) {
            entry = new JSONObject();
            try {
                entry.put("path", path);
                entry.put("name", name == null || name.isEmpty() ? projectDir.getName() : name);
                entry.put("lastSavedAt", "");
                entry.put("lastOpenedAt", "");
            } catch (JSONException ignored) {
                // Fixed keys.
            }
        }
        try {
            if (name != null && !name.isEmpty()) entry.put("name", name);
            if (saved) entry.put("lastSavedAt", now);
            if (opened) entry.put("lastOpenedAt", now);
            if (entry.optString("lastSavedAt", "").isEmpty() && initialSavedAt != null && !initialSavedAt.isEmpty()) {
                entry.put("lastSavedAt", initialSavedAt);
            }
        } catch (JSONException ignored) {
            // Fixed keys.
        }
        // Keep the most recent update first, mirroring the desktop behavior.
        list.put(entry);
        if (old != null) {
            for (int i = 0; i < old.length(); i++) {
                JSONObject item = old.optJSONObject(i);
                if (item == null) continue;
                String p = item.optString("path", "");
                if (p.equals(path)) continue;
                if (list.length() >= 12) break;
                list.put(item);
            }
        }
        try {
            data.put("recentProjects", sanitizeRecent(list));
        } catch (JSONException ignored) {
            // Fixed key.
        }
        save();
        JSONObject savedEntry = findEntry(data.optJSONArray("recentProjects"), path);
        return savedEntry == null ? entry : savedEntry;
    }

    synchronized JSONArray getRecentWithStatus() {
        JSONArray out = new JSONArray();
        JSONArray list = data.optJSONArray("recentProjects");
        if (list == null) return out;
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            if (item == null) continue;
            JSONObject copy;
            try {
                copy = new JSONObject(item.toString());
                copy.put("exists", new File(item.optString("path", "")).isDirectory());
            } catch (JSONException e) {
                copy = item;
            }
            out.put(copy);
        }
        return out;
    }

    synchronized JSONObject getLastSaved() {
        JSONArray list = data.optJSONArray("recentProjects");
        if (list == null) return null;
        List<JSONObject> entries = new ArrayList<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            if (item != null && !item.optString("lastSavedAt", "").isEmpty()) entries.add(item);
        }
        if (entries.isEmpty()) return null;
        entries.sort(Comparator.comparing((JSONObject o) -> o.optString("lastSavedAt", "")).reversed());
        try {
            return new JSONObject(entries.get(0).toString());
        } catch (JSONException e) {
            return entries.get(0);
        }
    }
}
