import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

const ADMIN_TOKEN_STORAGE_KEY = 'ny_gift_wheel_admin_token_v1';

function checkIsAdminPath() {
  try {
    const clean = window.location.pathname.replace(/\/+$/, '') || '/';
    return clean === '/admin';
  } catch {
    return false;
  }
}

function replaceToHomePath() {
  try {
    const url = new URL(window.location.href);
    url.pathname = '/';
    url.searchParams.delete('admin');
    const nextUrl =
      url.pathname +
      (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') +
      url.hash;
    window.history.replaceState({}, '', nextUrl);
  } catch {
    // Ignore history errors
  }
}

function readSavedToken() {
  try {
    return localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveToken(token) {
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

function isMissingFunctionError(error) {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

export function useAdminAuth() {
  const [adminToken, setAdminToken] = useState(readSavedToken);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminUsername, setAdminUsername] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(isSupabaseConfigured);
  const [isAdminRoute, setIsAdminRoute] = useState(checkIsAdminPath);

  useEffect(() => {
    const handlePopState = () => {
      setIsAdminRoute(checkIsAdminPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const verifySavedSession = useCallback(async () => {
    if (!supabase) {
      setIsAuthLoading(false);
      return;
    }

    const token = readSavedToken();
    if (!token) {
      setIsAdmin(false);
      setAdminUsername(null);
      setIsAuthLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.rpc('admin_verify_session', {
        p_token: token,
      });

      if (!error && data === true) {
        setAdminToken(token);
        setIsAdmin(true);
        setAdminUsername('admin');
        if (checkIsAdminPath()) {
          replaceToHomePath();
          setIsAdminRoute(false);
        }
      } else if (!error && data === false) {
        // Clear token ONLY when server explicitly confirms session is invalid/expired
        saveToken('');
        setAdminToken('');
        setIsAdmin(false);
        setAdminUsername(null);
      } else {
        // Preserve token in storage on transient network errors so Retry/reload recovers cleanly
        console.warn('[Supabase] admin_verify_session transient error:', error);
        setIsAdmin(false);
        setAdminUsername(null);
      }
    } catch (err) {
      console.warn('[Supabase] admin_verify_session network error:', err);
      setIsAdmin(false);
      setAdminUsername(null);
    } finally {
      setIsAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    verifySavedSession();
  }, [verifySavedSession]);

  const navigateHomeFromAdmin = useCallback(() => {
    replaceToHomePath();
    setIsAdminRoute(false);
  }, []);

  const signInAsAdmin = useCallback(async (username, password) => {
    if (!supabase) {
      return {
        ok: false,
        message: 'ยังไม่ได้ตั้งค่า Supabase Environment Variables ในระบบ',
      };
    }

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      return {
        ok: false,
        message: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่านให้ครบถ้วน',
      };
    }

    try {
      const { data, error } = await supabase.rpc('admin_login', {
        p_username: trimmedUser,
        p_password: password,
      });

      if (error) {
        console.error('[Supabase] admin_login error:', error);
        return {
          ok: false,
          message: isMissingFunctionError(error)
            ? 'ไม่พบฟังก์ชัน admin_login กรุณารันสคริปต์ supabase/schema.sql ล่าสุดใน Supabase SQL Editor ก่อน'
            : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
        };
      }

      if (!data?.ok || !data?.token) {
        return { ok: false, message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
      }

      saveToken(data.token);
      setAdminToken(data.token);
      setIsAdmin(true);
      setAdminUsername(data.username || 'admin');
      replaceToHomePath();
      setIsAdminRoute(false);
      return { ok: true };
    } catch (err) {
      console.error('[Supabase] admin_login unexpected error:', err);
      return {
        ok: false,
        message:
          'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
      };
    }
  }, []);

  const signOutAdmin = useCallback(async () => {
    const token = readSavedToken();
    try {
      if (supabase && token) {
        const { error } = await supabase.rpc('admin_logout', {
          p_token: token,
        });
        if (error) {
          console.warn('[Supabase] admin_logout error:', error);
        }
      }
    } catch (err) {
      console.warn('[Supabase] admin_logout network error:', err);
    } finally {
      saveToken('');
      setAdminToken('');
      setIsAdmin(false);
      setAdminUsername(null);
    }
  }, []);

  return {
    isAdmin,
    adminToken,
    adminEmail: adminUsername,
    isAuthLoading,
    isAdminRoute,
    verifySavedSession,
    navigateHomeFromAdmin,
    signInAsAdmin,
    signOutAdmin,
  };
}
