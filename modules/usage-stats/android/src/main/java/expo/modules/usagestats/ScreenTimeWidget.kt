package expo.modules.usagestats

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.util.SizeF
import android.view.View
import android.widget.RemoteViews

/**
 * Home-screen screen-time widget.
 * Compact (pill): "Screen time", today's total and a donut of the top apps.
 * Taller: the same header plus the apps behind each donut colour.
 */
class ScreenTimeWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    render(context, manager, ids)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    render(context, manager, intArrayOf(id))
  }

  private fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val allowed = UsageReader.hasAccess(context)
    val apps = if (allowed) UsageReader.usage(context, UsageReader.startOfToday(), System.currentTimeMillis()) else emptyList()
    val totalMillis = apps.sumOf { it.millis }
    val total = (totalMillis / 60_000L).toInt()
    val limit = WidgetStore.dailyLimit(context)

    // Donut: top three apps, everything else grey.
    val top = apps.take(3)
    val rest = apps.drop(3).sumOf { it.millis }
    val weights = top.map { it.millis } + if (rest > 0) listOf(rest) else emptyList()
    val donut = ChartBitmap.donut(context, weights)

    val label = context.getString(R.string.widget_screen_label)
    val totalText = if (allowed) spaced(total) else context.getString(R.string.widget_set_up)
    val caption = when {
      !allowed -> context.getString(R.string.widget_allow_access)
      total > limit -> "${WidgetStore.formatMinutes(total - limit)} over your ${WidgetStore.formatMinutes(limit)} limit"
      else -> "${WidgetStore.formatMinutes(limit - total)} left of ${WidgetStore.formatMinutes(limit)}"
    }
    val click = WidgetStore.openApp(context, "screen-time", 41)

    for (id in ids) {
      val compact = RemoteViews(context.packageName, R.layout.widget_screen_small).apply {
        setTextViewText(R.id.widget_label, label)
        setTextViewText(R.id.widget_total, totalText)
        setImageViewBitmap(R.id.widget_chart, donut)
        setOnClickPendingIntent(R.id.widget_root, click)
      }
      val medium = detailed(context, label, totalText, caption, donut, top, rest, 2, click)
      val tall = detailed(context, label, totalText, caption, donut, top, rest, 4, click)
      manager.updateAppWidget(
        id,
        WidgetStore.sized(manager, id, SizeF(60f, 40f) to compact, SizeF(100f, 130f) to medium, SizeF(100f, 190f) to tall),
      )
    }
  }

  private fun detailed(
    context: Context,
    label: String,
    total: String,
    caption: String,
    donut: android.graphics.Bitmap,
    top: List<AppUsage>,
    restMillis: Long,
    rows: Int,
    click: PendingIntent,
  ) = RemoteViews(context.packageName, R.layout.widget_screen_large).apply {
    setTextViewText(R.id.widget_label, label)
    setTextViewText(R.id.widget_total, total)
    setTextViewText(R.id.widget_caption, caption)
    setImageViewBitmap(R.id.widget_chart, donut)
    setOnClickPendingIntent(R.id.widget_root, click)

    // Rows mirror the donut: top apps, then "Other apps".
    val entries = top.map { it.label to it.millis } + if (restMillis > 0) listOf("Other apps" to restMillis) else emptyList()
    setViewVisibility(R.id.widget_empty, if (entries.isEmpty()) View.VISIBLE else View.GONE)
    val ids = listOf(
      intArrayOf(R.id.app1, R.id.app1_dot, R.id.app1_name, R.id.app1_time),
      intArrayOf(R.id.app2, R.id.app2_dot, R.id.app2_name, R.id.app2_time),
      intArrayOf(R.id.app3, R.id.app3_dot, R.id.app3_name, R.id.app3_time),
      intArrayOf(R.id.app4, R.id.app4_dot, R.id.app4_name, R.id.app4_time),
    )
    ids.forEachIndexed { index, (container, dot, name, time) ->
      val entry = entries.getOrNull(index)
      if (entry == null || index >= rows) {
        setViewVisibility(container, View.GONE)
      } else {
        setViewVisibility(container, View.VISIBLE)
        setInt(dot, "setColorFilter", ChartBitmap.palette[index % ChartBitmap.palette.size])
        setTextViewText(name, entry.first)
        setTextViewText(time, WidgetStore.formatMinutes((entry.second / 60_000L).toInt()))
      }
    }
  }

  /** "5 h 32 m", like the system widget. */
  private fun spaced(minutes: Int): String {
    val h = minutes / 60
    val m = minutes % 60
    return when {
      h == 0 -> "$m m"
      m == 0 -> "$h h"
      else -> "$h h $m m"
    }
  }
}
