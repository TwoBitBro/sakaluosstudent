package app.vercel.sakaluosstudent;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class FocusSessionAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            FocusSessionManager.reconcile(context);
            return;
        }

        String sessionId = intent.getStringExtra("session_id");
        FocusSessionManager.Session session = FocusSessionManager.getSession(context);
        if (session != null && !session.paused && session.id.equals(sessionId)
            && session.endAt <= System.currentTimeMillis()) {
            FocusSessionManager.finish(context, sessionId);
        }
    }
}
