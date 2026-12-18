import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, Session, Provider } from '@supabase/supabase-js';
import { brand } from '@/config/brand';
import { supabase } from '@/integrations/supabase/client';
import type { AppRole } from '@/types/auth';
import { signInWithSso as runSso } from '@/lib/sso';

interface MemberInfo {
  id: string;
  status: string;
  terms_accepted: boolean;
  profile_completed: boolean;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAdmin: boolean;
  isTaskLead: boolean;
  isCoordinator: boolean;
  memberId: string | null;
  memberInfo: MemberInfo | null;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  /** Redirect to the configured identity provider (OAuth / OIDC). Set VITE_SSO_PROVIDER to enable. */
  signInWithSso: (provider?: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isTaskLead, setIsTaskLead] = useState(false);
  const [isCoordinator, setIsCoordinator] = useState(false);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [memberInfo, setMemberInfo] = useState<MemberInfo | null>(null);

  const fetchUserRole = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId);

      if (error) {
        console.log('No role found for user');
        setIsAdmin(false);
        setIsTaskLead(false);
        return;
      }

      const roles = data?.map(r => r.role) || [];
      setIsAdmin(roles.includes('admin'));
      setIsTaskLead(roles.includes('task_lead'));
      setIsCoordinator(roles.includes('coordinator'));
    } catch (error) {
      console.error('Error fetching user role:', error);
      setIsAdmin(false);
      setIsTaskLead(false);
      setIsCoordinator(false);
    }
  }, []);

  const fetchMemberInfo = useCallback(async (userId: string, userEmail?: string) => {
    try {
      // First try to fetch member by user_id
      const { data: initialMember, error } = await supabase
        .from('members')
        .select(`
          id,
          status,
          profile_completion_percent,
          profile_completed_at
        `)
        .eq('user_id', userId)
        .single();
      let member = initialMember;

      // If no member found by user_id, try to link by email using secure RPC
      if ((error || !member) && userEmail) {
        console.log('No member found by user_id, trying to link via RPC...');

        // Use the SECURITY DEFINER function to safely link member
        const { data: linkResult, error: linkError } = await supabase
          .rpc('link_member_by_email');

        // Cast result to expected type
        const result = linkResult as { success: boolean; member_id?: string; error?: string } | null;

        if (!linkError && result?.success && result.member_id) {
          console.log('Successfully linked member:', result.member_id);

          // Fetch the now-linked member
          const { data: linkedMember } = await supabase
            .from('members')
            .select(`
              id,
              status,
              profile_completion_percent,
              profile_completed_at
            `)
            .eq('id', result.member_id)
            .single();

          if (linkedMember) {
            member = linkedMember;
          }
        } else if (linkError) {
          console.log('Link RPC error:', linkError.message);
        } else if (result && !result.success) {
          console.log('Link failed:', result.error);
        }
      }

      if (!member) {
        console.log('No member found for user');
        setMemberId(null);
        setMemberInfo(null);
        return;
      }

      // Check terms acceptance
      const { data: terms } = await supabase
        .from('terms_acceptance')
        .select('id')
        .eq('member_id', member.id)
        .single();

      setMemberId(member.id);
      setMemberInfo({
        id: member.id,
        status: member.status,
        terms_accepted: !!terms,
        profile_completed: (member.profile_completion_percent || 0) >= 70 || !!member.profile_completed_at,
      });
    } catch (error) {
      console.error('Error fetching member info:', error);
      setMemberId(null);
      setMemberInfo(null);
    }
  }, []);

  const trackLogin = useCallback(async (userId: string, memberIdToTrack: string) => {
    try {
      // Get current login data to determine if we already tracked today
      const { data: currentData } = await supabase
        .from('members')
        .select('login_count, last_login_at')
        .eq('id', memberIdToTrack)
        .single();

      const currentCount = currentData?.login_count || 0;
      const lastLoginAt = currentData?.last_login_at ? new Date(currentData.last_login_at) : null;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const alreadyTrackedToday = lastLoginAt ? lastLoginAt >= today : false;

      // Only bump counters and add activity once per calendar day
      if (!alreadyTrackedToday) {
        await supabase
          .from('members')
          .update({
            last_login_at: new Date().toISOString(),
            login_count: currentCount + 1
          })
          .eq('id', memberIdToTrack);

        await supabase.from('activity_events').insert({
          member_id: memberIdToTrack,
          user_id: userId,
          event_type: 'login',
          event_data: { timestamp: new Date().toISOString() },
        });
      }

      // Check if user already got daily login points today
      const { data: existingTransaction } = await supabase
        .from('point_transactions')
        .select('id')
        .eq('member_id', memberIdToTrack)
        .eq('action_slug', 'daily_login')
        .gte('created_at', today.toISOString())
        .limit(1);

      // Award daily login points if not already awarded today
      if (!existingTransaction || existingTransaction.length === 0) {
        const { data: rule } = await supabase
          .from('point_rules')
          .select('points_value')
          .eq('action_slug', 'daily_login')
          .eq('is_active', true)
          .single();

        if (rule) {
          await supabase.rpc('award_points', {
            _member_id: memberIdToTrack,
            _action_slug: 'daily_login',
            _reason: 'تسجيل الدخول اليومي',
            _reference_id: null,
            _reference_type: null,
            _override_points: null,
            _metadata: {},
          });
          console.log('Daily login points awarded:', rule.points_value);
        }
      }
    } catch (error) {
      console.error('Error tracking login:', error);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    if (user) {
      await fetchUserRole(user.id);
      await fetchMemberInfo(user.id, user.email);
    }
  }, [user, fetchUserRole, fetchMemberInfo]);

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          // Defer role/member fetching to avoid blocking
          setTimeout(async () => {
            await fetchUserRole(session.user.id);
            await fetchMemberInfo(session.user.id, session.user.email);

            // Track login on SIGNED_IN event
            if (event === 'SIGNED_IN') {
              const { data: member, error: memberError } = await supabase
                .from('members')
                .select('id')
                .eq('user_id', session.user.id)
                .maybeSingle();

              if (member && !memberError) {
                trackLogin(session.user.id, member.id);
              }
            }
          }, 0);
        } else {
          setIsAdmin(false);
          setIsTaskLead(false);
          setIsCoordinator(false);
          setMemberId(null);
          setMemberInfo(null);
        }

        setIsLoading(false);
      }
    );

    // THEN get initial session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        fetchUserRole(session.user.id);
        fetchMemberInfo(session.user.id, session.user.email);

        // Track daily login even when a persisted session is restored
        const { data: member, error: memberError } = await supabase
          .from('members')
          .select('id')
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (member && !memberError) {
          trackLogin(session.user.id, member.id);
        }
      }

      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchUserRole, fetchMemberInfo, trackLogin]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error: error ? new Error(error.message) : null };
  };

  const signInWithSso = async (provider?: string) => {
    if (typeof window === 'undefined') return { error: new Error('SSO is only available in the browser.') };
    return runSso(supabase, brand.sso, window.location.origin, provider);
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    return { error: error ? new Error(error.message) : null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setIsAdmin(false);
    setIsTaskLead(false);
    setIsCoordinator(false);
    setMemberId(null);
    setMemberInfo(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isAdmin,
        isTaskLead,
        isCoordinator,
        memberId,
        memberInfo,
        signIn,
        signInWithSso,
        signUp,
        signOut,
        refreshAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    // During HMR, context might temporarily be undefined - return loading state instead of throwing
    if (import.meta.hot) {
      return {
        user: null,
        session: null,
        isLoading: true,
        isAdmin: false,
        isTaskLead: false,
        isCoordinator: false,
        memberId: null,
        memberInfo: null,
        signIn: async () => ({ error: new Error('Context not ready') }),
        signInWithSso: async () => ({ error: new Error('Context not ready') }),
        signUp: async () => ({ error: new Error('Context not ready') }),
        signOut: async () => {},
        refreshAuth: async () => {},
      } as AuthContextType;
    }
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
