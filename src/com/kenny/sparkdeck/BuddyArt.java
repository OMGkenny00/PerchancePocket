package com.kenny.sparkdeck;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;

/**
 * Draws the buddy: a small card-shaped robot that sits in a ring. Only drawing is in here, in units
 * of one dp around his middle, so his look can be changed without touching the rest.
 */
final class BuddyArt {
    static final int IDLE = 0, WORKING = 1, DONE = 2, STOPPED = 3;
    /** The ring's edge. */
    static final float R = 22f;

    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private final Path path = new Path();
    private final int back, body, line, track, eye, accent;

    BuddyArt(int back, int body, int line, int track, int eye, int accent) {
        this.back = back;
        this.body = body;
        this.line = line;
        this.track = track;
        this.eye = eye;
        this.accent = accent;
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
    }

    /** t: seconds since he started what he's doing now. */
    void draw(Canvas c, int mood, float t) {
        float pop = mood == DONE ? 1 + 0.12f * bump(t, 0.35f, 0.45f) : 1;
        c.save();
        c.scale(pop, pop);
        fill(back);
        c.drawCircle(0, 0, R, p);
        stroke(track, 1.6f);
        c.drawCircle(0, 0, R, p);
        ring(c, mood, t);
        c.restore();
        if (mood == DONE) sparks(c, t);

        // He bobs while working, and hops twice when it's done.
        float y = mood == WORKING ? 0.8f * sin(t * 3.2f) : mood == DONE ? -6 * hop(t) : 0.4f * sin(t * 1.6f);
        float lean = mood == WORKING ? 3f * sin(t * 1.6f) : mood == DONE ? 7f * sin(t * 13) * Math.max(0, 1 - t / 1.3f) : 0;
        c.save();
        c.translate(0, y + 1.5f);
        c.rotate(lean);
        head(c, mood, t);
        c.restore();
    }

    private void ring(Canvas c, int mood, float t) {
        box.set(-R, -R, R, R);
        if (mood == WORKING) {
            // A piece of the ring runs round, growing and shrinking, with a small dot ahead of it.
            float sweep = 70 + 45 * sin(t * 2.4f), at = t * 250 % 360;
            stroke(accent, 2.6f);
            c.drawArc(box, at - sweep, sweep, false, p);
            double a = Math.toRadians(at + 16);
            fill(eye);
            c.drawCircle(R * (float) Math.cos(a), R * (float) Math.sin(a), 1.7f, p);
        } else if (mood == DONE) {
            stroke(accent, 2.6f);
            c.drawArc(box, -90, 360 * ease(t / 0.4f), false, p);
        }
    }

    private void head(Canvas c, int mood, float t) {
        // antenna, with a light that pulses while he works
        stroke(line, 1.5f);
        c.drawLine(0, -10, 0, -13.2f, p);
        float glow = mood == WORKING ? 0.5f + 0.5f * sin(t * 6) : mood == DONE ? 1 : 0.35f;
        fill(accent);
        c.drawCircle(0, -14.6f, 1.6f + 0.6f * glow, p);
        // ears
        stroke(line, 1.5f);
        c.drawLine(-13.8f, -1.5f, -13.8f, 2.5f, p);
        c.drawLine(13.8f, -1.5f, 13.8f, 2.5f, p);
        // face
        box.set(-11.5f, -9.5f, 11.5f, 9.5f);
        fill(body);
        c.drawRoundRect(box, 6.5f, 6.5f, p);
        stroke(line, 1.6f);
        c.drawRoundRect(box, 6.5f, 6.5f, p);

        if (mood == DONE) {
            stroke(eye, 2f);
            for (int s = -1; s <= 1; s += 2) {
                path.reset();
                path.moveTo(s * 4.6f - 2.3f, 0.3f);
                path.quadTo(s * 4.6f, -4.4f, s * 4.6f + 2.3f, 0.3f);
                c.drawPath(path, p);
            }
            path.reset();
            path.moveTo(-2.6f, 3.4f);
            path.quadTo(0, 6.4f, 2.6f, 3.4f);
            c.drawPath(path, p);
        } else if (mood == STOPPED) {
            stroke(eye, 2f);
            c.drawLine(-6.6f, -0.5f, -2.9f, -0.5f, p);
            c.drawLine(2.9f, -0.5f, 6.6f, -0.5f, p);
        } else {
            // Working, his eyes read along a line and jump back. Otherwise they look ahead. He blinks.
            float look = mood == WORKING ? -2f + 4f * ease((t * 0.9f % 1) / 0.8f) : 0;
            float blink = t % 3.4f, open = blink > 3.24f ? Math.abs(blink - 3.32f) / 0.08f : 1;
            float h = Math.max(0.5f, 3f * open), down = mood == WORKING ? 0.6f : -0.3f;
            fill(eye);
            for (int s = -1; s <= 1; s += 2) {
                box.set(s * 4.4f + look - 1.6f, down - h, s * 4.4f + look + 1.6f, down + h);
                c.drawRoundRect(box, 1.6f, Math.min(1.6f, h), p);
            }
        }
    }

    private void sparks(Canvas c, float t) {
        float k = (t - 0.3f) / 0.75f;
        if (k <= 0 || k >= 1) return;
        float far = ease(k);
        for (int i = 0; i < 8; i++) {
            double a = Math.PI * 2 * i / 8 + 0.39;
            float r = R + 2 + 9 * far, x = r * (float) Math.cos(a), y = r * (float) Math.sin(a);
            fill(i % 2 == 0 ? eye : accent);
            p.setAlpha(Math.round(255 * (1 - k)));
            c.drawCircle(x, y, 1.9f * (1 - 0.5f * k), p);
        }
        p.setAlpha(255);
    }

    private void fill(int color) {
        p.setStyle(Paint.Style.FILL);
        p.setColor(color);
    }

    private void stroke(int color, float width) {
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(width);
        p.setColor(color);
    }

    private static float sin(float x) { return (float) Math.sin(x); }

    static float ease(float k) {
        k = Math.max(0, Math.min(1, k));
        return 1 - (1 - k) * (1 - k) * (1 - k);
    }

    private static float bump(float t, float start, float length) {
        float k = (t - start) / length;
        return k <= 0 || k >= 1 ? 0 : sin((float) Math.PI * k);
    }

    private static float hop(float t) { return bump(t, 0.25f, 0.42f) + 0.5f * bump(t, 0.67f, 0.32f); }
}
