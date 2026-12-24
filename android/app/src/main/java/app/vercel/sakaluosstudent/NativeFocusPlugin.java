package app.vercel.sakaluosstudent;

import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeFocus")
public class NativeFocusPlugin extends Plugin {
    @Override
    public void load() {
        FocusSessionManager.clearLegacyAppBlockingPreferences(getContext());
        super.load();
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        try {
            FocusSessionManager.clearLegacyAppBlockingPreferences(getContext());
            FocusSessionManager.reconcile(getContext());
            call.resolve(buildStatus());
        } catch (RuntimeException error) {
            call.reject("Could not read native focus status: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void setPreferences(PluginCall call) {
        Boolean dndEnabled = call.getBoolean("dndEnabled");
        if (dndEnabled == null) {
            call.reject("A Do Not Disturb preference is required.");
            return;
        }
        FocusSessionManager.clearLegacyAppBlockingPreferences(getContext());
        FocusSessionManager.preferences(getContext()).edit()
            .putBoolean("dnd_preference", dndEnabled)
            .apply();
        call.resolve(buildStatus());
    }

    @PluginMethod
    public void getBackupPreferences(PluginCall call) {
        FocusSessionManager.clearLegacyAppBlockingPreferences(getContext());
        JSObject preferences = new JSObject();
        preferences.put("dndEnabled", FocusSessionManager.isDndEnabled(getContext()));
        call.resolve(preferences);
    }

    @PluginMethod
    public void restoreBackupPreferences(PluginCall call) {
        Boolean dndEnabled = call.getBoolean("dndEnabled");
        if (dndEnabled == null) {
            call.reject("The backup does not contain valid Do Not Disturb preferences.");
            return;
        }
        if (FocusSessionManager.getSession(getContext()) != null) {
            call.reject("End the active Android focus session before restoring focus preferences.");
            return;
        }
        FocusSessionManager.clearLegacyAppBlockingPreferences(getContext());
        boolean saved = FocusSessionManager.preferences(getContext()).edit()
            .putBoolean("dnd_preference", dndEnabled)
            .commit();
        if (!saved) {
            call.reject("Android could not save the restored focus preferences.");
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void openDndAccessSettings(PluginCall call) {
        openSettings(call, new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS));
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            call.resolve(buildStatus());
            return;
        }
        Intent intent = new Intent(
            Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
            Uri.parse("package:" + getContext().getPackageName())
        );
        openSettings(call, intent);
    }

    @PluginMethod
    public void startFocusSession(PluginCall call) {
        String sessionId = call.getString("sessionId");
        Long durationMillis = call.getLong("durationMillis");
        if (durationMillis == null) {
            Double durationDouble = call.getDouble("durationMillis");
            if (durationDouble != null && Double.isFinite(durationDouble)) {
                durationMillis = Math.round(durationDouble);
            }
        }
        Boolean restrictions = call.getBoolean("restrictions", true);
        if (sessionId == null || sessionId.trim().isEmpty() || durationMillis == null || durationMillis < 1000) {
            call.reject("A session ID and positive duration are required.");
            return;
        }

        NotificationManager notificationManager =
            (NotificationManager) getContext().getSystemService(getContext().NOTIFICATION_SERVICE);
        boolean dndEnabled = restrictions
            && FocusSessionManager.isDndEnabled(getContext())
            && notificationManager != null
            && notificationManager.isNotificationPolicyAccessGranted();
        try {
            FocusSessionManager.start(getContext(), sessionId, durationMillis, dndEnabled);
            call.resolve(buildStatus());
        } catch (RuntimeException error) {
            call.reject(error.getMessage() == null ? "Could not start the native focus session." : error.getMessage(), error);
        }
    }

    @PluginMethod
    public void pauseFocusSession(PluginCall call) {
        String sessionId = call.getString("sessionId");
        Long remainingMillis = call.getLong("remainingMillis");
        if (remainingMillis == null) {
            Double remainingDouble = call.getDouble("remainingMillis");
            if (remainingDouble != null && Double.isFinite(remainingDouble)) {
                remainingMillis = Math.round(remainingDouble);
            }
        }
        if (sessionId == null || sessionId.trim().isEmpty() || remainingMillis == null || remainingMillis < 0) {
            call.reject("A session ID and remaining duration are required.");
            return;
        }
        FocusSessionManager.pause(getContext(), sessionId, remainingMillis);
        call.resolve(buildStatus());
    }

    @PluginMethod
    public void stopFocusSession(PluginCall call) {
        FocusSessionManager.finish(getContext(), call.getString("sessionId"));
        call.resolve(buildStatus());
    }

    private void openSettings(PluginCall call, Intent intent) {
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (android.content.ActivityNotFoundException error) {
            call.reject("Android does not provide the required settings screen on this device.", error);
        } catch (SecurityException error) {
            call.reject("Android denied access to the required settings screen.", error);
        }
    }

    private JSObject buildStatus() {
        JSObject status = new JSObject();
        NotificationManager notificationManager =
            (NotificationManager) getContext().getSystemService(getContext().NOTIFICATION_SERVICE);
        status.put("exactAlarmAccess", FocusSessionManager.canScheduleExactAlarms(getContext()));
        status.put("dndAccess", notificationManager != null && notificationManager.isNotificationPolicyAccessGranted());
        status.put("dndEnabled", FocusSessionManager.isDndEnabled(getContext()));
        status.put("dndRestorePending", FocusSessionManager.isDndRestorePending(getContext()));
        status.put("activeSession", sessionAsJson(FocusSessionManager.getSession(getContext())));
        return status;
    }

    private JSObject sessionAsJson(FocusSessionManager.Session session) {
        if (session == null) return null;
        JSObject result = new JSObject();
        result.put("id", session.id);
        result.put("endAt", session.endAt);
        result.put("paused", session.paused);
        result.put("remainingMillis", session.remainingMillis);
        result.put("dndEnabled", session.dndEnabled);
        return result;
    }
}
