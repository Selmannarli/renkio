package com.renkio.game;
import android.Manifest;import android.app.*;import android.content.*;import android.content.pm.PackageManager;import android.net.Uri;import android.os.Build;import java.util.Calendar;import java.util.Locale;
/** Günün seviyesi hatırlatıcısı: telefonun alarmıyla, sunucu ve internet gerekmeden. */
public final class RenkioReminders {
 private RenkioReminders(){}
 static final String PREFS="reminders",ACTION="com.renkio.game.DAILY_REMINDER";static final int ID=7101;
 static String day(Calendar c){return String.format(Locale.ROOT,"%04d-%02d-%02d",c.get(Calendar.YEAR),c.get(Calendar.MONTH)+1,c.get(Calendar.DAY_OF_MONTH));}
 static PendingIntent pending(Context c){Intent i=new Intent(c,RenkioReminderReceiver.class).setAction(ACTION);return PendingIntent.getBroadcast(c,ID,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 public static void configure(Context c,boolean enabled,int hour,String doneDay,int streak,String title,String body,String streakTitle,String streakBody){
  c.getSharedPreferences(PREFS,Context.MODE_PRIVATE).edit().putBoolean("enabled",enabled).putInt("hour",Math.max(8,Math.min(22,hour))).putString("doneDay",doneDay==null?"":doneDay).putInt("streak",Math.max(0,streak)).putString("title",trim(title,"Renkio")).putString("body",trim(body,"")).putString("streakTitle",trim(streakTitle,"Renkio")).putString("streakBody",trim(streakBody,"")).apply();
  schedule(c);
 }
 static String trim(String v,String fallback){if(v==null||v.isEmpty())return fallback;return v.length()>120?v.substring(0,120):v;}
 public static void schedule(Context c){
  try{SharedPreferences p=c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);AlarmManager am=c.getSystemService(AlarmManager.class);PendingIntent pi=pending(c);am.cancel(pi);if(!p.getBoolean("enabled",false))return;
   Calendar at=Calendar.getInstance();at.set(Calendar.HOUR_OF_DAY,p.getInt("hour",19));at.set(Calendar.MINUTE,0);at.set(Calendar.SECOND,0);at.set(Calendar.MILLISECOND,0);
   if(at.getTimeInMillis()<=System.currentTimeMillis()+60000||day(at).equals(p.getString("doneDay","")))at.add(Calendar.DAY_OF_YEAR,1);
   am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at.getTimeInMillis(),pi);
  }catch(RuntimeException ignored){}
 }
 public static void fire(Context c){
  SharedPreferences p=c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);if(!p.getBoolean("enabled",false))return;
  Calendar now=Calendar.getInstance();String today=day(now);Calendar y=(Calendar)now.clone();y.add(Calendar.DAY_OF_YEAR,-1);String done=p.getString("doneDay","");
  if(!today.equals(done))show(c,p,done.equals(day(y))&&p.getInt("streak",0)>0);
  schedule(c);
 }
 static void show(Context c,SharedPreferences p,boolean streak){
  if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
  NotificationManager manager=c.getSystemService(NotificationManager.class);if(manager==null||!manager.areNotificationsEnabled())return;
  NotificationChannel channel=new NotificationChannel("renkio_daily","Günün seviyesi",NotificationManager.IMPORTANCE_DEFAULT);channel.setDescription("Günün seviyesi için akşam hatırlatması");manager.createNotificationChannel(channel);
  Intent open=new Intent(c,MainActivity.class).setData(Uri.parse("https://renkio.onrender.com/?notification=daily")).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  PendingIntent tap=PendingIntent.getActivity(c,ID,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Notification n=new Notification.Builder(c,"renkio_daily").setSmallIcon(com.renkio.game.R.drawable.ic_notification).setContentTitle(p.getString(streak?"streakTitle":"title","Renkio")).setContentText(p.getString(streak?"streakBody":"body","")).setContentIntent(tap).setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER).build();
  manager.notify(ID,n);
 }
}
