import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { IconName } from '@/components/ui/primitives';
import { APP_NAME } from '@/constants/app';
import { radius, spacing } from '@/constants/app-theme';
import { useAuth } from '@/contexts/auth-context';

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

/** "Midnight Glow": the auth screens always use this look, whatever theme is picked in the app. */
const BACKGROUND = ['#6D28D9', '#4C1D95', '#2E1065'] as const;
const BUTTON_TEXT = '#5B21B6';
const SOFT_TEXT = 'rgba(255,255,255,0.78)';

export function AuthFormScreen({
  footerHref,
  footerLabel,
  footerText,
  onSubmit,
  submitLabel,
  subtitle,
  title,
}: AuthFormScreenProps) {
  const insets = useSafeAreaInsets();
  const { signInWithGoogle } = useAuth();
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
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

  async function handleGoogle() {
    setErrorMessage('');
    setSuccessMessage('');
    setIsGoogleBusy(true);

    try {
      if (await signInWithGoogle()) {
        router.replace('/');
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Google sign-in failed.');
    } finally {
      setIsGoogleBusy(false);
    }
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LinearGradient colors={BACKGROUND} end={{ x: 0.6, y: 1 }} locations={[0, 0.55, 1]} start={{ x: 0.4, y: 0 }} style={StyleSheet.absoluteFill} />
      {/* Soft light behind the logo */}
      <Svg height="100%" pointerEvents="none" style={StyleSheet.absoluteFill} width="100%">
        <Defs>
          <RadialGradient cx="50%" cy="17%" id="glow" r="55%">
            <Stop offset="0" stopColor="#A78BFA" stopOpacity="0.45" />
            <Stop offset="1" stopColor="#A78BFA" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect fill="url(#glow)" height="100%" width="100%" />
      </Svg>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView
          bounces={false}
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.lg, paddingTop: insets.top + spacing.xxl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={styles.logoWrap}>
              <Image cachePolicy="memory" contentFit="cover" source={require('@/assets/images/icon.png')} style={styles.logo} />
            </View>
            <Text style={styles.brandName}>{APP_NAME}</Text>
            <Text style={styles.brandTagline}>Small habits. Brighter days.</Text>
            <View style={styles.chips}>
              {highlights.map((item) => (
                <View key={item.label} style={styles.chip}>
                  <MaterialIcons color="#FFFFFF" name={item.icon} size={14} />
                  <Text style={styles.chipText}>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Frosted card that blends into the background */}
          <View style={styles.card}>
            <LinearGradient
              colors={['rgba(255,255,255,0.16)', 'rgba(255,255,255,0.07)']}
              end={{ x: 0, y: 1 }}
              start={{ x: 0, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
            <Text style={styles.title}>{title}</Text>
            <Text numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </Text>

            {errorMessage ? <Notice icon="error-outline" message={errorMessage} tone="error" /> : null}
            {successMessage ? <Notice icon="check-circle-outline" message={successMessage} tone="success" /> : null}

            <GlassField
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

            <GlassField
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
              trailing={
                <Pressable
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => setShowPassword((value) => !value)}>
                  <MaterialIcons color={SOFT_TEXT} name={showPassword ? 'visibility-off' : 'visibility'} size={20} />
                </Pressable>
              }
              value={password}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: isSubmitting, disabled: !canSubmit }}
              disabled={!canSubmit}
              onPress={handleSubmit}
              style={({ pressed }) => [styles.submit, !canSubmit && styles.submitDisabled, pressed && styles.pressed]}>
              {isSubmitting ? <ActivityIndicator color={BUTTON_TEXT} /> : <Text style={styles.submitText}>{submitLabel}</Text>}
            </Pressable>

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: isGoogleBusy, disabled: isGoogleBusy }}
              disabled={isGoogleBusy || isSubmitting}
              onPress={handleGoogle}
              style={({ pressed }) => [styles.google, pressed && styles.googlePressed]}>
              {isGoogleBusy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <View style={styles.googleBadge}>
                    <GoogleLogo />
                  </View>
                  <Text style={styles.googleText}>Continue with Google</Text>
                </>
              )}
            </Pressable>

            <View style={styles.footer}>
              <Text style={styles.footerText}>{footerText}</Text>
              <Link href={footerHref} replace style={styles.footerLink}>
                {footerLabel}
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Google's "G" mark, as Google's sign-in branding guidelines ask for. */
function GoogleLogo() {
  return (
    <Svg height={17} viewBox="0 0 48 48" width={17}>
      <Path
        d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"
        fill="#FFC107"
      />
      <Path d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" fill="#FF3D00" />
      <Path d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" fill="#4CAF50" />
      <Path
        d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"
        fill="#1976D2"
      />
    </Svg>
  );
}

function GlassField({
  error,
  hint,
  icon,
  label,
  trailing,
  ...inputProps
}: TextInputProps & { error?: string; hint?: string; icon: IconName; label: string; trailing?: React.ReactNode }) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputWrap, focused && styles.inputFocused, !!error && styles.inputError]}>
        <MaterialIcons color={SOFT_TEXT} name={icon} size={20} />
        <TextInput
          cursorColor="#FFFFFF"
          placeholderTextColor="rgba(255,255,255,0.55)"
          selectionColor="rgba(255,255,255,0.4)"
          {...inputProps}
          onBlur={(event) => {
            setFocused(false);
            inputProps.onBlur?.(event);
          }}
          onFocus={(event) => {
            setFocused(true);
            inputProps.onFocus?.(event);
          }}
          style={styles.input}
        />
        {trailing}
      </View>
      {error ? <Text style={[styles.fieldHint, styles.fieldHintError]}>{error}</Text> : hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

function Notice({ icon, message, tone }: { icon: IconName; message: string; tone: 'error' | 'success' }) {
  return (
    <View accessibilityRole="alert" style={[styles.notice, tone === 'error' ? styles.noticeError : styles.noticeSuccess]}>
      <MaterialIcons color="#FFFFFF" name={icon} size={18} />
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
}

const highlights: { icon: IconName; label: string }[] = [
  { icon: 'check-circle', label: 'Habits' },
  { icon: 'smartphone', label: 'Screen time' },
  { icon: 'spa', label: 'Self-care' },
];

const styles = StyleSheet.create({
  root: {
    backgroundColor: '#2E1065',
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  pressed: {
    opacity: 0.85,
  },
  hero: {
    alignItems: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: spacing.xl,
  },
  logoWrap: {
    borderRadius: 26,
    elevation: 12,
    marginBottom: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
  },
  logo: {
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: 26,
    borderWidth: 2,
    height: 92,
    width: 92,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandTagline: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 16,
    fontWeight: '500',
    marginTop: 4,
    textAlign: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  chipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    alignSelf: 'center',
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 30,
    borderWidth: 1,
    maxWidth: 480,
    overflow: 'hidden',
    padding: spacing.xl,
    width: '100%',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    color: SOFT_TEXT,
    fontSize: 15,
    marginBottom: spacing.lg,
    marginTop: 4,
  },
  field: {
    marginBottom: spacing.md,
  },
  fieldLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputWrap: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    height: 54,
    paddingHorizontal: 14,
  },
  inputFocused: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.6)',
  },
  inputError: {
    borderColor: '#FDA4AF',
  },
  input: {
    color: '#FFFFFF',
    flex: 1,
    fontSize: 15,
    height: '100%',
  },
  fieldHint: {
    color: SOFT_TEXT,
    fontSize: 12,
    marginTop: 5,
  },
  fieldHintError: {
    color: '#FECDD3',
  },
  notice: {
    alignItems: 'center',
    borderRadius: 14,
    flexDirection: 'row',
    gap: 8,
    marginBottom: spacing.md,
    padding: 12,
  },
  noticeError: {
    backgroundColor: 'rgba(225,29,72,0.35)',
  },
  noticeSuccess: {
    backgroundColor: 'rgba(22,163,74,0.35)',
  },
  noticeText: {
    color: '#FFFFFF',
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  submit: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    elevation: 6,
    height: 56,
    justifyContent: 'center',
    marginTop: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  submitDisabled: {
    opacity: 0.75,
  },
  submitText: {
    color: BUTTON_TEXT,
    fontSize: 16,
    fontWeight: '800',
  },
  divider: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginVertical: spacing.md,
  },
  dividerLine: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    flex: 1,
    height: 1,
  },
  dividerText: {
    color: SOFT_TEXT,
    fontSize: 13,
  },
  google: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderColor: 'rgba(255,255,255,0.3)',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    height: 54,
    justifyContent: 'center',
  },
  googlePressed: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  googleBadge: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  googleText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  footerText: {
    color: SOFT_TEXT,
    fontSize: 14,
  },
  footerLink: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
