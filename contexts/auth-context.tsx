import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin, isCancelledResponse, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { Session } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';

import { supabase } from '@/lib/supabase';

type SignUpResult = 'signedIn' | 'confirmEmail';

type AuthContextValue = {
  isLoading: boolean;
  session: Session | null;
  signIn: (email: string, password: string) => Promise<void>;
  /** Resolves true when signed in, false when the user closed the Google picker. */
  signInWithGoogle: () => Promise<boolean>;
  signUp: (email: string, password: string) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  /** Permanently deletes the account, all its data, and everything stored on this phone. */
  deleteAccount: () => Promise<void>;
};

const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const isWeb = Platform.OS === 'web';

// The native Google picker is Android-only; the website uses Supabase's redirect flow instead.
if (googleWebClientId && !isWeb) {
  GoogleSignin.configure({ webClientId: googleWebClientId });
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (isMounted) {
        setSession(data.session);
        setIsLoading(false);
      }
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isLoading,
      session,
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });

        if (error) {
          throw error;
        }
      },
      async signInWithGoogle() {
        if (isWeb) {
          // Leaves for Google's sign-in page, then comes back here with the session in the URL.
          const { error } = await supabase.auth.signInWithOAuth({
            options: { redirectTo: window.location.origin },
            provider: 'google',
          });

          if (error) {
            throw error;
          }

          return false;
        }

        if (!googleWebClientId) {
          throw new Error('Google sign-in is not set up yet.');
        }

        try {
          await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
          const response = await GoogleSignin.signIn();

          if (isCancelledResponse(response)) {
            return false;
          }

          const idToken = response.data.idToken;

          if (!idToken) {
            throw new Error('Google did not return a sign-in token.');
          }

          const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });

          if (error) {
            throw error;
          }

          // New Google users get a profile with their Google name.
          if (data.user) {
            const name = response.data.user.name ?? '';
            await supabase.from('profiles').upsert({ id: data.user.id, full_name: name }, { onConflict: 'id', ignoreDuplicates: true });
          }

          return true;
        } catch (error) {
          if (isErrorWithCode(error)) {
            if (error.code === statusCodes.IN_PROGRESS) return false;
            if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
              throw new Error('Google Play services are needed for Google sign-in.');
            }
          }

          throw error;
        }
      },
      async signUp(email, password) {
        const { data, error } = await supabase.auth.signUp({ email, password });

        if (error) {
          throw error;
        }

        if (data.session?.user.id) {
          await supabase
            .from('profiles')
            .upsert({ id: data.session.user.id, full_name: '' }, { onConflict: 'id' });
        }

        return data.session ? 'signedIn' : 'confirmEmail';
      },
      async deleteAccount() {
        // Deletes the login; every table removes the user's rows with it (on delete cascade).
        const { error } = await supabase.rpc('delete_my_account');

        if (error) {
          throw error;
        }

        if (googleWebClientId && !isWeb) {
          // Also remove Routinely's access from the Google account.
          await GoogleSignin.revokeAccess().catch(() => undefined);
        }

        // The account is gone on the server, so just forget the session and the phone's settings.
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        await AsyncStorage.clear().catch(() => undefined);
        setSession(null);
      },
      async signOut() {
        // Also forget the Google account, so the picker shows next time.
        if (googleWebClientId && !isWeb) {
          await GoogleSignin.signOut().catch(() => undefined);
        }

        const { error } = await supabase.auth.signOut();

        if (error) {
          throw error;
        }
      },
    }),
    [isLoading, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}
