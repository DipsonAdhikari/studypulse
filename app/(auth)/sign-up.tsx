import { router } from 'expo-router';

import { AuthFormScreen } from '@/components/auth-form-screen';
import { useAuth } from '@/contexts/auth-context';

export default function SignUpScreen() {
  const { signUp } = useAuth();

  return (
    <AuthFormScreen
      footerHref="/sign-in"
      footerLabel="Log in"
      footerText="Already have an account?"
      onSubmit={async (email, password) => {
        const result = await signUp(email, password);

        if (result === 'signedIn') {
          router.replace('/');
          return;
        }

        return 'Check your email to confirm your account, then log in.';
      }}
      submitLabel="Sign up"
      subtitle="It only takes a minute."
      title="Start your routine"
    />
  );
}
