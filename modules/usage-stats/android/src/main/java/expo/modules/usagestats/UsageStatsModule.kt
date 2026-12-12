package expo.modules.usagestats

import android.content.Context
import android.content.Intent
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Screen time, the step counter and the home-screen widgets. */
class UsageStatsModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  override fun definition() = ModuleDefinition {
    Name("UsageStats")

    Function("hasPermission") {
      UsageReader.hasAccess(context)
    }

    Function("openUsageAccessSettings") {
      val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    AsyncFunction("getUsageAsync") { startMs: Double, endMs: Double ->
      UsageReader.usage(context, startMs.toLong(), endMs.toLong()).map {
        mapOf(
          "packageName" to it.packageName,
          "label" to it.label,
          "minutes" to (it.millis / 60_000L).toInt(),
          "category" to it.category,
        )
      }
    }

    Function("hasStepCounter") {
      sensorManager().getDefaultSensor(Sensor.TYPE_STEP_COUNTER) != null
    }

    /**
     * Reads the phone's cumulative step counter once (steps since boot) and stops listening right away,
     * so nothing runs in between. Resolves -1 when there is no sensor, no permission or no reading in 4 s.
     */
    AsyncFunction("readStepCounterAsync") { promise: Promise ->
      val manager = sensorManager()
      val sensor = manager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
      if (sensor == null) {
        promise.resolve(-1)
        return@AsyncFunction
      }

      val handler = Handler(Looper.getMainLooper())
      var done = false
      lateinit var listener: SensorEventListener
      val finish = { value: Int ->
        if (!done) {
          done = true
          manager.unregisterListener(listener)
          promise.resolve(value)
        }
      }
      listener = object : SensorEventListener {
        override fun onSensorChanged(event: SensorEvent) = finish(event.values[0].toInt())
        override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
      }

      handler.post {
        val registered = manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
        if (!registered) finish(-1) else handler.postDelayed({ finish(-1) }, 4_000L)
      }
    }

    /** Daily limit (minutes) and accent colour (#RRGGBB) used by the screen-time widget. */
    Function("setWidgetConfig") { dailyLimitMinutes: Int, accent: String ->
      WidgetStore.prefs(context).edit()
        .putInt(WidgetStore.KEY_LIMIT, dailyLimitMinutes)
        .putString(WidgetStore.KEY_ACCENT, accent)
        .apply()
      WidgetStore.refreshAll(context)
    }

    /** JSON snapshot of today's habits and hydration for the Today widget. */
    Function("setTodaySnapshot") { json: String ->
      WidgetStore.prefs(context).edit().putString(WidgetStore.KEY_TODAY, json).apply()
      WidgetStore.refresh(context, TodayWidget::class.java)
    }

    Function("refreshWidgets") {
      WidgetStore.refreshAll(context)
    }
  }

  private fun sensorManager() = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
}
