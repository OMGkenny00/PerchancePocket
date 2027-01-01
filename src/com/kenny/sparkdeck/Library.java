package com.kenny.sparkdeck;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Favourites and recent pages, kept on the phone. */
final class Library {
    static final String FAVOURITES = "favourites";
    static final String RECENTS = "recents";
    private static final int MAX_RECENTS = 12;
    private final SharedPreferences prefs;

    Library(Context c) {
        prefs = c.getSharedPreferences("library", Context.MODE_PRIVATE);
    }

    JSONArray list(String key) {
        try {
            return new JSONArray(prefs.getString(key, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    boolean has(String key, String url) {
        String k = saved(url);
        JSONArray a = list(key);
        for (int i = 0; i < a.length(); i++) {
            if (k.equals(saved(a.optJSONObject(i).optString("url")))) return true;
        }
        return false;
    }

    void remove(String key, String url) {
        save(key, without(list(key), url, false));
    }

    void addFirst(String key, String url, String title) {
        JSONArray rest = without(list(key), url, key.equals(RECENTS));
        JSONArray out = new JSONArray();
        JSONObject first = entry(url, title);
        if (key.equals(FAVOURITES)) {
            try {
                first.put("added", System.currentTimeMillis());
            } catch (JSONException ignored) { }
        }
        out.put(first);
        int max = key.equals(RECENTS) ? MAX_RECENTS : 200;
        for (int i = 0; i < rest.length() && out.length() < max; i++) out.put(rest.optJSONObject(i));
        save(key, out);
    }

    /** Saves favourites after they were sorted, renamed or grouped on the Favourites screen. */
    void setFavourites(String json) {
        try {
            JSONArray in = new JSONArray(json), out = new JSONArray();
            for (int i = 0; i < in.length() && out.length() < 200; i++) {
                JSONObject o = in.optJSONObject(i);
                if (o != null && isPerchance(o.optString("url"))) out.put(o);
            }
            save(FAVOURITES, out);
        } catch (JSONException ignored) { }
    }

    /** Counts a visit, for "Last opened" and "Most opened". */
    void opened(String url) {
        JSONArray a = list(FAVOURITES);
        String k = saved(url);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null || !k.equals(saved(o.optString("url")))) continue;
            try {
                o.put("opened", System.currentTimeMillis()).put("uses", o.optInt("uses") + 1);
            } catch (JSONException ignored) { }
            save(FAVOURITES, a);
            return;
        }
    }

    void clear(String key) {
        prefs.edit().remove(key).apply();
    }

    static JSONObject entry(String url, String title) {
        JSONObject o = new JSONObject();
        try {
            o.put("url", url);
            o.put("title", title);
        } catch (JSONException ignored) { }
        return o;
    }

    /** Same page, whatever comes after # or a trailing slash. */
    static String key(String url) {
        String u = url == null ? "" : url;
        int hash = u.indexOf('#');
        if (hash >= 0) u = u.substring(0, hash);
        return u.endsWith("/") ? u.substring(0, u.length() - 1) : u;
    }

    /** Like key, but forum threads (forum#/...) each count as a page of their own. */
    private static String saved(String url) {
        int thread = url == null ? -1 : url.indexOf("#/");
        return thread >= 0 && url.length() > thread + 2 ? url : key(url);
    }

    static boolean isPerchance(String url) {
        if (url == null) return false;
        Uri u = Uri.parse(url);
        String h = u.getHost();
        return "https".equals(u.getScheme()) && h != null
                && (h.equals("perchance.org") || h.endsWith(".perchance.org"));
    }

    /** "AI Image Generator (free, no sign-up)" becomes "AI Image Generator". */
    static String tidyTitle(String title, String url) {
        String t = title == null ? "" : title;
        t = t.replaceAll("\\s+[\\u2015\\u2014|-]\\s+Perchance( Generator)?$", "").replaceAll("\\s*\\(.*$", "")
                .replaceAll("^[\\p{So}\\p{Sk}\\uFE0F\\u200D\\s]+(?=\\S)", "").trim(); // no symbol in front
        if (t.isEmpty() || t.startsWith("http") || t.startsWith("perchance.org")) {
            String slug = Uri.parse(url == null ? "" : url).getLastPathSegment();
            t = slug == null ? "Perchance" : slug.replace('-', ' ');
        }
        return t;
    }

    /** wholePage: forum threads count as the one forum page, so they don't fill the recent list. */
    private static JSONArray without(JSONArray a, String url, boolean wholePage) {
        String k = wholePage ? key(url) : saved(url);
        JSONArray out = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && !k.equals(wholePage ? key(o.optString("url")) : saved(o.optString("url")))) out.put(o);
        }
        return out;
    }

    private void save(String key, JSONArray a) {
        prefs.edit().putString(key, a.toString()).apply();
    }
}
