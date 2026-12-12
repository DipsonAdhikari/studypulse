import { router } from 'expo-router';

import { AuthFormScreen } from '@/components/auth-form-screen';
import { APP_NAME } from '@/constants/app';
import { useAuth } from '@/contexts/auth-context';

export default function SignInScreen() {
  const { signIn } = useAuth();

  return (
    <AuthFormScreen
      footerHref="/sign-up"
      footerLabel="Create account"
      footerText={`New to ${APP_NAME}?`}
      onSubmit={async (email, password) => {
        await signIn(email, password);
        router.replace('/');
      }}
      submitLabel="Log in"
      subtitle="Log in to pick up your routine, check-ins and streaks."
      title="Welcome back"
    />
  );
}
