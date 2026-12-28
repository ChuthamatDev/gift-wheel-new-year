import { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabaseClient';

export function AdminLoginPage({ onSignIn, onGoHome }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');
    setIsSubmitting(true);
    const res = await onSignIn(username, password);
    setIsSubmitting(false);
    if (res.ok) {
      setUsername('');
      setPassword('');
    } else {
      setErrorMsg(res.message || 'เข้าสู่ระบบไม่สำเร็จ');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex items-center justify-center p-4">
      <div className="modal-pop bg-white w-full max-w-[360px] sm:max-w-sm rounded-2xl border-2 border-zinc-900 p-6">
        <div className="mb-5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-zinc-900 text-amber-300 text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Portal (/admin)</span>
          </span>
          <h1 className="font-display text-2xl font-bold text-zinc-900">
            เข้าสู่ระบบผู้ดูแล
          </h1>
          <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
            สำหรับ <strong>Admin แพรว</strong> (1 Role 1 คน) เพื่อจัดการรายชื่อและหมุนวงล้อจับสลากของขวัญ
          </p>
        </div>

        {!isSupabaseConfigured ? (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
            ยังไม่ได้เชื่อมต่อ Supabase (`VITE_SUPABASE_URL` /{' '}
            `VITE_SUPABASE_ANON_KEY`) จึงยังไม่สามารถยืนยันตัวตน Admin ได้
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-zinc-700">
                ชื่อผู้ใช้ (Username)
              </label>
              <input
                type="text"
                required
                autoFocus
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isSubmitting}
                placeholder="admin"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] focus:border-zinc-900 focus:bg-white focus:outline-none text-sm text-zinc-900"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-zinc-700">
                รหัสผ่าน (Password)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="••••••••"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] focus:border-zinc-900 focus:bg-white focus:outline-none text-sm text-zinc-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  tabIndex={-1}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white font-display font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังตรวจสอบสิทธิ์...</span>
                </>
              ) : (
                <span>เข้าสู่ระบบ Admin</span>
              )}
            </button>
          </form>
        )}

        <div className="mt-4 pt-3.5 border-t border-[#E6E1D6] flex justify-center">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onGoHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับหน้าหลัก</span>
          </button>
        </div>
      </div>
    </div>
  );
}
