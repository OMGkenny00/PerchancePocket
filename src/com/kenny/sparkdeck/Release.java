package com.kenny.sparkdeck;

/** Small helpers for release names and notes. No Android in here, so they are easy to test. */
final class Release {
    private Release() {}

    /** Whether version a is newer than b. "v1.10" is newer than "1.9". */
    static boolean newer(String a, String b) {
        String[] x = parts(a), y = parts(b);
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            long p = i < x.length ? number(x[i]) : 0, q = i < y.length ? number(y[i]) : 0;
            if (p != q) return p > q;
        }
        return false;
    }

    /** "v1.10" becomes "1.10". */
    static String tidy(String tag) {
        return tag == null ? "" : tag.trim().replaceFirst("^[^0-9]*", "").replaceFirst("[^0-9.].*$", "");
    }

    /** Release notes without their markdown signs, at most a few lines. */
    static String notes(String body) {
        StringBuilder out = new StringBuilder();
        int lines = 0;
        for (String line : (body == null ? "" : body).split("\\r?\\n")) {
            line = line.replaceAll("!?\\[([^\\]]*)\\]\\([^)]*\\)", "$1").replaceAll("^\\s*(#+|[-*+]|\\d+\\.)\\s+", "")
                    .replaceAll("[*_`]{1,3}", "").trim();
            if (line.isEmpty()) continue;
            if (++lines > 6) break;
            if (out.length() > 0) out.append('\n');
            out.append(line.length() > 140 ? line.substring(0, 140) + "\u2026" : line);
        }
        return out.toString();
    }

    private static String[] parts(String v) { return tidy(v).split("\\."); }

    private static long number(String s) {
        try {
            return Long.parseLong(s);
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
