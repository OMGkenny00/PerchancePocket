package com.kenny.sparkdeck;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

/**
 * Keeps the app running while Perchance's AI helper is building and you're in another app or the
 * screen is off. Runs only for as long as the helper works, and shows a notification meanwhile.
 */
public final class WorkService extends Service {
    private static final String WORKING = "working", FINISHED = "finished", UPDATED = "updated";
    private static final int WORK_NOTE = 1, DONE_NOTE = 2;
    /** A build that takes longer than this is probably stuck, so stop holding the phone awake. */
    private static final long LONGEST = 45 * 60 * 1000L;
    private PowerManager.WakeLock awake;
    private android.net.wifi.WifiManager.WifiLock wifi;

    /** What happened around a build, for the problem report. Kept on the phone, newest last. */
    static void trail(Context c, String what) {
        android.content.SharedPreferences p = c.getSharedPreferences("trail", MODE_PRIVATE);
        String[] old = p.getString("lines", "").split("\n");
        StringBuilder b = new StringBuilder();
        for (int i = Math.max(0, old.length - 17); i < old.length; i++) if (!old[i].isEmpty()) b.append(old[i]).append('\n');
        b.append(new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US).format(new java.util.Date())).append(' ').append(what);
        p.edit().putString("lines", b.toString()).apply();
    }

    static String trail(Context c) { return c.getSharedPreferences("trail", MODE_PRIVATE).getString("lines", ""); }

    /** Must be called while the app is in front, which it is when a build begins. */
    static void begin(Context c, String page) {
        try {
            notes(c).cancel(DONE_NOTE);
            Intent i = new Intent(c, WorkService.class).putExtra("page", page);
            Context.class.getMethod("startForegroundService", Intent.class).invoke(c, i);
        } catch (Exception e) {
            Log.w("Sparkdeck", "Can't keep building in the background", e);
            trail(c, "background service not started: " + (e.getCause() == null ? e : e.getCause()));
        }
    }

    static void end(Context c) { c.stopService(new Intent(c, WorkService.class)); }

    /** Your own agent works on a page from another app, so the page has to keep running. */
    static void serve(Context c, String page) {
        try {
            Intent i = new Intent(c, WorkService.class).putExtra("page", page).putExtra("agent", true);
            Context.class.getMethod("startForegroundService", Intent.class).invoke(c, i);
        } catch (Exception e) {
            Log.w("Sparkdeck", "Can't keep the page running in the background", e);
            trail(c, "agent service not started: " + (e.getCause() == null ? e : e.getCause()));
        }
    }

    private static WorkService running;

    /** Your agent is still at work, so the phone stays awake for another while. */
    static void renew() {
        WorkService s = running;
        if (s != null && s.awake != null) s.awake.acquire(LONGEST);
    }

    /** Says it's finished, for when you're in another app. */
    static void finished(Context c, String page, boolean stopped) {
        try {
            notes(c).notify(DONE_NOTE, note(c, FINISHED, stopped ? "The AI helper stopped" : "Your page is ready",
                    page.isEmpty() ? "Tap to see it" : page, false));
        } catch (Exception e) {
            Log.w("Sparkdeck", "No notification", e);
        }
    }

    /** After an update, which closes the app. */
    static void updated(Context c, String version) {
        try {
            notes(c).notify(Updater.INSTALLED_NOTE, note(c, UPDATED, "Updated to version " + version, "Tap to open Perchance Pocket", false));
        } catch (Exception e) {
            Log.w("Sparkdeck", "No notification", e);
        }
    }

    static void clear(Context c) {
        notes(c).cancel(DONE_NOTE);
        notes(c).cancel(Updater.INSTALLED_NOTE);
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        String page = i == null ? "" : i.getStringExtra("page");
        try {
            startForeground(WORK_NOTE, note(this, WORKING, i != null && i.getBooleanExtra("agent", false) ? "Your page is open to your agent" : "The AI helper is building", page == null ? "" : page, true));
        } catch (RuntimeException e) { // Android said no: the build goes on, but only while the app is open
            Log.w("Sparkdeck", "Can't keep building in the background", e);
            trail(this, "background service refused: " + e);
            stopSelf();
            return START_NOT_STICKY;
        }
        trail(this, "background service running");
        if (awake == null) {
            awake = ((PowerManager) getSystemService(POWER_SERVICE))
                    .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PerchancePocket:build");
            awake.setReferenceCounted(false);
        }
        awake.acquire(LONGEST);
        running = this;
        try { // keeps the Wi-Fi from dozing off with the screen
            if (wifi == null) {
                wifi = ((android.net.wifi.WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE))
                        .createWifiLock(android.net.wifi.WifiManager.WIFI_MODE_FULL_HIGH_PERF, "PerchancePocket:build");
                wifi.setReferenceCounted(false);
            }
            wifi.acquire();
        } catch (RuntimeException ignored) { }
        return START_NOT_STICKY;
    }

    /** Android 15 ends work like this after six hours in a day. */
    public void onTimeout(int id, int type) {
        trail(this, "Android's daily limit reached");
        stopSelf();
    }

    /** Swiping the app away ends the build with it. */
    @Override public void onTaskRemoved(Intent i) { stopSelf(); }

    @Override public void onDestroy() {
        if (running == this) running = null;
        if (awake != null && awake.isHeld()) awake.release();
        if (wifi != null && wifi.isHeld()) wifi.release();
        trail(this, "background service ended");
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }

    private static NotificationManager notes(Context c) {
        return (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
    }

    private static Notification note(Context c, String kind, String title, String text, boolean going) throws RuntimeException {
        try {
            NotificationChannel ch = new NotificationChannel(kind, going ? "While the AI helper is building" : kind.equals(UPDATED) ? "After an update" : "When the AI helper is done", going ? 2 : 4);
            ch.setShowBadge(!going);
            NotificationManager.class.getMethod("createNotificationChannel", NotificationChannel.class).invoke(notes(c), ch);
            Intent open = new Intent(c, MainActivity.class).putExtra("helper", !kind.equals(UPDATED))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            Notification.Builder b = Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, kind);
            b.setSmallIcon(R.drawable.ic_note).setContentTitle(title).setContentText(text).setColor(0xFF5F62F1)
                    .setOngoing(going).setAutoCancel(!going).setOnlyAlertOnce(going)
                    .setContentIntent(PendingIntent.getActivity(c, going ? 1 : kind.equals(UPDATED) ? 3 : 2, open,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            if (going) b.setProgress(0, 0, true);
            return b.build();
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
