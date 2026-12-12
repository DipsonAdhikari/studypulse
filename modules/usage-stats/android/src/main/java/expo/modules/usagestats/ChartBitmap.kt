package expo.modules.usagestats

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF

/** Draws the round charts the widgets show (RemoteViews can't draw shapes themselves). */
object ChartBitmap {
  /** Segment colours, in order: like the system screen-time widget. */
  val palette = intArrayOf(
    Color.parseColor("#3B82F6"),
    Color.parseColor("#22B8CF"),
    Color.parseColor("#4ADE80"),
    Color.parseColor("#94A3B8"),
  )

  private fun isNight(context: Context) =
    (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

  fun trackColor(context: Context) = if (isNight(context)) Color.parseColor("#3A3444") else Color.parseColor("#E5E7EB")

  private fun canvas(sizePx: Int): Pair<Bitmap, Canvas> {
    val bitmap = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
    return bitmap to Canvas(bitmap)
  }

  private fun ringPaint(stroke: Float, color: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply {
    style = Paint.Style.STROKE
    strokeWidth = stroke
    this.color = color
  }

  /** A donut split into weighted segments, starting at 12 o'clock and going clockwise. */
  fun donut(context: Context, weights: List<Long>, sizePx: Int = 220): Bitmap {
    val (bitmap, canvas) = canvas(sizePx)
    val stroke = sizePx * 0.24f
    val inset = stroke / 2f
    val box = RectF(inset, inset, sizePx - inset, sizePx - inset)
    val total = weights.sum().toFloat()

    if (total <= 0f) {
      canvas.drawArc(box, 0f, 360f, false, ringPaint(stroke, trackColor(context)))
      return bitmap
    }

    var start = -90f
    weights.forEachIndexed { index, weight ->
      val sweep = 360f * weight / total
      canvas.drawArc(box, start, sweep, false, ringPaint(stroke, palette[index % palette.size]))
      start += sweep
    }
    return bitmap
  }

  /** A progress ring with a rounded end. */
  fun ring(context: Context, progress: Float, color: Int, sizePx: Int = 220): Bitmap {
    val (bitmap, canvas) = canvas(sizePx)
    val stroke = sizePx * 0.16f
    val inset = stroke / 2f
    val box = RectF(inset, inset, sizePx - inset, sizePx - inset)
    canvas.drawArc(box, 0f, 360f, false, ringPaint(stroke, trackColor(context)))
    val clamped = progress.coerceIn(0f, 1f)
    if (clamped > 0f) {
      canvas.drawArc(box, -90f, 360f * clamped, false, ringPaint(stroke, color).apply { strokeCap = Paint.Cap.ROUND })
    }
    return bitmap
  }
}
