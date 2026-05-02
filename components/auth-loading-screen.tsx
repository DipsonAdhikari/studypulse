import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function AuthLoadingScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>S</Text>
        </View>
        <ActivityIndicator color="#2563EB" size="large" />
        <Text style={styles.text}>Preparing StudyPulse</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  logo: {
    alignItems: 'center',
    backgroundColor: '#DBEAFE',
    borderRadius: 8,
    height: 60,
    justifyContent: 'center',
    marginBottom: 18,
    width: 60,
  },
  logoText: {
    color: '#1D4ED8',
    fontSize: 28,
    fontWeight: '900',
  },
  text: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 14,
  },
});
