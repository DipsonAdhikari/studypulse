package expo.modules.usagestats

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.util.SizeF
import android.widget.RemoteViews

/** Settings shared between the app and its widgets, plus small helpers both widgets use. */
object WidgetStore {
  private const val PREFS = "routinely_widgets"
  const val KEY_LIMIT = "dailyLimit"
  const val KEY_ACCENT = "accent"
  const val KEY_TODAY = "today"
  private const val DEFAULT_ACCENT = "#0D9488"

  fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun dailyLimit(context: Context) = prefs(context).getInt(KEY_LIMIT, 180)

  fun accent(context: Context): Int =
    try {
      Color.parseColor(prefs(context).getString(KEY_ACCENT, DEFAULT_ACCENT))
    } catch (error: IllegalArgumentException) {
      Color.parseColor(DEFAULT_ACCENT)
    }

  fun refresh(context: Context, provider: Class<*>) {
    val manager = AppWidgetManager.getInstance(context)
    val ids = manager.getAppWidgetIds(ComponentName(context, provider))
    if (ids.isEmpty()) return
    val intent = Intent(context, provider)
      .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
      .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
    context.sendBroadcast(intent)
  }

  fun refreshAll(context: Context) {
    refresh(context, ScreenTimeWidget::class.java)
    refresh(context, TodayWidget::class.java)
  }

  /** Opens the app at a route of the app's own URL scheme, e.g. "screen-time". */
  fun openApp(context: Context, path: String, requestCode: Int): PendingIntent {
    val scheme = context.getString(R.string.routinely_url_scheme)
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("$scheme://$path"))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    return PendingIntent.getActivity(
      context,
      requestCode,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  fun formatMinutes(minutes: Int): String {
    val h = minutes / 60
    val m = minutes % 60
    return when {
      h == 0 -> "${m}m"
      m == 0 -> "${h}h"
      else -> "${h}h ${m}m"
    }
  }

  fun tintProgress(views: RemoteViews, id: Int, color: Int) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      views.setColorStateList(id, "setProgressTintList", ColorStateList.valueOf(color))
    }
  }

  fun tintImage(views: RemoteViews, id: Int, color: Int) {
    views.setInt(id, "setColorFilter", color)
  }

  /**
   * Picks a layout from the widget's size: each entry is (min width dp, min height dp) to views, smallest
   * first. On Android 12+ the launcher switches between them itself as the widget is resized.
   */
  fun sized(manager: AppWidgetManager, id: Int, vararg layouts: Pair<SizeF, RemoteViews>): RemoteViews {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      return RemoteViews(layouts.toMap())
    }
    val minHeight = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT).toFloat()
    return layouts.lastOrNull { it.first.height <= minHeight }?.second ?: layouts.first().second
  }
}
