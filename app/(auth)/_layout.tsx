import { Redirect, Stack } from 'expo-router';

import { AuthLoadingScreen } from '@/components/auth-loading-screen';
import { useAuth } from '@/contexts/auth-context';

export default function AuthLayout() {
  const { isLoading, session } = useAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (session) {
    return <Redirect href="/" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  );
}
