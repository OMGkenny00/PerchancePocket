package com.kenny.sparkdeck;

import android.app.AlertDialog;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.DialogInterface;
import android.net.Uri;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Receives files from assets/save-bridge.js and stores them on the phone.
 * Every call needs the secret token, which only the script in Perchance frames knows,
 * so adverts and other sites can't use it.
 */
final class SaveBridge {
    private static final long MAX_BYTES = 500L * 1024 * 1024;
    private static final int MAX_AT_ONCE = 6;

    private static final class Pending {
        File file;
        OutputStream out;
        String name;
        String mime;
        boolean ask;
        long size;
    }

    final String token = UUID.randomUUID().toString();
    private final MainActivity app;
    private final Map<String, Pending> pending = new HashMap<String, Pending>();

    SaveBridge(MainActivity app) {
        this.app = app;
        File[] old = app.getCacheDir().listFiles();
        if (old != null) {
            for (File f : old) if (f.getName().startsWith("save-")) f.delete();
        }
    }

    @JavascriptInterface
    public synchronized String begin(String t, String name, String mime, boolean ask) {
        if (!token.equals(t) || pending.size() >= MAX_AT_ONCE) return "";
        try {
            Pending p = new Pending();
            p.file = File.createTempFile("save-", ".part", app.getCacheDir());
            p.out = new FileOutputStream(p.file);
            p.mime = cleanMime(mime);
            p.name = cleanName(name, p.mime);
            p.ask = ask;
            String id = UUID.randomUUID().toString();
            pending.put(id, p);
            return id;
        } catch (IOException e) {
            app.toast("Couldn't save the file: " + e.getMessage());
            return "";
        }
    }

    @JavascriptInterface
    public synchronized boolean chunk(String t, String id, String data) {
        Pending p = token.equals(t) ? pending.get(id) : null;
        if (p == null) return false;
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            p.size += bytes.length;
            if (p.size > MAX_BYTES) throw new IOException("it's over 500 MB");
            p.out.write(bytes);
            return true;
        } catch (Exception e) {
            pending.remove(id);
            discard(p);
            app.toast("Couldn't save the file: " + e.getMessage());
            return false;
        }
    }

    @JavascriptInterface
    public void end(String t, String id) {
        final Pending p;
        synchronized (this) {
            p = token.equals(t) ? pending.remove(id) : null;
        }
        if (p == null) return;
        try {
            p.out.close();
        } catch (IOException e) {
            discard(p);
            app.toast("Couldn't save the file: " + e.getMessage());
            return;
        }
        if (!p.ask) {
            store(p);
            return;
        }
        app.runOnUiThread(new Runnable() {
            @Override public void run() {
                confirmImage(new Runnable() {
                    @Override public void run() { storeInBackground(p); }
                }, new Runnable() {
                    @Override public void run() { discard(p); }
                });
            }
        });
    }

    /** A page's own Share button. Android then asks where to share it. */
    @JavascriptInterface
    public void share(String t, final String text) {
        if (!token.equals(t) || text == null || text.length() > 20000) return;
        app.runOnUiThread(new Runnable() {
            @Override public void run() {
                if (app.isFinishing()) return;
                app.startActivity(android.content.Intent.createChooser(
                        new android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain")
                                .putExtra(android.content.Intent.EXTRA_TEXT, text), "Share"));
            }
        });
    }

    @JavascriptInterface
    public void failed(String t) {
        if (token.equals(t)) app.toast("Couldn't read that file from the page");
    }

    @JavascriptInterface
    public void imageUrl(String t, final String url) {
        if (!token.equals(t)) return;
        app.runOnUiThread(new Runnable() {
            @Override public void run() { offerImage(url); }
        });
    }

    /** Long-press on an image the app can read directly. Call on the main thread. */
    void offerImage(final String url) {
        confirmImage(new Runnable() {
            @Override public void run() {
                if (url.startsWith("data:")) saveDataUrl(url, "");
                else app.downloadUrl(url, null, null);
            }
        }, null);
    }

    void saveDataUrl(String url, String name) {
        try {
            int comma = url.indexOf(',');
            String head = url.substring(5, comma);
            Pending p = new Pending();
            p.mime = cleanMime(head);
            p.name = cleanName(name, p.mime);
            p.file = File.createTempFile("save-", ".part", app.getCacheDir());
            String body = Uri.decode(url.substring(comma + 1));
            byte[] bytes = head.contains(";base64")
                    ? Base64.decode(body, Base64.DEFAULT) : body.getBytes("UTF-8");
            OutputStream out = new FileOutputStream(p.file);
            try { out.write(bytes); } finally { out.close(); }
            storeInBackground(p);
        } catch (Exception e) {
            app.toast("Couldn't save the file: " + e.getMessage());
        }
    }

    private void confirmImage(final Runnable yes, final Runnable no) {
        if (app.isFinishing()) {
            if (no != null) no.run();
            return;
        }
        final boolean[] saved = new boolean[1];
        AlertDialog d = new AlertDialog.Builder(app)
                .setMessage("Save this image to your gallery?")
                .setPositiveButton("Save image", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        saved[0] = true;
                        yes.run();
                    }
                })
                .setNegativeButton("Cancel", null)
                .create();
        d.setOnDismissListener(new DialogInterface.OnDismissListener() {
            @Override public void onDismiss(DialogInterface dialog) {
                if (!saved[0] && no != null) no.run();
            }
        });
        d.show();
    }

    /** A text file other apps can be given. Replaces the one made last time, so they don't pile up. */
    Uri textFile(String name, String text) {
        ContentResolver cr = app.getContentResolver();
        android.content.SharedPreferences p = app.getPreferences(0);
        String old = p.getString("textFile", "");
        try { if (!old.isEmpty()) cr.delete(Uri.parse(old), null, null); } catch (RuntimeException ignored) { }
        try {
            ContentValues v = new ContentValues();
            v.put("_display_name", name);
            v.put("mime_type", "text/plain");
            v.put("relative_path", "Download/Perchance Pocket");
            Uri item = cr.insert(Uri.parse("content://media/external/downloads"), v);
            if (item == null) return null;
            OutputStream out = cr.openOutputStream(item);
            try { out.write(text.getBytes("UTF-8")); } finally { out.close(); }
            p.edit().putString("textFile", item.toString()).apply();
            return item;
        } catch (java.io.IOException | RuntimeException e) {
            return null;
        }
    }

    private void storeInBackground(final Pending p) {
        new Thread(new Runnable() {
            @Override public void run() { store(p); }
        }, "save").start();
    }

    private void store(Pending p) {
        boolean image = p.mime.equals("image/jpeg") || p.mime.equals("image/png")
                || p.mime.equals("image/webp") || p.mime.equals("image/gif");
        String folder = (image ? "Pictures" : "Download") + "/Perchance Pocket";
        ContentResolver cr = app.getContentResolver();
        Uri item = null;
        try {
            ContentValues v = new ContentValues();
            v.put("_display_name", p.name);
            v.put("mime_type", p.mime);
            v.put("relative_path", folder);
            v.put("is_pending", 1);
            item = cr.insert(Uri.parse(image
                    ? "content://media/external/images/media"
                    : "content://media/external/downloads"), v);
            if (item == null) throw new IOException("Android refused the file");
            InputStream in = new FileInputStream(p.file);
            try {
                OutputStream out = cr.openOutputStream(item);
                if (out == null) throw new IOException("Android refused the file");
                try {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                } finally {
                    out.close();
                }
            } finally {
                in.close();
            }
            ContentValues done = new ContentValues();
            done.put("is_pending", 0);
            cr.update(item, done, null, null);
            app.toast("Saved to " + folder);
        } catch (Exception e) {
            if (item != null) cr.delete(item, null, null);
            app.toast("Couldn't save the file: " + e.getMessage());
        } finally {
            discard(p);
        }
    }

    private static void discard(Pending p) {
        try { if (p.out != null) p.out.close(); } catch (IOException ignored) { }
        p.file.delete();
    }

    private static String cleanMime(String m) {
        if (m == null) return "application/octet-stream";
        int cut = m.indexOf(';');
        String mime = (cut >= 0 ? m.substring(0, cut) : m).trim().toLowerCase(Locale.ROOT);
        return mime.matches("[a-z0-9.+-]+/[a-z0-9.+-]+") ? mime : "application/octet-stream";
    }

    static String cleanName(String raw, String mime) {
        String name = raw == null ? "" : raw.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        while (name.startsWith(".")) name = name.substring(1);
        if (name.length() > 100) name = name.substring(name.length() - 100);
        if (name.isEmpty()) name = "perchance-" + System.currentTimeMillis();
        if (!name.matches(".*\\.[A-Za-z0-9]{1,8}")) {
            String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
            if (ext != null) name = name + "." + ext;
        }
        return name;
    }
}
