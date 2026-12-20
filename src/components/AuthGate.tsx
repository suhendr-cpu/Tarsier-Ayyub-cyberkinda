import React, { useMemo, useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import { CyberClowneLogo } from './CyberClowneLogo';
import type { UserProfile } from '../types';

interface AuthGateProps {
  onAuthenticated: (token: string, user: UserProfile) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailValid = useMemo(() => EMAIL_REGEX.test(email.trim()), [email]);

  const passwordChecks = useMemo(
    () => [
      { label: 'Minimal 8 karakter', pass: password.length >= 8 },
      { label: 'Huruf besar (A-Z)', pass: /[A-Z]/.test(password) },
      { label: 'Huruf kecil (a-z)', pass: /[a-z]/.test(password) },
      { label: 'Angka (0-9)', pass: /[0-9]/.test(password) },
      { label: 'Simbol (!@#$%)', pass: /[^A-Za-z0-9]/.test(password) },
    ],
    [password]
  );

  const strengthCount = passwordChecks.filter((c) => c.pass).length;
  const allPasswordPassed = strengthCount === passwordChecks.length;

  const canSubmit =
    mode === 'login'
      ? emailValid && password.length > 0 && !loading
      : emailValid && name.trim().length >= 2 && allPasswordPassed && !loading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Autentikasi gagal. Periksa kembali data Anda.');
        setLoading(false);
        return;
      }

      onAuthenticated(data.token, data.user);
    } catch {
      setError('Gagal terhubung ke server CYBER CLOWNE.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col lg:flex-row">
      {/* Left Desktop Showcase Column */}
      <div className="hidden lg:flex lg:w-[48%] flex-col justify-between border-r border-neutral-800 bg-[#080808] p-12">
        <div className="flex items-center gap-4">
          <CyberClowneLogo size={52} />
          <div>
            <h1 className="text-xl font-bold tracking-[0.18em] text-white">
              CYBER CLOWNE
            </h1>
            <p className="text-xs text-neutral-400">
              Platform AI Lintas Platform · Pay-As-You-Go
            </p>
          </div>
        </div>

        <div className="space-y-8 max-w-lg">
          <div className="flex justify-start">
            <CyberClowneLogo size={108} />
          </div>
          <div className="space-y-4">
            <h2 className="text-3xl font-bold tracking-tight text-white text-balance leading-tight">
              Akses Terproteksi Menuju Kecerdasan Buatan Orisinal CYBER CLOWNE
            </h2>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Seluruh menu utama, AI Tester gratis 3 pesan, Playground multimodal,
              sistem isi ulang saldo Rupiah, dan manajemen API Key terkunci hingga Anda
              masuk dan menyetujui ketentuan layanan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 border-t border-neutral-800/80 text-xs text-neutral-300">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-white shrink-0" />
              <span>Token sesi terenkripsi AES-256-GCM & proteksi anti-bypass server-side</span>
            </div>
            <div className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-white shrink-0" />
              <span>Jatah 3x AI Tester gratis langsung aktif setelah verifikasi hukum</span>
            </div>
          </div>
        </div>

        <div className="text-xs text-neutral-500">
          Dikembangkan oleh AYYUB KENDA PRATAMA · CYBER CLOWNE SKULL · TARSIER DECK
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex-1 flex items-center justify-center p-5 sm:p-8 pb-24 lg:pb-8">
        <div className="w-full max-w-md space-y-7">
          {/* Mobile Brand Header */}
          <div className="flex flex-col items-center text-center lg:hidden gap-3">
            <CyberClowneLogo size={76} />
            <div>
              <h1 className="text-2xl font-bold tracking-[0.16em]">CYBER CLOWNE</h1>
              <p className="text-xs text-neutral-400 mt-1">
                Gerbang Autentikasi & Proteksi Akses
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-800 bg-[#0d0d0d] p-6 sm:p-8 space-y-6">
            {/* Segmented Login / Register Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#050505] border border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`min-h-[42px] rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`min-h-[42px] rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-white text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Daftar Baru
              </button>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-white">
                {mode === 'login' ? 'Masuk ke Akun Anda' : 'Buat Akun CYBER CLOWNE'}
              </h2>
              <p className="text-xs text-neutral-400">
                {mode === 'login'
                  ? 'Gunakan email dan kata sandi terdaftar untuk membuka akses.'
                  : 'Daftarkan akun untuk mendapatkan kuota AI Tester gratis.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-xs font-medium text-neutral-300">
                    Nama Lengkap
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Ayyub Kenda Pratama"
                    autoComplete="name"
                    required
                    className="w-full min-h-[44px] rounded-lg border border-neutral-800 bg-[#050505] px-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-medium text-neutral-300">
                  Alamat Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@domain.com"
                  autoComplete="email"
                  required
                  className="w-full min-h-[44px] rounded-lg border border-neutral-800 bg-[#050505] px-3.5 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
                />
                {email.length > 0 && !emailValid && (
                  <p className="text-[11px] text-amber-400">
                    Format email belum valid (contoh: user@cyberclowne.id).
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="block text-xs font-medium text-neutral-300">
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    className="w-full min-h-[44px] rounded-lg border border-neutral-800 bg-[#050505] pl-3.5 pr-11 text-sm text-white placeholder:text-neutral-600 focus:border-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-neutral-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div className="space-y-2.5 pt-1 rounded-lg border border-neutral-800/80 bg-[#080808] p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-neutral-400">Kekuatan Kata Sandi</span>
                    <span className="font-mono text-white tabular-nums">
                      {strengthCount}/5
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {passwordChecks.map((item, idx) => (
                      <div
                        key={item.label}
                        className={`h-1 rounded-full transition-colors ${
                          idx < strengthCount
                            ? strengthCount === 5
                              ? 'bg-white'
                              : 'bg-neutral-400'
                            : 'bg-neutral-800'
                        }`}
                      />
                    ))}
                  </div>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                    {passwordChecks.map((c) => (
                      <li
                        key={c.label}
                        className={`flex items-center gap-1.5 ${
                          c.pass ? 'text-white' : 'text-neutral-500'
                        }`}
                      >
                        {c.pass ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                        )}
                        <span>{c.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full min-h-[46px] rounded-lg bg-white text-black font-semibold text-sm flex items-center justify-center gap-2 transition-opacity hover:bg-neutral-200 disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <span>
                  {loading
                    ? 'Memverifikasi Sesi...'
                    : mode === 'login'
                    ? 'Masuk & Buka Kunci'
                    : 'Daftar & Lanjutkan'}
                </span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
