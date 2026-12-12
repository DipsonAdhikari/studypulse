import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius } from '@/constants/app-theme';
import { usePreferences } from '@/contexts/preferences-context';

export function AuthLoadingScreen() {
  const { colors } = usePreferences();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View style={[styles.logo, { backgroundColor: colors.primary }]}>
          <MaterialIcons color={colors.onPrimary} name="bolt" size={32} />
        </View>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={[styles.text, { color: colors.muted }]}>Preparing StudyPulse</Text>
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
    alignItems: 'center',
    borderRadius: radius.lg,
    height: 64,
    justifyContent: 'center',
    marginBottom: 20,
    width: 64,
  },
  text: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 14,
  },
});
