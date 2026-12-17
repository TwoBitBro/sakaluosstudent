package app.vercel.sakaluosstudent;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.Base64;
import android.view.accessibility.AccessibilityManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.io.ByteArrayOutputStream;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@CapacitorPlugin(name = "NativeFocus")
public class NativeFocusPlugin extends Plugin {
    @PluginMethod
    public void getStatus(PluginCall call) {
        try {
            FocusSessionManager.reconcile(getContext());
            call.resolve(buildStatus());
        } catch (RuntimeException error) {
            call.reject("Could not read native focus status: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void listLaunchableApps(PluginCall call) {
        if (!FocusSessionManager.hasAccessibilityConsent(getContext())) {
            call.reject("Accept the app-list and blocking disclosure before listing installed apps.");
            return;
        }
        try {
            call.resolve(new JSObject().put("apps", getLaunchableApps()));
        } catch (RuntimeException error) {
            call.reject("Could not list launchable apps: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void setSelectedApps(PluginCall call) {
        JSArray requested = call.getArray("packages");
        if (requested == null) {
            call.reject("An app package list is required.");
            return;
        }
        if (!FocusSessionManager.hasAccessibilityConsent(getContext())) {
            call.reject("Accept the app-list and blocking disclosure before saving selected apps.");
            return;
        }

        try {
            Set<String> allowed = launchablePackageNames();
            Set<String> selected = new HashSet<>();
            for (int index = 0; index < requested.length(); index++) {
                String packageName = requested.getString(index);
                if (packageName == null || !allowed.contains(packageName)) {
                    call.reject("Only user-installed apps with a launcher icon can be selected.");
                    return;
                }
                selected.add(packageName);
            }
            FocusSessionManager.preferences(getContext()).edit().putStringSet("selected_packages", selected).apply();
            call.resolve(buildStatus());
        } catch (JSONException | RuntimeException error) {
            call.reject("Could not save selected apps: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void setPreferences(PluginCall call) {
        Boolean dndEnabled = call.getBoolean("dndEnabled");
        Boolean blockingEnabled = call.getBoolean("blockingEnabled");
        if (dndEnabled == null || blockingEnabled == null) {
            call.reject("Both Android focus preferences are required.");
            return;
        }
        FocusSessionManager.preferences(getContext()).edit()
            .putBoolean("dnd_preference", dndEnabled)
            .putBoolean("blocking_preference", blockingEnabled)
            .apply();
        call.resolve(buildStatus());
    }

    @PluginMethod
    public void getBackupPreferences(PluginCall call) {
        JSObject preferences = new JSObject();
        preferences.put("dndEnabled", FocusSessionManager.isDndEnabled(getContext()));
        preferences.put("blockingEnabled", FocusSessionManager.isBlockingEnabled(getContext()));
        JSArray selectedPackages = new JSArray();
        for (String packageName : FocusSessionManager.selectedPackages(getContext())) {
            selectedPackages.put(packageName);
        }
        preferences.put("selectedPackages", selectedPackages);
        call.resolve(preferences);
    }

    @PluginMethod
    public void restoreBackupPreferences(PluginCall call) {
        Boolean dndEnabled = call.getBoolean("dndEnabled");
        Boolean blockingEnabled = call.getBoolean("blockingEnabled");
        JSArray requestedPackages = call.getArray("selectedPackages");
        if (dndEnabled == null || blockingEnabled == null || requestedPackages == null) {
            call.reject("The backup does not contain valid Android focus preferences.");
            return;
        }
        if (FocusSessionManager.getSession(getContext()) != null) {
            call.reject("End the active Android focus session before restoring focus preferences.");
            return;
        }

        try {
            Set<String> allowed = launchablePackageNames();
            Set<String> selected = new HashSet<>();
            int missing = 0;
            for (int index = 0; index < requestedPackages.length(); index++) {
                String packageName = requestedPackages.getString(index);
                if (packageName == null || !packageName.matches("[A-Za-z0-9_.]{1,255}")) {
                    call.reject("The backup contains an invalid selected-app package.");
                    return;
                }
                if (allowed.contains(packageName)) selected.add(packageName);
                else missing++;
            }
            boolean saved = FocusSessionManager.preferences(getContext()).edit()
                .putBoolean("dnd_preference", dndEnabled)
                .putBoolean("blocking_preference", blockingEnabled)
                .putStringSet("selected_packages", selected)
                .commit();
            if (!saved) {
                call.reject("Android could not save the restored focus preferences.");
                return;
            }
            JSObject result = new JSObject();
            result.put("dndEnabled", dndEnabled);
            result.put("blockingEnabled", blockingEnabled);
            JSArray savedPackages = new JSArray();
            for (String packageName : selected) savedPackages.put(packageName);
            result.put("selectedPackages", savedPackages);
            result.put("missingSelectedApps", missing);
            call.resolve(result);
        } catch (JSONException | RuntimeException error) {
            call.reject("Could not restore Android focus preferences: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void acceptAccessibilityDisclosure(PluginCall call) {
        FocusSessionManager.preferences(getContext()).edit()
            .putBoolean("accessibility_consent", true)
            .apply();
        call.resolve(buildStatus());
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        if (!FocusSessionManager.hasAccessibilityConsent(getContext())) {
            call.reject("Review and accept the app-blocking disclosure before opening Accessibility settings.");
            return;
        }
        openSettings(call, new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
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
        Boolean restrictions = call.getBoolean("restrictions", true);
        if (sessionId == null || durationMillis == null || durationMillis < 1000) {
            call.reject("A session ID and positive duration are required.");
            return;
        }

        NotificationManager notificationManager =
            (NotificationManager) getContext().getSystemService(getContext().NOTIFICATION_SERVICE);
        boolean dndEnabled = restrictions
            && FocusSessionManager.isDndEnabled(getContext())
            && notificationManager != null
            && notificationManager.isNotificationPolicyAccessGranted();
        boolean blockingEnabled = restrictions
            && FocusSessionManager.isBlockingEnabled(getContext())
            && FocusSessionManager.hasAccessibilityConsent(getContext())
            && isAccessibilityServiceEnabled()
            && FocusSessionManager.selectedPackages(getContext()).length > 0;

        try {
            FocusSessionManager.start(
                getContext(),
                sessionId,
                durationMillis,
                restrictions,
                dndEnabled,
                blockingEnabled
            );
            call.resolve(buildStatus());
        } catch (RuntimeException error) {
            call.reject(error.getMessage() == null ? "Could not start the native focus session." : error.getMessage(), error);
        }
    }

    @PluginMethod
    public void pauseFocusSession(PluginCall call) {
        String sessionId = call.getString("sessionId");
        Long remainingMillis = call.getLong("remainingMillis");
        if (sessionId == null || remainingMillis == null || remainingMillis < 0) {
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
        status.put("accessibilityConsent", FocusSessionManager.hasAccessibilityConsent(getContext()));
        status.put("accessibilityEnabled", isAccessibilityServiceEnabled());
        status.put("blockingEnabled", FocusSessionManager.isBlockingEnabled(getContext()));
        JSArray selectedPackages = new JSArray();
        for (String packageName : FocusSessionManager.selectedPackages(getContext())) {
            selectedPackages.put(packageName);
        }
        status.put("selectedPackages", selectedPackages);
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
        result.put("blockingEnabled", session.blockingEnabled);
        return result;
    }

    private JSArray getLaunchableApps() {
        JSArray result = new JSArray();
        PackageManager packageManager = getContext().getPackageManager();
        Intent launcherIntent = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        Map<String, JSObject> apps = new HashMap<>();
        for (ResolveInfo resolveInfo : packageManager.queryIntentActivities(launcherIntent, 0)) {
            if (resolveInfo.activityInfo == null || resolveInfo.activityInfo.applicationInfo == null) continue;
            ApplicationInfo appInfo = resolveInfo.activityInfo.applicationInfo;
            if (appInfo.packageName.equals(getContext().getPackageName())
                || (appInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0) continue;
            JSObject app = new JSObject();
            app.put("packageName", appInfo.packageName);
            app.put("label", resolveInfo.loadLabel(packageManager).toString());
            app.put("iconDataUrl", iconDataUrl(resolveInfo.loadIcon(packageManager)));
            apps.put(appInfo.packageName, app);
        }
        List<Map.Entry<String, JSObject>> sorted = new ArrayList<>(apps.entrySet());
        Collections.sort(sorted, Comparator.comparing(entry -> entry.getValue().optString("label").toLowerCase()));
        for (Map.Entry<String, JSObject> entry : sorted) result.put(entry.getValue());
        return result;
    }

    private String iconDataUrl(Drawable drawable) {
        int size = Math.round(48 * getContext().getResources().getDisplayMetrics().density);
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        try {
            drawable.setBounds(0, 0, size, size);
            drawable.draw(new Canvas(bitmap));
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, output)) {
                throw new IllegalStateException("Could not encode an installed app icon.");
            }
            return "data:image/png;base64," + Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP);
        } finally {
            bitmap.recycle();
        }
    }

    private Set<String> launchablePackageNames() {
        Set<String> packages = new HashSet<>();
        JSArray apps = getLaunchableApps();
        for (int index = 0; index < apps.length(); index++) {
            org.json.JSONObject app = apps.optJSONObject(index);
            if (app != null) packages.add(app.optString("packageName"));
        }
        return packages;
    }

    private boolean isAccessibilityServiceEnabled() {
        AccessibilityManager manager =
            (AccessibilityManager) getContext().getSystemService(getContext().ACCESSIBILITY_SERVICE);
        if (manager == null || !manager.isEnabled()) return false;
        ComponentName expected = new ComponentName(getContext(), FocusBlockingAccessibilityService.class);
        for (AccessibilityServiceInfo service : manager.getEnabledAccessibilityServiceList(
            AccessibilityServiceInfo.FEEDBACK_ALL_MASK
        )) {
            if (service.getResolveInfo() != null
                && expected.getPackageName().equals(service.getResolveInfo().serviceInfo.packageName)
                && expected.getClassName().equals(service.getResolveInfo().serviceInfo.name)) {
                return true;
            }
        }
        String enabledServices = Settings.Secure.getString(
            getContext().getContentResolver(),
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        if (TextUtils.isEmpty(enabledServices)) return false;
        TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
        splitter.setString(enabledServices);
        while (splitter.hasNext()) {
            if (expected.flattenToString().equalsIgnoreCase(splitter.next())) return true;
        }
        return false;
    }
}
