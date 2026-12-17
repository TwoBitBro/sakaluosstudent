package app.vercel.sakaluosstudent;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

final class FocusSessionManager {
    static final String ACTION_SESSION_CHANGED = "app.vercel.sakaluosstudent.FOCUS_SESSION_CHANGED";
    static final String ACTION_SESSION_END = "app.vercel.sakaluosstudent.FOCUS_SESSION_END";
    private static final String PREFS = "student_os_native_focus";
    private static final int END_ALARM_REQUEST = 701;

    private static final String ACTIVE = "session_active";
    private static final String SESSION_ID = "session_id";
    private static final String END_AT = "session_end_at";
    private static final String PAUSED = "session_paused";
    private static final String REMAINING_MS = "session_remaining_ms";
    private static final String RESTRICTIONS = "session_restrictions";
    private static final String DND_ENABLED = "session_dnd_enabled";
    private static final String BLOCKING_ENABLED = "session_blocking_enabled";
    private static final String DND_RESTORE_PENDING = "dnd_restore_pending";
    private static final String DND_PREVIOUS_FILTER = "dnd_previous_filter";
    private static final String DND_APPLIED_FILTER = "dnd_applied_filter";
    private static final String ACCESSIBILITY_CONSENT = "accessibility_consent";
    private static final String DND_PREFERENCE = "dnd_preference";
    private static final String BLOCKING_PREFERENCE = "blocking_preference";
    private static final String SELECTED_PACKAGES = "selected_packages";

    private FocusSessionManager() {}

    static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean canScheduleExactAlarms(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        return alarmManager != null && alarmManager.canScheduleExactAlarms();
    }

    static Session getSession(Context context) {
        SharedPreferences prefs = preferences(context);
        if (!prefs.getBoolean(ACTIVE, false)) return null;

        Session session = readSession(prefs);
        if (!session.paused && session.endAt <= System.currentTimeMillis()) {
            finish(context, session.id);
            return null;
        }
        return session;
    }

    static void reconcile(Context context) {
        restorePreviousDnd(context);
        Session session = getSession(context);
        if (session != null && !session.paused) {
            try {
                scheduleEnd(context, session.id, session.endAt);
            } catch (RuntimeException error) {
                finish(context, session.id);
                throw error;
            }
        }
    }

    static void start(
        Context context,
        String sessionId,
        long durationMillis,
        boolean restrictions,
        boolean dndEnabled,
        boolean blockingEnabled
    ) {
        if (sessionId == null || sessionId.isEmpty() || durationMillis < 1000) {
            throw new IllegalArgumentException("A valid focus session and duration are required.");
        }
        NotificationManager notificationManager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);

        Session existing = getSession(context);
        if (existing != null) finish(context, existing.id);
        restorePreviousDnd(context);

        long endAt = System.currentTimeMillis() + durationMillis;
        SharedPreferences prefs = preferences(context);
        boolean applyDnd = restrictions && dndEnabled;
        boolean applyBlocking = restrictions && blockingEnabled;
        prefs.edit()
            .putBoolean(ACTIVE, true)
            .putString(SESSION_ID, sessionId)
            .putLong(END_AT, endAt)
            .putBoolean(PAUSED, false)
            .putLong(REMAINING_MS, durationMillis)
            .putBoolean(RESTRICTIONS, restrictions)
            .putBoolean(DND_ENABLED, applyDnd)
            .putBoolean(BLOCKING_ENABLED, applyBlocking)
            .commit();

        try {
            scheduleEnd(context, sessionId, endAt);
            if (applyDnd && notificationManager != null) {
                int previousFilter = notificationManager.getCurrentInterruptionFilter();
                if (!isKnownFilter(previousFilter)) {
                    throw new IllegalStateException("Android did not provide a restorable Do Not Disturb state, so no change was made.");
                }
                int appliedFilter = NotificationManager.INTERRUPTION_FILTER_PRIORITY;
                boolean restore = previousFilter != appliedFilter;
                prefs.edit()
                    .putBoolean(DND_RESTORE_PENDING, restore)
                    .putInt(DND_PREVIOUS_FILTER, previousFilter)
                    .putInt(DND_APPLIED_FILTER, appliedFilter)
                    .commit();
                if (restore) notificationManager.setInterruptionFilter(appliedFilter);
            }
        } catch (RuntimeException error) {
            cancelEnd(context);
            clearSession(prefs);
            restorePreviousDnd(context);
            broadcastSessionChanged(context);
            throw error;
        }
        broadcastSessionChanged(context);
    }

    static void pause(Context context, String sessionId, long remainingMillis) {
        Session session = getSession(context);
        if (session == null || !session.id.equals(sessionId)) return;

        long remaining = Math.max(1000, remainingMillis);
        cancelEnd(context);
        preferences(context).edit()
            .putBoolean(PAUSED, true)
            .putLong(REMAINING_MS, remaining)
            .commit();
        restorePreviousDnd(context);
        broadcastSessionChanged(context);
    }

    static void finish(Context context, String expectedSessionId) {
        SharedPreferences prefs = preferences(context);
        if (!prefs.getBoolean(ACTIVE, false)) {
            restorePreviousDnd(context);
            return;
        }
        String currentId = prefs.getString(SESSION_ID, "");
        if (expectedSessionId != null && !expectedSessionId.equals(currentId)) return;

        cancelEnd(context);
        clearSession(prefs);
        restorePreviousDnd(context);
        broadcastSessionChanged(context);
    }

    static void restorePreviousDnd(Context context) {
        SharedPreferences prefs = preferences(context);
        if (!prefs.getBoolean(DND_RESTORE_PENDING, false)) return;

        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null || !manager.isNotificationPolicyAccessGranted()) return;

        int previous = prefs.getInt(DND_PREVIOUS_FILTER, NotificationManager.INTERRUPTION_FILTER_ALL);
        int applied = prefs.getInt(DND_APPLIED_FILTER, NotificationManager.INTERRUPTION_FILTER_PRIORITY);
        try {
            if (manager.getCurrentInterruptionFilter() == applied && isKnownFilter(previous)) {
                manager.setInterruptionFilter(previous);
            }
            prefs.edit().putBoolean(DND_RESTORE_PENDING, false).commit();
        } catch (SecurityException ignored) {
            // Keep the snapshot so a later permission grant can retry restoration.
        }
    }

    static boolean hasAccessibilityConsent(Context context) {
        return preferences(context).getBoolean(ACCESSIBILITY_CONSENT, false);
    }

    static boolean isDndEnabled(Context context) {
        return preferences(context).getBoolean(DND_PREFERENCE, false);
    }

    static boolean isBlockingEnabled(Context context) {
        return preferences(context).getBoolean(BLOCKING_PREFERENCE, false);
    }

    static boolean isDndRestorePending(Context context) {
        return preferences(context).getBoolean(DND_RESTORE_PENDING, false);
    }

    static String[] selectedPackages(Context context) {
        java.util.Set<String> packages = preferences(context).getStringSet(SELECTED_PACKAGES, java.util.Collections.emptySet());
        return packages.toArray(new String[0]);
    }

    static boolean isSelectedPackage(Context context, String packageName) {
        return preferences(context).getStringSet(SELECTED_PACKAGES, java.util.Collections.emptySet()).contains(packageName);
    }

    static boolean isBlockingActive(Context context) {
        Session session = getSession(context);
        return session != null && !session.paused && session.restrictions && session.blockingEnabled;
    }

    private static Session readSession(SharedPreferences prefs) {
        return new Session(
            prefs.getString(SESSION_ID, ""),
            prefs.getLong(END_AT, 0),
            prefs.getBoolean(PAUSED, false),
            prefs.getLong(REMAINING_MS, 0),
            prefs.getBoolean(RESTRICTIONS, false),
            prefs.getBoolean(DND_ENABLED, false),
            prefs.getBoolean(BLOCKING_ENABLED, false)
        );
    }

    private static void scheduleEnd(Context context, String sessionId, long endAt) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) throw new IllegalStateException("Android alarm service is unavailable.");
        Intent intent = new Intent(context, FocusSessionAlarmReceiver.class)
            .setAction(ACTION_SESSION_END)
            .putExtra(SESSION_ID, sessionId);
        PendingIntent pendingIntent = PendingIntent.getBroadcast(
            context,
            END_ALARM_REQUEST,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms()) {
            manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAt, pendingIntent);
        } else {
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAt, pendingIntent);
        }
    }

    private static void cancelEnd(Context context) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        Intent intent = new Intent(context, FocusSessionAlarmReceiver.class).setAction(ACTION_SESSION_END);
        PendingIntent pendingIntent = PendingIntent.getBroadcast(
            context,
            END_ALARM_REQUEST,
            intent,
            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
        );
        if (pendingIntent != null) {
            manager.cancel(pendingIntent);
            pendingIntent.cancel();
        }
    }

    private static void clearSession(SharedPreferences prefs) {
        prefs.edit()
            .putBoolean(ACTIVE, false)
            .remove(SESSION_ID)
            .remove(END_AT)
            .putBoolean(PAUSED, false)
            .remove(REMAINING_MS)
            .putBoolean(RESTRICTIONS, false)
            .putBoolean(DND_ENABLED, false)
            .putBoolean(BLOCKING_ENABLED, false)
            .commit();
    }

    private static boolean isKnownFilter(int filter) {
        return filter == NotificationManager.INTERRUPTION_FILTER_ALL
            || filter == NotificationManager.INTERRUPTION_FILTER_PRIORITY
            || filter == NotificationManager.INTERRUPTION_FILTER_NONE
            || filter == NotificationManager.INTERRUPTION_FILTER_ALARMS;
    }

    private static void broadcastSessionChanged(Context context) {
        context.sendBroadcast(new Intent(ACTION_SESSION_CHANGED).setPackage(context.getPackageName()));
    }

    static final class Session {
        final String id;
        final long endAt;
        final boolean paused;
        final long remainingMillis;
        final boolean restrictions;
        final boolean dndEnabled;
        final boolean blockingEnabled;

        Session(
            String id,
            long endAt,
            boolean paused,
            long remainingMillis,
            boolean restrictions,
            boolean dndEnabled,
            boolean blockingEnabled
        ) {
            this.id = id;
            this.endAt = endAt;
            this.paused = paused;
            this.remainingMillis = remainingMillis;
            this.restrictions = restrictions;
            this.dndEnabled = dndEnabled;
            this.blockingEnabled = blockingEnabled;
        }
    }
}
