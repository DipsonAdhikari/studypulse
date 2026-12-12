import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Banner, Button, Card, TextField } from '@/components/ui/primitives';
import { APP_NAME } from '@/constants/app';
import { radius, spacing } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';

type AuthFormScreenProps = {
  footerHref: '/sign-in' | '/sign-up';
  footerLabel: string;
  footerText: string;
  onSubmit: (email: string, password: string) => Promise<string | void>;
  submitLabel: string;
  subtitle: string;
  title: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthFormScreen({
  footerHref,
  footerLabel,
  footerText,
  onSubmit,
  submitLabel,
  subtitle,
  title,
}: AuthFormScreenProps) {
  const { colors } = usePreferences();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const emailError = email.length > 0 && !EMAIL_PATTERN.test(email.trim()) ? 'Enter a valid email address.' : '';
  const canSubmit = EMAIL_PATTERN.test(email.trim()) && password.length >= 6 && !isSubmitting;

  async function handleSubmit() {
    if (!canSubmit) {
      return;
    }

    setErrorMessage('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const message = await onSubmit(email.trim().toLowerCase(), password);

      if (message) {
        setSuccessMessage(message);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Something went wrong.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={[styles.logo, { backgroundColor: colors.primary }]}>
              <MaterialIcons color={colors.onPrimary} name="bolt" size={30} />
            </View>
            <Text style={[styles.brandName, { color: colors.text }]}>{APP_NAME}</Text>
            <Text style={[styles.brandTagline, { color: colors.muted }]}>Build your ideal day, one habit at a time.</Text>
          </View>

          <Card style={styles.card}>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text>

            {errorMessage ? <Banner message={errorMessage} /> : null}
            {successMessage ? <Banner message={successMessage} tone="success" /> : null}

            <TextField
              autoCapitalize="none"
              autoComplete="email"
              error={emailError}
              icon="mail-outline"
              keyboardType="email-address"
              label="Email"
              onChangeText={setEmail}
              placeholder="you@example.com"
              returnKeyType="next"
              textContentType="emailAddress"
              value={email}
            />

            <View>
              <TextField
                autoCapitalize="none"
                hint={password.length > 0 && password.length < 6 ? 'Use at least 6 characters.' : undefined}
                icon="lock-outline"
                label="Password"
                onChangeText={setPassword}
                onSubmitEditing={handleSubmit}
                placeholder="At least 6 characters"
                returnKeyType="go"
                secureTextEntry={!showPassword}
                textContentType="password"
                value={password}
              />
              <Pressable
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                accessibilityRole="button"
                hitSlop={10}
                onPress={() => setShowPassword((value) => !value)}
                style={styles.eye}>
                <MaterialIcons color={colors.muted} name={showPassword ? 'visibility-off' : 'visibility'} size={20} />
              </Pressable>
            </View>

            <Button disabled={!canSubmit} label={submitLabel} loading={isSubmitting} onPress={handleSubmit} />

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.muted }]}>{footerText}</Text>
              <Link href={footerHref} replace style={[styles.footerLink, { color: colors.primary }]}>
                {footerLabel}
              </Link>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  container: {
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    maxWidth: 480,
    padding: spacing.xl,
    width: '100%',
  },
  brand: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logo: {
    alignItems: 'center',
    borderRadius: radius.lg,
    height: 60,
    justifyContent: 'center',
    marginBottom: spacing.md,
    width: 60,
  },
  brandName: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  brandTagline: {
    fontSize: 14,
    marginTop: 4,
  },
  card: {
    padding: spacing.xl,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.xl,
    marginTop: 6,
  },
  eye: {
    position: 'absolute',
    right: 14,
    top: 39,
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
  },
});
