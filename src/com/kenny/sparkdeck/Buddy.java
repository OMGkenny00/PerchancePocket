package com.kenny.sparkdeck;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.widget.FrameLayout;

/**
 * The buddy at the top of the screen. He shows what the AI helper is doing, with a small speech
 * bubble under him. Tap him to go to the helper. Drag him anywhere.
 */
final class Buddy extends View {
    /** Room for the bubble, in dp. He sits in the middle of the top. */
    private static final int WIDE = 230, TALL = 104, MIDDLE = 34;

    private final SharedPreferences prefs;
    private final BuddyArt art;
    private final float dp;
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG), fill = new Paint(Paint.ANTI_ALIAS_FLAG), edge = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF bubble = new RectF();
    private final Path tail = new Path();
    private int mood = -1;
    private long since;
    private String words = "";
    private long wordsAt, wordsUntil;
    /** Where his middle is: 0 to 1 across and down the screen. */
    private float atX, atY;
    private boolean moved;
    private Rect hole;
    private float downX, downY, startX, startY;
    private boolean dragging, leaving;

    Buddy(Context c, SharedPreferences prefs, int back, int body, int line, int track, int soft, int tint) {
        super(c);
        this.prefs = prefs;
        dp = c.getResources().getDisplayMetrics().density;
        art = new BuddyArt(back, body, line, track, tint, 0xFF5F62F1);
        atX = prefs.getFloat("buddyAcross", 0.42f);
        atY = prefs.getFloat("buddyDown", 0f);
        moved = prefs.contains("buddyAcross");
        text.setTextSize(13.5f * dp);
        text.setColor(line);
        text.setTextAlign(Paint.Align.CENTER);
        fill.setColor(body);
        edge.setColor(soft);
        edge.setStyle(Paint.Style.STROKE);
        edge.setStrokeWidth(dp);
        setLayoutParams(new FrameLayout.LayoutParams(Math.round(WIDE * dp), Math.round(TALL * dp)));
        setClickable(true);
        setVisibility(GONE);
    }

    boolean is(int m) { return getVisibility() == VISIBLE && !leaving && mood == m; }

    /** Changes what he's doing. words may be null; seconds is how long the bubble stays. */
    void show(int m, String say, float seconds) {
        boolean here = getVisibility() == VISIBLE && !leaving;
        if (!here || mood != m) since = SystemClock.uptimeMillis();
        mood = m;
        if (say != null) say(say, seconds);
        else if (!here) wordsUntil = 0;
        setContentDescription(m == BuddyArt.WORKING ? "The AI helper is building" : m == BuddyArt.DONE ? "The AI helper is done" : "AI helper buddy");
        leaving = false;
        bringToFront();
        if (!here) {
            animate().cancel();
            setVisibility(VISIBLE);
            setAlpha(0);
            place();
            animate().alpha(1).setDuration(220).start();
        }
        invalidate();
    }

    void say(String say, float seconds) {
        words = say;
        wordsAt = SystemClock.uptimeMillis();
        wordsUntil = wordsAt + (long) (seconds * 1000);
        invalidate();
    }

    void leave() {
        if (getVisibility() != VISIBLE || leaving) return;
        leaving = true;
        animate().alpha(0).setDuration(220).withEndAction(new Runnable() {
            @Override public void run() {
                if (leaving) setVisibility(GONE);
                leaving = false;
            }
        }).start();
    }

    /** The front camera, so he can sit beside it. Null if there's none at the top. */
    void camera(Rect hole) {
        this.hole = hole;
        post(new Runnable() {
            @Override public void run() { place(); }
        });
    }

    /** The highest his middle may be. Beside the camera there's empty space, so he can use that. */
    private float highest(ViewGroup p) {
        float r = (BuddyArt.R + 4) * dp;
        return p.getPaddingTop() >= 24 * dp ? r : p.getPaddingTop() + r;
    }

    void place() {
        ViewGroup p = (ViewGroup) getParent();
        if (p == null || p.getWidth() == 0) return;
        float r = (BuddyArt.R + 4) * dp;
        float w = p.getWidth() - p.getPaddingLeft() - p.getPaddingRight(), top = highest(p);
        float x = p.getPaddingLeft() + r + (w - 2 * r) * atX;
        // Until you move him, he keeps clear of the camera.
        if (!moved && hole != null && p.getPaddingTop() >= 24 * dp) {
            x = hole.left > p.getWidth() * 0.3f ? hole.left - r - 6 * dp : hole.right + r + 6 * dp;
        }
        setX(x - WIDE * dp / 2);
        setY(top + (p.getHeight() - p.getPaddingBottom() - r - top) * atY - MIDDLE * dp);
    }

    @Override protected void onDraw(Canvas c) {
        long now = SystemClock.uptimeMillis();
        c.save();
        c.translate(getWidth() / 2f, MIDDLE * dp);
        c.scale(dp, dp);
        art.draw(c, mood, (now - since) / 1000f);
        c.restore();
        if (now < wordsUntil) drawWords(c, now);
        // Standing still needs few frames; the rest is smooth.
        if (mood == BuddyArt.IDLE || (mood != BuddyArt.WORKING && now - since > 2500 && now > wordsUntil)) postInvalidateDelayed(60);
        else postInvalidateOnAnimation();
    }

    private void drawWords(Canvas c, long now) {
        float in = BuddyArt.ease((now - wordsAt) / 260f) * BuddyArt.ease((wordsUntil - now) / 200f);
        float w = Math.min(text.measureText(words) + 26 * dp, WIDE * dp), h = 32 * dp, top = (MIDDLE + BuddyArt.R + 10) * dp, mid = getWidth() / 2f;
        // Near an edge the bubble slides sideways to stay on the screen, and its point stays under him.
        ViewGroup p = (ViewGroup) getParent();
        float left = Math.max(mid - w / 2, 6 * dp - getX());
        left = Math.min(left, p.getWidth() - 6 * dp - w - getX());
        bubble.set(left, top, left + w, top + h);
        c.save();
        c.scale(0.7f + 0.3f * in, 0.7f + 0.3f * in, mid, top - 6 * dp);
        int a = Math.round(255 * in);
        fill.setAlpha(a);
        edge.setAlpha(a);
        text.setAlpha(a);
        c.drawRoundRect(bubble, 12 * dp, 12 * dp, fill);
        c.drawRoundRect(bubble, 12 * dp, 12 * dp, edge);
        tail.reset();
        tail.moveTo(mid - 6 * dp, top + 1.2f * dp);
        tail.lineTo(mid, top - 6 * dp);
        tail.lineTo(mid + 6 * dp, top + 1.2f * dp);
        c.drawPath(tail, fill);
        c.drawLine(mid - 6 * dp, top, mid, top - 6 * dp, edge);
        c.drawLine(mid, top - 6 * dp, mid + 6 * dp, top, edge);
        c.drawText(words, bubble.centerX(), top + h / 2 + 4.8f * dp, text);
        c.restore();
    }

    @Override public boolean onTouchEvent(MotionEvent e) {
        ViewGroup p = (ViewGroup) getParent();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                // Only he and his bubble can be touched. The empty space round them belongs to the page.
                boolean him = Math.hypot(e.getX() - getWidth() / 2f, e.getY() - MIDDLE * dp) < (BuddyArt.R + 5) * dp;
                boolean said = SystemClock.uptimeMillis() < wordsUntil && bubble.contains(e.getX(), e.getY());
                if (leaving || !(him || said)) return false;
                downX = e.getRawX();
                downY = e.getRawY();
                startX = getX();
                startY = getY();
                dragging = false;
                return true;
            case MotionEvent.ACTION_MOVE:
                float dx = e.getRawX() - downX, dy = e.getRawY() - downY;
                if (!dragging && Math.hypot(dx, dy) < ViewConfiguration.get(getContext()).getScaledTouchSlop()) return true;
                dragging = moved = true;
                float r = (BuddyArt.R + 4) * dp;
                float w = p.getWidth() - p.getPaddingLeft() - p.getPaddingRight() - 2 * r, top = highest(p);
                atX = clamp((startX + dx + WIDE * dp / 2 - p.getPaddingLeft() - r) / Math.max(1, w));
                atY = clamp((startY + dy + MIDDLE * dp - top) / Math.max(1, p.getHeight() - p.getPaddingBottom() - r - top));
                place();
                return true;
            case MotionEvent.ACTION_UP:
                if (dragging) prefs.edit().putFloat("buddyAcross", atX).putFloat("buddyDown", atY).apply();
                else performClick();
                return true;
            default:
                return true;
        }
    }

    private static float clamp(float v) { return Math.max(0, Math.min(1, v)); }
}
