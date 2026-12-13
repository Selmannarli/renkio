package com.renkio.game;
import android.content.*;
public final class RenkioReminderReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context context,Intent intent){if(intent!=null&&RenkioReminders.ACTION.equals(intent.getAction()))RenkioReminders.fire(context);}
}
