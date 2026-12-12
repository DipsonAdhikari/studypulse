package expo.modules.usagestats

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.util.SizeF
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Home-screen "Today" widget. Small: habits done today. Tall: habits plus hydration and best streak.
 * The app writes a snapshot whenever something changes; a snapshot from an earlier day reads as zero.
 */
class TodayWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    render(context, manager, ids)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    render(context, manager, intArrayOf(id))
  }

  private fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val raw = WidgetStore.prefs(context).getString(WidgetStore.KEY_TODAY, null)
    val snapshot = try {
      raw?.let { JSONObject(it) }
    } catch (error: Exception) {
      null
    }
    val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    val fresh = snapshot?.optString("date") == today

    val done = if (fresh) snapshot!!.optInt("done") else 0
    val total = snapshot?.optInt("total") ?: 0
    val water = if (fresh) snapshot!!.optInt("waterMl") else 0
    val goal = snapshot?.optInt("waterGoal", 2500) ?: 2500
    val streak = snapshot?.optInt("bestStreak") ?: 0
    val accent = WidgetStore.accent(context)
    val waterColor = Color.parseColor("#3B82F6")
    val click = WidgetStore.openApp(context, "", 42)

    val habitsText = if (total == 0) context.getString(R.string.widget_no_habits) else "$done / $total"
    val habitsCaption = when {
      snapshot == null -> context.getString(R.string.widget_open_app)
      total == 0 -> context.getString(R.string.widget_add_habit)
      done >= total -> context.getString(R.string.widget_all_done)
      else -> "${total - done} habit${if (total - done == 1) "" else "s"} to go"
    }
    val habitsProgress = if (total > 0) (done * 100 / total) else 0
    val waterText = String.format(Locale.US, "%.1f / %.1f L", water / 1000f, goal / 1000f)

    val ring = ChartBitmap.ring(context, habitsProgress / 100f, accent)
    val label = context.getString(R.string.widget_habits_label)

    for (id in ids) {
      val compact = RemoteViews(context.packageName, R.layout.widget_today_small).apply {
        setTextViewText(R.id.widget_label, label)
        setTextViewText(R.id.widget_total, habitsText)
        setImageViewBitmap(R.id.widget_chart, ring)
        setOnClickPendingIntent(R.id.widget_root, click)
      }
      val detailed = RemoteViews(context.packageName, R.layout.widget_today_large).apply {
        setTextViewText(R.id.widget_label, label)
        setTextViewText(R.id.widget_total, habitsText)
        setTextViewText(R.id.widget_caption, habitsCaption)
        setImageViewBitmap(R.id.widget_chart, ring)
        setTextViewText(R.id.water_value, waterText)
        setProgressBar(R.id.water_progress, 100, if (goal > 0) (water * 100 / goal).coerceIn(0, 100) else 0, false)
        WidgetStore.tintProgress(this, R.id.water_progress, waterColor)
        setTextViewText(
          R.id.streak_value,
          if (streak > 0) "$streak-day best streak" else context.getString(R.string.widget_start_streak),
        )
        setOnClickPendingIntent(R.id.widget_root, click)
      }
      manager.updateAppWidget(id, WidgetStore.sized(manager, id, SizeF(60f, 40f) to compact, SizeF(100f, 130f) to detailed))
    }
  }
}
