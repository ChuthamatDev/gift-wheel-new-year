import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

function hasAdminParam() {
  try {
    return new URLSearchParams(window.location.search).get('admin') === '1';
  } catch {
    return false;
  }
}

function stripAdminParam() {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('admin')) return;
    url.searchParams.delete('admin');
    const cleanPath =
      url.pathname +
      (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') +
      url.hash;
    window.history.replaceState({}, '', cleanPath);
  } catch {
    // Ignore history errors
  }
}

export function useAdminAuth() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminEmail, setAdminEmail] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(isSupabaseConfigured);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  const verifySessionIsAdmin = useCallback(async (session) => {
    if (!supabase || !session?.user) {
      setIsAdmin(false);
      setAdminEmail(null);
      return false;
    }

    const { data, error } = await supabase.rpc('is_current_user_admin');
    if (!error && data === true) {
      setIsAdmin(true);
      setAdminEmail(session.user.email || 'Admin');
      return true;
    }

    // Revoke any non-admin session immediately
    await supabase.auth.signOut().catch(() => {});
    setIsAdmin(false);
    setAdminEmail(null);
    return false;
  }, []);

  useEffect(() => {
    let active = true;
    const requestedAdminLogin = hasAdminParam();

    if (!supabase) {
      setIsAuthLoading(false);
      if (requestedAdminLogin) {
        setIsAdminModalOpen(true);
      }
      return;
    }

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const verified = await verifySessionIsAdmin(data?.session || null);
        if (!active) return;
        setIsAuthLoading(false);

        if (requestedAdminLogin) {
          if (verified) {
            stripAdminParam();
          } else {
            setIsAdminModalOpen(true);
          }
        }
      })
      .catch(() => {
        if (!active) return;
        setIsAuthLoading(false);
        if (requestedAdminLogin) {
          setIsAdminModalOpen(true);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session) {
        setIsAdmin(false);
        setAdminEmail(null);
        return;
      }
      verifySessionIsAdmin(session);
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [verifySessionIsAdmin]);

  const closeAdminModal = useCallback(() => {
    setIsAdminModalOpen(false);
    stripAdminParam();
  }, []);

  const signInAsAdmin = useCallback(async (email, password) => {
    if (!supabase) {
      return {
        ok: false,
        message: 'ยังไม่ได้ตั้งค่า Supabase Environment Variables ในระบบ',
      };
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      return { ok: false, message: 'กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน' };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });

    if (error || !data?.session) {
      return { ok: false, message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' };
    }

    const { data: isAllowed, error: rpcError } = await supabase.rpc(
      'is_current_user_admin'
    );

    if (rpcError) {
      await supabase.auth.signOut().catch(() => {});
      return {
        ok: false,
        message:
          'ไม่พบฟังก์ชันตรวจสอบสิทธิ์ Admin กรุณารันสคริปต์ supabase/schema.sql ใน Supabase ก่อน',
      };
    }

    if (isAllowed !== true) {
      await supabase.auth.signOut().catch(() => {});
      return {
        ok: false,
        message:
          'บัญชีนี้ไม่ได้รับสิทธิ์ Admin (ระบบจำกัดสิทธิ์ Admin 1 Role 1 คนเท่านั้น)',
      };
    }

    setIsAdmin(true);
    setAdminEmail(data.session.user.email || trimmedEmail);
    setIsAdminModalOpen(false);
    stripAdminParam();
    return { ok: true };
  }, []);

  const signOutAdmin = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setIsAdmin(false);
    setAdminEmail(null);
    stripAdminParam();
  }, []);

  return {
    isAdmin,
    adminEmail,
    isAuthLoading,
    isAdminModalOpen,
    closeAdminModal,
    signInAsAdmin,
    signOutAdmin,
  };
}
