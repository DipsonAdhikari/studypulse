import { Image } from 'expo-image';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';

export function AuthLoadingScreen() {
  const { colors } = usePreferences();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <Image cachePolicy="memory" contentFit="cover" source={require('@/assets/images/icon.png')} style={styles.logo} />
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={[styles.text, { color: colors.muted }]}>Preparing your day</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  logo: {
    borderRadius: radius.lg,
    height: 72,
    marginBottom: 20,
    width: 72,
  },
  text: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 14,
  },
});
