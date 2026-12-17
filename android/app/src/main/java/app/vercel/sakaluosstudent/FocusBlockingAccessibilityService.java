package app.vercel.sakaluosstudent;

import android.accessibilityservice.AccessibilityService;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class FocusBlockingAccessibilityService extends AccessibilityService {
    private WindowManager windowManager;
    private android.view.View blockingOverlay;
    private String blockedPackage;
    private BroadcastReceiver sessionReceiver;

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        sessionReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                refreshOverlay();
            }
        };
        IntentFilter filter = new IntentFilter(FocusSessionManager.ACTION_SESSION_CHANGED);
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(sessionReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(sessionReceiver, filter);
        }
        refreshOverlay();
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;
        CharSequence packageName = event.getPackageName();
        if (packageName == null) return;

        String foregroundPackage = packageName.toString();
        if (FocusSessionManager.isBlockingActive(this)
            && FocusSessionManager.isSelectedPackage(this, foregroundPackage)) {
            showOverlay(foregroundPackage);
        } else if (blockedPackage != null && !blockedPackage.equals(foregroundPackage)) {
            removeOverlay();
        }
    }

    @Override
    public void onInterrupt() {
        removeOverlay();
    }

    @Override
    public void onDestroy() {
        removeOverlay();
        if (sessionReceiver != null) {
            unregisterReceiver(sessionReceiver);
            sessionReceiver = null;
        }
        super.onDestroy();
    }

    private void refreshOverlay() {
        if (!FocusSessionManager.isBlockingActive(this)) removeOverlay();
    }

    private void showOverlay(String packageName) {
        if (windowManager == null || packageName.equals(blockedPackage)) return;
        removeOverlay();
        blockedPackage = packageName;

        String appName = packageName;
        try {
            appName = getPackageManager().getApplicationLabel(
                getPackageManager().getApplicationInfo(packageName, 0)
            ).toString();
        } catch (android.content.pm.PackageManager.NameNotFoundException ignored) {
            appName = packageName;
        }

        LinearLayout scrim = new LinearLayout(this);
        scrim.setGravity(Gravity.CENTER);
        scrim.setPadding(dp(24), dp(24), dp(24), dp(24));
        scrim.setBackgroundColor(0xE6100D18);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER);
        card.setPadding(dp(24), dp(28), dp(24), dp(24));
        GradientDrawable cardBackground = new GradientDrawable();
        cardBackground.setColor(0xFF1E1A2A);
        cardBackground.setCornerRadius(dp(20));
        cardBackground.setStroke(dp(1), 0xFF72629D);
        card.setBackground(cardBackground);

        TextView title = new TextView(this);
        title.setText("Focus session in progress");
        title.setTextColor(Color.WHITE);
        title.setTextSize(22);
        title.setGravity(Gravity.CENTER);
        card.addView(title);

        TextView message = new TextView(this);
        message.setText(appName + " is paused until your focus session ends.");
        message.setTextColor(0xFFD8D1E8);
        message.setTextSize(15);
        message.setGravity(Gravity.CENTER);
        message.setPadding(0, dp(12), 0, dp(20));
        card.addView(message);

        Button emergencyExit = new Button(this);
        emergencyExit.setText("Emergency exit — end focus");
        emergencyExit.setTextColor(Color.WHITE);
        emergencyExit.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFF7259C4));
        emergencyExit.setOnClickListener(view -> {
            FocusSessionManager.finish(this, null);
            removeOverlay();
        });
        card.addView(emergencyExit, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ));

        TextView footer = new TextView(this);
        footer.setText("This ends the session and immediately unblocks selected apps.");
        footer.setTextColor(0xFFAFA7BF);
        footer.setTextSize(12);
        footer.setGravity(Gravity.CENTER);
        footer.setPadding(0, dp(12), 0, 0);
        card.addView(footer);

        scrim.addView(card, new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ));

        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.CENTER;
        try {
            windowManager.addView(scrim, params);
            blockingOverlay = scrim;
        } catch (WindowManager.BadTokenException error) {
            blockedPackage = null;
        }
    }

    private void removeOverlay() {
        if (blockingOverlay != null && windowManager != null) {
            try {
                windowManager.removeView(blockingOverlay);
            } catch (IllegalArgumentException ignored) {
                // The system can remove accessibility overlays when the service is disabled.
            }
            blockingOverlay = null;
        }
        blockedPackage = null;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
