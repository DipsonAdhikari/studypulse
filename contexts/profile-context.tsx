import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase';

type Profile = {
  full_name: string | null;
  id: string;
};

type ProfileContextValue = {
  fullName: string;
  isLoadingProfile: boolean;
  profile: Profile | null;
  profileError: string;
  refreshProfile: () => Promise<void>;
  updateFullName: (fullName: string) => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

export function ProfileProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const refreshProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      return;
    }

    setIsLoadingProfile(true);
    setProfileError('');

    const { data, error } = await supabase
      .from('profiles')
      .select('id,full_name')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      setProfileError(error.message);
      setIsLoadingProfile(false);
      return;
    }

    if (data) {
      setProfile(data as Profile);
      setIsLoadingProfile(false);
      return;
    }

    const { data: insertedProfile, error: insertError } = await supabase
      .from('profiles')
      .upsert({ id: userId, full_name: '' }, { onConflict: 'id' })
      .select('id,full_name')
      .single();

    if (insertError) {
      setProfileError(insertError.message);
    } else {
      setProfile(insertedProfile as Profile);
    }

    setIsLoadingProfile(false);
  }, [userId]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const value = useMemo<ProfileContextValue>(
    () => ({
      fullName: profile?.full_name?.trim() ?? '',
      isLoadingProfile,
      profile,
      profileError,
      refreshProfile,
      async updateFullName(fullName) {
        if (!userId) {
          throw new Error('Log in to update your profile.');
        }

        setProfileError('');

        const { data, error } = await supabase
          .from('profiles')
          .upsert(
            {
              full_name: fullName.trim(),
              id: userId,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' },
          )
          .select('id,full_name')
          .single();

        if (error) {
          setProfileError(error.message);
          throw error;
        }

        setProfile(data as Profile);
      },
    }),
    [isLoadingProfile, profile, profileError, refreshProfile, userId],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const context = useContext(ProfileContext);

  if (!context) {
    throw new Error('useProfile must be used within a ProfileProvider');
  }

  return context;
}
