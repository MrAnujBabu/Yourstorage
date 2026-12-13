package com.studywithanuj.app;

import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.List;

@CapacitorPlugin(name = "StudyPdfReader")
public class StudyPdfReaderPlugin extends Plugin {
    private Intent readerIntent(String mimeType) {
        return new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse("content://study/file"), mimeType);
    }
    private List<ResolveInfo> readers(String mimeType) {
        return getContext().getPackageManager().queryIntentActivities(readerIntent(mimeType), 0);
    }
    @PluginMethod
    public void listReaders(PluginCall call) {
        try {
            String mimeType = "image".equals(call.getString("kind")) ? "image/*" : "application/pdf";
            JSArray items = new JSArray();
            for (ResolveInfo info : readers(mimeType)) {
                if (!info.activityInfo.exported || info.activityInfo.packageName.equals(getContext().getPackageName())) continue;
                JSObject item = new JSObject();
                item.put("id", new ComponentName(info.activityInfo.packageName, info.activityInfo.name).flattenToString());
                item.put("name", info.loadLabel(getContext().getPackageManager()).toString());
                items.put(item);
            }
            JSObject result = new JSObject(); result.put("readers", items); call.resolve(result);
        } catch (Exception ignored) { call.reject("Could not list file viewers."); }
    }
    @PluginMethod
    public void open(PluginCall call) {
        try {
            boolean image = "image".equals(call.getString("kind"));
            String mimeType = image ? call.getString("mimeType", "image/*") : "application/pdf";
            if (image && !java.util.Arrays.asList("image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/bmp", "image/*").contains(mimeType)) { call.reject("Unsupported image type."); return; }
            String id = call.getString("readerId");
            String filePath = call.getString("filePath");
            if (id == null || filePath == null) { call.reject("Choose a file viewer in Settings."); return; }
            ComponentName chosen = ComponentName.unflattenFromString(id);
            boolean allowed = false;
            for (ResolveInfo info : readers(mimeType)) {
                if (info.activityInfo.exported && new ComponentName(info.activityInfo.packageName, info.activityInfo.name).equals(chosen)) allowed = true;
            }
            if (!allowed) { call.reject("Saved file viewer is unavailable. Change or remove it in Settings."); return; }
            Uri supplied = Uri.parse(filePath);
            if (!"file".equals(supplied.getScheme())) { call.reject("Could not open this file copy."); return; }
            File file = new File(supplied.getPath()).getCanonicalFile();
            File root = new File(getContext().getCacheDir(), "opened").getCanonicalFile();
            if (!file.getPath().startsWith(root.getPath() + File.separator) || !file.isFile()) { call.reject("Could not open this file copy."); return; }
            Uri shared = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".file.opener.provider", file);
            Intent intent = new Intent(Intent.ACTION_VIEW).setDataAndType(shared, mimeType).setComponent(chosen).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(android.content.ClipData.newRawUri(image ? "Image" : "PDF", shared));
            getActivity().runOnUiThread(() -> {
                try { getActivity().startActivity(intent); call.resolve(); }
                catch (Exception ignored) { call.reject("Saved file viewer could not open the file. Change or remove it in Settings."); }
            });
        } catch (Exception ignored) { call.reject("Could not open this file copy."); }
    }
}
