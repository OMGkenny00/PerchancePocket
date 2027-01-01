package com.kenny.sparkdeck;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.widget.TextView;

/**
 * The buddy over other apps, while something is being built. Needs the "Display over other apps"
 * permission. He and his bubble are two small windows, so everything around them can still be used.
 * Tap: what's happening. Tap the bubble: back to the app. Drag: move. Hold: hide until the next build.
 */
final class BuddyOutside extends View {
    interface Host {
        /** What to say, such as "Editing index.html, 1:24". Asked again every second while it shows. */
        String words();
        void open();
        void hide();
    }

    /** TYPE_APPLICATION_OVERLAY, which the Android 6 tools don't know. */
    private static final int OVER_APPS = 2038;
    private static final int SIZE = 62;
    private static final int FLAGS = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN;

    private final WindowManager windows;
    private final SharedPreferences prefs;
    private final Host host;
    private final BuddyArt art;
    private final TextView bubble;
    private final float dp;
    private final WindowManager.LayoutParams me, its;
    private int mood = -1;
    private long since, until;
    private boolean here, talking, dragging, held;
    private float downX, downY;
    private int startX, startY;

    BuddyOutside(Context c, SharedPreferences prefs, int back, int body, int line, int track, int tint, Host host) {
        super(c);
        this.prefs = prefs;
        this.host = host;
        windows = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        dp = c.getResources().getDisplayMetrics().density;
        art = new BuddyArt(back, body, line, track, tint, 0xFF5F62F1);
        me = new WindowManager.LayoutParams(Math.round(SIZE * dp), Math.round(SIZE * dp), OVER_APPS, FLAGS, PixelFormat.TRANSLUCENT);
        its = new WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, OVER_APPS, FLAGS, PixelFormat.TRANSLUCENT);
        me.gravity = its.gravity = Gravity.TOP | Gravity.LEFT;
        bubble = new TextView(c);
        bubble.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 14);
        bubble.setTextColor(line);
        bubble.setMaxLines(2);
        bubble.setEllipsize(TextUtils.TruncateAt.END);
        bubble.setMaxWidth(Math.round(230 * dp));
        bubble.setPadding(Math.round(14 * dp), Math.round(9 * dp), Math.round(14 * dp), Math.round(9 * dp));
        GradientDrawable box = new GradientDrawable();
        box.setColor(body);
        box.setCornerRadius(14 * dp);
        box.setStroke(Math.max(1, Math.round(dp)), track);
        bubble.setBackground(box);
        bubble.setOnClickListener(new OnClickListener() {
            @Override public void onClick(View v) { back(); }
        });
    }

    boolean isHere() { return here; }

    /** Shows him, or changes what he's doing. Speaks up by himself when something has finished. */
    void show(int m) {
        boolean changed = m != mood;
        if (changed || !here) since = SystemClock.uptimeMillis();
        mood = m;
        setContentDescription(m == BuddyArt.WORKING ? "Perchance Pocket is building. Tap for progress." : m == BuddyArt.DONE ? "Your page is ready" : "Perchance Pocket");
        if (!here) {
            settle(prefs.getFloat("outAcross", 1f), prefs.getFloat("outDown", 0.3f));
            try {
                windows.addView(this, me);
                here = true;
            } catch (RuntimeException e) { // the permission was taken away
                Log.w("Sparkdeck", "Can't show the buddy over other apps", e);
                return;
            }
        }
        if (changed && (m == BuddyArt.DONE || m == BuddyArt.STOPPED)) talk(12);
        else if (talking) refresh();
        invalidate();
    }

    void leave() {
        hush();
        if (!here) return;
        here = false;
        mood = -1;
        try { windows.removeViewImmediate(this); } catch (RuntimeException ignored) { }
    }

    private void back() {
        hush();
        host.open();
    }

    // ---------------------------------------------------------------- the bubble

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (!talking) return;
            if (SystemClock.uptimeMillis() > until) {
                hush();
                return;
            }
            refresh();
            postDelayed(this, 1000);
        }
    };

    private void talk(int seconds) {
        if (!here) return;
        until = SystemClock.uptimeMillis() + seconds * 1000L;
        removeCallbacks(tick);
        talking = true;
        tick.run();
    }

    private void hush() {
        removeCallbacks(tick);
        talking = false;
        if (bubble.getParent() != null) try { windows.removeViewImmediate(bubble); } catch (RuntimeException ignored) { }
    }

    private void refresh() {
        String words = host.words();
        boolean same = words.contentEquals(bubble.getText());
        if (!same) bubble.setText(words);
        if (same && bubble.getParent() != null && !dragging) return;
        bubble.measure(MeasureSpec.makeMeasureSpec(Math.round(230 * dp), MeasureSpec.AT_MOST), MeasureSpec.UNSPECIFIED);
        int w = bubble.getMeasuredWidth(), h = bubble.getMeasuredHeight();
        boolean onRight = me.x + me.width / 2 > screen().widthPixels / 2;
        its.x = onRight ? Math.max(0, me.x - w - Math.round(2 * dp)) : me.x + me.width + Math.round(2 * dp);
        its.y = Math.max(0, me.y + (me.height - h) / 2);
        try {
            if (bubble.getParent() == null) windows.addView(bubble, its);
            else windows.updateViewLayout(bubble, its);
        } catch (RuntimeException e) {
            talking = false;
        }
    }

    // ---------------------------------------------------------------- where he is

    private DisplayMetrics screen() {
        DisplayMetrics m = new DisplayMetrics();
        windows.getDefaultDisplay().getRealMetrics(m);
        return m;
    }

    /** across and down go from 0 to 1. He keeps clear of the status bar and the very bottom. */
    private void settle(float across, float down) {
        DisplayMetrics m = screen();
        int top = Math.round(40 * dp), low = m.heightPixels - me.height - Math.round(70 * dp);
        me.x = Math.round((m.widthPixels - me.width) * Math.max(0, Math.min(1, across)));
        me.y = top + Math.round(Math.max(0, low - top) * Math.max(0, Math.min(1, down)));
    }

    private void moved() {
        try { windows.updateViewLayout(this, me); } catch (RuntimeException ignored) { }
        if (talking) refresh();
    }

    @Override protected void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if (!here) return;
        settle(prefs.getFloat("outAcross", 1f), prefs.getFloat("outDown", 0.3f));
        moved();
    }

    private final Runnable hold = new Runnable() {
        @Override public void run() {
            held = true;
            performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
            host.hide();
        }
    };

    @Override public boolean onTouchEvent(MotionEvent e) {
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                downX = e.getRawX();
                downY = e.getRawY();
                startX = me.x;
                startY = me.y;
                dragging = held = false;
                postDelayed(hold, 650);
                return true;
            case MotionEvent.ACTION_MOVE:
                float dx = e.getRawX() - downX, dy = e.getRawY() - downY;
                if (held || !dragging && Math.hypot(dx, dy) < ViewConfiguration.get(getContext()).getScaledTouchSlop()) return true;
                dragging = true;
                removeCallbacks(hold);
                me.x = startX + Math.round(dx);
                me.y = startY + Math.round(dy);
                moved();
                return true;
            case MotionEvent.ACTION_UP:
                removeCallbacks(hold);
                if (held) return true;
                if (!dragging) {
                    performClick();
                    return true;
                }
                // He goes to the nearest side, where he's least in the way.
                DisplayMetrics m = screen();
                float top = 40 * dp, room = Math.max(1, m.heightPixels - me.height - 70 * dp - top);
                float across = me.x + me.width / 2f > m.widthPixels / 2f ? 1 : 0, down = Math.max(0, Math.min(1, (me.y - top) / room));
                prefs.edit().putFloat("outAcross", across).putFloat("outDown", down).apply();
                settle(across, down);
                moved();
                dragging = false;
                return true;
            default:
                removeCallbacks(hold);
                dragging = false;
                return true;
        }
    }

    @Override public boolean performClick() {
        super.performClick();
        if (talking || mood == BuddyArt.DONE || mood == BuddyArt.STOPPED) back();
        else talk(7);
        return true;
    }

    @Override protected void onDraw(Canvas c) {
        float t = (SystemClock.uptimeMillis() - since) / 1000f;
        c.translate(getWidth() / 2f, getHeight() / 2f);
        c.scale(dp, dp);
        art.draw(c, Math.max(0, mood), t);
        // Fewer pictures a second than in the app, to go easy on the battery.
        postInvalidateDelayed(mood == BuddyArt.WORKING || t < 2.5f ? 33 : 120);
    }
}
