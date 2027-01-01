package com.kenny.sparkdeck;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Gets new versions from the project's GitHub releases. The repository is named in
 * assets/update-source.txt. Nothing is downloaded until you tap Update. Android itself refuses an
 * update that isn't signed with the same key as the installed app.
 */
final class Updater {
    interface Listener { void changed(); }

    static final int INSTALLED_NOTE = 3;
    private static final long EVERY = 6 * 60 * 60 * 1000L, LATER = 24 * 60 * 60 * 1000L;
    private static final int LARGEST = 60 * 1024 * 1024;
    private static Updater last;

    private final Context app;
    private final SharedPreferences prefs;
    private final String source;
    private final Listener listener;
    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean checking, busy;
    /** What went wrong, in words for the card. */
    private String problem = "";
    private int percent = -1;

    Updater(Context c, String source, Listener listener) {
        app = c.getApplicationContext();
        prefs = app.getSharedPreferences("update", Context.MODE_PRIVATE);
        this.source = source.trim();
        this.listener = listener;
        last = this;
    }

    static String installed(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "";
        }
    }

    static int code(Context c) {
        try {
            return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode;
        } catch (Exception e) {
            return Integer.MAX_VALUE;
        }
    }

    /** What Home shows, or null when there's nothing to say. */
    JSONObject card() {
        String version = prefs.getString("version", "");
        if (!Release.newer(version, installed(app))) return null;
        JSONObject o = new JSONObject();
        try {
            // later: put off, so not on Home for now, but still on the page with all changes.
            o.put("version", version).put("busy", busy).put("percent", percent).put("problem", problem)
                    .put("later", !busy && System.currentTimeMillis() < prefs.getLong("later", 0));
        } catch (org.json.JSONException ignored) { }
        return o;
    }

    /** Every release and its notes, newest first, for the page with all changes. */
    JSONArray log() {
        try {
            return new JSONArray(prefs.getString("log", "[]"));
        } catch (org.json.JSONException e) {
            return new JSONArray();
        }
    }

    void later() {
        problem = "";
        prefs.edit().putLong("later", System.currentTimeMillis() + LATER).apply();
        listener.changed();
    }

    interface Answer { void say(String text); }

    /** Looks for a new version. answer is null for the quiet check when the app opens. */
    void check(Answer answer) { check(answer, true); }

    /** showCard: also show a new version on Home again if it was put off. */
    void check(final Answer answer, final boolean showCard) {
        if (checking || busy || source.isEmpty()) return;
        if (answer == null && System.currentTimeMillis() - prefs.getLong("checked", 0) < EVERY) return;
        checking = true;
        new Thread(new Runnable() {
            @Override public void run() {
                String said;
                try {
                    said = look();
                } catch (Exception e) {
                    Log.w("Sparkdeck", "No update check", e);
                    said = "Couldn't check for updates. Try again when you're online.";
                }
                final String text = said;
                main.post(new Runnable() {
                    @Override public void run() {
                        checking = false;
                        if (answer != null) {
                            if (showCard) prefs.edit().remove("later").apply();
                            answer.say(text);
                        }
                        listener.changed();
                    }
                });
            }
        }).start();
    }

    private String look() throws Exception {
        HttpURLConnection c = open("https://api.github.com/repos/" + source + "/releases?per_page=30");
        c.setRequestProperty("Accept", "application/vnd.github+json");
        int status = c.getResponseCode();
        if (status == 404) {
            prefs.edit().putLong("checked", System.currentTimeMillis()).apply();
            return "There are no releases yet.";
        }
        if (status != 200) throw new IOException("GitHub answered " + status);
        JSONArray all = new JSONArray(new String(read(c.getInputStream(), 2 * 1024 * 1024), "UTF-8"));
        List<JSONObject> releases = new ArrayList<JSONObject>();
        for (int i = 0; i < all.length(); i++) {
            JSONObject r = all.getJSONObject(i);
            if (!r.optBoolean("draft") && !r.optBoolean("prerelease") && !Release.tidy(r.optString("tag_name")).isEmpty()) releases.add(r);
        }
        if (releases.isEmpty()) {
            prefs.edit().putLong("checked", System.currentTimeMillis()).apply();
            return "There are no releases yet.";
        }
        Collections.sort(releases, new Comparator<JSONObject>() {
            @Override public int compare(JSONObject a, JSONObject b) {
                String x = a.optString("tag_name"), y = b.optString("tag_name");
                return Release.newer(x, y) ? -1 : Release.newer(y, x) ? 1 : 0;
            }
        });
        JSONArray log = new JSONArray();
        JSONObject apk = null;
        String version = "";
        for (JSONObject r : releases) {
            String name = Release.tidy(r.optString("tag_name")), text = r.isNull("body") ? "" : r.optString("body");
            log.put(new JSONObject().put("version", name).put("date", r.optString("published_at"))
                    .put("text", text.length() > 8000 ? text.substring(0, 8000) : text));
            if (apk == null) {
                apk = apkOf(r);
                version = name;
            }
        }
        SharedPreferences.Editor e = prefs.edit().putLong("checked", System.currentTimeMillis()).putString("log", log.toString()).remove("notes");
        if (apk == null || !Release.newer(version, installed(app))) {
            e.remove("version").apply();
            return "You have the latest version, " + installed(app) + ".";
        }
        if (!version.equals(prefs.getString("version", ""))) e.remove("later");
        e.putString("version", version).putString("url", apk.getString("browser_download_url")).putString("digest", apk.optString("digest")).apply();
        return "Version " + version + " is ready. You'll find it at the top of Home.";
    }

    private static JSONObject apkOf(JSONObject release) throws org.json.JSONException {
        JSONArray files = release.optJSONArray("assets");
        for (int i = 0; files != null && i < files.length(); i++) {
            JSONObject f = files.getJSONObject(i);
            if (f.optString("name").toLowerCase().endsWith(".apk") && f.optString("browser_download_url").startsWith("https://github.com/")) return f;
        }
        return null;
    }

    /** Downloads the new version and hands it to Android to install. */
    void install() {
        final String url = prefs.getString("url", "");
        if (busy || !url.startsWith("https://github.com/")) return;
        busy = true;
        problem = "";
        percent = 0;
        listener.changed();
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    File f = download(url);
                    inspect(f);
                    hand(f);
                } catch (Exception e) {
                    Log.w("Sparkdeck", "No update", e);
                    fail(e instanceof Refused ? e.getMessage() : "The download didn't finish. Check your connection, then try again.");
                }
            }
        }).start();
    }

    private static final class Refused extends Exception {
        Refused(String why) { super(why); }
    }

    private File download(String url) throws Exception {
        HttpURLConnection c = open(url);
        if (c.getResponseCode() != 200) throw new IOException("GitHub answered " + c.getResponseCode());
        int size = c.getContentLength(), got = 0, n;
        File f = new File(app.getCacheDir(), "update.apk");
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        InputStream in = c.getInputStream();
        try {
            OutputStream out = new FileOutputStream(f);
            try {
                byte[] buf = new byte[16384];
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    sha.update(buf, 0, n);
                    got += n;
                    if (got > LARGEST) throw new Refused("That download is far too big, so it was stopped.");
                    if (size > 0) progress((int) (100L * got / size));
                }
            } finally {
                out.close();
            }
        } finally {
            in.close();
        }
        if (size > 0 && got != size) throw new IOException("cut short");
        String want = prefs.getString("digest", "");
        if (want.startsWith("sha256:")) { // GitHub's own fingerprint of the file
            StringBuilder hex = new StringBuilder();
            for (byte b : sha.digest()) hex.append(String.format("%02x", b));
            if (!want.substring(7).equalsIgnoreCase(hex.toString())) throw new IOException("damaged");
        }
        return f;
    }

    /** Is it this app, and newer? Android checks the signature when it installs. */
    private void inspect(File f) throws Refused {
        PackageInfo p = app.getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
        if (p == null || !app.getPackageName().equals(p.packageName)) throw new Refused("The file in that release isn't this app.");
        if (p.versionCode <= code(app)) throw new Refused("The file in that release isn't newer than what you have.");
    }

    private void hand(File f) throws Exception {
        PackageInstaller installer = app.getPackageManager().getPackageInstaller();
        for (PackageInstaller.SessionInfo old : installer.getMySessions()) installer.abandonSession(old.getSessionId());
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(app.getPackageName());
        params.setSize(f.length());
        try { // you already tapped Update, so where Android allows it, don't ask a second time
            PackageInstaller.SessionParams.class.getMethod("setRequireUserAction", int.class).invoke(params, 2);
        } catch (Exception ignored) { }
        int id = installer.createSession(params);
        PackageInstaller.Session s = installer.openSession(id);
        try {
            OutputStream out = s.openWrite("app.apk", 0, f.length());
            InputStream in = new FileInputStream(f);
            try {
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                s.fsync(out);
            } finally {
                in.close();
                out.close();
            }
            // Android writes its answer into this one, so it must be changeable. It can only reach UpdateReceiver.
            PendingIntent answer = PendingIntent.getBroadcast(app, id, new Intent(app, UpdateReceiver.class).setAction("answer"),
                    PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 31 ? 0x02000000 : 0));
            s.commit(answer.getIntentSender());
        } finally {
            s.close();
        }
    }

    /** Android's answer about the install. */
    static void answered(final int status, final String detail) {
        final Updater u = last;
        if (u == null || status == PackageInstaller.STATUS_SUCCESS) return;
        u.fail(status == PackageInstaller.STATUS_FAILURE_ABORTED ? "The update was cancelled."
                : status == PackageInstaller.STATUS_FAILURE_STORAGE ? "There isn't enough free space for the update."
                : status == PackageInstaller.STATUS_FAILURE_CONFLICT || status == PackageInstaller.STATUS_FAILURE_INVALID
                        ? "Android refused this update, because it isn't signed like the app you have."
                : status == PackageInstaller.STATUS_FAILURE_BLOCKED ? "Your phone blocked the update."
                : "The update didn't install" + (detail == null ? "." : ": " + detail));
    }

    private void fail(final String why) {
        main.post(new Runnable() {
            @Override public void run() {
                busy = false;
                percent = -1;
                problem = why;
                listener.changed();
            }
        });
    }

    private void progress(final int now) {
        if (now == percent || now % 5 != 0) return;
        percent = now;
        main.post(new Runnable() {
            @Override public void run() { listener.changed(); }
        });
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", "PerchancePocket");
        return c;
    }

    private static byte[] read(InputStream in, int most) throws IOException {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > most) throw new IOException("too long");
            }
            return out.toByteArray();
        } finally {
            in.close();
        }
    }
}
