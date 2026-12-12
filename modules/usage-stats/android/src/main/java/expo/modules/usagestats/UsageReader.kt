package expo.modules.usagestats

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Process
import java.util.Calendar

data class AppUsage(val packageName: String, val label: String, val millis: Long, val category: String)

/** Shared by the JS module and the home-screen widgets. */
object UsageReader {
  fun hasAccess(context: Context): Boolean {
    val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
    val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      appOps.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    } else {
      @Suppress("DEPRECATION")
      appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
    }
    return mode == AppOpsManager.MODE_ALLOWED
  }

  fun startOfToday(): Long =
    Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }.timeInMillis

  /** Apps used for at least a minute in the window, most used first (excludes this app and launchers). */
  fun usage(context: Context, startMs: Long, endMs: Long): List<AppUsage> {
    if (!hasAccess(context)) return emptyList()

    val packageManager = context.packageManager
    val ownPackage = context.packageName
    val launchers = launcherPackages(packageManager)

    return foregroundTimes(context, startMs, endMs)
      .filter { (pkg, ms) -> ms >= 60_000L && pkg != ownPackage && pkg !in launchers }
      .map { (pkg, ms) -> AppUsage(pkg, appLabel(packageManager, pkg), ms, category(packageManager, pkg)) }
      .sortedByDescending { it.millis }
  }

  /** Sums foreground time per package from resume/pause events, which is accurate for any window. */
  private fun foregroundTimes(context: Context, startMs: Long, endMs: Long): Map<String, Long> {
    val manager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val windowEnd = minOf(endMs, System.currentTimeMillis())
    val events = manager.queryEvents(startMs, windowEnd)
    val event = UsageEvents.Event()
    val openedAt = HashMap<String, Long>()
    val totals = HashMap<String, Long>()

    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val pkg = event.packageName ?: continue

      when (event.eventType) {
        UsageEvents.Event.ACTIVITY_RESUMED -> openedAt[pkg] = event.timeStamp
        UsageEvents.Event.ACTIVITY_PAUSED, UsageEvents.Event.ACTIVITY_STOPPED -> {
          val start = openedAt.remove(pkg) ?: continue
          totals[pkg] = (totals[pkg] ?: 0L) + (event.timeStamp - start)
        }
      }
    }

    // Apps still in the foreground at the end of the window.
    for ((pkg, start) in openedAt) {
      totals[pkg] = (totals[pkg] ?: 0L) + (windowEnd - start)
    }

    return totals
  }

  private fun launcherPackages(packageManager: PackageManager): Set<String> {
    val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
    return packageManager.queryIntentActivities(intent, 0).map { it.activityInfo.packageName }.toSet()
  }

  private fun appLabel(packageManager: PackageManager, pkg: String): String =
    try {
      packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
    } catch (error: PackageManager.NameNotFoundException) {
      pkg
    }

  /** The Play Store category the developer declared (games, video, social…), or "other". */
  private fun category(packageManager: PackageManager, pkg: String): String {
    val info = try {
      packageManager.getApplicationInfo(pkg, 0)
    } catch (error: PackageManager.NameNotFoundException) {
      return "other"
    }
    @Suppress("DEPRECATION")
    if (info.flags and ApplicationInfo.FLAG_IS_GAME != 0) return "game"
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return "other"
    return when (info.category) {
      ApplicationInfo.CATEGORY_GAME -> "game"
      ApplicationInfo.CATEGORY_VIDEO -> "video"
      ApplicationInfo.CATEGORY_SOCIAL -> "social"
      ApplicationInfo.CATEGORY_AUDIO -> "audio"
      ApplicationInfo.CATEGORY_NEWS -> "news"
      ApplicationInfo.CATEGORY_IMAGE -> "image"
      ApplicationInfo.CATEGORY_MAPS -> "maps"
      ApplicationInfo.CATEGORY_PRODUCTIVITY -> "productivity"
      else -> "other"
    }
  }
}
