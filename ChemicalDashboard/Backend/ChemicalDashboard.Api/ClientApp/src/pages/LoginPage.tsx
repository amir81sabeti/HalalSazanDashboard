import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Factory, Lock, LogIn, User } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@/services/auth/AuthContext';
import loginBg from '@/assets/login-bg.jpg';

export const LoginPage: React.FC = () => {
  const { isAuthenticated, isLoading, login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setErrorMessage('لطفاً نام کاربری و کلمه عبور را وارد کنید.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await login({
        username: trimmedUsername,
        password,
        rememberMe,
      });
      navigate('/', { replace: true });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 429) {
          setErrorMessage('تعداد تلاش‌های ورود بیش از حد مجاز است. لطفاً کمی صبر کنید.');
        } else {
          const msg = (err.response?.data as { message?: string } | undefined)?.message;
          setErrorMessage(msg || 'خطا در ورود به سامانه. لطفاً مجدداً تلاش کنید.');
        }
      } else {
        setErrorMessage('خطا در برقراری ارتباط با سرور.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-slate-950 p-4 select-none"
    >
      {/* تصویر پس‌زمینه صنعتی تمام‌صفحه با حفظ نسبت تصویر */}
      <img
        src={loginBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center"
      />

      {/* لایه تاریک ملایم روی پس‌زمینه */}
      <div className="pointer-events-none fixed inset-0 bg-slate-950/45" />

      {/* کارت شیشه‌ای ورود در مرکز صفحه */}
      <div className="relative z-10 w-full max-w-[440px] rounded-3xl border border-cyan-400/50 bg-[#081726]/65 p-8 shadow-[0_0_45px_rgba(34,211,238,0.18)] backdrop-blur-xl sm:p-10">
        {/* آیکون صنعتی و عنوان */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-400/15 to-cyan-400/10 shadow-[0_0_24px_rgba(251,191,36,0.2)]">
            <Factory className="h-9 w-9 text-amber-400" strokeWidth={1.75} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            داشبورد تولید استات اتیل
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* پیام خطا */}
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-center text-sm text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          {/* فیلد نام کاربری */}
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 right-4 h-5 w-5 -translate-y-1/2 text-slate-300/80" />
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="نام کاربری"
              disabled={isSubmitting}
              className="h-12 w-full rounded-full border border-cyan-300/30 bg-slate-900/45 pr-12 pl-4 text-sm text-white placeholder-slate-300/75 outline-none transition focus:border-cyan-400 focus:bg-slate-900/65 focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-60"
            />
          </div>

          {/* فیلد کلمه عبور */}
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 right-4 h-5 w-5 -translate-y-1/2 text-slate-300/80" />
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="کلمه عبور"
              disabled={isSubmitting}
              className="h-12 w-full rounded-full border border-cyan-300/30 bg-slate-900/45 pr-12 pl-12 text-sm text-white placeholder-slate-300/75 outline-none transition focus:border-cyan-400 focus:bg-slate-900/65 focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'مخفی کردن کلمه عبور' : 'نمایش کلمه عبور'}
              className="absolute top-1/2 left-4 -translate-y-1/2 text-slate-300/80 transition hover:text-cyan-300 focus:outline-none"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>

          {/* گزینه مرا به خاطر بسپار */}
          <div className="flex items-center justify-start pt-1">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-200/90">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                disabled={isSubmitting}
                className="h-4 w-4 rounded border-cyan-300/40 bg-slate-900/60 text-amber-400 focus:ring-amber-400/40"
              />
              <span>مرا به خاطر بسپار</span>
            </label>
          </div>

          {/* دکمه ورود به سامانه */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-l from-amber-500 via-amber-400 to-orange-400 text-base font-bold text-slate-950 shadow-[0_6px_24px_rgba(245,158,11,0.35)] transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? (
              <>
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-950/30 border-t-slate-950" />
                <span>در حال ورود...</span>
              </>
            ) : (
              <>
                <LogIn className="h-5 w-5" />
                <span>ورود به سامانه</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
