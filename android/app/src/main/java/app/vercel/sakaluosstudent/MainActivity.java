package app.vercel.sakaluosstudent;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String AUTH_SCHEME = "app.vercel.sakaluosstudent";
    private static final String AUTH_HOST = "auth";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeFocusPlugin.class);
        registerPlugin(NativeBackupPlugin.class);
        registerPlugin(NativeSpeechPlugin.class);
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView().canGoBack()) {
                    getBridge().getWebView().goBack();
                } else {
                    finish();
                }
            }
        });
        handleAuthIntent(getIntent(), 700);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthIntent(intent, 250);
    }

    private void handleAuthIntent(Intent intent, long delayMs) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        if (!AUTH_SCHEME.equalsIgnoreCase(data.getScheme())) return;
        if (!AUTH_HOST.equalsIgnoreCase(data.getHost())) return;

        final String url = data.toString();
        final String quotedUrl = JSONObject.quote(url);
        final String js = "window.__studentOsPendingAuthUrl=" + quotedUrl + ";"
                + "window.dispatchEvent(new CustomEvent('studentos-auth-callback',{detail:{url:" + quotedUrl + "}}));";

        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(js, null);
            }
        }, delayMs);
    }
}
