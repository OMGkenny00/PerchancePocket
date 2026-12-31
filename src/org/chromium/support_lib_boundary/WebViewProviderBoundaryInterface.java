package org.chromium.support_lib_boundary;

import java.lang.reflect.InvocationHandler;

/** Name and signatures must match Android System WebView's support library. */
public interface WebViewProviderBoundaryInterface {
    InvocationHandler addDocumentStartJavaScript(String javaScript, String[] allowedOriginRules);
}
