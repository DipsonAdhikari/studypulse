import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Card, IconName, SectionHeader, SegmentedControl, Stepper, TextField } from '@/components/ui/primitives';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';
import { ThemePreference, TimerPreferences, usePreferences } from '@/contexts/preferences-context';
import { useProfile } from '@/contexts/profile-context';
import { confirmAction } from '@/lib/confirm';

export default function SettingsScreen() {
  const { session, signOut } = useAuth();
  const { colors, setThemePreference, themePreference, timerPreferences, updateTimerPreferences } = usePreferences();
  const { fullName, isLoadingProfile, profileError, updateFullName } = useProfile();
  const [nameInput, setNameInput] = useState(fullName);
  const [timerDraft, setTimerDraft] = useState<TimerPreferences>(timerPreferences);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingTimer, setIsSavingTimer] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const email = session?.user.email ?? 'Student account';
  const displayName = fullName || email.split('@')[0] || 'Student';
  const nameChanged = nameInput.trim() !== fullName;
  const timerChanged = (Object.keys(timerDraft) as (keyof TimerPreferences)[]).some(
    (key) => timerDraft[key] !== timerPreferences[key],
  );

  useEffect(() => {
    setNameInput(fullName);
  }, [fullName]);

  useEffect(() => {
    setTimerDraft(timerPreferences);
  }, [timerPreferences]);

  async function run(task: () => Promise<void>, successMessage: string, setBusy: (value: boolean) => void) {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      await task();
      setMessage(successMessage);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    const confirmed = await confirmAction({
      confirmLabel: 'Log out',
      message: 'You can log back in any time with your email and password.',
      title: 'Log out of StudyPulse?',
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

  const updateDraft = (key: keyof TimerPreferences) => (value: number) =>
    setTimerDraft((current) => ({ ...current, [key]: value }));

  return (
    <Screen>
      <ScreenHeader title="Settings" />

      {error || profileError ? <Banner message={error || profileError} /> : null}
      {message ? <Banner message={message} tone="success" /> : null}

      <Card style={styles.profile}>
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Text style={[styles.avatarText, { color: colors.onPrimary }]}>{displayName.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.flex}>
          <Text numberOfLines={1} style={[styles.profileName, { color: colors.text }]}>
            {displayName}
          </Text>
          <Text numberOfLines={1} style={[styles.profileEmail, { color: colors.muted }]}>
            {email}
          </Text>
        </View>
        {isLoadingProfile ? <ActivityIndicator color={colors.primary} /> : null}
      </Card>

      <SectionHeader title="Profile" />
      <Card>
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
          variant="secondary"
        />
      </Card>

      <SectionHeader title="Appearance" />
      <SegmentedControl<ThemePreference>
        onChange={(value) => setThemePreference(value)}
        options={[
          { icon: 'brightness-auto', label: 'System', value: 'system' },
          { icon: 'light-mode', label: 'Light', value: 'light' },
          { icon: 'dark-mode', label: 'Dark', value: 'dark' },
        ]}
        value={themePreference}
      />

      <SectionHeader title="Focus timer" />
      <Card style={styles.timerCard}>
        <Stepper
          label="Focus length"
          max={120}
          min={5}
          onChange={updateDraft('focusMinutes')}
          step={5}
          suffix="min"
          value={timerDraft.focusMinutes}
        />
        <Stepper
          label="Short break"
          max={30}
          onChange={updateDraft('shortBreakMinutes')}
          suffix="min"
          value={timerDraft.shortBreakMinutes}
        />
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
          style={styles.timerButton}
          variant="secondary"
        />
      </Card>

      <SectionHeader title="Study" />
      <Card style={styles.linkCard}>
        <LinkRow icon="menu-book" label="Manage subjects" onPress={() => router.navigate('/subjects')} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <LinkRow icon="insights" label="View stats" onPress={() => router.navigate('/stats')} />
      </Card>

      <SectionHeader title="Account" />
      <Button icon="logout" label="Log out" loading={isSigningOut} onPress={handleSignOut} variant="danger" />

      <Text style={[styles.version, { color: colors.subtle }]}>
        StudyPulse {Constants.expoConfig?.version ?? '1.0.0'}
      </Text>
    </Screen>
  );
}

function LinkRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = usePreferences();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}>
      <View style={[styles.linkIcon, { backgroundColor: colors.primarySoft }]}>
        <MaterialIcons color={colors.primary} name={icon} size={19} />
      </View>
      <Text style={[styles.linkLabel, { color: colors.text }]}>{label}</Text>
      <MaterialIcons color={colors.subtle} name="chevron-right" size={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  profile: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  avatar: {
    alignItems: 'center',
    borderRadius: 28,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700',
  },
  profileEmail: {
    fontSize: 13,
    marginTop: 2,
  },
  timerCard: {
    paddingVertical: spacing.sm,
  },
  timerButton: {
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  linkCard: {
    paddingVertical: spacing.xs,
  },
  linkRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: 10,
  },
  linkIcon: {
    alignItems: 'center',
    borderRadius: radius.sm,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  linkLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 46,
  },
  version: {
    fontSize: 12,
    marginTop: spacing.xxl,
    textAlign: 'center',
  },
});
