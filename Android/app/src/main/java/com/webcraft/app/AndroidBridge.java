package com.webcraft.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** WebView 与 Android 原生层的 JS 桥，以及文件选择器的异步结果回调。 */
public final class AndroidBridge {
    static final int REQ_PICK_HTML = 1001;
    static final int REQ_PICK_IMAGE = 1002;
    static final int REQ_PICK_TREE = 1003;
    static final int REQ_CHOOSE_BACKGROUND = 1004;
    static final int REQ_ADD_IMAGE = 1005;
    static final int REQ_IMPORT_FOLDER = 1006;

    private static final int TYPE_PICK_HTML = 1;
    private static final int TYPE_PICK_IMAGE = 2;
    private static final int TYPE_PICK_TREE = 3;
    private static final int TYPE_CHOOSE_BACKGROUND = 4;
    private static final int TYPE_ADD_IMAGE = 5;
    private static final int TYPE_IMPORT_FOLDER = 6;

    private static final class Pending {
        final int type;
        final String callbackId;
        final String projectPath;

        Pending(int type, String callbackId, String projectPath) {
            this.type = type;
            this.callbackId = callbackId;
            this.projectPath = projectPath;
        }
    }

    private final Activity activity;
    private final WebView webView;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();
    private final AppSettings settings;
    private final ProjectStore projects;
    private final BackgroundStore backgrounds;
    private final TemplateCatalog templates;
    private Pending pending;
    private boolean destroyed;

    AndroidBridge(Activity activity, WebView webView) throws Exception {
        this.activity = activity;
        this.webView = webView;
        this.settings = new AppSettings(activity.getFilesDir());
        this.templates = new TemplateCatalog(activity.getAssets());
        ExportManager exporter = new ExportManager(activity);
        this.projects = new ProjectStore(settings.getProjectsDir(), settings, exporter, activity.getContentResolver());
        this.backgrounds = new BackgroundStore(activity.getAssets(), settings.getBackgroundsDir(), settings, activity.getContentResolver());
    }

    /* ============ 同步调用 ============ */

    @JavascriptInterface
    public String call(String method, String argsJson) {
        try {
            JSONObject args = parseArgs(argsJson);
            Object value = dispatchSync(method, args);
            JSONObject response = new JSONObject();
            response.put("ok", true);
            response.put("value", value == null ? JSONObject.NULL : value);
            return response.toString();
        } catch (Throwable error) {
            android.util.Log.e("WebCraft", "原生同步调用失败: " + method, error);
            return errorResponse(error).toString();
        }
    }

    private Object dispatchSync(String method, JSONObject args) throws Exception {
        switch (method) {
            case "app.info":
                return appInfo();
            case "settings.get":
                return settingsPayload();
            case "settings.update":
                settings.update(args.optJSONObject("patch"));
                return settingsPayload();
            case "backgrounds.list":
                return backgrounds.listWithCurrent();
            case "templates.list":
                return templates.list();
            case "templates.read":
                return templates.read(args.optString("id", ""));
            case "projects.list":
                return projects.list();
            case "projects.stat":
                return projects.stat(args.optString("path", ""));
            case "projects.create":
                return projects.create(args.optString("name", "未命名网页"), args.optString("title", ""), args.optJSONObject("files"));
            case "projects.open":
                return projects.open(args.optString("path", ""));
            case "projects.save":
                return projects.save(args.optString("path", ""), args.optString("title", ""), args.optJSONObject("files"));
            case "projects.readHtmlSource":
                return projects.readHtmlSource(args.optString("uri", ""));
            case "projects.openExplorer":
                return showExportInfo(args.optString("path", ""));
            default:
                throw new IllegalArgumentException("不支持的原生方法：" + method);
        }
    }

    private JSONObject appInfo() throws Exception {
        String version = "0.2.0";
        try {
            PackageInfo info = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
            if (info.versionName != null) version = info.versionName;
        } catch (Exception ignored) {
            // Fallback version above.
        }
        JSONObject out = new JSONObject();
        out.put("name", "网页工坊");
        out.put("version", version);
        out.put("platform", "android");
        out.put("dataDir", settings.getUserDataDir().getAbsolutePath());
        return out;
    }

    private JSONObject settingsPayload() {
        JSONObject out = new JSONObject();
        try {
            out.put("settings", settings.get());
            out.put("recent", settings.getRecentWithStatus());
            JSONObject last = settings.getLastSaved();
            out.put("lastSaved", last == null ? JSONObject.NULL : last);
        } catch (JSONException ignored) {
            // Fixed keys.
        }
        return out;
    }

    private boolean showExportInfo(String path) {
        String folder = "";
        if (path != null && !path.isEmpty()) folder = new File(path).getName();
        final String message;
        if (folder.isEmpty()) message = "当前版本会把网页导出到：下载/WebCraft/项目文件夹";
        else message = "网页文件保存在应用工作区，并会在保存时导出到：下载/WebCraft/" + folder;
        mainHandler.post(() -> {
            if (!destroyed) Toast.makeText(activity, message, Toast.LENGTH_LONG).show();
        });
        return true;
    }

    /* ============ 异步调用（选择器） ============ */

    @JavascriptInterface
    public void callAsync(String method, String argsJson, String callbackId) {
        mainHandler.post(() -> {
            if (destroyed) return;
            try {
                JSONObject args = parseArgs(argsJson);
                if (pending != null) {
                    completeError(callbackId, new IllegalStateException("已有选择操作正在进行，请先完成当前选择"));
                    return;
                }
                switch (method) {
                    case "backgrounds.choose":
                        pending = new Pending(TYPE_CHOOSE_BACKGROUND, callbackId, "");
                        launchImagePicker(REQ_CHOOSE_BACKGROUND);
                        break;
                    case "dialog.pickHtml":
                        pending = new Pending(TYPE_PICK_HTML, callbackId, "");
                        launchHtmlPicker();
                        break;
                    case "dialog.pickImage":
                        pending = new Pending(TYPE_PICK_IMAGE, callbackId, "");
                        launchImagePicker(REQ_PICK_IMAGE);
                        break;
                    case "dialog.pickFolder":
                        pending = new Pending(TYPE_PICK_TREE, callbackId, "");
                        launchTreePicker(REQ_PICK_TREE);
                        break;
                    case "projects.addImage":
                        pending = new Pending(TYPE_ADD_IMAGE, callbackId, args.optString("path", ""));
                        launchImagePicker(REQ_ADD_IMAGE);
                        break;
                    case "projects.importFolder":
                        pending = new Pending(TYPE_IMPORT_FOLDER, callbackId, "");
                        launchTreePicker(REQ_IMPORT_FOLDER);
                        break;
                    default:
                        completeError(callbackId, new IllegalArgumentException("不支持的原生异步方法：" + method));
                        break;
                }
            } catch (Throwable error) {
                pending = null;
                completeError(callbackId, error);
            }
        });
    }

    private void launchHtmlPicker() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("text/html");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"text/html", "application/xhtml+xml", "application/octet-stream"});
        try {
            activity.startActivityForResult(intent, REQ_PICK_HTML);
        } catch (Exception e) {
            failLaunch(e);
        }
    }

    private void launchImagePicker(int requestCode) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("image/*");
        try {
            activity.startActivityForResult(intent, requestCode);
        } catch (Exception e) {
            failLaunch(e);
        }
    }

    private void launchTreePicker(int requestCode) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try {
            activity.startActivityForResult(intent, requestCode);
        } catch (Exception e) {
            failLaunch(e);
        }
    }

    private void failLaunch(Throwable error) {
        Pending op = pending;
        pending = null;
        android.util.Log.e("WebCraft", "启动文件选择器失败", error);
        if (op != null) {
            completeError(op.callbackId, new IllegalStateException("无法打开文件选择器：" + messageOf(error)));
        } else {
            mainHandler.post(() -> Toast.makeText(activity, "无法打开文件选择器：" + messageOf(error), Toast.LENGTH_LONG).show());
        }
    }

    void onActivityResult(int requestCode, int resultCode, Intent data) {
        Pending op = pending;
        if (op == null) return;
        Uri uri = data == null ? null : data.getData();
        if (resultCode != Activity.RESULT_OK || uri == null) {
            pending = null;
            complete(op.callbackId, null);
            return;
        }
        pending = null;
        switch (op.type) {
            case TYPE_PICK_HTML:
            case TYPE_PICK_IMAGE:
            case TYPE_PICK_TREE:
                complete(op.callbackId, uri.toString());
                break;
            case TYPE_CHOOSE_BACKGROUND:
                ioExecutor.execute(() -> {
                    try {
                        JSONObject added = backgrounds.addCustom(uri);
                        JSONObject payload = backgrounds.list();
                        payload.put("current", added);
                        JSONObject value = new JSONObject();
                        value.put("added", added);
                        value.put("backgrounds", payload);
                        complete(op.callbackId, value);
                    } catch (Throwable error) {
                        completeError(op.callbackId, error);
                    }
                });
                break;
            case TYPE_ADD_IMAGE:
                ioExecutor.execute(() -> {
                    try {
                        JSONObject asset = projects.addImage(op.projectPath, uri);
                        complete(op.callbackId, asset);
                    } catch (Throwable error) {
                        completeError(op.callbackId, error);
                    }
                });
                break;
            case TYPE_IMPORT_FOLDER:
                ioExecutor.execute(() -> {
                    try {
                        JSONObject project = projects.importFolder(uri);
                        complete(op.callbackId, project.optString("path", ""));
                    } catch (Throwable error) {
                        completeError(op.callbackId, error);
                    }
                });
                break;
            default:
                complete(op.callbackId, null);
                break;
        }
    }

    /* ============ 回调到渲染层 ============ */

    private void complete(String callbackId, Object value) {
        try {
            JSONObject response = new JSONObject();
            response.put("ok", true);
            response.put("value", value == null ? JSONObject.NULL : value);
            evalCallback(callbackId, response);
        } catch (Throwable error) {
            completeError(callbackId, error);
        }
    }

    private void completeError(String callbackId, Throwable error) {
        evalCallback(callbackId, errorResponse(error));
    }

    private void evalCallback(String callbackId, JSONObject response) {
        if (destroyed) return;
        final String script = "window.__webcraftAsync(" + JSONObject.quote(callbackId) + "," + response.toString() + ");";
        Runnable task = () -> {
            if (!destroyed) webView.evaluateJavascript(script, null);
        };
        if (Looper.myLooper() == Looper.getMainLooper()) task.run();
        else mainHandler.post(task);
    }

    private static JSONObject errorResponse(Throwable error) {
        JSONObject out = new JSONObject();
        try {
            out.put("ok", false);
            out.put("error", messageOf(error));
        } catch (JSONException ignored) {
            // Fixed keys.
        }
        return out;
    }

    private static String messageOf(Throwable error) {
        String message = error == null ? null : error.getMessage();
        if (message == null || message.trim().isEmpty()) {
            message = error instanceof SecurityException ? "没有读取所选项的权限" : "操作失败";
        }
        return message;
    }

    private static JSONObject parseArgs(String json) {
        if (json == null || json.trim().isEmpty()) return new JSONObject();
        try {
            return new JSONObject(json);
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    void destroy() {
        destroyed = true;
        pending = null;
        ioExecutor.shutdownNow();
    }
}
