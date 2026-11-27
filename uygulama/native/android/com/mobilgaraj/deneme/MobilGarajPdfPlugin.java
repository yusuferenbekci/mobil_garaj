package com.mobilgaraj.deneme;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.IOException;
import java.io.OutputStream;

/** Saves PDF bytes to system Downloads, not the private WebView cache. */
@CapacitorPlugin(name = "MobilGarajPdf")
public class MobilGarajPdfPlugin extends Plugin {

    private static final int MAX_BYTES = 30 * 1024 * 1024;

    @PluginMethod
    public void save(PluginCall call) {
        String fileName = call.getString("fileName", "MobilGaraj_Rapor.pdf");
        String data = call.getString("data");
        if (data == null || data.isEmpty()) {
            call.reject("PDF verisi boş.");
            return;
        }
        // Reject paths, separators and unsupported extensions from the web layer.
        fileName = fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!fileName.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")) fileName += ".pdf";
        if (fileName.length() > 120) fileName = fileName.substring(0, 116) + ".pdf";

        byte[] bytes;
        try {
            bytes = Base64.decode(data, Base64.DEFAULT);
            if (bytes.length < 5 || bytes.length > MAX_BYTES ||
                bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D' || bytes[3] != 'F' || bytes[4] != '-') {
                call.reject("Geçersiz PDF dosyası veya dosya çok büyük.");
                return;
            }
        } catch (IllegalArgumentException ex) {
            call.reject("PDF verisi okunamadı.");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentResolver resolver = getContext().getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
            values.put(MediaStore.Downloads.MIME_TYPE, "application/pdf");
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            Uri uri = null;
            try {
                uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) throw new IOException("İndirilenler alanına kayıt açılamadı.");
                try (OutputStream output = resolver.openOutputStream(uri, "w")) {
                    if (output == null) throw new IOException("PDF kayıt akışı açılamadı.");
                    output.write(bytes);
                    output.flush();
                }
                ContentValues done = new ContentValues();
                done.put(MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(uri, done, null, null);
                JSObject result = new JSObject();
                result.put("uri", uri.toString());
                result.put("fileName", fileName);
                result.put("location", "Downloads");
                call.resolve(result);
            } catch (Exception ex) {
                if (uri != null) resolver.delete(uri, null, null);
                call.reject("PDF İndirilenler klasörüne kaydedilemedi: " + ex.getMessage(), ex);
            }
        } else {
            // Android 7–9: Storage Access Framework avoids broad storage permissions.
            // The user chooses Downloads in the system document picker.
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("application/pdf");
            intent.putExtra(Intent.EXTRA_TITLE, fileName);
            call.setKeepAlive(true);
            startActivityForResult(call, intent, "onDocumentCreated");
        }
    }

    @ActivityCallback
    private void onDocumentCreated(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("PDF kaydetme işlemi iptal edildi.");
            return;
        }
        Uri uri = result.getData().getData();
        try {
            byte[] bytes = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "w")) {
                if (out == null) throw new IOException("Dosya açılamadı.");
                out.write(bytes);
                out.flush();
            }
            JSObject response = new JSObject();
            response.put("uri", uri.toString());
            response.put("fileName", call.getString("fileName", "MobilGaraj_Rapor.pdf"));
            response.put("location", "selected");
            call.resolve(response);
        } catch (Exception ex) {
            call.reject("PDF kaydedilemedi: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void open(PluginCall call) {
        Uri uri = parseDocumentUri(call);
        if (uri == null) return;
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/pdf");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException ex) {
            call.reject("Telefonda PDF açabilen bir uygulama bulunamadı.");
        } catch (Exception ex) {
            call.reject("PDF açılamadı: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void share(PluginCall call) {
        Uri uri = parseDocumentUri(call);
        if (uri == null) return;
        Intent intent = new Intent(Intent.ACTION_SEND);
        intent.setType("application/pdf");
        intent.putExtra(Intent.EXTRA_STREAM, uri);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            getActivity().startActivity(Intent.createChooser(intent, "PDF raporunu paylaş"));
            call.resolve();
        } catch (Exception ex) {
            call.reject("PDF paylaşılamadı: " + ex.getMessage(), ex);
        }
    }

    private Uri parseDocumentUri(PluginCall call) {
        String raw = call.getString("uri", "");
        Uri uri = Uri.parse(raw);
        if (!"content".equals(uri.getScheme())) {
            call.reject("PDF bağlantısı geçersiz.");
            return null;
        }
        return uri;
    }
}
