import { router } from 'expo-router';

import { AuthFormScreen } from '@/components/auth-form-screen';
import { useAuth } from '@/contexts/auth-context';

export default function SignInScreen() {
  const { signIn } = useAuth();

  return (
    <AuthFormScreen
      footerHref="/sign-up"
      footerLabel="Create account"
      footerText="New to StudyPulse?"
      onSubmit={async (email, password) => {
        await signIn(email, password);
        router.replace('/');
      }}
      submitLabel="Log in"
      subtitle="Log in to keep your tasks, sessions, and study rhythm in sync."
      title="Welcome back"
    />
  );
}
