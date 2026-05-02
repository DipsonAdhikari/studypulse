import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/auth-context';
import { ThemePreference, usePreferences } from '@/contexts/preferences-context';
import { useProfile } from '@/contexts/profile-context';

const themeOptions: { label: string; value: ThemePreference }[] = [
  { label: 'System', value: 'system' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
];

export default function SettingsScreen() {
  const { session, signOut } = useAuth();
  const {
    colors,
    resolvedColorScheme,
    setThemePreference,
    themePreference,
    timerPreferences,
    updateTimerPreferences,
  } = usePreferences();
  const { fullName, isLoadingProfile, profileError, updateFullName } = useProfile();
  const [nameInput, setNameInput] = useState(fullName);
  const [focusInput, setFocusInput] = useState(String(timerPreferences.focusMinutes));
  const [shortBreakInput, setShortBreakInput] = useState(String(timerPreferences.shortBreakMinutes));
  const [longBreakInput, setLongBreakInput] = useState(String(timerPreferences.longBreakMinutes));
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPreferences, setIsSavingPreferences] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState('');
  const [settingsError, setSettingsError] = useState('');
  const email = session?.user.email ?? 'Student account';
  const displayName = fullName || email.split('@')[0] || 'Student';

  useEffect(() => {
    setNameInput(fullName);
  }, [fullName]);

  useEffect(() => {
    setFocusInput(String(timerPreferences.focusMinutes));
    setShortBreakInput(String(timerPreferences.shortBreakMinutes));
    setLongBreakInput(String(timerPreferences.longBreakMinutes));
  }, [timerPreferences]);

  async function handleSaveProfile() {
    setIsSavingProfile(true);
    setSettingsError('');
    setSettingsMessage('');

    try {
      await updateFullName(nameInput);
      setSettingsMessage('Profile updated.');
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : 'Could not update profile.');
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleSaveTimerPreferences() {
    setIsSavingPreferences(true);
    setSettingsError('');
    setSettingsMessage('');

    try {
      await updateTimerPreferences({
        focusMinutes: Number(focusInput),
        longBreakMinutes: Number(longBreakInput),
        shortBreakMinutes: Number(shortBreakInput),
      });
      setSettingsMessage('Timer preferences saved.');
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : 'Could not save timer preferences.');
    } finally {
      setIsSavingPreferences(false);
    }
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    setSettingsError('');

    try {
      await signOut();
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : 'Could not log out.');
      setIsSigningOut(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>Settings</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          Shape StudyPulse around your school routine.
        </Text>

        {settingsError || profileError ? (
          <View style={[styles.feedbackCard, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
            <MaterialIcons name="error-outline" size={20} color={colors.danger} />
            <Text style={[styles.feedbackText, { color: colors.danger }]}>
              {settingsError || profileError}
            </Text>
          </View>
        ) : null}

        {settingsMessage ? (
          <View style={[styles.feedbackCard, { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
            <MaterialIcons name="check-circle" size={20} color={colors.success} />
            <Text style={[styles.feedbackText, { color: colors.success }]}>{settingsMessage}</Text>
          </View>
        ) : null}

        <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.avatarText, { color: colors.primary }]}>
              {displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.profileCopy}>
            <Text style={[styles.profileName, { color: colors.text }]}>{displayName}</Text>
            <Text style={[styles.profileMeta, { color: colors.muted }]}>{email}</Text>
          </View>
          {isLoadingProfile ? <ActivityIndicator color={colors.primary} /> : null}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Profile</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.inputLabel, { color: colors.muted }]}>Display name</Text>
            <TextInput
              onChangeText={setNameInput}
              placeholder="Your name"
              placeholderTextColor={colors.muted}
              style={[
                styles.input,
                { backgroundColor: colors.background, borderColor: colors.border, color: colors.text },
              ]}
              value={nameInput}
            />
            <Pressable
              disabled={isSavingProfile}
              onPress={handleSaveProfile}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
              {isSavingProfile ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Save profile</Text>
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
          <View style={styles.segmentRow}>
            {themeOptions.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => setThemePreference(option.value)}
                style={[
                  styles.segment,
                  {
                    backgroundColor: themePreference === option.value ? colors.primary : colors.card,
                    borderColor: colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.segmentText,
                    { color: themePreference === option.value ? '#FFFFFF' : colors.text },
                  ]}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.helpText, { color: colors.muted }]}>
            Current mode: {resolvedColorScheme}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Timer preferences</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <NumberField
              label="Focus duration"
              onChangeText={setFocusInput}
              value={focusInput}
            />
            <NumberField
              label="Short break duration"
              onChangeText={setShortBreakInput}
              value={shortBreakInput}
            />
            <NumberField
              label="Long break duration"
              onChangeText={setLongBreakInput}
              value={longBreakInput}
            />
            <Pressable
              disabled={isSavingPreferences}
              onPress={handleSaveTimerPreferences}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
              {isSavingPreferences ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Save timer settings</Text>
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Account</Text>
          <Pressable
            disabled={isSigningOut}
            onPress={handleSignOut}
            style={[
              styles.logoutButton,
              { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
              isSigningOut && styles.logoutButtonDisabled,
            ]}>
            <MaterialIcons name="logout" size={20} color={colors.danger} />
            <Text style={[styles.logoutButtonText, { color: colors.danger }]}>
              {isSigningOut ? 'Logging out...' : 'Log out'}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.infoTitle, { color: colors.text }]}>StudyPulse</Text>
          <Text style={[styles.infoText, { color: colors.muted }]}>
            Version 1.0 preview. Built for tasks, focus sessions, subject tracking, and steady study habits.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function NumberField({
  label,
  onChangeText,
  value,
}: {
  label: string;
  onChangeText: (value: string) => void;
  value: string;
}) {
  const { colors } = usePreferences();

  return (
    <View style={styles.numberRow}>
      <Text style={[styles.settingLabel, { color: colors.text }]}>{label}</Text>
      <TextInput
        keyboardType="number-pad"
        onChangeText={onChangeText}
        style={[
          styles.numberInput,
          { backgroundColor: colors.background, borderColor: colors.border, color: colors.text },
        ]}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    padding: 20,
    paddingBottom: 100,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
  },
  feedbackCard: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    padding: 12,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  profileCard: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 14,
    marginBottom: 24,
    marginTop: 22,
    padding: 16,
  },
  avatar: {
    alignItems: 'center',
    borderRadius: 8,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '900',
  },
  profileCopy: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '900',
  },
  profileMeta: {
    fontSize: 13,
    marginTop: 3,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
    marginBottom: 12,
  },
  card: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 16,
    fontWeight: '700',
    minHeight: 50,
    paddingHorizontal: 14,
  },
  primaryButton: {
    alignItems: 'center',
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 14,
    minHeight: 50,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segment: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '900',
  },
  helpText: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 8,
    textTransform: 'capitalize',
  },
  numberRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  settingLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    paddingRight: 12,
  },
  numberInput: {
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 16,
    fontWeight: '900',
    minHeight: 44,
    textAlign: 'center',
    width: 72,
  },
  logoutButton: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 52,
  },
  logoutButtonDisabled: {
    opacity: 0.7,
  },
  logoutButtonText: {
    fontSize: 15,
    fontWeight: '900',
  },
  infoCard: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 16,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
});
