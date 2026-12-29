import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { ROLES } from '../lib/constants';
import { mapAuthError } from '../lib/validation';

const AuthContext = createContext(null);

function normalizeRole(rawRole) {
  if (rawRole === ROLES.TEACHER || rawRole === ROLES.STUDENT) {
    return rawRole;
  }
  return null;
}

function buildFallbackProfile(user) {
  if (!user) return null;
  const meta = user.user_metadata || {};
  return {
    id: user.id,
    email: user.email || '',
    full_name: meta.full_name || user.email?.split('@')[0] || 'User',
    role: normalizeRole(meta.role),
    teacher_id: meta.teacher_id || null,
    student_id: meta.student_id || null,
    department: meta.department || null,
    class_name: meta.class_name || null,
    created_at: user.created_at || null,
  };
}

async function fetchUserProfile(user) {
  if (!user || !supabase) {
    return { profile: null, source: 'none' };
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, role, teacher_id, student_id, department, class_name, created_at')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      // During Phase 1, public.profiles may not exist yet until Phase 2 SQL is executed.
      const tableMissing =
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        String(error.message || '').toLowerCase().includes('profiles');
      if (tableMissing) {
        return { profile: buildFallbackProfile(user), source: 'metadata' };
      }
      console.warn('Unable to load profile from database:', error.message);
      return { profile: buildFallbackProfile(user), source: 'metadata' };
    }

    if (data && normalizeRole(data.role)) {
      return {
        profile: {
          ...data,
          email: data.email || user.email || '',
          role: normalizeRole(data.role),
        },
        source: 'database',
      };
    }

    return { profile: buildFallbackProfile(user), source: 'metadata' };
  } catch (err) {
    console.warn('Profile fetch error:', err);
    return { profile: buildFallbackProfile(user), source: 'metadata' };
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileSource, setProfileSource] = useState('none');
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const hydrateSession = useCallback(async (nextSession) => {
    setSession(nextSession);
    const nextUser = nextSession?.user ?? null;
    setUser(nextUser);

    if (!nextUser) {
      setProfile(null);
      setProfileSource('none');
      return null;
    }

    const { profile: resolvedProfile, source } = await fetchUserProfile(nextUser);
    setProfile(resolvedProfile);
    setProfileSource(source);
    return resolvedProfile;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined;
    }

    let isMounted = true;

    async function initAuth() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          console.error('Failed to restore session:', error.message);
        }
        if (isMounted) {
          await hydrateSession(data?.session ?? null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      hydrateSession(nextSession).catch((err) => {
        console.error('Auth state update error:', err);
      });
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateSession]);

  const signUpWithRole = useCallback(
    async ({ role, fullName, email, password, extraId, departmentOrClass }) => {
      if (!isSupabaseConfigured || !supabase) {
        throw new Error(
          'Supabase is not configured. Copy .env.example to .env and add your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
        );
      }

      const normalizedRole = normalizeRole(role);
      if (!normalizedRole) {
        throw new Error('Invalid account role selected.');
      }

      const cleanEmail = email.trim().toLowerCase();
      const metadata =
        normalizedRole === ROLES.TEACHER
          ? {
              full_name: fullName.trim(),
              role: ROLES.TEACHER,
              teacher_id: extraId?.trim() || null,
              department: departmentOrClass?.trim() || null,
            }
          : {
              full_name: fullName.trim(),
              role: ROLES.STUDENT,
              student_id: extraId?.trim() || null,
              class_name: departmentOrClass?.trim() || null,
            };

      const redirectRoute =
        normalizedRole === ROLES.TEACHER ? '/login/teacher' : '/login/student';

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: metadata,
          emailRedirectTo: `${window.location.origin}${redirectRoute}`,
        },
      });

      if (error) {
        throw new Error(mapAuthError(error));
      }

      // When email confirmations are enabled, Supabase returns a user with empty identities
      // if the email is already registered (prevents user enumeration).
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new Error(
          'An account with this email address already exists. Please sign in instead.'
        );
      }

      if (data?.session) {
        await hydrateSession(data.session);
        return {
          needsEmailVerification: false,
          user: data.user,
          role: normalizedRole,
        };
      }

      return {
        needsEmailVerification: true,
        user: data.user,
        role: normalizedRole,
      };
    },
    [hydrateSession]
  );

  const signInWithRole = useCallback(
    async ({ email, password, expectedRole }) => {
      if (!isSupabaseConfigured || !supabase) {
        throw new Error(
          'Supabase is not configured. Copy .env.example to .env and add your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
        );
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        throw new Error(mapAuthError(error));
      }

      const resolvedProfile = await hydrateSession(data.session);
      const accountRole = normalizeRole(resolvedProfile?.role);

      if (!accountRole) {
        await supabase.auth.signOut();
        await hydrateSession(null);
        throw new Error(
          'Your account does not have a valid role assigned. Please contact your administrator.'
        );
      }

      if (expectedRole && accountRole !== expectedRole) {
        await supabase.auth.signOut();
        await hydrateSession(null);
        const portalLabel = accountRole === ROLES.TEACHER ? 'Teacher' : 'Student';
        const err = new Error(
          `This account is registered as a ${portalLabel}. Please sign in through the ${portalLabel} Login portal.`
        );
        err.code = 'ROLE_MISMATCH';
        err.actualRole = accountRole;
        throw err;
      }

      return {
        user: data.user,
        profile: resolvedProfile,
        role: accountRole,
      };
    },
    [hydrateSession]
  );

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      await hydrateSession(null);
      return;
    }

    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(mapAuthError(error));
    }
    await hydrateSession(null);
  }, [hydrateSession]);

  const refreshProfile = useCallback(async () => {
    if (!user) return null;
    const { profile: updated, source } = await fetchUserProfile(user);
    setProfile(updated);
    setProfileSource(source);
    return updated;
  }, [user]);

  const value = useMemo(
    () => ({
      session,
      user,
      profile,
      role: normalizeRole(profile?.role),
      profileSource,
      loading,
      isAuthenticated: Boolean(user && session),
      isEmailVerified: Boolean(user?.email_confirmed_at),
      isSupabaseConfigured,
      signUpWithRole,
      signInWithRole,
      signOut,
      refreshProfile,
    }),
    [session, user, profile, profileSource, loading, signUpWithRole, signInWithRole, signOut, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
