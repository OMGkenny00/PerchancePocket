package com.kenny.sparkdeck;

import android.util.Log;
import android.webkit.WebView;
import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import org.chromium.support_lib_boundary.WebViewProviderBoundaryInterface;
import org.chromium.support_lib_boundary.WebViewProviderFactoryBoundaryInterface;

/**
 * Runs a script at the start of every matching frame, iframes included.
 * Perchance generators live inside iframes, so evaluateJavascript() can't reach them.
 * This is the same call androidx.webkit makes, without needing that library.
 */
final class FrameScript {
    /** For the page report. */
    static String status = "not tried";

    private FrameScript() {}

    static boolean install(WebView view, String script, String[] origins) {
        try {
            Method loaderMethod = WebView.class.getMethod("getWebViewClassLoader");
            ClassLoader webViewLoader = (ClassLoader) loaderMethod.invoke(null);
            Class<?> util = Class.forName(
                    "org.chromium.support_lib_glue.SupportLibReflectionUtil", false, webViewLoader);
            InvocationHandler factoryHandler = (InvocationHandler)
                    util.getDeclaredMethod("createWebViewProviderFactory").invoke(null);
            WebViewProviderFactoryBoundaryInterface factory =
                    cast(WebViewProviderFactoryBoundaryInterface.class, factoryHandler);
            boolean supported = false;
            for (String f : factory.getSupportedFeatures()) {
                if (f.startsWith("DOCUMENT_START_SCRIPT")) supported = true;
            }
            if (!supported) {
                status = "not supported by this phone's web view";
                return false;
            }
            cast(WebViewProviderBoundaryInterface.class, factory.createWebView(view))
                    .addDocumentStartJavaScript(script, origins);
            status = "working";
            return true;
        } catch (Throwable t) {
            status = "failed: " + t;
            Log.w("Sparkdeck", "Frame script not available", t);
            return false;
        }
    }

    private static <T> T cast(Class<T> type, InvocationHandler handler) {
        return type.cast(Proxy.newProxyInstance(
                FrameScript.class.getClassLoader(), new Class<?>[] {type}, handler));
    }
}
