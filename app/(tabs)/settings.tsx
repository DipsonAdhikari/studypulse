import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Badge, CardTitle, FeatureCard, tap } from '@/components/ui/feature';
import { Banner, Button, HeroSurface, IconName, SectionHeader, SegmentedControl, Stepper, TextField } from '@/components/ui/primitives';
import { Sheet } from '@/components/ui/sheet';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { TimeField } from '@/components/time-field';
import { APP_NAME } from '@/constants/app';
import { AccentName, accentPalettes, FeatureName, radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { useHabits } from '@/contexts/habits-context';
import { ThemePreference, TimerPreferences, usePreferences, WaterContainer } from '@/contexts/preferences-context';
import { useProfile } from '@/contexts/profile-context';
import { useWideWeb } from '@/hooks/use-wide-web';
import { confirmAction } from '@/lib/confirm';
import { streakInfo } from '@/lib/habits';
import { ensureNotificationPermission } from '@/lib/reminders';
import { supabase } from '@/lib/supabase';
import { formatLitres } from '@/lib/water-api';

export default function SettingsScreen() {
  const { session, signOut, deleteAccount } = useAuth();
  const isGoogleAccount = session?.user.app_metadata.provider === 'google';
  const {
    colors,
    eveningCheckIn,
    waterContainer,
    bedtime,
    wakeTime,
    sleepReminders,
    waterGoalMl,
    waterServingMl,
    eveningCheckInTime,
    remindersEnabled,
    timerPreferences,
    updatePreferences,
    updateTimerPreferences,
    accent,
    avatarUri,
  } = usePreferences();
  const { fullName, isLoadingProfile, profileError, updateFullName } = useProfile();
  const [nameInput, setNameInput] = useState(fullName);
  const [timerDraft, setTimerDraft] = useState<TimerPreferences>(timerPreferences);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingTimer, setIsSavingTimer] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [showEmail, setShowEmail] = useState(false);
  const { habits, index } = useHabits();
  const activeHabits = habits.filter((habit) => habit.is_active);
  const bestStreak = activeHabits.reduce((best, habit) => Math.max(best, streakInfo(habit, index).current), 0);
  const email = session?.user.email ?? 'Your account';
  const displayName = fullName || email.split('@')[0] || 'You';
  const nameChanged = nameInput.trim() !== fullName;
  const timerChanged = (Object.keys(timerDraft) as (keyof TimerPreferences)[]).some(
    (key) => timerDraft[key] !== timerPreferences[key],
  );

  // Reset the drafts when the saved values change (e.g. after loading or saving).
  // Adjusting state during render avoids the extra render an effect would cause.
  const [syncedName, setSyncedName] = useState(fullName);
  const [syncedTimer, setSyncedTimer] = useState(timerPreferences);

  if (syncedName !== fullName) {
    setSyncedName(fullName);
    setNameInput(fullName);
  }

  if (syncedTimer !== timerPreferences) {
    setSyncedTimer(timerPreferences);
    setTimerDraft(timerPreferences);
  }

  async function run(task: () => Promise<void>, successMessage: string, setBusy: (value: boolean) => void) {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      await task();
      setMessage(successMessage);
      setSheet(null);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function openSheet(name: SheetName) {
    setError('');
    setMessage('');
    setSheet(name);
  }

  async function changePassword() {
    if (newPassword.length < 6) {
      setError('Use at least 6 characters for the new password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('The two passwords do not match.');
      return;
    }


    await run(
      async () => {
        const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });

        if (updateError) {
          throw updateError;
        }

        setNewPassword('');
        setConfirmPassword('');
      },
      'Password changed. Use the new one next time you log in.',
      setIsSavingPassword,
    );
  }

  async function handleSignOut() {
    const confirmed = await confirmAction({
      confirmLabel: 'Log out',
      message: 'Your data stays in your account. You can log back in any time.',
      title: `Log out of ${APP_NAME}?`,
    });

    if (!confirmed) {
      return;
    }

    setIsSigningOut(true);

    try {
      await signOut();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not log out.');
      setIsSigningOut(false);
    }
  }

  async function handleDeleteAccount() {
    const confirmed = await confirmAction({
      confirmLabel: 'Delete forever',
      message:
        'This permanently deletes your account and everything in it: habits, streaks, logs, self-care, to-dos and screen-time history. It cannot be undone.',
      title: 'Delete your account?',
    });

    if (!confirmed) {
      return;
    }

    setIsDeleting(true);

    try {
      await deleteAccount();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete your account.');
      setIsDeleting(false);
    }
  }

  async function pickAvatar() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], mediaTypes: ['images'], quality: 0.7 });
      const asset = result.canceled ? null : result.assets[0];
      if (!asset) return;
      // Keep our own copy so the photo survives the picker's cache being cleared.
      const copy = new File(Paths.document, `avatar-${Date.now()}.jpg`);
      new File(asset.uri).copy(copy);
      removeAvatarFile();
      await updatePreferences({ avatarUri: copy.uri });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not use that photo.');
    }
  }

  function removeAvatarFile() {
    if (!avatarUri) return;
    try {
      const old = new File(avatarUri);
      if (old.exists) old.delete();
    } catch {
      // Already gone; nothing to clean up.
    }
  }

  function avatarOptions() {
    if (!avatarUri) {
      pickAvatar();
      return;
    }
    Alert.alert('Profile photo', undefined, [
      { onPress: pickAvatar, text: 'Choose another' },
      {
        onPress: () => {
          removeAvatarFile();
          updatePreferences({ avatarUri: null });
        },
        style: 'destructive',
        text: 'Remove',
      },
      { style: 'cancel', text: 'Cancel' },
    ]);
  }

  const reminderCount = [remindersEnabled, eveningCheckIn, sleepReminders].filter(Boolean).length;

  const updateDraft = (key: keyof TimerPreferences) => (value: number) =>
    setTimerDraft((current) => ({ ...current, [key]: value }));

  return (
    <Screen>
      <ScreenHeader title="Me" />
      {!sheet && (error || profileError) ? <Banner message={error || profileError} /> : null}
      {!sheet && message ? <Banner message={message} tone="success" /> : null}

      <HeroSurface style={styles.hero}>
        <View style={[styles.orb, styles.orbA]} />
        <View style={[styles.orb, styles.orbB]} />
        <View style={styles.heroTop}>
          <Pressable accessibilityHint="Choose a profile photo" accessibilityLabel="Profile photo" onPress={avatarOptions} style={styles.avatar}>
            {avatarUri ? (
              <Image contentFit="cover" source={{ uri: avatarUri }} style={styles.avatarImage} transition={150} />
            ) : (
              <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
            )}
            <View style={styles.avatarBadge}>
              <MaterialIcons color={colors.primary} name="photo-camera" size={13} />
            </View>
          </Pressable>
          <Pressable
            accessibilityHint="Shows or hides your email"
            accessibilityRole="button"
            onPress={() => setShowEmail((value) => !value)}
            style={styles.flex}>
            <Text numberOfLines={1} style={styles.heroName}>
              {displayName}
            </Text>
            {showEmail ? (
              <Text numberOfLines={1} style={styles.heroEmail}>
                {email}
              </Text>
            ) : null}
          </Pressable>
          {isLoadingProfile ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Pressable accessibilityLabel="Edit name" hitSlop={8} onPress={() => openSheet('name')} style={styles.heroEdit}>
              <MaterialIcons color="#FFFFFF" name="edit" size={18} />
            </Pressable>
          )}
        </View>
        <View style={styles.heroStats}>
          <HeroStat label="Active habits" value={String(activeHabits.length)} />
          <View style={styles.heroDivider} />
          <HeroStat label="Best streak" value={`${bestStreak}d`} />
          <View style={styles.heroDivider} />
          <HeroStat label="Theme" value={accentPalettes[accent].label} />
        </View>
      </HeroSurface>

      <AppearanceCard />

      <SectionHeader title="Daily life" />
      <SettingsGroup>
        <SettingRow
          feature="water"
          icon="water-drop"
          onPress={() => openSheet('water')}
          title="Hydration"
          value={`${waterContainer === 'bottle' ? 'Bottle' : 'Glass'} · ${formatLitres(waterServingMl)} · goal ${formatLitres(waterGoalMl)}`}
        />
        <Divider />
        <SettingRow feature="sleep" icon="bedtime" onPress={() => openSheet('sleep')} title="Sleep schedule" value={`${bedtime} → ${wakeTime}`} />
        <Divider />
        <SettingRow
          feature="habits"
          icon="notifications-active"
          onPress={() => openSheet('reminders')}
          title="Reminders"
          value={reminderCount ? `${reminderCount} on` : 'All off'}
        />
        <Divider />
        <SettingRow
          feature="focus"
          icon="timer"
          onPress={() => openSheet('timer')}
          title="Focus timer"
          value={`${timerPreferences.focusMinutes} min focus · goal ${timerPreferences.dailyGoalMinutes} min`}
        />
      </SettingsGroup>

      <SectionHeader title="Tools" />
      <SettingsGroup>
        {/* Screen time is phone-only: the website leaves it out. */}
        {Platform.OS === 'web' ? null : (
          <>
            <SettingRow feature="screen" icon="phone-android" onPress={() => router.push('/screen-time')} title="Screen time & app limits" />
            <Divider />
          </>
        )}
        <SettingRow feature="care" icon="spa" onPress={() => router.push('/care')} title="Self-care routines" />
        <Divider />
        <SettingRow feature="todo" icon="checklist" onPress={() => router.push('/todos')} title="To-do list" />
        <Divider />
        <SettingRow feature="sleep" icon="nights-stay" onPress={() => router.push('/sleep')} title="Sleep log" />
        <Divider />
        <SettingRow feature="jog" icon="directions-run" onPress={() => router.push('/runs')} title="Runs" />
      </SettingsGroup>

      <SectionHeader title="Account" />
      <SettingsGroup>
        <SettingRow feature="slate" icon="badge" onPress={() => openSheet('name')} title="Display name" value={fullName || 'Not set'} />
        <Divider />
        {isGoogleAccount ? null : (
          <>
            <SettingRow feature="gold" icon="lock-reset" onPress={() => openSheet('password')} title="Change password" />
            <Divider />
          </>
        )}
        <SettingRow danger feature="jog" icon="logout" loading={isSigningOut} onPress={handleSignOut} title="Log out" />
        <Divider />
        <SettingRow danger feature="jog" icon="delete-forever" loading={isDeleting} onPress={handleDeleteAccount} title="Delete account" />
      </SettingsGroup>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.subtle }]}>
          Designed and built by Dipson Adhikari
        </Text>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => Linking.openURL('https://dipson.com.np').catch(() => undefined)}>
          <Text style={[styles.footerLink, { color: colors.primary }]}>dipson.com.np</Text>
        </Pressable>
      </View>

      <Sheet onClose={() => setSheet(null)} title="Display name" visible={sheet === 'name'}>
        {error ? <Banner message={error} /> : null}
        <TextField
          autoCapitalize="words"
          label="Display name"
          onChangeText={setNameInput}
          placeholder="Your name"
          returnKeyType="done"
          value={nameInput}
        />
        <Button
          disabled={!nameChanged}
          label="Save name"
          loading={isSavingProfile}
          onPress={() => run(() => updateFullName(nameInput), 'Profile updated.', setIsSavingProfile)}
          style={styles.sheetButton}
        />
      </Sheet>

      <Sheet onClose={() => setSheet(null)} subtitle="What you tap on Today adds one serving." title="Hydration" visible={sheet === 'water'}>
        <SegmentedControl<WaterContainer>
          onChange={(value) => updatePreferences({ waterContainer: value, waterServingMl: value === 'bottle' ? 1000 : 250 })}
          options={[
            { icon: 'local-drink', label: 'Glass', value: 'glass' },
            { icon: 'water-drop', label: 'Bottle', value: 'bottle' },
          ]}
          value={waterContainer}
        />
        <Stepper
          label={waterContainer === 'bottle' ? 'Bottle size' : 'Glass size'}
          max={waterContainer === 'bottle' ? 2000 : 750}
          min={waterContainer === 'bottle' ? 250 : 100}
          onChange={(value) => updatePreferences({ waterServingMl: value })}
          step={waterContainer === 'bottle' ? 250 : 50}
          suffix="ml"
          value={waterServingMl}
        />
        <Stepper
          label="Daily goal"
          max={6000}
          min={500}
          onChange={(value) => updatePreferences({ waterGoalMl: value })}
          step={250}
          suffix="ml"
          value={waterGoalMl}
        />
      </Sheet>

      <Sheet onClose={() => setSheet(null)} subtitle="Used for your sleep reminders." title="Sleep schedule" visible={sheet === 'sleep'}>
        <View style={styles.timeRow}>
          <View style={styles.flex}>
            <TimeField fallback="22:30" label="Bedtime" onChange={(value) => value && updatePreferences({ bedtime: value })} value={bedtime} />
          </View>
          <View style={styles.flex}>
            <TimeField fallback="06:30" label="Wake up" onChange={(value) => value && updatePreferences({ wakeTime: value })} value={wakeTime} />
          </View>
        </View>
        <SwitchRow
          hint="A wind-down nudge 30 min before bed and a good-morning note."
          onChange={(value) => updatePreferences({ sleepReminders: value })}
          title="Sleep reminders"
          value={sleepReminders}
        />
      </Sheet>

      <Sheet onClose={() => setSheet(null)} title="Reminders" visible={sheet === 'reminders'}>
        <SwitchRow
          hint="Notify at each habit’s time when “Remind me” is on."
          onChange={(value) => updatePreferences({ remindersEnabled: value })}
          title="Habit reminders"
          value={remindersEnabled}
        />
        <SwitchRow
          hint="One nudge to tick off the day and your clean streaks."
          onChange={(value) => updatePreferences({ eveningCheckIn: value })}
          title="Evening check-in"
          value={eveningCheckIn}
        />
        {eveningCheckIn ? (
          <TimeField
            fallback="21:00"
            label="Check-in time"
            onChange={(value) => value && updatePreferences({ eveningCheckInTime: value })}
            value={eveningCheckInTime}
          />
        ) : null}
        <SwitchRow
          hint="Bedtime and wake-up notes from your sleep schedule."
          onChange={(value) => updatePreferences({ sleepReminders: value })}
          title="Sleep reminders"
          value={sleepReminders}
        />
      </Sheet>

      <Sheet onClose={() => setSheet(null)} title="Focus timer" visible={sheet === 'timer'}>
        {error ? <Banner message={error} /> : null}
        <Stepper
          label="Focus length"
          max={120}
          min={5}
          onChange={updateDraft('focusMinutes')}
          step={5}
          suffix="min"
          value={timerDraft.focusMinutes}
        />
        <Stepper label="Short break" max={30} onChange={updateDraft('shortBreakMinutes')} suffix="min" value={timerDraft.shortBreakMinutes} />
        <Stepper
          label="Long break"
          max={60}
          min={5}
          onChange={updateDraft('longBreakMinutes')}
          step={5}
          suffix="min"
          value={timerDraft.longBreakMinutes}
        />
        <Stepper
          label="Daily focus goal"
          max={600}
          min={15}
          onChange={updateDraft('dailyGoalMinutes')}
          step={15}
          suffix="min"
          value={timerDraft.dailyGoalMinutes}
        />
        <Button
          disabled={!timerChanged}
          label="Save timer settings"
          loading={isSavingTimer}
          onPress={() => run(() => updateTimerPreferences(timerDraft), 'Timer settings saved.', setIsSavingTimer)}
          style={styles.sheetButton}
        />
      </Sheet>

      <Sheet onClose={() => setSheet(null)} subtitle="Use it next time you log in." title="Change password" visible={sheet === 'password'}>
        {error ? <Banner message={error} /> : null}
        <TextField
          autoCapitalize="none"
          autoComplete="new-password"
          label="New password"
          onChangeText={setNewPassword}
          placeholder="At least 6 characters"
          secureTextEntry
          value={newPassword}
        />
        <TextField
          autoCapitalize="none"
          autoComplete="new-password"
          label="Repeat new password"
          onChangeText={setConfirmPassword}
          secureTextEntry
          value={confirmPassword}
        />
        <Button
          disabled={!newPassword || !confirmPassword}
          icon="lock-reset"
          label="Change password"
          loading={isSavingPassword}
          onPress={changePassword}
          style={styles.sheetButton}
        />
      </Sheet>
    </Screen>
  );
}

/** A dock-sized pill showing the current look; tap it to open theme mode and colors. */
function AppearanceCard() {
  const { accent, colors, resolvedColorScheme, setThemePreference, themePreference } = usePreferences();
  const [open, setOpen] = useState(false);
  const mode = themePreference === 'system' ? `System (${resolvedColorScheme})` : themePreference === 'dark' ? 'Dark' : 'Light';

  return (
    <View style={styles.appearance}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          tap();
          setOpen((value) => !value);
        }}
        style={({ pressed }) => [styles.appearancePill, { backgroundColor: colors.card, borderColor: colors.border }, pressed && styles.pressed]}>
        <View style={styles.appearanceSwatch}>
          <LinearGradient colors={colors.gradient} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.swatchFill} />
          <MaterialIcons color="#FFFFFF" name="palette" size={24} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.appearanceTitle, { color: colors.text }]}>Appearance</Text>
          <Text numberOfLines={1} style={[styles.rowHint, { color: colors.muted }]}>
            {mode} · {accentPalettes[accent].label}
          </Text>
        </View>
        <MaterialIcons color={colors.subtle} name={open ? 'expand-less' : 'expand-more'} size={26} />
      </Pressable>

      {open ? (
        <Animated.View entering={FadeInDown.duration(180)} style={styles.appearanceBody}>
          <SegmentedControl<ThemePreference>
            onChange={(value) => setThemePreference(value)}
            options={[
              { icon: 'brightness-auto', label: 'System', value: 'system' },
              { icon: 'light-mode', label: 'Light', value: 'light' },
              { icon: 'dark-mode', label: 'Dark', value: 'dark' },
            ]}
            value={themePreference}
          />
          <FeatureCard align="stretch" feature="slate" style={styles.appearanceCard}>
            <CardTitle>COLORS</CardTitle>
            <SwatchGrid names={solidAccents} />
            <View style={styles.gradientTitle}>
              <CardTitle>GRADIENTS</CardTitle>
            </View>
            <SwatchGrid names={gradientAccents} />
          </FeatureCard>
        </Animated.View>
      ) : null}
    </View>
  );
}

type SheetName = 'name' | 'password' | 'reminders' | 'sleep' | 'timer' | 'water';

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.heroStat}>
      <Text numberOfLines={1} style={styles.heroStatValue}>
        {value}
      </Text>
      <Text numberOfLines={1} style={styles.heroStatLabel}>
        {label}
      </Text>
    </View>
  );
}

/** A list of rows in one card on the phone; on the wide website, a grid of separate cards. */
function SettingsGroup({ children }: { children: React.ReactNode }) {
  const isWideWeb = useWideWeb();
  if (isWideWeb) {
    return <View style={styles.wideGrid}>{children}</View>;
  }
  return (
    <FeatureCard align="stretch" feature="slate" style={styles.group}>
      {children}
    </FeatureCard>
  );
}

function Divider() {
  const { colors } = usePreferences();
  const isWideWeb = useWideWeb();
  if (isWideWeb) {
    return null;
  }
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

function SettingRow({
  danger,
  feature,
  icon,
  loading,
  onPress,
  title,
  value,
}: {
  danger?: boolean;
  feature: FeatureName;
  icon: IconName;
  loading?: boolean;
  onPress: () => void;
  title: string;
  value?: string;
}) {
  const { colors } = usePreferences();
  const isWideWeb = useWideWeb();
  const row = (
    <Pressable
      accessibilityRole="button"
      disabled={loading}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Badge feature={feature} icon={icon} size={36} />
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, { color: danger ? colors.danger : colors.text }]}>{title}</Text>
        {value ? (
          <Text numberOfLines={1} style={[styles.rowHint, { color: colors.muted }]}>
            {value}
          </Text>
        ) : null}
      </View>
      {loading ? <ActivityIndicator color={colors.muted} /> : danger ? null : <MaterialIcons color={colors.subtle} name="chevron-right" size={22} />}
    </Pressable>
  );
  // Wide website: each row is its own card in a grid.
  return isWideWeb ? (
    <FeatureCard align="stretch" feature={feature} style={styles.wideTile}>
      {row}
    </FeatureCard>
  ) : (
    row
  );
}

function SwitchRow({ hint, onChange, title, value }: { hint: string; onChange: (value: boolean) => void; title: string; value: boolean }) {
  const { colors } = usePreferences();
  return (
    <View style={styles.switchRow}>
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.rowHint, { color: colors.muted }]}>{hint}</Text>
      </View>
      <Switch
        onValueChange={async (next) => {
          if (next) await ensureNotificationPermission();
          onChange(next);
        }}
        thumbColor={value ? colors.primary : undefined}
        trackColor={{ false: colors.border, true: colors.primarySoft }}
        value={value}
      />
    </View>
  );
}

const solidAccents = (Object.keys(accentPalettes) as AccentName[]).filter((name) => !accentPalettes[name].gradient);
const gradientAccents = (Object.keys(accentPalettes) as AccentName[]).filter((name) => !!accentPalettes[name].gradient);

function SwatchGrid({ names }: { names: AccentName[] }) {
  const { accent, colors, resolvedColorScheme, updatePreferences } = usePreferences();

  return (
    <View style={styles.swatches}>
      {names.map((name) => {
        const active = name === accent;
        const palette = accentPalettes[name];
        return (
          <Pressable
            key={name}
            accessibilityLabel={`${palette.label} theme`}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => updatePreferences({ accent: name })}
            style={styles.swatchItem}>
            <View style={[styles.swatch, { backgroundColor: palette[resolvedColorScheme].primary, borderColor: active ? colors.text : 'transparent' }]}>
              {palette.gradient ? (
                <LinearGradient colors={palette.gradient} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.swatchFill} />
              ) : null}
              {active ? <MaterialIcons color={palette.gradient ? '#FFFFFF' : palette[resolvedColorScheme].onPrimary} name="check" size={18} /> : null}
            </View>
            <Text numberOfLines={1} style={[styles.swatchLabel, { color: active ? colors.text : colors.muted }]}>
              {palette.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  hero: {
    borderRadius: radius.xl,
    gap: spacing.lg,
    padding: spacing.lg,
  },
  orb: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    position: 'absolute',
  },
  orbA: {
    height: 180,
    right: -60,
    top: -80,
    width: 180,
  },
  orbB: {
    bottom: -70,
    height: 130,
    left: -40,
    width: 130,
  },
  heroTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderColor: 'rgba(255,255,255,0.45)',
    borderRadius: 30,
    borderWidth: 2,
    height: 60,
    justifyContent: 'center',
    width: 60,
  },
  avatarImage: {
    borderRadius: 28,
    height: 56,
    width: 56,
  },
  avatarBadge: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
    bottom: -4,
    height: 22,
    justifyContent: 'center',
    position: 'absolute',
    right: -4,
    width: 22,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  heroName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  heroEmail: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    marginTop: 2,
  },
  heroEdit: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  heroStats: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: radius.lg,
    flexDirection: 'row',
    paddingVertical: spacing.md,
  },
  heroStat: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 4,
  },
  heroStatValue: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  heroStatLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  heroDivider: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    height: 28,
    width: 1,
  },
  appearance: {
    marginTop: spacing.lg,
  },
  appearancePill: {
    alignItems: 'center',
    borderRadius: 34,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.md,
    height: 70,
    paddingHorizontal: 6,
    paddingRight: spacing.md,
  },
  appearanceSwatch: {
    alignItems: 'center',
    borderRadius: 29,
    height: 58,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 58,
  },
  appearanceTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  appearanceBody: {
    marginTop: spacing.md,
  },
  appearanceCard: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
  gradientTitle: {
    marginTop: spacing.xs,
  },
  wideGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  wideTile: {
    flexBasis: '31%',
    flexGrow: 1,
    justifyContent: 'center',
    marginBottom: 0,
    minHeight: 96,
    minWidth: 240,
  },
  group: {
    gap: 0,
    paddingVertical: spacing.xs,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: 10,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  rowHint: {
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 48,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
  },
  swatchItem: {
    alignItems: 'center',
    gap: 6,
    width: '20%',
  },
  swatch: {
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 2,
    height: 44,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 44,
  },
  swatchFill: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  swatchLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  switchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    marginVertical: spacing.sm,
  },
  timeRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  sheetButton: {
    marginVertical: spacing.md,
  },
  footer: {
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xl,
  },
  footerText: {
    fontSize: 13,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '700',
  },
});
