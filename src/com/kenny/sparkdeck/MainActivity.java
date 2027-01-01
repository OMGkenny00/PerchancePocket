package com.kenny.sparkdeck;

import android.app.Activity;
import android.app.Dialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

/** One screen: the home page, with Perchance pages opening over it. */
public class MainActivity extends Activity {
    private int INK = 0xFF0C0C0E;
    private int WHITE = 0xFFEDEDEF;
    private int GREY = 0xFFA8A8B0;
    /** The Perchance forum's purple, and its softer version for text and icons. */
    private static final int ACCENT = 0xFF5F62F1;
    private int TINT = 0xFFA5B4FC;
    private static final int PICK_FILE = 1, PICK_FOLDER = 3, PICK_SYNC = 4;
    /** Pages kept open. Ones you typed in, or are editing, may go over this. */
    private static final int MAX_OPEN = 3;
    private static final int MAX_BUSY = 6;
    private static long lastCrash;
    private static boolean crashedTwice;
    private static final String[] PERCHANCE = {"https://perchance.org", "https://*.perchance.org"};

    private static final String[][] PANELS = {
        {"preview", "Page"}, {"ai", "AI helper"}, {"code", "Code"}, {"html", "HTML"}, {"save", "Save"}
    };
    private static final int[] PANEL_ICONS = {R.drawable.ic_tab_page, R.drawable.ic_tab_ai, R.drawable.ic_tab_code, R.drawable.ic_tab_html, R.drawable.ic_tab_save};

    /** What the app knows about a web page beyond its address. */
    private static final class PageState {
        boolean failed;
        boolean editing;
        String panel = "ai";
        /** One of Perchance's own windows is open, shown as an app screen. */
        boolean sheet;
        /** Open the login or account screen once the page is ready. */
        boolean thenAccount;
        /** This page was only opened for the account screen, so leave it when that closes. */
        boolean accountOnly;
        /** Perchance reloaded the page after the account window was used. */
        boolean accountDone;
        /** Whether Perchance said you were logged in when that window was opened. */
        boolean wasIn;
        /** The AI helper is working on this page. */
        boolean busy;
        /** When it began or ended, and what it's doing now. */
        long busySince, tookTime;
        String doing = "";
        /** It was stopped by you, not finished. */
        boolean stopped;
        /** Until when your own agent may need this page, through the link or a synced folder. */
        long linkUntil, folderUntil;
        boolean forAgent() { return linkUntil > 0 || folderUntil > 0; }
        /** The folder this page is kept in step with. */
        FolderSync folder;
        /** The forum's own bar holds the app's menu, so the floating dots aren't needed. */
        boolean joined;
        /** What the Save tab says. */
        String save = "Save";
        /** It has finished, and you haven't looked yet. */
        boolean unseen;
        /** You typed something on this page, so it may hold unfinished work. */
        boolean used;
        String url;
        /** The app's own screen hides this page until its new look is on. */
        boolean veiled, frameReady, pageReady;
        int loads;
        /** Pop-up messages lately, and whether you asked for no more. */
        int messages;
        long messageAt;
        boolean muted;
        /** Latest errors, for the problem report. */
        final ArrayList<String> errors = new ArrayList<String>();
        /** Perchance's floating buttons on this page, now in the menu. */
        JSONArray floats = new JSONArray();
    }

    /** A tool opened from home, plus any new windows it opened on top of itself. */
    private static final class Session {
        final ArrayList<WebView> pages = new ArrayList<WebView>();
        WebView top() { return pages.get(pages.size() - 1); }
    }

    private Library library;
    private Updater updater;
    private SaveBridge saver;
    private String frameScript;
    private String pageScript;
    private SharedPreferences settings;
    /** Until this time, Perchance may open a window because of a tap in the app's own menu. */
    private long menuTapUntil;
    /** Most recently used last. */
    private final ArrayList<Session> sessions = new ArrayList<Session>();
    private Session current;
    /** Login pages that are finished but still get a moment to save, out of sight. */
    private final ArrayList<WebView> leaving = new ArrayList<WebView>();

    private FrameLayout root;
    private WebView home;
    /** The light look. Colours are swapped using assets/light-colours.txt, so each is only chosen once. */
    private boolean light;
    private String[][] lightColours;
    private boolean homeReady;
    private LinearLayout browser;
    private FrameLayout pageHolder;
    private View errorView;
    private FloatingButton button;
    /** What you see while a page loads, instead of Perchance's look coming and going. */
    private FrameLayout veil;
    private WebView shownPage, spare;
    private View veilRing;
    private Buddy buddy;
    /** While the buddy celebrates, leave him to it. */
    private long buddyBusyUntil;
    /** The app can be seen, not just running. */
    private boolean front;
    /** While a build runs out of sight: when the app last ran, and its longest pause. */
    private long lastBeat, longestPause, leftAt;
    private boolean working, notesOpen;
    private LinearLayout cover;
    private TextView coverText;
    private VoiceBridge voice;
    /** For Perchance's own outer page only. Generators never get this one. */
    private final String pageToken = java.util.UUID.randomUUID().toString();
    private ProgressBar progress;
    private LinearLayout panelBar;
    /** Pixels kept free along the bottom. */
    private int bottomRoom;
    private ValueCallback<Uri[]> fileCallback;
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;

    // ---------------------------------------------------------------- start-up

    @Override
    protected void onCreate(Bundle state) {
        light = getSharedPreferences("settings", MODE_PRIVATE).getBoolean("light", false);
        if (light) setTheme(R.style.AppThemeLight); // pages that follow the phone's theme follow this too
        super.onCreate(state);
        if (light) {
            INK = colour(INK);
            WHITE = colour(WHITE);
            GREY = colour(GREY);
            TINT = colour(TINT);
        }
        library = new Library(this);
        saver = new SaveBridge(this);
        settings = getSharedPreferences("settings", MODE_PRIVATE);
        updater = new Updater(this, readAsset("update-source.txt"), new Updater.Listener() {
            @Override public void changed() { if (!isDestroyed()) refreshHome(); }
        });
        voice = new VoiceBridge(this, saver.token);
        frameScript = (readAsset("web-fixes.js") + "\n" + readAsset("save-bridge.js") + "\n"
                + readAsset("skin.js") + "\n" + readAsset("frame-ui.js"))
                .replace("%TOKEN%", saver.token).replace("%LIGHT%", String.valueOf(light));
        frameScript = themed(frameScript);
        pageScript = readAsset("page-ui.js").replace("/*%AI%*/", readAsset("ai-ui.js")).replace("/*%CODE%*/", readAsset("code-ui.js"))
                .replace("/*%AGENT%*/", readAsset("agent-ui.js"))
                .replace("/*%ACCOUNT%*/", readAsset("account-ui.js"))
                .replace("%TOKEN%", pageToken);
        pageScript = themed(pageScript);

        root = new FrameLayout(this);
        root.setBackgroundColor(INK);
        root.setClipToPadding(false); // the buddy may sit beside the camera
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                // Full screen, but never under the front camera or the keyboard.
                int[] hole = fullscreenView != null ? new int[4] : cutout(in);
                if (buddy != null) buddy.camera(cameraAt(in));
                v.setPadding(Math.max(hole[0], in.getSystemWindowInsetLeft()),
                        Math.max(hole[1], in.getSystemWindowInsetTop()),
                        Math.max(hole[2], in.getSystemWindowInsetRight()),
                        Math.max(Math.max(hole[3], bottomSpace(in)), in.getSystemWindowInsetBottom()));
                return in.consumeSystemWindowInsets();
            }
        });
        buildHome();
        buildBrowser();
        setContentView(root);
        root.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
            @Override public void onLayoutChange(View v, int l, int t, int r, int b,
                    int ol, int ot, int or, int ob) {
                if (buddy == null) return;
                if (r - l != or - ol || b - t != ob - ot) buddy.post(new Runnable() {
                    @Override public void run() { if (buddy != null) buddy.place(); }
                });
                if (button.getVisibility() == View.VISIBLE && (r - l != or - ol || b - t != ob - ot)) {
                    button.post(new Runnable() {
                        @Override public void run() { if (button.getVisibility() == View.VISIBLE) showDots(); }
                    });
                }
            }
        });
        goFullScreen();
        showHome();
        openFromIntent(getIntent());
        // Android or a crash closed the app: go back to the page that was in front.
        if (state != null) WorkService.trail(this, "app screen was rebuilt");
        String page = state == null ? null : state.getString("page");
        if (page != null && sessions.isEmpty() && Library.isPerchance(page)) open(page);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (current == null || current.pages.isEmpty() || browser.getVisibility() != View.VISIBLE || crashedTwice) return;
        PageState st = state(current.top());
        if (!st.accountOnly && Library.isPerchance(st.url)) out.putString("page", st.url);
    }

    private String[][] lightColours() {
        if (lightColours == null) {
            String[] lines = readAsset("light-colours.txt").trim().split("\\s*\n\\s*");
            lightColours = new String[lines.length][];
            for (int i = 0; i < lines.length; i++) lightColours[i] = lines[i].split("\\s+");
        }
        return lightColours;
    }

    /** One of the app's dark colours, or its light partner. */
    private int colour(int dark) {
        if (!light) return dark;
        String hex = String.format("%06X", dark & 0xFFFFFF);
        for (String[] pair : lightColours()) {
            if (pair[0].equals(hex)) return (dark & 0xFF000000) | Integer.parseInt(pair[1], 16);
        }
        return dark;
    }

    /** The same swap for the colours written in a page or script. */
    private String themed(String text) {
        if (!light) return text;
        java.util.HashMap<String, String> map = new java.util.HashMap<String, String>();
        for (String[] pair : lightColours()) map.put(pair[0], pair[1]);
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(#|%23)([0-9A-F]{6})\\b").matcher(text);
        StringBuffer out = new StringBuffer();
        while (m.find()) {
            String to = map.get(m.group(2));
            m.appendReplacement(out, java.util.regex.Matcher.quoteReplacement(m.group(1) + (to == null ? m.group(2) : to)));
        }
        return m.appendTail(out).toString().replace("color-scheme:dark", "color-scheme:light");
    }

    /** Light and dark change everything, so the app is drawn again. Asks first if work could be lost. */
    private void setLight(final boolean on) {
        if (on == light) return;
        final Runnable change = new Runnable() {
            @Override public void run() {
                settings.edit().putBoolean("light", on).commit();
                crashedTwice = false;
                recreate();
            }
        };
        boolean unfinished = false;
        for (Session s : sessions) for (WebView w : s.pages) unfinished |= state(w).editing || state(w).used;
        if (!unfinished) {
            change.run();
            return;
        }
        Sheet m = new Sheet("This reloads the app. Anything unsaved on your open pages will be lost.");
        m.row(on ? "Switch to light" : "Switch to dark", change);
        m.row("Not now", new Runnable() {
            @Override public void run() { }
        });
        m.show();
    }

    /** Only the page in front runs at full speed. The others go quiet, except an editor at work. */
    private void settlePages() {
        boolean browsing = browser.getVisibility() == View.VISIBLE;
        for (Session s : sessions) {
            for (WebView w : s.pages) {
                if ((front && browsing && isShown(w)) || (front && state(w).editing) || state(w).busy || state(w).forAgent()) w.onResume();
                else w.onPause();
            }
        }
    }

    /** Hides the clock and navigation bars. Swiping in from an edge brings them back briefly. */
    private void goFullScreen() {
        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        if (settings.getBoolean("fullScreen", true) || fullscreenView != null) {
            flags = View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        }
        if (light) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10; // dark icons on both bars
        getWindow().getDecorView().setSystemUiVisibility(flags);
        root.requestApplyInsets();
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) goFullScreen();
    }

    /** Space taken by the front camera: left, top, right, bottom. */
    private static int[] cutout(WindowInsets in) {
        int[] out = new int[4];
        try {
            Object hole = WindowInsets.class.getMethod("getDisplayCutout").invoke(in);
            if (hole != null) {
                String[] sides = {"Left", "Top", "Right", "Bottom"};
                for (int i = 0; i < 4; i++) {
                    out[i] = (Integer) hole.getClass().getMethod("getSafeInset" + sides[i]).invoke(hole);
                }
            }
        } catch (Exception ignored) { }
        return out;
    }

    /**
     * Room kept free along the bottom, so buttons there aren't cut by the screen's rounded corners or
     * hidden behind the phone's edge. The bigger the corners, the more room.
     */
    private int bottomSpace(WindowInsets in) {
        if (fullscreenView != null) return bottomRoom = 0;
        int corner = 0;
        try { // Android 12 and newer say how round the corners are
            for (int i = 2; i <= 3; i++) { // bottom right, bottom left
                Object c = WindowInsets.class.getMethod("getRoundedCorner", int.class).invoke(in, i);
                if (c != null) corner = Math.max(corner, (Integer) c.getClass().getMethod("getRadius").invoke(c));
            }
        } catch (Exception ignored) { }
        int room = Math.max(dp(14), Math.min(dp(28), Math.round(corner * 0.4f)));
        int choice = settings.getInt("bottomSpace", 0);
        return bottomRoom = choice == 2 ? 0 : choice == 1 ? Math.round(room * 1.8f) : room;
    }

    /** The front camera itself, when it sits at the top of the screen. */
    private static android.graphics.Rect cameraAt(WindowInsets in) {
        try {
            Object hole = WindowInsets.class.getMethod("getDisplayCutout").invoke(in);
            if (hole == null) return null;
            for (Object r : (List<?>) hole.getClass().getMethod("getBoundingRects").invoke(hole)) {
                android.graphics.Rect box = (android.graphics.Rect) r;
                if (box.top == 0 && box.width() > 0) return box;
            }
        } catch (Exception ignored) { }
        return null;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openFromIntent(intent);
    }

    private void openFromIntent(Intent i) {
        if (i != null && i.getBooleanExtra("helper", false)) { // tapped the notification
            i.removeExtra("helper");
            showHelper();
            return;
        }
        if (i == null || !Intent.ACTION_VIEW.equals(i.getAction())) return;
        String url = i.getDataString();
        i.setAction(Intent.ACTION_MAIN);
        if (Library.isPerchance(url)) open(url);
    }

    private void buildHome() {
        home = new WebView(this);
        home.setBackgroundColor(INK);
        home.getSettings().setJavaScriptEnabled(true);
        home.getSettings().setAllowFileAccess(false);
        home.getSettings().setTextZoom(100);
        home.getSettings().setSupportZoom(false);
        home.setOverScrollMode(View.OVER_SCROLL_NEVER);
        home.addJavascriptInterface(new HomeBridge(), "App");
        home.setWebViewClient(new WebViewClient() {
            // The home page never navigates; it asks the app to open things.
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
            @Override public void onPageFinished(WebView v, String url) {
                homeReady = true;
                refreshHome();
                home.postDelayed(getReady, 900);
            }
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                return restartAfterCrash();
            }
        });
        // Served as a perchance.org page so it may read Perchance's public generator list.
        home.getSettings().setDomStorageEnabled(true);
        home.loadDataWithBaseURL("https://perchance.org/", themed(readAsset("home.html")), "text/html", "utf-8", null);
        root.addView(home, match());
    }

    private void buildBrowser() {
        browser = new LinearLayout(this);
        browser.setOrientation(LinearLayout.VERTICAL);
        browser.setBackgroundColor(INK);
        browser.setClickable(true); // Home stays drawn underneath, so touches must end here

        pageHolder = new FrameLayout(this);
        browser.addView(pageHolder, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setProgressTintList(ColorStateList.valueOf(ACCENT));
        progress.setProgressBackgroundTintList(ColorStateList.valueOf(0)); // no pale line across the top
        progress.setVisibility(View.GONE);
        FrameLayout.LayoutParams thin = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(3), Gravity.TOP);

        LinearLayout err = new LinearLayout(this);
        err.setOrientation(LinearLayout.VERTICAL);
        err.setGravity(Gravity.CENTER);
        err.setBackgroundColor(INK);
        err.setClickable(true);
        TextView msg = new TextView(this);
        msg.setText("This page didn't load. Check your internet connection, then try again.");
        msg.setTextColor(WHITE);
        msg.setTextSize(17);
        msg.setGravity(Gravity.CENTER);
        msg.setPadding(dp(32), 0, dp(32), dp(16));
        err.addView(msg);
        Button retry = new Button(this);
        retry.setText("Try again");
        retry.setAllCaps(false);
        retry.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { reload(); }
        });
        err.addView(retry, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        err.setVisibility(View.GONE);
        errorView = err;
        pageHolder.addView(err, match());
        veil = new FrameLayout(this);
        veil.setBackgroundColor(INK);
        veil.setClickable(true);
        ProgressBar ring = new ProgressBar(this);
        ring.setIndeterminateTintList(ColorStateList.valueOf(ACCENT));
        veil.addView(ring, new FrameLayout.LayoutParams(dp(30), dp(30), Gravity.CENTER));
        veilRing = ring;
        veil.setVisibility(View.GONE);
        pageHolder.addView(veil, match());
        pageHolder.addView(progress, thin);

        // The same size and look as the bar on the Home screen (nav in home.html) and the forum's (frame-ui.js):
        // 62 high and a line on top, icons of 22, text of 12, 4 in between, 8 at the sides.
        panelBar = new LinearLayout(this);
        android.graphics.drawable.LayerDrawable back = new android.graphics.drawable.LayerDrawable(new android.graphics.drawable.Drawable[] {
                new android.graphics.drawable.ColorDrawable(colour(0xFF28272C)), new android.graphics.drawable.ColorDrawable(INK)});
        back.setLayerInset(1, 0, Math.max(1, dp(1)), 0, 0);
        panelBar.setBackground(back);
        for (int i = 0; i < PANELS.length; i++) {
            final String panel = PANELS[i][0];
            LinearLayout tab = new LinearLayout(this);
            tab.setOrientation(LinearLayout.VERTICAL);
            tab.setGravity(Gravity.CENTER);
            tab.setTag(panel);
            tab.setBackgroundResource(rippleId(android.R.attr.selectableItemBackground));
            tab.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { showPanel(panel); }
            });
            android.widget.ImageView icon = new android.widget.ImageView(this);
            icon.setImageResource(PANEL_ICONS[i]);
            tab.addView(icon, new LinearLayout.LayoutParams(dp(22), dp(22)));
            TextView t = new TextView(this);
            t.setText(PANELS[i][1]);
            t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, 12);
            t.setSingleLine(true);
            LinearLayout.LayoutParams under = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            under.topMargin = dp(4);
            tab.addView(t, under);
            panelBar.addView(tab, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1));
        }
        panelBar.setPadding(dp(8), dp(1), dp(8), 0);
        panelBar.setVisibility(View.GONE);
        browser.addView(panelBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(63)));

        root.addView(browser, match());

        button = new FloatingButton(this, settings);
        button.setVisibility(View.GONE);
        button.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showMenu(); }
        });
        root.addView(button);

        buddy = new Buddy(this, settings, light ? 0xF2FFFFFF : 0xF20C0C0E, light ? 0xFFFFFFFF : 0xFF19181D, WHITE,
                colour(0xFF2E2D33), colour(0xFF3A393F), TINT);
        buddy.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { tapBuddy(); }
        });
        root.addView(buddy);

        // Hides a page while one of its windows is being turned into an app screen.
        cover = new LinearLayout(this);
        cover.setOrientation(LinearLayout.VERTICAL);
        cover.setGravity(Gravity.CENTER);
        cover.setBackgroundColor(INK);
        cover.setClickable(true);
        android.widget.ImageView icon = new android.widget.ImageView(this);
        icon.setImageResource(R.mipmap.ic_foreground);
        cover.addView(icon, new LinearLayout.LayoutParams(dp(130), dp(130)));
        coverText = new TextView(this);
        coverText.setTextColor(GREY);
        coverText.setTextSize(16);
        cover.addView(coverText, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        cover.setVisibility(View.GONE);
        root.addView(cover, match());
    }

    private final Runnable coverTimeout = new Runnable() {
        @Override public void run() {
            if (cover.getVisibility() != View.VISIBLE) return;
            uncover();
            toast("That took too long. Check your connection, then try again.");
        }
    };

    private void cover(String text) {
        hideKeyboard();
        coverText.setText(text);
        cover.setVisibility(View.VISIBLE);
        cover.bringToFront();
        cover.removeCallbacks(coverTimeout);
        cover.postDelayed(coverTimeout, 25000);
        updateBuddy();
    }

    private void uncover() {
        cover.removeCallbacks(coverTimeout);
        cover.setVisibility(View.GONE);
        updateBuddy();
    }

    /** Takes the cover away once the screen underneath has really been drawn, so the old one can't flash by. */
    private void uncoverWhenDrawn(final WebView w) {
        if (cover.getVisibility() != View.VISIBLE) {
            uncover();
            return;
        }
        final CharSequence words = coverText.getText();
        final boolean[] done = new boolean[1];
        final Runnable off = new Runnable() {
            @Override public void run() {
                if (done[0]) return;
                done[0] = true;
                if (!isDestroyed() && words.equals(coverText.getText())) uncover(); // or something else is being covered by now
            }
        };
        w.postVisualStateCallback(0, new WebView.VisualStateCallback() {
            @Override public void onComplete(long id) { w.postOnAnimation(off); }
        });
        w.postDelayed(off, 500);
    }

    // ---------------------------------------------------------------- hiding a page while it gets its look

    /** Puts the app's own screen in front of a page that has just begun to load. */
    private void drape(final WebView w) {
        final PageState st = state(w);
        st.veiled = true;
        st.frameReady = st.pageReady = false;
        final int load = ++st.loads;
        if (isShown(w)) showVeil(true);
        w.postDelayed(new Runnable() { // whatever happens, the page is never kept from you for long
            @Override public void run() { if (st.loads == load) lift(w); }
        }, 9000);
    }

    /** Covers the old page the moment you go somewhere else, not just when the next one begins. */
    private void leaveFor(final WebView w, String url) {
        if (!Library.isPerchance(url) || state(w).accountOnly) return;
        if (url.contains("#") && Library.key(url).equals(Library.key(w.getUrl()))) return; // stays on this page
        drape(w);
        final PageState st = state(w);
        final int load = st.loads;
        w.postDelayed(new Runnable() { // it was a download, or nothing came
            @Override public void run() { if (st.loads == load) lift(w); }
        }, 6000);
    }

    /** Takes the cover away once what is underneath has really been drawn. */
    private void lift(final WebView w) {
        final PageState st = state(w);
        if (st == null || !st.veiled) return;
        st.veiled = false;
        if (!isShown(w)) return;
        final int load = st.loads;
        final boolean[] done = new boolean[1];
        final Runnable show = new Runnable() {
            @Override public void run() {
                if (done[0]) return;
                done[0] = true;
                if (st.loads == load && !st.veiled && isShown(w)) showVeil(false);
            }
        };
        w.postVisualStateCallback(load, new WebView.VisualStateCallback() {
            @Override public void onComplete(long id) { w.postOnAnimation(show); }
        });
        w.postDelayed(show, 350);
    }

    private void showVeil(boolean on) {
        veil.animate().cancel();
        if (on) {
            veil.setAlpha(1);
            veil.setVisibility(View.VISIBLE);
            veil.bringToFront();
            progress.bringToFront();
            // Quick pages never show the ring.
            veilRing.animate().cancel();
            veilRing.setAlpha(0);
            veilRing.animate().alpha(1).setStartDelay(500).setDuration(250).start();
        } else if (veil.getVisibility() == View.VISIBLE) {
            veil.animate().alpha(0).setDuration(170).withEndAction(new Runnable() {
                @Override public void run() { veil.setVisibility(View.GONE); }
            }).start();
        }
    }

    // ---------------------------------------------------------------- account

    /** Opens Perchance's login or account window as an app screen, from anywhere in the app. */
    private void openAccount() {
        boolean in = settings.getBoolean("loggedIn", false);
        if (browser.getVisibility() == View.VISIBLE && current != null
                && Library.isPerchance(current.top().getUrl())) {
            cover(in ? "Opening your account\u2026" : "Opening login\u2026");
            askAccount(current.top());
            return;
        }
        openAccountPage();
    }

    private void openAccountPage() {
        boolean in = settings.getBoolean("loggedIn", false);
        String url = "https://perchance.org/welcome";
        for (Session s : new ArrayList<Session>(sessions)) {
            if (Library.key(url).equals(Library.key(s.top().getUrl()))) closeSession(s);
        }
        open(url);
        state(current.top()).thenAccount = true;
        state(current.top()).accountOnly = true;
        cover(in ? "Opening your account\u2026" : "Opening login\u2026");
    }

    private void askAccount(final WebView w) {
        allowWindows(w);
        ask(w, "account(" + state(w).accountOnly + ")", new ValueCallback<Object>() {
            @Override public void onReceiveValue(Object which) {
                if (sessionOf(w) == null) return;
                if (which instanceof String) {
                    state(w).wasIn = which.equals("account");
                    setLoggedIn(state(w).wasIn);
                } else if (state(w).accountOnly) {
                    leaveAccount(w);
                    toast("Couldn't find Perchance's login. Try again in a moment.");
                } else {
                    uncover();
                    openAccountPage();
                }
            }
        });
    }

    private void setLoggedIn(boolean in) {
        if (settings.getBoolean("loggedIn", false) == in) return;
        settings.edit().putBoolean("loggedIn", in).apply();
        CookieManager.getInstance().flush();
        refreshHome();
    }

    /** Goes from a login page straight to Home. The page lives on unseen for a moment so it can finish. */
    private void leaveAccount(final WebView w) {
        Session s = sessionOf(w);
        if (s == null) return;
        boolean visible = isShown(w) && browser.getVisibility() == View.VISIBLE;
        if (s.pages.size() > 1) { // it opened something else on top, so that stays
            s.pages.remove(w);
        } else {
            sessions.remove(s);
            if (current == s) current = null;
        }
        uncover();
        if (visible) showHome();
        else refreshHome();
        w.setVisibility(View.GONE);
        leaving.add(w);
        w.postDelayed(new Runnable() {
            @Override public void run() {
                if (!leaving.remove(w)) return;
                CookieManager.getInstance().flush();
                destroy(w);
            }
        }, 2500);
    }

    /** After Perchance reloaded its page: works out whether the login or logout went through. */
    private void settleAccount(final WebView w, final int tries) {
        w.postDelayed(new Runnable() {
            @Override public void run() {
                if (sessionOf(w) == null || !state(w).accountOnly || !state(w).accountDone) return;
                ask(w, "loggedIn()", new ValueCallback<Object>() {
                    @Override public void onReceiveValue(Object in) {
                        if (sessionOf(w) == null || !state(w).accountDone) return;
                        PageState st = state(w);
                        boolean changed = in instanceof Boolean && !in.equals(st.wasIn);
                        // Perchance can show "login" at first and swap it a moment later.
                        if (!changed && tries < 14) {
                            settleAccount(w, tries + 1);
                        } else if (changed) {
                            setLoggedIn((Boolean) in);
                            leaveAccount(w);
                            toast((Boolean) in ? "You're logged in" : "You're logged out");
                        } else if (st.wasIn) {
                            leaveAccount(w);
                        } else {
                            st.accountDone = false;
                            toast("Perchance didn't log you in. Check your email and password, then try again.");
                            askAccount(w);
                        }
                    }
                });
            }
        }, 400);
    }

    // ---------------------------------------------------------------- navigation

    private void showHome() {
        hideKeyboard();
        browser.setVisibility(View.GONE);
        shownPage = null;
        home.removeCallbacks(getReady);
        home.postDelayed(getReady, 1500);
        button.setVisibility(View.GONE);
        home.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        voice.stop();
        settlePages();
        home.requestFocus();
        refreshHome();
        updateBuddy();
    }

    private void showSession(Session s) {
        hideKeyboard();
        if (current != s) voice.stop();
        current = s;
        sessions.remove(s);
        sessions.add(s);
        for (Session other : sessions) {
            for (WebView w : other.pages) {
                w.setVisibility(w == s.top() ? View.VISIBLE : View.GONE);
            }
        }
        errorView.setVisibility(state(s.top()).failed ? View.VISIBLE : View.GONE);
        errorView.bringToFront();
        // Home stays drawn underneath, so going back to it never shows an empty screen first.
        home.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        veil.animate().cancel();
        if (state(s.top()).veiled) showVeil(true);
        else if (shownPage != s.top()) { // a page that rested needs a moment to be drawn again
            showVeil(true);
            state(s.top()).veiled = true;
            final WebView next = s.top();
            next.postDelayed(new Runnable() {
                @Override public void run() { lift(next); }
            }, 40);
        } else veil.setVisibility(View.GONE);
        shownPage = s.top();
        if (browser.getVisibility() != View.VISIBLE) {
            browser.setAlpha(0);
            browser.setVisibility(View.VISIBLE);
            browser.animate().alpha(1).setDuration(130).start();
        }
        settlePages();
        progress.bringToFront();
        s.top().requestFocus();
        updateBar();
        updateBuddy();
        if (!settings.getBoolean("hintShown", false)) {
            settings.edit().putBoolean("hintShown", true).apply();
            Toast.makeText(this, "The three dots open the menu. Drag them to move them.", Toast.LENGTH_LONG).show();
        }
        button.post(new Runnable() {
            @Override public void run() {
                if (browser.getVisibility() == View.VISIBLE && current != null && !state(current.top()).sheet) showDots();
            }
        });
    }

    /** Opens a page from home. A page that is already open is shown again as it was left. */
    private void open(String url) {
        for (Session s : sessions) {
            for (WebView w : s.pages) {
                if (Library.key(url).equals(Library.key(w.getUrl())) && !url.contains("#")) {
                    showSession(s);
                    return;
                }
            }
        }
        // An editor that is already open is shown again as it was left.
        if (url.endsWith("#edit")) {
            for (Session s : sessions) {
                if (state(s.top()).editing && Library.key(url).equals(Library.key(s.top().getUrl()))) {
                    showSession(s);
                    return;
                }
            }
        }
        // Make room with pages you only looked at, oldest first. One you typed in goes only when
        // far too many are open, and an editor never does.
        for (Session old : new ArrayList<Session>(sessions)) {
            if (sessions.size() < MAX_OPEN) break;
            if (!state(old.top()).editing && !state(old.top()).used) closeSession(old);
        }
        for (Session old : new ArrayList<Session>(sessions)) {
            if (sessions.size() < MAX_BUSY) break;
            if (!state(old.top()).editing) closeSession(old);
        }
        if (url.contains("#edit") && sessions.size() >= MAX_BUSY) {
            showHome();
            toast("Several editors are open. Close one under Continue first.");
            return;
        }
        Session s = new Session();
        WebView w = spare != null ? spare : newPage();
        spare = null;
        s.pages.add(w);
        sessions.add(s);
        if (Library.isPerchance(url)) drape(w);
        w.loadUrl(url);
        showSession(s);
    }

    /** One empty page is made while nothing is happening, so the next one opens sooner. */
    private final Runnable getReady = new Runnable() {
        @Override public void run() {
            if (spare != null || isDestroyed() || !front || sessions.size() >= MAX_OPEN) return;
            spare = newPage();
            spare.setVisibility(View.GONE);
        }
    };

    /** The empty page has old settings once one changes. */
    private void dropSpare() {
        if (spare != null) destroy(spare);
        spare = null;
    }

    private void closeSession(Session s) {
        sessions.remove(s);
        if (current == s) current = null;
        voice.stop();
        for (WebView w : s.pages) destroy(w);
        s.pages.clear();
        updateBuddy();
    }

    private void closeTopPage(Session s) {
        if (s.pages.size() <= 1) {
            boolean visible = current == s && browser.getVisibility() == View.VISIBLE;
            closeSession(s);
            if (visible) showHome();
            else refreshHome();
            return;
        }
        destroy(s.pages.remove(s.pages.size() - 1));
        if (current == s && browser.getVisibility() == View.VISIBLE) showSession(s);
    }

    /** Asks first when unsaved work could be lost. */
    private void closeCarefully(WebView w, final Runnable close) {
        if (!state(w).editing) {
            close.run();
            return;
        }
        Sheet m = new Sheet("Close this editor? Anything you haven't saved will be lost.");
        m.row("Close it", close);
        m.row("Keep it open", new Runnable() {
            @Override public void run() { }
        });
        m.show();
    }

    private void destroy(WebView w) {
        if (w == linkPage) stopLink(null);
        pageHolder.removeView(w);
        w.stopLoading();
        w.destroy();
    }

    @Override
    public void onBackPressed() {
        if (fullscreenView != null) {
            leaveFullscreen();
        } else if (cover.getVisibility() == View.VISIBLE) {
            uncover();
            if (current != null && !current.pages.isEmpty() && state(current.top()).accountOnly) leaveAccount(current.top());
            else showHome();
        } else if (browser.getVisibility() == View.VISIBLE && current != null && state(current.top()).sheet) {
            ask(current.top(), "sheetBack()", null);
        } else if (browser.getVisibility() != View.VISIBLE || current == null) {
            home.evaluateJavascript("window.goBack ? goBack() : false", new ValueCallback<String>() {
                @Override public void onReceiveValue(String handled) {
                    if (!"true".equals(handled)) moveTaskToBack(true);
                }
            });
        } else if (state(current.top()).editing) {
            // Leave the helper's history or files first, then the editor.
            final WebView w = current.top();
            ask(w, "helperBack()", new ValueCallback<Object>() {
                @Override public void onReceiveValue(Object handled) {
                    if (Boolean.TRUE.equals(handled) || !isShown(w)) return;
                    if (state(w).panel.equals("ai") || current.pages.size() == 1) showHome(); // stays open under "Open now"
                    else goBack();
                }
            });
        } else {
            goBack();
        }
    }

    private void goBack() {
        if (current.top().canGoBack()) {
            clearError(current.top());
            android.webkit.WebBackForwardList l = current.top().copyBackForwardList();
            if (l.getCurrentIndex() > 0) leaveFor(current.top(), l.getItemAtIndex(l.getCurrentIndex() - 1).getUrl());
            current.top().goBack();
        } else if (current.pages.size() > 1) {
            closeTopPage(current);
        } else {
            showHome();
        }
    }

    private void reload() {
        if (current == null) return;
        clearError(current.top());
        if (Library.isPerchance(current.top().getUrl()) && !state(current.top()).accountOnly) drape(current.top());
        current.top().reload();
    }

    private void clearError(WebView w) {
        state(w).failed = false;
        errorView.setVisibility(View.GONE);
    }

    private static PageState state(WebView w) { return (PageState) w.getTag(); }

    private Session sessionOf(WebView w) {
        for (Session s : sessions) if (s.pages.contains(w)) return s;
        return null;
    }

    private boolean isShown(WebView w) {
        return current != null && !current.pages.isEmpty() && current.top() == w;
    }

    // ---------------------------------------------------------------- the buddy

    private WebView pageThat(boolean isBusy) {
        for (Session s : sessions) for (WebView w : s.pages) if (isBusy ? state(w).busy : state(w).unseen) return w;
        return null;
    }

    private final Runnable buddyLater = new Runnable() {
        @Override public void run() { updateBuddy(); }
    };

    /** Works out what the buddy should be doing, and whether Android must keep the app running. */
    private void updateBuddy() {
        if (buddy == null || isDestroyed()) return;
        updateOutside();
        WebView busy = pageThat(true), done = pageThat(false);
        WebView served = busy == null ? agentPage() : null;
        if (serving != (served != null)) {
            if (served == null) {
                serving = false;
                if (busy == null) WorkService.end(this);
            } else if (front || working) {
                serving = true;
                WorkService.serve(this, nameOf(served));
                askForNotes();
            }
        }
        if (busy != null && !working && front) {
            working = true;
            WorkService.trail(this, "build began");
            WorkService.begin(this, nameOf(busy));
            askForNotes();
            // Once, and never on top of Android's own question about notifications.
            if (!settings.getBoolean("toldFree", false) && settings.getBoolean("askedNotes", Build.VERSION.SDK_INT < 33) && !notesOpen && (!runsFreely() || strictPhone())) {
                settings.edit().putBoolean("toldFree", true).apply();
                askToRunFreely(false);
            }
        } else if (busy == null && working) {
            working = false;
            WorkService.trail(this, "build ended");
            if (!serving) WorkService.end(this);
        }
        boolean browsing = browser.getVisibility() == View.VISIBLE && current != null && !current.pages.isEmpty();
        PageState top = browsing ? state(current.top()) : null;
        if (!settings.getBoolean("buddy", true) || fullscreenView != null || cover.getVisibility() == View.VISIBLE
                || (top != null && (top.sheet || top.accountOnly))) {
            buddy.leave();
            return;
        }
        buddy.removeCallbacks(buddyLater);
        if (busy != null) {
            buddyBusyUntil = 0;
            if (!buddy.is(BuddyArt.WORKING)) buddy.show(BuddyArt.WORKING, "On it!", 2.2f);
        } else if (done != null) {
            PageState st = state(done);
            int mood = st.stopped ? BuddyArt.STOPPED : BuddyArt.DONE;
            boolean here = front && browsing && isShown(done) && (st.panel.equals("ai") || st.panel.equals("preview"));
            if (here) {
                boolean waited = buddy.is(mood);
                st.unseen = false;
                buddy.show(mood, st.stopped ? "Stopped" : waited ? "Here it is!" : "All done!", 4);
                buddyBusyUntil = System.currentTimeMillis() + 4400;
                buddy.postDelayed(buddyLater, 4500);
            } else if (!buddy.is(mood)) {
                buddy.show(mood, st.stopped ? "Stopped" : "Done! Tap to see it", 12);
            }
        } else if (System.currentTimeMillis() < buddyBusyUntil) {
            buddy.postDelayed(buddyLater, 1000);
        } else if (top != null && top.editing && top.panel.equals("ai")) {
            buddy.show(BuddyArt.IDLE, null, 0);
        } else {
            buddy.leave();
        }
    }

    // ---- the buddy over other apps

    private BuddyOutside outside;
    /** Which build he was hidden for. */
    private String outHidden = "";
    /** When your own agent last asked for something, and when the link began. */
    private long linkAt, linkBegan;

    private boolean mayGoOutside() {
        return settings.getBoolean("buddy", true) && settings.getBoolean("buddyOut", false) && android.provider.Settings.canDrawOverlays(this);
    }

    private static String clock(long ms) {
        long s = Math.max(0, ms / 1000);
        return (s >= 3600 ? s / 3600 + ":" + (s % 3600 < 600 ? "0" : "") : "") + s % 3600 / 60 + ":" + (s % 60 < 10 ? "0" : "") + s % 60;
    }

    /** Which build or link he would be showing now. Empty: nothing going on. */
    private String outsideFor() {
        WebView w = pageThat(true) != null ? pageThat(true) : pageThat(false);
        return w != null ? "build " + state(w).busySince : link != null ? "link " + linkBegan : "";
    }

    private String outsideWords() {
        WebView busy = pageThat(true), done = pageThat(false);
        long now = android.os.SystemClock.elapsedRealtime();
        if (busy != null) return (state(busy).doing.isEmpty() ? "Building" : state(busy).doing) + ", " + clock(now - state(busy).busySince);
        if (done != null) return state(done).stopped ? "Stopped after " + clock(state(done).tookTime) : "Done in " + clock(state(done).tookTime) + ". Tap to see it";
        if (link != null) return linkCalls == 0 ? "Waiting for your agent" : "Your agent: " + linkLast + ", " + clock(now - linkAt) + " ago";
        return "";
    }

    private final Runnable outsideLater = new Runnable() {
        @Override public void run() { updateOutside(); }
    };

    /** He's only out there while the app is out of sight and there's something to tell. */
    private void updateOutside() {
        if (isDestroyed()) return;
        String what = front ? "" : outsideFor();
        if (what.isEmpty() || what.equals(outHidden) || !mayGoOutside()) {
            if (outside != null) outside.leave();
            return;
        }
        if (outside == null) {
            outside = new BuddyOutside(getApplicationContext(), settings, light ? 0xF2FFFFFF : 0xF20C0C0E, light ? 0xFFFFFFFF : 0xFF19181D, WHITE,
                    colour(0xFF3A393F), TINT, new BuddyOutside.Host() {
                @Override public String words() { return outsideWords(); }
                @Override public void open() { comeBack(); }
                @Override public void hide() {
                    outHidden = outsideFor();
                    outside.leave();
                    toast("Hidden until the next build");
                }
            });
        }
        WebView done = pageThat(false);
        boolean lately = android.os.SystemClock.elapsedRealtime() - linkAt < 20000;
        outside.show(pageThat(true) != null ? BuddyArt.WORKING : done != null ? (state(done).stopped ? BuddyArt.STOPPED : BuddyArt.DONE)
                : lately && linkCalls > 0 ? BuddyArt.WORKING : BuddyArt.IDLE);
    }

    /** Brings the app to the front, at the page it's about. */
    private void comeBack() {
        try {
            getApplicationContext().startActivity(new Intent(this, MainActivity.class).putExtra("helper", true)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        } catch (RuntimeException e) {
            toast("Open Perchance Pocket to see it");
        }
    }

    private void letBuddyOut() {
        settings.edit().putBoolean("buddyOut", true).putBoolean("toldOut", true).apply();
        if (android.provider.Settings.canDrawOverlays(this)) {
            toast("He'll stay with you in other apps while something is building");
            return;
        }
        askedOut = true;
        toast("Allow \u201CDisplay over other apps\u201D for Perchance Pocket");
        try {
            startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
        } catch (ActivityNotFoundException e) {
            startOutside(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        }
    }

    private boolean askedOut;

    /** Once, when you come back while something is still building: that's when he would have been useful. */
    private void offerOutside() {
        if (!settings.getBoolean("buddy", true) || settings.getBoolean("toldOut", false) || settings.getBoolean("buddyOut", false)) return;
        settings.edit().putBoolean("toldOut", true).apply();
        Sheet m = new Sheet("Should the buddy stay on your screen in other apps while he builds? Tap him there to see how it's going.");
        m.row("Yes, let him out", new Runnable() {
            @Override public void run() { letBuddyOut(); }
        });
        m.row("No", new Runnable() {
            @Override public void run() { toast("You can change this in More options"); }
        });
        m.show();
    }

    private void tapBuddy() {
        WebView busy = pageThat(true), done = pageThat(false);
        boolean browsing = browser.getVisibility() == View.VISIBLE && current != null && !current.pages.isEmpty();
        if (busy != null && browsing && isShown(busy) && state(busy).panel.equals("ai")) buddy.say("Still building\u2026", 2.4f);
        else if (busy != null || done != null) showHelper();
        else if (buddy.is(BuddyArt.DONE) && browsing && state(current.top()).editing) showPanel("preview");
        else buddy.say("What shall we build?", 2.6f);
    }

    /** Goes to the page the helper is working on, or shows what it has just finished. */
    private void showHelper() {
        WebView w = pageThat(true);
        boolean busy = w != null;
        if (w == null) w = pageThat(false);
        boolean agent = w == null && linkPage != null;
        if (agent) w = linkPage;
        Session s = w == null ? null : sessionOf(w);
        if (s == null) return;
        String panel = busy || agent || state(w).stopped ? "ai" : "preview";
        showSession(s);
        if (isShown(w) && state(w).editing && !panel.equals(state(w).panel)) showPanel(panel);
    }

    /** Notices when Android stops the app from running while a build should go on. */
    private final Runnable beat = new Runnable() {
        @Override public void run() {
            long now = android.os.SystemClock.elapsedRealtime();
            longestPause = Math.max(longestPause, now - lastBeat);
            lastBeat = now;
            if (!front && pageThat(true) != null) root.postDelayed(this, 4000);
        }
    };

    private void leaving() {
        leftAt = lastBeat = android.os.SystemClock.elapsedRealtime();
        longestPause = 0;
        if (pageThat(true) == null) return;
        WorkService.trail(this, "left the app while building" + (runsFreely() ? "" : ", battery limits on"));
        root.postDelayed(beat, 4000);
    }

    private void cameBack() {
        root.removeCallbacks(beat);
        if (leftAt == 0) return;
        long now = android.os.SystemClock.elapsedRealtime(), away = now - leftAt;
        boolean building = pageThat(true) != null;
        if (building) longestPause = Math.max(longestPause, now - lastBeat);
        if (building || longestPause > 0) WorkService.trail(this, "came back after " + away / 1000 + " s, longest pause " + longestPause / 1000 + " s" + (building ? ", still building" : ""));
        leftAt = 0;
        if (longestPause > 20000) askToRunFreely(true);
        else if (building && away > 4000) offerOutside();
    }

    private boolean runsFreely() {
        try {
            return ((android.os.PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName());
        } catch (RuntimeException e) {
            return true;
        }
    }

    private static boolean strictPhone() { return Build.MANUFACTURER.toLowerCase().matches(".*(xiaomi|redmi|poco|blackshark).*"); }

    /** Explains, then opens Android's own question. paused: it has just gone wrong. */
    private void askToRunFreely(boolean paused) {
        boolean free = runsFreely();
        long last = settings.getLong("askedFree", 0);
        if (paused && System.currentTimeMillis() - last < 60 * 60 * 1000L) return;
        if (paused) settings.edit().putLong("askedFree", System.currentTimeMillis()).apply();
        Sheet m = new Sheet(paused ? "Your phone paused the app while you were away, so the AI helper lost its connection."
                : "Android can pause apps you're not looking at. Allow this one to keep running, so builds can finish.");
        if (!free) {
            m.row("Allow running in the background", new Runnable() {
                @Override public void run() {
                    try {
                        startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                                Uri.parse("package:" + getPackageName())));
                    } catch (RuntimeException e) {
                        openAppSettings();
                    }
                }
            });
        }
        if (strictPhone()) {
            m.row("Open battery saver, choose No restrictions", new Runnable() {
                @Override public void run() {
                    try {
                        startActivity(new Intent().setClassName("com.miui.powerkeeper", "com.miui.powerkeeper.ui.HiddenAppsConfigActivity")
                                .putExtra("package_name", getPackageName()).putExtra("package_label", getString(R.string.app_name)));
                    } catch (RuntimeException e) { // moved or closed off on this version
                        openAppSettings();
                    }
                }
            });
        }
        m.row("Open this app's settings", new Runnable() {
            @Override public void run() { openAppSettings(); }
        });
        m.row("Not now", new Runnable() {
            @Override public void run() { }
        });
        m.show();
    }

    private void openAppSettings() {
        startOutside(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
    }

    private static String nameOf(WebView w) {
        String url = w.getUrl(), name = Library.tidyTitle(w.getTitle(), url);
        return name.equalsIgnoreCase("minimal") ? "New generator" : name;
    }

    /** Android 13 and newer only show notifications you've allowed. Asked once, when a build first begins. */
    private void askForNotes() {
        if (Build.VERSION.SDK_INT < 33 || settings.getBoolean("askedNotes", false)) return;
        if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") == android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        settings.edit().putBoolean("askedNotes", true).apply();
        notesOpen = true;
        requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 2);
    }

    @Override public void onRequestPermissionsResult(int request, String[] names, int[] answers) {
        WebView w = pageThat(true);
        if (request != 2) return;
        notesOpen = false;
        if (w == null && serving && front && agentPage() != null) { // now it can be seen
            WorkService.serve(this, nameOf(agentPage()));
            return;
        }
        if (w != null && front) WorkService.begin(this, nameOf(w)); // now it can be seen
        if (!settings.getBoolean("toldFree", false) && (!runsFreely() || strictPhone())) {
            settings.edit().putBoolean("toldFree", true).apply();
            askToRunFreely(false);
        }
    }

    // ---------------------------------------------------------------- menu

    private void updateBar() {
        if (current == null) return;
        WebView w = current.top();
        int p = w.getProgress();
        progress.setProgress(p);
        progress.setVisibility(p < 100 ? View.VISIBLE : View.GONE);
        PageState st = state(w);
        panelBar.setVisibility(st.editing ? View.VISIBLE : View.GONE);
        for (int i = 0; i < panelBar.getChildCount(); i++) {
            LinearLayout tab = (LinearLayout) panelBar.getChildAt(i);
            android.widget.ImageView icon = (android.widget.ImageView) tab.getChildAt(0);
            TextView t = (TextView) tab.getChildAt(1);
            String panel = (String) tab.getTag();
            boolean ai = panel.equals("ai"), save = panel.equals("save");
            boolean on = panel.equals(st.panel) || (ai && st.panel.equals("files")) || (save && !st.save.equals("Save"));
            t.setTextColor(on ? WHITE : GREY);
            icon.setColorFilter(on ? TINT : GREY);
            String words = save ? st.save : ai ? (st.busy ? "Working\u2026" : "AI helper") : PANELS[i][1];
            if (!words.contentEquals(t.getText())) t.setText(words);
        }
    }

    private void toggleFavourite() {
        if (current == null) return;
        WebView w = current.top();
        String url = w.getUrl();
        if (url == null || !url.startsWith("https:")) return;
        if (library.has(Library.FAVOURITES, url)) {
            library.remove(Library.FAVOURITES, url);
            toast("Removed from favourites");
        } else {
            library.addFirst(Library.FAVOURITES, url, Library.tidyTitle(w.getTitle(), url));
            toast("Added to favourites");
        }
        updateBar();
    }

    /** The floating dots, except on the forum, whose own bar has the app's menu in it. */
    private void showDots() {
        if (current != null && !current.pages.isEmpty() && state(current.top()).joined) button.setVisibility(View.GONE);
        else button.show();
    }

    /** The app's menu. Perchance's own top-bar buttons for this page come first. */
    private void showMenu() {
        if (current == null) return;
        final WebView w = current.top();
        ask(w, "items()", new ValueCallback<Object>() {
            @Override public void onReceiveValue(Object v) {
                if (current == null || current.pages.isEmpty() || current.top() != w || isFinishing()) return;
                buildMenu(w, v instanceof JSONArray ? (JSONArray) v : new JSONArray());
            }
        });
    }

    private void buildMenu(final WebView w, JSONArray buttons) {
        final String url = w.getUrl();
        final Sheet m = new Sheet(url == null ? "Loading\u2026" : Library.tidyTitle(w.getTitle(), url));
        if (url != null && url.startsWith("https:")) {
            m.row(library.has(Library.FAVOURITES, url) ? "Remove from favourites" : "Add to favourites", new Runnable() {
                @Override public void run() { toggleFavourite(); }
            });
        }
        for (int i = 0; i < buttons.length(); i++) {
            final String label = buttons.optString(i);
            String low = label.toLowerCase();
            // These have their own places in the app.
            if (low.startsWith("forum") || low.equals("generators") || low.equals("new")
                    || low.equals("login") || low.equals("account")) continue;
            if (low.startsWith("sav") && state(w).editing) continue; // it's a tab at the bottom
            m.row(friendly(label), new Runnable() {
                @Override public void run() {
                    // A fresh load straight into the editor is steadier than opening it over the page.
                    if (label.equalsIgnoreCase("edit")) {
                        drape(w);
                        ask(w, "edit()", null);
                    } else tapOrMenu(w, label);
                }
            });
        }
        if (Library.isPerchance(url) && buttons.length() == 0 && !state(w).editing) {
            // Perchance's buttons weren't recognised here, so go the long way round.
            m.row("Edit with AI helper", new Runnable() {
                @Override public void run() {
                    drape(w);
                    w.loadUrl(Library.key(url) + "#edit");
                    w.postDelayed(new Runnable() {
                        @Override public void run() {
                            if (sessionOf(w) != null && !state(w).editing) w.reload();
                        }
                    }, 1500);
                }
            });
        }
        final JSONArray floats = state(w).floats;
        for (int i = 0; i < floats.length(); i++) {
            final int n = i;
            m.row(floats.optString(i), new Runnable() {
                @Override public void run() { ask(w, "float(" + n + ")", null); }
            });
        }
        if (state(w).editing) {
            m.row("Run the page again", new Runnable() {
                @Override public void run() { ask(w, "refresh()", null); }
            });
        }
        m.row(state(w).editing ? "Reload the editor" : "Reload", new Runnable() {
            @Override public void run() { reload(); }
        });

        m.title("Go to");
        m.pair("Home", new Runnable() {
            @Override public void run() { goHome("home"); }
        }, "Community", new Runnable() {
            @Override public void run() { goHome("community"); }
        });
        m.pair("Favourites", new Runnable() {
            @Override public void run() { goHome("saved"); }
        }, "Forum", new Runnable() {
            @Override public void run() {
                if (state(w).joined) ask(w, "forumTop()", null); // already here, so back to its first page
                else open("https://perchance.org/forum");
            }
        });
        m.pair(settings.getBoolean("loggedIn", false) ? "Account" : "Log in", new Runnable() {
            @Override public void run() { openAccount(); }
        }, "New generator", new Runnable() {
            @Override public void run() { open("https://perchance.org/minimal#edit:new"); }
        });
        m.line();
        m.row("Help", new Runnable() {
            @Override public void run() { showHelp(); }
        });
        m.row("More options", new Runnable() {
            @Override public void run() { showMore(w, url); }
        });
        m.show();
    }

    private void showHelp() {
        Sheet m = new Sheet("Help");
        String[][] pages = {{"Welcome to Perchance", "welcome"}, {"Step by step guide", "tutorial"},
            {"Examples to learn from", "examples"}, {"Useful generators", "useful-generators"}, {"Ask on the forum", "forum"}};
        for (final String[] p : pages) {
            m.row(p[0], new Runnable() {
                @Override public void run() { open("https://perchance.org/" + p[1]); }
            });
        }
        m.show();
    }

    private void goHome(String view) {
        showHome();
        home.evaluateJavascript("window.showView && showView('" + view + "')", null);
    }

    private void showMore(final WebView w, final String url) {
        Sheet m = new Sheet("More options, version " + Updater.installed(this) + " (" + Updater.code(this) + ")");
        if (url != null) {
            m.row("Share link", new Runnable() {
                @Override public void run() {
                    Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain")
                            .putExtra(Intent.EXTRA_TEXT, url);
                    startActivity(Intent.createChooser(i, "Share link"));
                }
            });
            m.row("Copy link", new Runnable() {
                @Override public void run() { copy(url, "Link copied"); }
            });
            m.row("Open in browser", new Runnable() {
                @Override public void run() {
                    // Pick a real browser, or Android could send the link straight back here.
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    i.setSelector(new Intent(Intent.ACTION_VIEW, Uri.parse("https://"))
                            .addCategory(Intent.CATEGORY_BROWSABLE));
                    startOutside(i);
                }
            });
        }
        m.row("Close this page", new Runnable() {
            @Override public void run() {
                if (current == null) return;
                closeCarefully(current.top(), new Runnable() {
                    @Override public void run() { if (current != null) closeTopPage(current); }
                });
            }
        });
        m.line();
        final boolean full = settings.getBoolean("fullScreen", true);
        m.row(full ? "Show the clock and system bars" : "Use the full screen", new Runnable() {
            @Override public void run() {
                settings.edit().putBoolean("fullScreen", !full).apply();
                goFullScreen();
            }
        });
        final int space = settings.getInt("bottomSpace", 0);
        m.row("Space at the bottom: " + (space == 1 ? "large" : space == 2 ? "none" : "normal"), new Runnable() {
            @Override public void run() {
                int next = (space + 1) % 3;
                settings.edit().putInt("bottomSpace", next).apply();
                root.requestApplyInsets();
                toast(next == 1 ? "Large space at the bottom" : next == 2 ? "No space at the bottom" : "Normal space at the bottom");
            }
        });
        if (state(w).editing) {
            m.row("Show Perchance\u2019s full editor", new Runnable() {
                @Override public void run() { showPanel("all"); }
            });
        }
        final boolean locked = settings.getBoolean("buttonLocked", false);
        m.row(locked ? "Unlock the menu button" : "Lock the menu button in place", new Runnable() {
            @Override public void run() { button.setLocked(!locked); }
        });
        final boolean zoom = settings.getBoolean("zoom", false);
        m.row(zoom ? "Turn off pinch to zoom" : "Allow pinch to zoom on pages", new Runnable() {
            @Override public void run() {
                settings.edit().putBoolean("zoom", !zoom).apply();
                dropSpare();
                for (Session s : sessions) {
                    for (WebView p : s.pages) {
                        for (int i = 0; zoom && i < 20 && p.zoomOut(); i++) { } // back to normal size first
                        p.getSettings().setSupportZoom(!zoom);
                        p.getSettings().setBuiltInZoomControls(!zoom);
                    }
                }
            }
        });
        final boolean pal = settings.getBoolean("buddy", true);
        m.row(pal ? "Hide the helper buddy" : "Show the helper buddy", new Runnable() {
            @Override public void run() {
                settings.edit().putBoolean("buddy", !pal).apply();
                updateBuddy();
            }
        });
        if (pal) {
            final boolean out = mayGoOutside();
            m.row(out ? "Keep the buddy inside the app" : "Let the buddy out over other apps", new Runnable() {
                @Override public void run() {
                    if (out) settings.edit().putBoolean("buddyOut", false).apply();
                    else letBuddyOut();
                }
            });
        }
        m.row(light ? "Dark mode" : "Light mode", new Runnable() {
            @Override public void run() { setLight(!light); }
        });
        final boolean skin = settings.getBoolean("skin", true);
        m.row(skin ? "Use Perchance\u2019s original look" : "Use the app\u2019s look on Perchance\u2019s tools", new Runnable() {
            @Override public void run() {
                settings.edit().putBoolean("skin", !skin).apply();
                dropSpare();
                for (Session s : sessions) {
                    for (WebView p : s.pages) ask(p, "skin(" + !skin + ")", null);
                }
            }
        });
        final boolean onPage = settings.getBoolean("pageButtons", false);
        m.row(onPage ? "Move floating buttons into the menu" : "Keep floating buttons on the page", new Runnable() {
            @Override public void run() {
                settings.edit().putBoolean("pageButtons", !onPage).apply();
                dropSpare();
                for (Session s : sessions) {
                    for (WebView p : s.pages) ask(p, "floats(" + onPage + ")", null);
                }
            }
        });
        final boolean barShown = settings.getBoolean("perchanceBar", false);
        m.row(barShown ? "Hide Perchance\u2019s own bar" : "Show Perchance\u2019s own bar", new Runnable() {
            @Override public void run() {
                settings.edit().putBoolean("perchanceBar", !barShown).apply();
                dropSpare();
                for (Session s : sessions) {
                    for (WebView p : s.pages) ask(p, "bar(" + !barShown + ")", null);
                }
            }
        });
        m.row("What\u2019s new", new Runnable() {
            @Override public void run() {
                goHome("changes");
                updater.check(new Updater.Answer() {
                    @Override public void say(String text) { if (text.startsWith("Couldn't")) toast(text); }
                }, false);
            }
        });
        m.row("Check for updates", new Runnable() {
            @Override public void run() {
                toast("Checking\u2026");
                updater.check(new Updater.Answer() {
                    @Override public void say(String text) { toast(text); }
                });
            }
        });
        m.row("Keep building in the background", new Runnable() {
            @Override public void run() { askToRunFreely(false); }
        });
        m.row("Copy a problem report", new Runnable() {
            @Override public void run() { copyReport(w); }
        });
        m.show();
    }

    /** Describes the current page's layout and errors, to paste into a chat when something breaks. */
    private void copyReport(final WebView w) {
        ask(w, "report()", new ValueCallback<Object>() {
            @Override public void onReceiveValue(Object v) {
                String web = "?";
                try {
                    Object info = WebView.class.getMethod("getCurrentWebViewPackage").invoke(null);
                    web = ((android.content.pm.PackageInfo) info).versionName;
                } catch (Exception ignored) { }
                StringBuilder b = new StringBuilder("Perchance Pocket " + Updater.installed(MainActivity.this) + " (" + Updater.code(MainActivity.this) + "), Android ")
                        .append(Build.VERSION.RELEASE).append(", ").append(Build.MODEL)
                        .append(", web view ").append(web)
                        .append("\npage: ").append(Library.key(w.getUrl()))
                        .append("\nframe script: ").append(FrameScript.status)
                        .append("\npage script: ").append(v == null ? "NOT RUNNING" : "running");
                b.append("\nruns freely: ").append(runsFreely()).append("\nbuilds:\n").append(WorkService.trail(MainActivity.this));
                for (String e : state(w).errors) b.append("\nerror: ").append(e);
                if (v != null) b.append("\n").append(v);
                copy(b.toString(), "Report copied. Paste it into the chat.");
            }
        });
    }

    private void copy(String text, String done) {
        ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE))
                .setPrimaryClip(ClipData.newPlainText("Perchance Pocket", text));
        toast(done);
    }

    /** A plain text menu that slides up from the bottom. */
    private final class Sheet {
        private final Dialog d = new Dialog(MainActivity.this);
        private final LinearLayout list = new LinearLayout(MainActivity.this);

        Sheet(String title) {
            d.requestWindowFeature(Window.FEATURE_NO_TITLE);
            list.setOrientation(LinearLayout.VERTICAL);
            list.setPadding(0, dp(10), 0, dp(14) + bottomRoom);
            TextView t = new TextView(MainActivity.this);
            t.setText(title);
            t.setTextColor(GREY);
            t.setTextSize(14);
            t.setMaxLines(2);
            t.setEllipsize(TextUtils.TruncateAt.END);
            t.setPadding(dp(24), dp(12), dp(24), dp(8));
            list.addView(t);
        }

        void line() {
            View v = new View(MainActivity.this);
            v.setBackgroundColor(colour(0xFF2E2D33));
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, dp(1)));
            p.setMargins(dp(24), dp(6), dp(24), dp(6));
            list.addView(v, p);
        }

        void title(String text) {
            TextView t = new TextView(MainActivity.this);
            t.setText(text);
            t.setTextColor(GREY);
            t.setTextSize(14);
            t.setPadding(dp(24), dp(16), dp(24), dp(2));
            list.addView(t);
        }

        void row(String text, Runnable action) {
            list.addView(item(text, action), new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }

        /** Two short items side by side. */
        void pair(String a, Runnable doA, String b, Runnable doB) {
            LinearLayout line = new LinearLayout(MainActivity.this);
            line.addView(item(a, doA), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            line.addView(item(b, doB), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            list.addView(line);
        }

        private TextView item(String text, final Runnable action) {
            TextView t = new TextView(MainActivity.this);
            t.setText(text);
            t.setTextColor(WHITE);
            t.setTextSize(17);
            t.setGravity(Gravity.CENTER_VERTICAL);
            t.setMinHeight(dp(50));
            t.setPadding(dp(24), 0, dp(8), 0);
            t.setBackgroundResource(rippleId(android.R.attr.selectableItemBackground));
            t.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    d.dismiss();
                    action.run();
                }
            });
            return t;
        }

        void show() {
            if (isFinishing()) return;
            ScrollView scroll = new ScrollView(MainActivity.this);
            scroll.setFitsSystemWindows(true);
            scroll.addView(list);
            d.setContentView(scroll);
            Window win = d.getWindow();
            android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
            bg.setColor(colour(light ? 0xFF151517 : 0xFF19181D));
            float r = dp(20);
            bg.setCornerRadii(new float[] {r, r, r, r, 0, 0, 0, 0});
            win.setBackgroundDrawable(bg);
            win.setGravity(Gravity.BOTTOM);
            win.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT);
            d.show();
        }
    }

    private static String friendly(String label) {
        String low = label.toLowerCase();
        if (low.equals("edit")) return "Edit with AI helper";
        if (low.equals("save")) return "Save generator";
        if (low.equals("settings")) return "Generator settings";
        return label.substring(0, 1).toUpperCase() + label.substring(1);
    }

    /** Presses one of Perchance's own buttons, or shows the menu if this page doesn't have it. */
    private void tapOrMenu(final WebView w, String label) {
        allowWindows(w);
        ask(w, "tap(" + JSONObject.quote(label) + ")", new ValueCallback<Object>() {
            @Override public void onReceiveValue(Object ok) {
                if (!Boolean.TRUE.equals(ok) && isShown(w)) showMenu();
            }
        });
    }

    /** Lets Perchance open a window for the next few seconds, because the user asked for it in the menu. */
    private void allowWindows(final WebView w) {
        menuTapUntil = System.currentTimeMillis() + 3000;
        w.getSettings().setJavaScriptCanOpenWindowsAutomatically(true);
        w.postDelayed(new Runnable() {
            @Override public void run() {
                if (sessionOf(w) != null) w.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
            }
        }, 3000);
    }

    /** Calls a function of assets/page-ui.js in the page and returns what it answers. */
    private void ask(WebView w, String call, final ValueCallback<Object> then) {
        w.evaluateJavascript("window.__sparkUI ? JSON.stringify(__sparkUI." + call + ") : null",
                new ValueCallback<String>() {
            @Override public void onReceiveValue(String raw) {
                if (then == null) return;
                Object out = null;
                try {
                    Object text = new JSONTokener(raw).nextValue();
                    if (text instanceof String) out = new JSONTokener((String) text).nextValue();
                } catch (JSONException ignored) { }
                then.onReceiveValue(out);
            }
        });
    }

    // ---------------------------------------------------------------- editor panels

    /** What the Save tab says. Goes back to "Save" after a moment, unless it's 0. */
    private void saveWord(final WebView w, final String word, int moment) {
        final PageState st = state(w);
        st.save = word;
        if (isShown(w)) updateBar();
        if (moment > 0) {
            w.postDelayed(new Runnable() {
                @Override public void run() {
                    if (!word.equals(st.save)) return;
                    st.save = "Save";
                    if (isShown(w)) updateBar();
                }
            }, moment);
        }
    }

    private void showPanel(final String name) {
        if (current == null) return;
        final WebView w = current.top();
        if (name.equals("save")) {
            hideKeyboard();
            allowWindows(w);
            ask(w, "save()", new ValueCallback<Object>() {
                @Override public void onReceiveValue(Object how) {
                    if (sessionOf(w) == null) return;
                    if ("none".equals(how) || how == null) toast("Perchance isn't ready to save yet. Try again in a moment.");
                    else if ("saved".equals(how)) saveWord(w, "Saved", 2500);
                    else if ("saving".equals(how)) toast("Still saving. Keep this page open.");
                    else saveWord(w, "Saving\u2026", 0);
                }
            });
            return;
        }
        state(w).panel = name;
        hideKeyboard();
        updateBar();
        updateBuddy();
        ask(w, "panel('" + name + "')", null);
        // The editor can take a moment to appear. If the panel never turns up, show everything.
        w.postDelayed(new Runnable() {
            @Override public void run() {
                if (sessionOf(w) == null || !state(w).editing || !name.equals(state(w).panel)) return;
                ask(w, "showing()", new ValueCallback<Object>() {
                    @Override public void onReceiveValue(Object ok) {
                        if (Boolean.TRUE.equals(ok) || sessionOf(w) == null || !name.equals(state(w).panel)) return;
                        state(w).panel = "all";
                        ask(w, "panel('all')", null);
                        if (isShown(w)) {
                            updateBar();
                            toast("Couldn't open that panel, so here's the full editor");
                        }
                    }
                });
            }
        }, 10000);
    }

    /** Lets assets/page-ui.js say what is happening on the page. */
    private final class PageBridge {
        private final WebView w;
        PageBridge(WebView w) { this.w = w; }
        @JavascriptInterface public void login(String token, final boolean in) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() { setLoggedIn(in); }
            });
        }
        @JavascriptInterface public void report(String token) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() { if (sessionOf(w) != null) copyReport(w); }
            });
        }
        /** Opens one of your generators from the account screen. */
        @JavascriptInterface public void open(String token, final String url) {
            if (!pageToken.equals(token) || !Library.isPerchance(url)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null) return;
                    if (state(w).accountOnly) leaveAccount(w);
                    else ask(w, "closeSheet()", null);
                    MainActivity.this.open(url);
                }
            });
        }
        /** The AI helper started or finished working. */
        @JavascriptInterface public void helper(String token, final boolean on) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null || state(w).busy == on) return;
                    final PageState st = state(w);
                    st.busy = on;
                    long clock = android.os.SystemClock.elapsedRealtime();
                    if (on) {
                        st.busySince = clock;
                        st.doing = "";
                    } else {
                        st.tookTime = clock - st.busySince;
                    }
                    if (on) st.stopped = false;
                    st.unseen = !on;
                    boolean here = isShown(w) && browser.getVisibility() == View.VISIBLE;
                    if (isShown(w)) updateBar();
                    if (!on && !front) {
                        WorkService.finished(MainActivity.this, nameOf(w), st.stopped);
                        // Time for Perchance to store its draft, then the page rests like the others.
                        w.postDelayed(new Runnable() {
                            @Override public void run() {
                                if (front || sessionOf(w) == null || st.busy || st.forAgent()) return;
                                w.dispatchWindowVisibilityChanged(View.INVISIBLE);
                                w.onPause();
                            }
                        }, 8000);
                    } else if (!on && !settings.getBoolean("buddy", true)) {
                        if (!(here && st.panel.equals("ai"))) toast("The AI helper has finished");
                        st.unseen = false;
                    }
                    updateBuddy();
                }
            });
        }
        /** What the helper is doing right now, such as "Editing index.html". */
        @JavascriptInterface public void doing(String token, final String words) {
            if (!pageToken.equals(token) || words == null) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) != null) state(w).doing = words.length() > 60 ? words.substring(0, 60) : words;
                }
            });
        }
        /** How a save is going: saving, saved, done, slow, stuck, unsure, or asked (Perchance opened a window instead). */
        @JavascriptInterface public void saving(String token, final String what) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null) return;
                    if (what.equals("saving")) saveWord(w, "Saving\u2026", 0);
                    else if (what.equals("saved")) saveWord(w, "Saved", 2500);
                    else if (what.equals("done")) saveWord(w, "Done", 2500);
                    else if (what.equals("slow")) toast("Big pages take a while to save. Keep this page open.");
                    else {
                        saveWord(w, "Save", 0);
                        if (what.equals("unsure")) toast("Perchance didn't confirm the save. Try Save once more.");
                        if (what.equals("stuck")) toast("Perchance hasn't finished saving after 4 minutes. Copy your code from the Code and HTML tabs to be safe, then try again.");
                    }
                }
            });
        }
        // ---- use your own AI (assets/agent-ui.js)
        @JavascriptInterface public void copy(String token, final String text) {
            if (!pageToken.equals(token) || text == null) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        MainActivity.this.copy(text, "Copied");
                    } catch (RuntimeException e) { // more than Android can pass between apps
                        shareText(text, true);
                    }
                }
            });
        }
        @JavascriptInterface public void share(String token, final String text) {
            if (!pageToken.equals(token) || text == null) return;
            runOnUiThread(new Runnable() {
                @Override public void run() { shareText(text, false); }
            });
        }
        /** Only when "Paste its answer" is tapped. */
        @JavascriptInterface public void paste(String token) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (!isShown(w)) return;
                    String text = "";
                    ClipData c = ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).getPrimaryClip();
                    if (c != null && c.getItemCount() > 0) {
                        CharSequence s = c.getItemAt(0).coerceToText(MainActivity.this);
                        if (s != null) text = s.toString();
                    }
                    ask(w, "pasted(" + JSONObject.quote(text) + ")", null);
                }
            });
        }
        @JavascriptInterface public void link(String token, final boolean on) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null) return;
                    if (on) startLink(w); else stopLink(null);
                }
            });
        }
        @JavascriptInterface public void linkState(String token) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() { tellLink(w, null); }
            });
        }
        /** One step of the folder sync. The answer goes back with its number. */
        @JavascriptInterface public void folder(String token, final int n, final String op, final String path, final String text) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null) return;
                    if (state(w).folder == null) state(w).folder = new FolderSync(MainActivity.this);
                    if (op.equals("pick")) {
                        if (!isShown(w)) return;
                        folderFor = w;
                        folderCall = n;
                        try {
                            startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                                    | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION), PICK_SYNC);
                        } catch (ActivityNotFoundException e) {
                            folderFor = null;
                            folderSays(w, n, false, "\"No app on this phone can pick folders\"");
                        }
                        return;
                    }
                    if (op.equals("keep")) keepForAgent(w, LINK_MINUTES, true);
                    if (op.equals("stop")) {
                        state(w).folderUntil = 0;
                        updateBuddy();
                    }
                    folderWork(w, n, op, path, text);
                }
            });
        }
        /** The page's answer to one of the agent's requests. */
        @JavascriptInterface public void served(String token, int number, boolean ok, String answer) {
            if (!pageToken.equals(token)) return;
            Waiting q;
            synchronized (waiting) { q = waiting.remove(number); }
            if (q == null) return;
            q.ok = ok;
            q.answer = answer;
            q.done.countDown();
        }
        /** The helper says its connection was lost. */
        @JavascriptInterface public void cut(String token, final String words) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null) return;
                    WorkService.trail(MainActivity.this, "helper says: " + words);
                    if (front && longestPause > 8000) askToRunFreely(true);
                }
            });
        }
        /** You pressed Stop. The helper reports that it has ended just after this. */
        @JavascriptInterface public void stopped(String token) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() { if (sessionOf(w) != null) state(w).stopped = true; }
            });
        }
        @JavascriptInterface public void panel(String token, final String name) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null) return;
                    state(w).panel = name;
                    if (isShown(w)) updateBar();
                    updateBuddy();
                }
            });
        }
        /**
         * The page can be seen as it should be. frame: the generator itself. page: Perchance's page
         * around it, without its bar. all: a page with no generator in it, or the editor.
         */
        @JavascriptInterface public void ready(String token, final String what) {
            if (!pageToken.equals(token) && !saver.token.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null || !state(w).veiled) return;
                    final PageState st = state(w);
                    if (what.equals("frame")) st.frameReady = true;
                    if (what.equals("page")) st.pageReady = true;
                    if (what.equals("all") || (st.frameReady && st.pageReady)) {
                        lift(w);
                    } else if (st.frameReady) {
                        final int load = st.loads;
                        w.postDelayed(new Runnable() {
                            @Override public void run() { if (st.loads == load) lift(w); }
                        }, 1500);
                    }
                }
            });
        }
        /** The forum's own bar: home, menu, or whether it holds the app's buttons now (joined, apart). */
        @JavascriptInterface public void forum(String token, final String what) {
            if (!saver.token.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null || !Library.key(w.getUrl()).equals("https://perchance.org/forum")) return;
                    if (what.equals("joined") || what.equals("apart")) {
                        state(w).joined = what.equals("joined");
                        if (isShown(w) && browser.getVisibility() == View.VISIBLE && !state(w).sheet && fullscreenView == null) showDots();
                    } else if (!isShown(w)) {
                        return;
                    } else if (what.equals("home")) {
                        goHome("home");
                    } else if (what.equals("menu")) {
                        showMenu();
                    }
                }
            });
        }
        /** Sent once by a generator when you type in it. */
        @JavascriptInterface public void used(String token) {
            if (!saver.token.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() { state(w).used = true; }
            });
        }
        @JavascriptInterface public void floats(String token, final String names) {
            if (!saver.token.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null) return;
                    try {
                        state(w).floats = new JSONArray(names);
                    } catch (JSONException ignored) { }
                }
            });
        }
        /**
         * What happened to one of Perchance's windows. open, closed; none: a button opened no window;
         * busy: Perchance is still working on a login; in, out: you are now logged in or out;
         * unsure: no answer, so look again on a fresh page.
         */
        @JavascriptInterface public void sheet(String token, final String what) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null) return;
                    PageState st = state(w);
                    st.sheet = what.equals("open") || what.equals("busy");
                    if (what.equals("in") || what.equals("out")) {
                        setLoggedIn(what.equals("in"));
                        toast(what.equals("in") ? "You're logged in" : "You're logged out");
                    }
                    if (what.equals("busy")) hideKeyboard();
                    if (st.accountOnly && !st.sheet && !st.accountDone) {
                        if (what.equals("unsure")) {
                            st.accountDone = true;
                            cover("Checking your login\u2026");
                            w.reload();
                            return;
                        }
                        if (what.equals("none")) toast("Perchance's login didn't open. Try again in a moment.");
                        leaveAccount(w);
                        return;
                    }
                    if (what.equals("unsure")) toast("Perchance hasn't answered. Reload the page to see if you're logged in.");
                    if (isShown(w)) {
                        uncoverWhenDrawn(w);
                        if (st.sheet) button.setVisibility(View.GONE);
                        else if (browser.getVisibility() == View.VISIBLE) showDots();
                        updateBuddy();
                    }
                }
            });
        }
        @JavascriptInterface public void editing(String token, final boolean on) {
            if (!pageToken.equals(token)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (sessionOf(w) == null || state(w).editing == on) return;
                    state(w).editing = on;
                    if (!on) endAgentLater(w);
                    if (isShown(w)) {
                        updateBar();
                        if (on) showPanel(state(w).panel);
                    }
                    updateBuddy();
                }
            });
        }
    }

    // ---------------------------------------------------------------- your own agent

    /** A request that waits for the page's answer. */
    private static final class Waiting {
        final java.util.concurrent.CountDownLatch done = new java.util.concurrent.CountDownLatch(1);
        volatile boolean ok;
        volatile String answer;
    }

    private static final int LINK_MINUTES = 120;
    private final java.util.HashMap<Integer, Waiting> waiting = new java.util.HashMap<Integer, Waiting>();
    private final java.util.concurrent.atomic.AtomicInteger asked = new java.util.concurrent.atomic.AtomicInteger();
    private AgentLink link;
    /** The page the link works on, and the page a folder is being picked for. */
    private WebView linkPage, folderFor;
    private int linkCalls;
    private String linkLast = "";
    /** The background service is running for your agent. */
    private boolean serving;

    private WebView agentPage() {
        for (Session s : sessions) for (WebView w : s.pages) if (state(w).forAgent()) return w;
        return null;
    }

    private final Runnable agentRest = new Runnable() {
        @Override public void run() {
            long now = android.os.SystemClock.elapsedRealtime();
            for (Session s : sessions) {
                for (WebView w : s.pages) {
                    PageState st = state(w);
                    if (st.folderUntil > 0 && st.folderUntil <= now) st.folderUntil = 0;
                    if (st.linkUntil == 0 || st.linkUntil > now) continue;
                    if (w == linkPage) stopLink("It turned itself off after two hours without requests.");
                    st.linkUntil = 0;
                }
            }
            settlePages();
            updateBuddy();
            if (agentPage() != null) root.postDelayed(this, 60000);
        }
    };

    /** Keeps a page running in the background while your agent, in another app, works on it. */
    private void keepForAgent(WebView w, int minutes, boolean forFolder) {
        boolean first = agentPage() == null;
        long until = android.os.SystemClock.elapsedRealtime() + minutes * 60000L;
        if (forFolder) state(w).folderUntil = until;
        else state(w).linkUntil = until;
        WorkService.renew();
        if (!first) return;
        root.removeCallbacks(agentRest);
        root.postDelayed(agentRest, 60000);
        updateBuddy();
    }

    /** The link and the folder end with the editor. Not at once, because a reload passes through here too. */
    private void endAgentLater(final WebView w) {
        if (!state(w).forAgent()) return;
        w.postDelayed(new Runnable() {
            @Override public void run() {
                if (sessionOf(w) == null || state(w).editing || !state(w).forAgent()) return;
                if (w == linkPage) stopLink(null);
                state(w).linkUntil = state(w).folderUntil = 0;
                settlePages();
                updateBuddy();
            }
        }, 15000);
    }

    private void startLink(final WebView w) {
        if (link != null && linkPage == w) {
            tellLink(w, null);
            return;
        }
        stopLink(null);
        String key = settings.getString("agentKey", "");
        if (key.isEmpty()) {
            byte[] b = new byte[24];
            new java.security.SecureRandom().nextBytes(b);
            key = android.util.Base64.encodeToString(b, android.util.Base64.URL_SAFE | android.util.Base64.NO_WRAP | android.util.Base64.NO_PADDING);
            settings.edit().putString("agentKey", key).apply();
        }
        AgentLink l = new AgentLink(new AgentLink.Host() {
            @Override public String run(String tool, JSONObject args) throws Exception { return askPage(w, tool, args); }
            @Override public void used(final String tool) {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (linkPage != w || sessionOf(w) == null) return;
                        linkCalls++;
                        linkAt = android.os.SystemClock.elapsedRealtime();
                        updateOutside();
                        root.removeCallbacks(outsideLater);
                        root.postDelayed(outsideLater, 21000);
                        linkLast = tool.isEmpty() ? "list of tools" : tool;
                        keepForAgent(w, LINK_MINUTES, false);
                        tellLink(w, null);
                    }
                });
            }
        }, key);
        try {
            l.start();
        } catch (java.io.IOException e) {
            tellLink(w, "The link couldn't start: " + e.getMessage());
            return;
        }
        link = l;
        linkPage = w;
        linkCalls = 0;
        linkLast = "";
        linkBegan = android.os.SystemClock.elapsedRealtime();
        keepForAgent(w, LINK_MINUTES, false);
        tellLink(w, null);
    }

    private void stopLink(String why) {
        if (link == null) return;
        link.stop();
        link = null;
        WebView w = linkPage;
        linkPage = null;
        synchronized (waiting) {
            for (Waiting q : waiting.values()) {
                q.answer = "The link was turned off in Perchance Pocket";
                q.done.countDown();
            }
            waiting.clear();
        }
        if (w == null || sessionOf(w) == null) return;
        state(w).linkUntil = 0;
        tellLink(w, why);
        if (!front && !state(w).busy && !state(w).forAgent()) w.dispatchWindowVisibilityChanged(View.INVISIBLE);
        settlePages();
        updateBuddy();
    }

    private void tellLink(WebView w, String why) {
        if (sessionOf(w) == null) return;
        try {
            JSONObject o = new JSONObject().put("on", link != null && linkPage == w);
            if (why != null) o.put("why", why);
            else if (link != null && linkPage != w) o.put("why", "It's on for another open page. Turning it on here moves it.");
            if (link != null && linkPage == w) {
                o.put("calls", linkCalls).put("last", linkLast).put("how", link.instructions(nameOf(w))).put("mcp", link.setup());
            }
            ask(w, "linked(" + o + ")", null);
        } catch (JSONException ignored) { }
    }

    /** Called by the link, away from the main thread. Waits for the page. */
    private String askPage(final WebView w, final String tool, final JSONObject args) throws Exception {
        final int n = asked.incrementAndGet();
        Waiting q = new Waiting();
        synchronized (waiting) { waiting.put(n, q); }
        final String call = "serve(" + n + "," + JSONObject.quote(tool) + "," + args.toString().replace("\u2028", "\\u2028").replace("\u2029", "\\u2029") + ")";
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (sessionOf(w) == null || linkPage != w) { // closed or moved in the meantime
                    Waiting q;
                    synchronized (waiting) { q = waiting.remove(n); }
                    if (q == null) return;
                    q.answer = "The page is no longer open in Perchance Pocket";
                    q.done.countDown();
                    return;
                }
                ask(w, call, new ValueCallback<Object>() {
                    @Override public void onReceiveValue(Object ok) {
                        if (Boolean.TRUE.equals(ok)) return;
                        Waiting q;
                        synchronized (waiting) { q = waiting.remove(n); }
                        if (q == null) return;
                        q.answer = "The page is still loading. Try again in a few seconds.";
                        q.done.countDown();
                    }
                });
            }
        });
        boolean came = q.done.await(110, java.util.concurrent.TimeUnit.SECONDS);
        synchronized (waiting) { waiting.remove(n); }
        if (!came) throw new java.io.IOException("No answer from the page after 110 seconds. It may still be working on it.");
        if (!q.ok) throw new java.io.IOException(q.answer);
        return q.answer;
    }

    // the app's own folder sync
    private int folderCall;
    private final java.util.concurrent.ExecutorService folderThread = java.util.concurrent.Executors.newSingleThreadExecutor();

    private void folderSays(final WebView w, final int n, final boolean ok, final String json) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (sessionOf(w) != null) ask(w, "foldered(" + n + "," + ok + "," + json + ")", null);
            }
        });
    }

    private void folderWork(final WebView w, final int n, final String op, final String path, final String text) {
        if (op.equals("again")) keepForAgent(w, LINK_MINUTES, true);
        // Each page has its own folder, named after its address.
        String name = Uri.parse(w.getUrl() == null ? "" : w.getUrl()).getLastPathSegment();
        name = name == null ? "" : name.replaceAll("[^A-Za-z0-9_-]", "");
        final FolderSync folder = state(w).folder;
        final String page = name.isEmpty() ? "page" : name.matches("[A-Za-z0-9].*") ? name : "page" + name;
        folderThread.execute(new Runnable() {
            @Override public void run() {
                try {
                    String out = "true";
                    if (op.equals("again")) out = folder.open(page).toString();
                    else if (op.equals("list")) out = folder.list().toString();
                    else if (op.equals("read")) out = JSONObject.quote(folder.read(path));
                    else if (op.equals("write")) folder.write(path, text);
                    else if (op.equals("last")) out = JSONObject.quote(folder.last());
                    folderSays(w, n, true, out);
                } catch (Exception e) {
                    folderSays(w, n, false, JSONObject.quote(e.getMessage() == null ? "The folder didn't answer" : e.getMessage()));
                }
            }
        });
    }

    /** Long text goes as a file, because most apps can't take it otherwise. */
    private void shareText(final String text, boolean tooLong) {
        Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain");
        if (text.length() <= 90000 && !tooLong) {
            i.putExtra(Intent.EXTRA_TEXT, text);
        } else {
            Uri file = saver.textFile("perchance-page.txt", text);
            if (file == null) {
                toast("Couldn't make a file of your code");
                return;
            }
            i.putExtra(Intent.EXTRA_STREAM, file).putExtra(Intent.EXTRA_TEXT, "Please do what the attached file asks.")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).setClipData(ClipData.newRawUri("", file));
            toast(tooLong ? "Too long to copy, so share it as a file" : "It's long, so it goes as a file");
        }
        startOutside(Intent.createChooser(i, "Give it to your AI app"));
    }

    // ---------------------------------------------------------------- web pages

    /** A page whose helper is building, or that your own agent works on, isn't told when the app goes out of sight, or it would slow right down. */
    private static final class PageView extends WebView {
        PageView(Context c) { super(c); }
        @Override protected void onWindowVisibilityChanged(int v) {
            PageState st = (PageState) getTag();
            super.onWindowVisibilityChanged(st != null && (st.busy || st.forAgent()) ? View.VISIBLE : v);
        }
    }

    private WebView newPage() {
        final WebView w = new PageView(this);
        w.setTag(new PageState());
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setSupportMultipleWindows(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        boolean zoom = settings.getBoolean("zoom", false);
        s.setSupportZoom(zoom);
        s.setBuiltInZoomControls(zoom);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);
        try { // the page's own process matters as much as the app does, also out of sight
            WebView.class.getMethod("setRendererPriorityPolicy", int.class, boolean.class).invoke(w, 2, false);
        } catch (Exception ignored) { }
        w.addJavascriptInterface(saver, "SparkdeckSave");
        w.addJavascriptInterface(voice, "SparkdeckVoice");
        w.addJavascriptInterface(new PageBridge(w), "SparkdeckPage");
        FrameScript.install(w, frameScript.replace("%FLOATS%",
                String.valueOf(!settings.getBoolean("pageButtons", false)))
                .replace("%SKIN%", String.valueOf(settings.getBoolean("skin", true)))
                + "\n" + currentPageScript(), PERCHANCE);
        w.setWebViewClient(new PageClient());
        w.setWebChromeClient(new PageChrome());
        w.setDownloadListener(new DownloadListener() {
            @Override public void onDownloadStart(String url, String agent, String disposition,
                    String mime, long length) {
                if (url.startsWith("data:")) saver.saveDataUrl(url, "");
                else if (url.startsWith("http")) downloadUrl(url, disposition, mime);
                else if (url.startsWith("blob:https://") && Library.isPerchance(w.getUrl())) ask(w, "saveBlob(" + JSONObject.quote(url) + ")", null);
                else toast("Couldn't save that file. Long-press the image instead, "
                            + "or use Open in browser.");
                Session s = sessionOf(w);
                // A window that was opened only to download something would stay blank.
                if (s != null && s.pages.size() > 1 && w.getUrl() == null) closeTopPage(s);
            }
        });
        w.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) {
                WebView.HitTestResult hit = w.getHitTestResult();
                String src = hit == null ? null : hit.getExtra();
                if (src == null || hit.getType() != WebView.HitTestResult.IMAGE_TYPE) return false;
                if (!src.startsWith("data:image") && !src.startsWith("https:")) return false;
                saver.offerImage(src);
                return true;
            }
        });
        pageHolder.addView(w, match());
        return w;
    }

    private String currentPageScript() {
        return pageScript.replace("%HIDE%", String.valueOf(!settings.getBoolean("perchanceBar", false)));
    }

    private final class PageClient extends WebViewClient {
        // Android 7+ calls this one. It isn't in the API 23 stubs, hence no @Override.
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            boolean ours = handleLink(v, r.getUrl().toString(), r.isForMainFrame(), r.hasGesture());
            if (!ours && r.isForMainFrame()) leaveFor(v, r.getUrl().toString());
            return ours;
        }
        @Override public void doUpdateVisitedHistory(WebView v, String url, boolean reload) {
            state(v).url = url;
        }
        @Override public void onPageStarted(WebView v, String url, Bitmap icon) {
            state(v).url = url;
            state(v).used = false;
            state(v).muted = false;
            state(v).errors.clear();
            state(v).editing = false;
            endAgentLater(v);
            state(v).sheet = false;
            state(v).busy = false;
            state(v).save = "Save";
            state(v).unseen = false;
            v.post(buddyLater);
            if (state(v).accountOnly && !state(v).thenAccount) {
                if (Library.key(url).equals("https://perchance.org/welcome")) {
                    // Perchance reloads after a login. Cover that, then go back to Home.
                    state(v).accountDone = true;
                    if (isShown(v)) cover(state(v).wasIn ? "One moment\u2026" : "Logging you in\u2026");
                } else {
                    state(v).accountOnly = false; // moved on to a real page, so keep it open
                    uncover();
                }
            }
            state(v).floats = new JSONArray();
            state(v).joined = false;
            if (Library.isPerchance(url) && !state(v).accountOnly) drape(v);
            else lift(v);
            if (isShown(v)) {
                // An account window hides the menu button, so bring it back on the next page.
                if (!state(v).accountOnly && browser.getVisibility() == View.VISIBLE) showDots();
                clearError(v);
                updateBar();
            } else {
                state(v).failed = false;
            }
        }
        @Override public void onPageFinished(WebView v, String url) {
            if (Library.isPerchance(url) && !state(v).failed && !state(v).accountOnly) {
                library.addFirst(Library.RECENTS, url, Library.tidyTitle(v.getTitle(), url));
                library.opened(url);
            }
            if (Library.isPerchance(url)) {
                // Does nothing when the script already ran at the start of the page.
                v.evaluateJavascript(currentPageScript(), null);
                if (state(v).accountOnly && state(v).accountDone) settleAccount(v, 0);
                if (state(v).thenAccount && !state(v).failed) {
                    state(v).thenAccount = false;
                    final WebView page = v;
                    v.postDelayed(new Runnable() {
                        @Override public void run() { if (isShown(page)) askAccount(page); }
                    }, 700);
                }
            }
            if (isShown(v)) updateBar();
            final WebView page = v;
            final int load = state(v).loads;
            v.postDelayed(new Runnable() {
                @Override public void run() { if (state(page).loads == load) lift(page); }
            }, 4000);
        }
        @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (!r.isForMainFrame()) return;
            state(v).failed = true;
            lift(v);
            if (isShown(v)) uncover();
            if (isShown(v)) {
                errorView.setVisibility(View.VISIBLE);
                errorView.bringToFront();
            }
        }
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            return restartAfterCrash();
        }
    }

    private boolean handleLink(WebView v, String url, boolean mainFrame, boolean tapped) {
        String scheme = String.valueOf(Uri.parse(url).getScheme()).toLowerCase();
        if (scheme.equals("https") || scheme.equals("about") || scheme.equals("blob")
                || scheme.equals("data") || scheme.equals("javascript")) return false;
        if (scheme.equals("http")) {
            if (mainFrame) v.loadUrl("https" + url.substring(4));
            return true;
        }
        if (!tapped) return true;
        if (scheme.equals("intent")) {
            // Never start an app a page names; only follow its web fallback.
            try {
                String back = Intent.parseUri(url, Intent.URI_INTENT_SCHEME)
                        .getStringExtra("browser_fallback_url");
                if (back != null && back.startsWith("https:")) v.loadUrl(back);
            } catch (URISyntaxException ignored) { }
        } else if (scheme.equals("mailto") || scheme.equals("tel") || scheme.equals("market")) {
            startOutside(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        }
        return true;
    }

    private final class PageChrome extends WebChromeClient {
        @Override public boolean onConsoleMessage(ConsoleMessage m) {
            if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                String text = m.message();
                ArrayList<String> errors = null;
                for (Session o : sessions) {
                    // Android doesn't say which page this is from, but only the one in front runs freely.
                    if (isShown(o.top())) errors = state(o.top()).errors;
                }
                if (errors == null) return false;
                errors.add((text.length() > 200 ? text.substring(0, 200) : text)
                        + " (line " + m.lineNumber() + ")");
                if (errors.size() > 16) errors.remove(8); // keep the first few, which usually explain the rest
            }
            return false;
        }
        @Override public boolean onJsAlert(WebView v, String url, String message, JsResult r) {
            if (quiet(v, message, r)) return true;
            return say(v, message, null, r, false);
        }
        @Override public boolean onJsConfirm(WebView v, String url, String message, JsResult r) {
            if (quiet(v, null, r)) return true;
            return say(v, message, null, r, true);
        }
        @Override public boolean onJsPrompt(WebView v, String url, String message, String value, JsPromptResult r) {
            if (quiet(v, null, r)) return true;
            return say(v, message, value == null ? "" : value, r, true);
        }
        @Override public boolean onJsBeforeUnload(WebView v, String url, String message, JsResult r) {
            if (!isShown(v)) {
                r.confirm();
                return true;
            }
            return say(v, "Leave this page? Anything you haven't saved will be lost.", null, r, true);
        }
        @Override public void onProgressChanged(WebView v, int p) {
            if (isShown(v)) updateBar();
        }
        @Override public void onReceivedTitle(WebView v, String title) {
            if (isShown(v)) updateBar();
        }
        @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean tapped, Message result) {
            Session s = sessionOf(v);
            if (s == null || (!tapped && System.currentTimeMillis() > menuTapUntil)) return false;
            WebView w = newPage();
            s.pages.add(w);
            drape(w);
            ((WebView.WebViewTransport) result.obj).setWebView(w);
            result.sendToTarget();
            if (current == s && browser.getVisibility() == View.VISIBLE) showSession(s);
            return true;
        }
        @Override public void onCloseWindow(WebView v) {
            Session s = sessionOf(v);
            if (s != null && s.pages.size() > 1 && s.top() == v) closeTopPage(s);
        }
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = cb;
            if (p.getMode() == 2 && state(v).editing) { // MODE_OPEN_FOLDER: Perchance's folder sync
                try {
                    folderFor = v;
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                            | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION), PICK_FOLDER);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    toast("No app on this phone can pick folders");
                    return false;
                }
                return true;
            }
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE);
            List<String> types = new ArrayList<String>();
            boolean onlyMime = true;
            for (String group : p.getAcceptTypes()) {
                for (String t : group.split(",")) {
                    t = t.trim();
                    if (t.isEmpty()) continue;
                    if (t.matches("[\\w.+*-]+/[\\w.+*-]+")) types.add(t);
                    else onlyMime = false; // ".json" and similar: show every file instead
                }
            }
            i.setType(onlyMime && types.size() == 1 ? types.get(0) : "*/*");
            if (onlyMime && types.size() > 1) {
                i.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]));
            }
            i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            try {
                startActivityForResult(i, PICK_FILE);
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                toast("No app on this phone can pick files");
                return false;
            }
            return true;
        }
        @Override public void onShowCustomView(View view, CustomViewCallback cb) {
            if (fullscreenView != null) {
                cb.onCustomViewHidden();
                return;
            }
            fullscreenView = view;
            fullscreenCallback = cb;
            view.setBackgroundColor(Color.BLACK);
            root.addView(view, match());
            button.setVisibility(View.GONE);
            updateBuddy();
            goFullScreen();
        }
        @Override public void onHideCustomView() { leaveFullscreen(); }
    }

    /** Answers a page that isn't in front, or that you silenced, without interrupting you. */
    private boolean quiet(WebView v, String message, JsResult r) {
        PageState st = state(v);
        boolean front = isShown(v) && browser.getVisibility() == View.VISIBLE;
        if (front && !st.muted) return false;
        if (message != null) {
            if (!st.muted && message.length() > 0) toast(message.length() > 120 ? message.substring(0, 120) + "\u2026" : message);
            r.confirm();
        } else {
            r.cancel();
        }
        return true;
    }

    /** A page's message box, without the long web address Android normally puts in it. */
    private boolean say(final WebView from, String message, String value, final JsResult r, boolean canCancel) {
        if (isFinishing()) return false;
        final android.widget.EditText box = value == null ? null : new android.widget.EditText(this);
        android.app.AlertDialog.Builder b = new android.app.AlertDialog.Builder(this).setMessage(message);
        if (box != null) {
            box.setText(value);
            box.setTextColor(WHITE);
            FrameLayout pad = new FrameLayout(this);
            pad.setPadding(dp(20), 0, dp(20), 0);
            pad.addView(box);
            b.setView(pad);
        }
        b.setPositiveButton("OK", new android.content.DialogInterface.OnClickListener() {
            @Override public void onClick(android.content.DialogInterface d, int which) {
                if (box != null) ((JsPromptResult) r).confirm(box.getText().toString());
                else r.confirm();
            }
        });
        if (canCancel) {
            b.setNegativeButton("Cancel", new android.content.DialogInterface.OnClickListener() {
                @Override public void onClick(android.content.DialogInterface d, int which) { d.cancel(); }
            });
        }
        final boolean leaving = message.startsWith("Leave this page?");
        final PageState st = state(from);
        long now = System.currentTimeMillis();
        st.messages = now - st.messageAt < 20000 ? st.messages + 1 : 1;
        st.messageAt = now;
        if (st.messages > 3) {
            b.setNeutralButton("Stop these", new android.content.DialogInterface.OnClickListener() {
                @Override public void onClick(android.content.DialogInterface d, int which) {
                    st.muted = true;
                    r.cancel();
                }
            });
        }
        b.setOnCancelListener(new android.content.DialogInterface.OnCancelListener() {
            @Override public void onCancel(android.content.DialogInterface d) {
                r.cancel();
                if (leaving) lift(from); // you stay, so the page shows again
            }
        });
        uncover();
        android.app.AlertDialog d = b.create();
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
        bg.setColor(colour(light ? 0xFF151517 : 0xFF19181D));
        bg.setCornerRadius(dp(18));
        d.getWindow().setBackgroundDrawable(new android.graphics.drawable.InsetDrawable(bg, dp(20)));
        d.show();
        return true;
    }

    private void leaveFullscreen() {
        if (fullscreenView == null) return;
        root.removeView(fullscreenView);
        fullscreenView = null;
        WebChromeClient.CustomViewCallback cb = fullscreenCallback;
        fullscreenCallback = null;
        goFullScreen();
        if (browser.getVisibility() == View.VISIBLE) showDots();
        updateBuddy();
        if (cb != null) cb.onCustomViewHidden();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == PICK_SYNC) {
            WebView w = folderFor;
            int n = folderCall;
            folderFor = null;
            if (w == null || sessionOf(w) == null) return;
            if (result != RESULT_OK || data == null || data.getData() == null) {
                folderSays(w, n, true, "null");
                return;
            }
            state(w).folder.picked(data.getData());
            folderWork(w, n, "again", "", "");
            return;
        }
        if (request != PICK_FILE && request != PICK_FOLDER || fileCallback == null) return;
        Uri[] picked = null;
        if (request == PICK_FOLDER) {
            if (result == RESULT_OK && data != null && data.getData() != null) {
                picked = new Uri[] {data.getData()};
                try { // so Perchance can still use it after the app restarts
                    getContentResolver().takePersistableUriPermission(data.getData(), data.getFlags()
                            & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION));
                } catch (SecurityException ignored) { }
                if (folderFor != null && sessionOf(folderFor) != null) keepForAgent(folderFor, LINK_MINUTES, true);
            }
            folderFor = null;
            fileCallback.onReceiveValue(picked);
            fileCallback = null;
            return;
        }
        if (result == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                picked = new Uri[clip.getItemCount()];
                for (int i = 0; i < picked.length; i++) picked[i] = clip.getItemAt(i).getUri();
            } else if (data.getData() != null) {
                picked = new Uri[] {data.getData()};
            }
        }
        fileCallback.onReceiveValue(picked);
        fileCallback = null;
    }

    void downloadUrl(String url, String disposition, String mime) {
        try {
            String name = SaveBridge.cleanName(URLUtil.guessFileName(url, disposition, mime), mime);
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            if (mime != null && !mime.isEmpty()) r.setMimeType(mime);
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) r.addRequestHeader("Cookie", cookies);
            r.addRequestHeader("User-Agent", WebSettings.getDefaultUserAgent(this));
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalPublicDir("Download", "Perchance Pocket/" + name);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            toast("Downloading to Download/Perchance Pocket");
        } catch (Exception e) {
            toast("Couldn't download that file: " + e.getMessage());
        }
    }

    // ---------------------------------------------------------------- home page

    /** What assets/home.html can ask the app to do. Only the home page has this. */
    private final class HomeBridge {
        @JavascriptInterface public void open(final String url) {
            if (url == null || !url.startsWith("https://")) return;
            runOnUiThread(new Runnable() {
                @Override public void run() { MainActivity.this.open(url); }
            });
        }
        @JavascriptInterface public void light(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() { setLight(on); }
            });
        }
        /** The Update button on Home. Installing closes the app, so unfinished work is mentioned first. */
        @JavascriptInterface public void update() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    boolean building = pageThat(true) != null, unfinished = building;
                    for (Session s : sessions) for (WebView w : s.pages) unfinished |= state(w).editing || state(w).used;
                    if (!unfinished) {
                        updater.install();
                        return;
                    }
                    Sheet m = new Sheet(building ? "The AI helper is still building. Updating closes the app and stops it."
                            : "Updating closes the app. Anything unsaved on your open pages will be lost.");
                    m.row("Update now", new Runnable() {
                        @Override public void run() { updater.install(); }
                    });
                    m.row("Not now", new Runnable() {
                        @Override public void run() { }
                    });
                    m.show();
                }
            });
        }
        @JavascriptInterface public void updateLater() {
            runOnUiThread(new Runnable() {
                @Override public void run() { updater.later(); }
            });
        }
        @JavascriptInterface public void account() {
            runOnUiThread(new Runnable() {
                @Override public void run() { openAccount(); }
            });
        }
        @JavascriptInterface public void resume(final int index) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (index >= 0 && index < sessions.size()) showSession(sessions.get(index));
                }
            });
        }
        @JavascriptInterface public void close(final int index) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (index < 0 || index >= sessions.size()) return;
                    final Session s = sessions.get(index);
                    closeCarefully(s.top(), new Runnable() {
                        @Override public void run() {
                            if (sessions.contains(s)) closeSession(s);
                            refreshHome();
                        }
                    });
                }
            });
        }
        @JavascriptInterface public void addFavourite(final String url, final String title) {
            if (!Library.isPerchance(url)) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    library.addFirst(Library.FAVOURITES, url, title);
                    refreshHome();
                }
            });
        }
        @JavascriptInterface public void removeFavourite(final String url) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    library.remove(Library.FAVOURITES, url);
                    refreshHome();
                }
            });
        }
        @JavascriptInterface public void setFavourites(final String json) {
            runOnUiThread(new Runnable() {
                @Override public void run() { library.setFavourites(json); }
            });
        }
        @JavascriptInterface public void clearRecents() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    library.clear(Library.RECENTS);
                    refreshHome();
                }
            });
        }
    }

    private void refreshHome() {
        if (!homeReady) return;
        JSONObject o = new JSONObject();
        try {
            JSONArray openNow = new JSONArray();
            for (Session s : sessions) {
                String url = s.top().getUrl();
                openNow.put(Library.entry(url == null ? "" : url,
                        Library.tidyTitle(s.top().getTitle(), url)));
            }
            o.put("open", openNow);
            o.put("light", light);
            o.put("update", updater.card());
            o.put("installed", Updater.installed(this));
            o.put("log", updater.log());
            o.put("loggedIn", settings.getBoolean("loggedIn", false));
            o.put("favourites", library.list(Library.FAVOURITES));
            o.put("recents", library.list(Library.RECENTS));
        } catch (JSONException ignored) { }
        String json = o.toString().replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
        home.evaluateJavascript("render(" + json + ")", null);
    }

    // ---------------------------------------------------------------- housekeeping

    /** Android is short of memory: give back what isn't in use. */
    @Override public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (level >= TRIM_MEMORY_BACKGROUND || level == TRIM_MEMORY_RUNNING_LOW || level == TRIM_MEMORY_RUNNING_CRITICAL) dropSpare();
    }

    private boolean restartAfterCrash() {
        WorkService.trail(this, "the web page process ended" + (front ? "" : " while you were away"));
        // Every page shares one web process, so when it dies they all have to be rebuilt.
        long now = System.currentTimeMillis();
        if (now - lastCrash < 1500) return true; // the other pages reporting the same crash
        crashedTwice = now - lastCrash < 60000; // then don't reopen the page that keeps doing it
        lastCrash = now;
        if (!isFinishing() && !isDestroyed()) {
            toast(crashedTwice ? "That page is too heavy for this phone, so it was closed"
                    : "The page ran out of memory, so it was opened again");
            recreate();
        }
        return true;
    }

    @Override protected void onStart() {
        super.onStart();
        front = true;
        cameBack();
        updater.check(null);
        WorkService.clear(this);
        settlePages();
        updateBuddy();
        if (askedOut) { // back from Android's permission screen
            askedOut = false;
            boolean yes = android.provider.Settings.canDrawOverlays(this);
            if (!yes) settings.edit().putBoolean("buddyOut", false).apply();
            toast(!yes ? "Without that permission he stays in the app" : strictPhone()
                    ? "He's allowed out. If tapping him doesn't open the app, also allow \u201COpen new windows while running in the background\u201D"
                    : "He'll stay with you in other apps while something is building");
        }
    }

    @Override protected void onStop() {
        front = false;
        leaving();
        settlePages(); // only a page whose helper is building stays awake
        updateOutside();
        CookieManager.getInstance().flush();
        super.onStop();
    }

    @Override protected void onDestroy() {
        root.removeCallbacks(beat);
        if (outside != null) outside.leave();
        stopLink(null);
        root.removeCallbacks(agentRest);
        root.removeCallbacks(outsideLater);
        folderThread.shutdown();
        if (working || serving) WorkService.end(this);
        working = serving = false;
        buddy = null;
        while (!sessions.isEmpty()) closeSession(sessions.get(0));
        for (WebView w : leaving) destroy(w);
        leaving.clear();
        home.removeCallbacks(getReady);
        dropSpare();
        voice.shutdown();
        root.removeView(home);
        home.destroy();
        super.onDestroy();
    }

    void toast(final String text) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                Toast.makeText(MainActivity.this, text, Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void startOutside(Intent i) {
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast("No app on this phone can open that");
        }
    }

    private void hideKeyboard() {
        ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE))
                .hideSoftInputFromWindow(root.getWindowToken(), 0);
    }

    private int rippleId(int attr) {
        android.util.TypedValue v = new android.util.TypedValue();
        getTheme().resolveAttribute(attr, v, true);
        return v.resourceId;
    }

    private static FrameLayout.LayoutParams match() {
        return new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private String readAsset(String name) {
        try {
            InputStream in = getAssets().open(name);
            try {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                return out.toString("UTF-8");
            } finally {
                in.close();
            }
        } catch (java.io.IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
