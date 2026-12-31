package com.kenny.sparkdeck;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import java.util.Collections;

/**
 * The menu button that floats over Perchance pages. Drag it anywhere up or down either side.
 * After a few seconds it slides half off the edge and fades, so it stays out of the way.
 * Locked, it can't be dragged and doesn't slide away. Holding it down locks and unlocks it.
 */
final class FloatingButton extends View {
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint dots = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final SharedPreferences prefs;
    private final float dp;
    private final int size;
    private boolean onRight;
    /** 0 is the top of the screen, 1 the bottom. */
    private float height;
    private float downX, downY, startX, startY;
    private boolean dragging, locked, held;
    private final Runnable hold = new Runnable() {
        @Override public void run() {
            if (dragging) return;
            held = true;
            performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
            setLocked(!locked);
        }
    };
    private final Runnable tuck = new Runnable() {
        @Override public void run() { settle(true); }
    };

    FloatingButton(Context c, SharedPreferences prefs) {
        super(c);
        this.prefs = prefs;
        dp = c.getResources().getDisplayMetrics().density;
        size = Math.round(52 * dp);
        onRight = prefs.getBoolean("buttonRight", true);
        height = prefs.getFloat("buttonHeight", 0.6f);
        locked = prefs.getBoolean("buttonLocked", false);
        boolean light = prefs.getBoolean("light", false);
        fill.setColor(light ? 0xF2FFFFFF : 0xE619181D);
        ring.setColor(0xFF6568C9);
        ring.setStyle(Paint.Style.STROKE);
        ring.setStrokeWidth(1.2f * dp);
        dots.setColor(light ? 0xFF17161C : 0xFFEDEDEF);
        setContentDescription("Menu");
        setClickable(true);
        setFocusable(true);
        setLayoutParams(new FrameLayout.LayoutParams(size, size));
    }

    @Override protected void onDraw(Canvas c) {
        float m = size / 2f, r = 21 * dp;
        c.drawCircle(m, m, r, fill);
        c.drawCircle(m, m, r, ring);
        for (int i = -1; i <= 1; i++) c.drawCircle(m, m + i * 6.5f * dp, 1.8f * dp, dots);
    }

    void setLocked(boolean on) {
        locked = on;
        prefs.edit().putBoolean("buttonLocked", on).apply();
        android.widget.Toast.makeText(getContext(), on ? "Menu button locked. Hold it to unlock."
                : "Menu button unlocked. Drag it to move it.", android.widget.Toast.LENGTH_SHORT).show();
        if (getVisibility() == VISIBLE) settle(false);
    }

    /** Puts the button in its saved place, fully visible, then tucks it away after a moment. */
    void show() {
        setVisibility(VISIBLE);
        bringToFront();
        settle(false);
    }

    private void settle(boolean tucked) {
        removeCallbacks(tuck);
        ViewGroup p = (ViewGroup) getParent();
        if (p == null || p.getHeight() == 0) return;
        float room = p.getHeight() - p.getPaddingTop() - p.getPaddingBottom() - size;
        float y = p.getPaddingTop() + Math.max(0, room) * height;
        float hidden = tucked && !locked ? size * 0.5f : 0;
        float x = onRight ? p.getWidth() - p.getPaddingRight() - size + hidden : p.getPaddingLeft() - hidden;
        animate().x(x).y(y).alpha(!tucked ? 1f : locked ? 0.8f : 0.55f).setDuration(180).start();
        if (!tucked) postDelayed(tuck, 2500);
    }

    @Override protected void onLayout(boolean changed, int l, int t, int r, int b) {
        super.onLayout(changed, l, t, r, b);
        // Stops Android's swipe-back from stealing drags that begin on the button (Android 10+).
        try {
            View.class.getMethod("setSystemGestureExclusionRects", java.util.List.class)
                    .invoke(this, Collections.singletonList(new Rect(0, 0, size, size)));
        } catch (Exception ignored) { }
    }

    @Override public boolean onTouchEvent(MotionEvent e) {
        ViewGroup p = (ViewGroup) getParent();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                removeCallbacks(tuck);
                animate().cancel();
                setAlpha(1f);
                downX = e.getRawX();
                downY = e.getRawY();
                startX = getX();
                startY = getY();
                dragging = held = false;
                postDelayed(hold, 600);
                return true;
            case MotionEvent.ACTION_MOVE:
                float dx = e.getRawX() - downX, dy = e.getRawY() - downY;
                if (!dragging && Math.hypot(dx, dy) < ViewConfiguration.get(getContext()).getScaledTouchSlop()) return true;
                removeCallbacks(hold);
                if (locked || held) return true;
                dragging = true;
                setX(Math.max(0, Math.min(p.getWidth() - size, startX + dx)));
                setY(Math.max(p.getPaddingTop(), Math.min(p.getHeight() - p.getPaddingBottom() - size, startY + dy)));
                return true;
            case MotionEvent.ACTION_UP:
                removeCallbacks(hold);
                if (dragging) {
                    onRight = getX() + size / 2f > p.getWidth() / 2f;
                    float room = p.getHeight() - p.getPaddingTop() - p.getPaddingBottom() - size;
                    height = room <= 0 ? 0.6f : Math.max(0, Math.min(1, (getY() - p.getPaddingTop()) / room));
                    prefs.edit().putBoolean("buttonRight", onRight).putFloat("buttonHeight", height).apply();
                } else if (!held) {
                    performClick();
                }
                settle(false);
                return true;
            case MotionEvent.ACTION_CANCEL:
                removeCallbacks(hold);
                settle(false);
                return true;
            default:
                return true;
        }
    }
}
