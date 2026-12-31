package com.kenny.sparkdeck;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The phone's text-to-speech, for assets/web-fixes.js. Android's web view has none of its own. */
final class VoiceBridge {
    private final MainActivity app;
    private final String token;
    private final Map<String, JSONArray> events = new HashMap<String, JSONArray>();
    private TextToSpeech tts;
    private volatile boolean ready;

    VoiceBridge(MainActivity app, String token) {
        this.app = app;
        this.token = token;
    }

    private synchronized void start() {
        if (tts != null) return;
        tts = new TextToSpeech(app, new TextToSpeech.OnInitListener() {
            @Override public void onInit(int status) { ready = status == TextToSpeech.SUCCESS; }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { note(id, "start"); }
            @Override public void onDone(String id) { note(id, "end"); }
            @Override public void onError(String id) { note(id, "error"); }
            @Override public void onStop(String id, boolean interrupted) { note(id, "error"); }
        });
    }

    /** Ids look like frame:number:part:parts. Long texts are spoken in parts. */
    private void note(String id, String type) {
        String[] p = id.split(":");
        if (type.equals("start") && !p[2].equals("0")) return;
        if (type.equals("end") && Integer.parseInt(p[2]) != Integer.parseInt(p[3]) - 1) return;
        add(p[0], Integer.parseInt(p[1]), type);
    }

    private synchronized void add(String frame, int id, String type) {
        JSONArray list = events.get(frame);
        if (list == null) events.put(frame, list = new JSONArray());
        try {
            list.put(new JSONObject().put("id", id).put("type", type));
        } catch (JSONException ignored) { }
    }

    @JavascriptInterface public String voices(String t) {
        if (!token.equals(t)) return "[]";
        start();
        JSONArray out = new JSONArray();
        if (!ready) return out.toString();
        try {
            Voice def = tts.getDefaultVoice();
            for (Voice v : tts.getVoices()) {
                out.put(new JSONObject().put("name", v.getName())
                        .put("lang", v.getLocale().toLanguageTag())
                        .put("local", !v.isNetworkConnectionRequired())
                        .put("def", def != null && def.getName().equals(v.getName())));
            }
        } catch (Exception ignored) { }
        return out.toString();
    }

    @JavascriptInterface public void speak(String t, String frame, int id, String text, String voice,
            String lang, float rate, float pitch, float volume) {
        if (!token.equals(t) || !frame.matches("[a-z0-9]+")) return;
        start();
        if (!ready) {
            add(frame, id, "error");
            return;
        }
        try {
            Voice pick = null;
            if (!voice.isEmpty()) {
                for (Voice v : tts.getVoices()) if (v.getName().equals(voice)) pick = v;
            }
            if (pick != null) tts.setVoice(pick);
            else tts.setLanguage(lang.isEmpty() ? Locale.getDefault() : Locale.forLanguageTag(lang));
        } catch (Exception ignored) { }
        tts.setSpeechRate(Math.max(0.1f, Math.min(rate, 4f)));
        tts.setPitch(Math.max(0.1f, Math.min(pitch, 2f)));
        Bundle params = new Bundle();
        params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(volume, 1f)));
        int size = Math.max(500, TextToSpeech.getMaxSpeechInputLength() - 100);
        int parts = Math.max(1, (text.length() + size - 1) / size);
        for (int i = 0; i < parts; i++) {
            String part = text.substring(i * size, Math.min(text.length(), (i + 1) * size));
            if (tts.speak(part, TextToSpeech.QUEUE_ADD, params, frame + ":" + id + ":" + i + ":" + parts)
                    != TextToSpeech.SUCCESS) {
                add(frame, id, "error");
                return;
            }
        }
    }

    @JavascriptInterface public synchronized String events(String t, String frame) {
        JSONArray list = token.equals(t) ? events.remove(frame) : null;
        return list == null ? "[]" : list.toString();
    }

    @JavascriptInterface public void cancel(String t) {
        if (token.equals(t)) stop();
    }

    synchronized void stop() {
        if (tts != null && ready) tts.stop();
    }

    synchronized void shutdown() {
        if (tts != null) tts.shutdown();
        tts = null;
        ready = false;
    }
}
