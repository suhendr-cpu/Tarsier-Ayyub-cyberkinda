import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  QrCode,
  Smartphone,
  Wallet,
  CreditCard,
  Globe,
  CheckCircle2,
  ArrowRight,
  Loader2,
  Ticket,
  MessageCircle,
  Wrench,
} from 'lucide-react';
import {
  PaymentMethodId,
  PublicSettings,
  TransactionRecord,
  UserProfile,
} from '../types';

interface TopUpViewProps {
  token: string;
  user: UserProfile;
  settings: PublicSettings;
  onUserUpdate: (user: UserProfile) => void;
  onNotify: (
    title: string,
    message: string,
    level: 'info' | 'warning' | 'success' | 'alert'
  ) => void;
  onReturnToTester: () => void;
}

type TopUpTab = 'voucher' | 'gateway';

const PRESET_AMOUNTS = [
  {
    amount: 15_000,
    bonus: 0,
    label: 'Paket Starter',
    desc: 'Cocok untuk uji coba API dan obrolan ringan.',
  },
  {
    amount: 50_000,
    bonus: 2_000,
    label: 'Paket Populer',
    desc: 'Bonus langsung Rp 2.000 ditambahkan ke saldo.',
  },
  {
    amount: 100_000,
    bonus: 10_000,
    label: 'Paket Pro Developer',
    desc: 'Bonus maksimal Rp 10.000 untuk beban kerja intensif.',
  },
];

const PAYMENT_METHODS: Array<{
  id: PaymentMethodId;
  name: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'qris',
    name: 'Scan QRIS Otomatis',
    subtitle: 'Mendukung semua bank & e-wallet Indonesia',
    icon: <QrCode className="w-5 h-5" />,
  },
  {
    id: 'gopay',
    name: 'GoPay',
    subtitle: 'Pembayaran instan dompet digital GoPay',
    icon: <Smartphone className="w-5 h-5" />,
  },
  {
    id: 'dana',
    name: 'DANA',
    subtitle: 'Dompet digital DANA Indonesia',
    icon: <Wallet className="w-5 h-5" />,
  },
  {
    id: 'google_play',
    name: 'Saldo Google Play (Google Saldo)',
    subtitle: 'Tagihan langsung melalui Google Play Billing',
    icon: <CreditCard className="w-5 h-5" />,
  },
  {
    id: 'paypal',
    name: 'PayPal',
    subtitle: 'Pembayaran global kartu & saldo PayPal',
    icon: <Globe className="w-5 h-5" />,
  },
];

export const TopUpView: React.FC<TopUpViewProps> = ({
  token,
  user,
  settings,
  onUserUpdate,
  onNotify,
  onReturnToTester,
}) => {
  const [activeTopUpTab, setActiveTopUpTab] = useState<TopUpTab>(() =>
    settings.autoPaymentEnabled ? 'gateway' : 'voucher'
  );

  // Tab 1: Voucher Redeem & WA Order states
  const [voucherCode, setVoucherCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);

  // Shared Package Nominal states
  const [selectedPreset, setSelectedPreset] = useState<number | 'custom'>(50_000);
  const [customAmountStr, setCustomAmountStr] = useState('25000');

  // Tab 2: Payment Gateway states
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>('qris');
  const [walletPhone, setWalletPhone] = useState('0812');
  const [walletPin, setWalletPin] = useState('');
  const [paypalEmail, setPaypalEmail] = useState(user.email);
  const [processing, setProcessing] = useState(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);
  const [qrisSecondsLeft, setQrisSecondsLeft] = useState(900);

  // Shared Feedback & Ledger
  const [successInfo, setSuccessInfo] = useState<{
    addedTotal: number;
    methodName: string;
  } | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);

  const effectiveAmount = useMemo(() => {
    if (selectedPreset !== 'custom') return selectedPreset;
    const parsed = Math.floor(Number(customAmountStr.replace(/\D/g, '')));
    return Number.isFinite(parsed) ? parsed : 0;
  }, [selectedPreset, customAmountStr]);

  const computedBonus = useMemo(() => {
    if (effectiveAmount >= 100_000) return 10_000;
    if (effectiveAmount >= 50_000) return 2_000;
    return 0;
  }, [effectiveAmount]);

  const totalReceived = effectiveAmount + computedBonus;
  const amountValid = effectiveAmount >= 10_000 && effectiveAmount <= 100_000_000;

  const qrisPayload = useMemo(() => {
    return `00020101021226610016ID.CO.QRIS.WWW0118936009140000CYBERCLOWNE520457325303360540${effectiveAmount}5802ID5916CYBER CLOWNE PAY6007JAKARTA62140710CC${user.id.slice(0, 6).toUpperCase()}`;
  }, [effectiveAmount, user.id]);

  const fetchTransactions = async () => {
    try {
      const res = await fetch('/api/billing/transactions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setTransactions(data.transactions || []);
      }
    } finally {
      setLoadingTx(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [token]);

  useEffect(() => {
    if (selectedMethod !== 'qris') return;
    setQrisSecondsLeft(900);
    const timer = window.setInterval(() => {
      setQrisSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [selectedMethod, effectiveAmount]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Tab 1: Redeem Single-Use Voucher
  const handleRedeemVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = voucherCode.trim().toUpperCase();
    if (!cleaned || redeeming) return;
    setRedeemError(null);
    setSuccessInfo(null);
    setRedeeming(true);

    try {
      const res = await fetch('/api/billing/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRedeemError(data.error || 'Gagal mengklaim kode voucher.');
        setRedeeming(false);
        return;
      }

      if (data.user) {
        onUserUpdate(data.user);
      }
      if (data.transaction) {
        setTransactions((prev) => [data.transaction, ...prev]);
      }

      setVoucherCode('');
      setSuccessInfo({
        addedTotal: data.addedTotal,
        methodName: `Voucher ${data.code}`,
      });

      onNotify(
        'Klaim Voucher Berhasil',
        `Saldo sebesar Rp ${Number(data.addedTotal).toLocaleString('id-ID')} langsung masuk dari kode ${data.code}.`,
        'success'
      );
    } catch {
      setRedeemError('Koneksi ke server CYBER CLOWNE terputus.');
    } finally {
      setRedeeming(false);
    }
  };

  // Tab 1: WhatsApp Order URL builder
  const whatsappOrderUrl = useMemo(() => {
    const cleanAdminWa = (settings.whatsappNumber || '6285776540859').replace(/\D/g, '');
    const bonusText =
      computedBonus > 0
        ? ` (+Bonus Rp ${computedBonus.toLocaleString('id-ID')})`
        : '';
    const text = [
      'Halo Admin CYBER CLOWNE, saya ingin membeli Kode Voucher Top-Up saldo.',
      `Email Akun: ${user.email}`,
      `Nominal Paket: Rp ${effectiveAmount.toLocaleString('id-ID')}${bonusText}`,
      `Metode Bayar Pilihan: DANA / GoPay / QRIS`,
      'Mohon info rekening/QRIS untuk proses penerbitan kode voucher.',
    ].join('\n');
    return `https://wa.me/${cleanAdminWa}?text=${encodeURIComponent(text)}`;
  }, [settings.whatsappNumber, user.email, effectiveAmount, computedBonus]);

  // Tab 2: Payment Gateway Checkout (Active when autoPaymentEnabled === true)
  const handleGatewayCheckout = async () => {
    if (!settings.autoPaymentEnabled || !amountValid || processing) return;
    setGatewayError(null);
    setSuccessInfo(null);

    if (
      (selectedMethod === 'gopay' || selectedMethod === 'dana') &&
      walletPhone.replace(/\D/g, '').length < 9
    ) {
      setGatewayError('Masukkan nomor HP terdaftar yang valid (minimal 9 digit).');
      return;
    }

    setProcessing(true);
    try {
      const res = await fetch('/api/billing/topup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          amountIdr: effectiveAmount,
          method: selectedMethod,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGatewayError(data.error || 'Pembayaran gagal diproses.');
        setProcessing(false);
        return;
      }

      if (data.user) {
        onUserUpdate(data.user);
      }
      if (data.transaction) {
        setTransactions((prev) => [data.transaction, ...prev]);
      }

      const methodTitle =
        PAYMENT_METHODS.find((m) => m.id === selectedMethod)?.name || selectedMethod;
      setSuccessInfo({
        addedTotal: totalReceived,
        methodName: methodTitle,
      });

      onNotify(
        'Top-Up Saldo Berhasil',
        `Saldo sebesar Rp ${totalReceived.toLocaleString('id-ID')} telah ditambahkan via ${methodTitle}.`,
        'success'
      );
    } catch {
      setGatewayError('Terjadi gangguan koneksi saat memproses pembayaran.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-800 pb-5">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-white">Isi Ulang Saldo (Top-Up)</h2>
          <p className="text-xs sm:text-sm text-neutral-400">
            Sistem Hybrid Pay-As-You-Go tanpa langganan bulanan. Saldo bersifat permanen dan non-refundable.
          </p>
        </div>
        <div className="rounded-xl border border-neutral-800 bg-[#0d0d0d] px-4 py-3 text-right">
          <span className="block text-[11px] text-neutral-400">Saldo Kredit Saat Ini</span>
          <span className="text-xl font-bold font-mono tabular-nums text-white">
            Rp {user.balanceIdr.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* Success Resume Banner */}
      {successInfo && (
        <div className="rounded-xl border border-white/40 bg-[#121212] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-white shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white">
                Saldo Bertambah (+Rp {successInfo.addedTotal.toLocaleString('id-ID')})
              </h3>
              <p className="text-xs text-neutral-300">
                Diproses melalui {successInfo.methodName}. AI Tester dan Manajemen API Key kini terbuka penuh.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onReturnToTester}
            className="min-h-[44px] px-5 rounded-lg bg-white text-black text-xs font-semibold flex items-center justify-center gap-2 hover:bg-neutral-200 whitespace-nowrap shrink-0"
          >
            <span>Lanjutkan AI Tester</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hybrid Mode Segmented Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-xl border border-neutral-800 bg-[#0a0a0a]">
        <button
          type="button"
          onClick={() => setActiveTopUpTab('voucher')}
          className={`min-h-[48px] px-4 py-2.5 rounded-lg text-left transition-colors flex items-center justify-between gap-3 ${
            activeTopUpTab === 'voucher'
              ? 'bg-white text-black'
              : 'text-neutral-300 hover:text-white hover:bg-[#141414]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Ticket className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold truncate">
                Redeem Voucher & Order WA
              </div>
              <div
                className={`text-[11px] truncate ${
                  activeTopUpTab === 'voucher' ? 'text-neutral-700' : 'text-neutral-400'
                }`}
              >
                Aktif Sekarang · Klaim Instan & Order Admin
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTopUpTab('gateway')}
          className={`min-h-[48px] px-4 py-2.5 rounded-lg text-left transition-colors flex items-center justify-between gap-3 ${
            activeTopUpTab === 'gateway'
              ? 'bg-white text-black'
              : 'text-neutral-300 hover:text-white hover:bg-[#141414]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <QrCode className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold truncate">
                Pembayaran Otomatis Instan
              </div>
              <div
                className={`text-[11px] truncate ${
                  activeTopUpTab === 'gateway' ? 'text-neutral-700' : 'text-neutral-400'
                }`}
              >
                {settings.autoPaymentEnabled
                  ? 'Aktif · QRIS, GoPay, DANA, Google Play, PayPal'
                  : 'Segera Hadir (Dalam Pemeliharaan)'}
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* TAB 1: REDEEM CODE VOUCHER & ORDER VIA WHATSAPP */}
      {activeTopUpTab === 'voucher' && (
        <div className="space-y-8">
          {/* 1A. Prominent Redeem Code Box at the Top */}
          <section className="rounded-xl border border-neutral-700 bg-[#0d0d0d] p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Ticket className="w-5 h-5" />
                <span>Punya Kode Voucher?</span>
              </h3>
              <p className="text-xs sm:text-sm text-neutral-400">
                Masukkan kode voucher CYBER CLOWNE yang Anda terima dari Admin (contoh:{' '}
                <code className="font-mono text-white">CC-15K-XXXX</code>). Setiap kode hanya
                berlaku satu kali pakai dan saldo langsung bertambah seketika.
              </p>
            </div>

            <form
              onSubmit={handleRedeemVoucher}
              className="flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                value={voucherCode}
                onChange={(e) => {
                  setVoucherCode(e.target.value.toUpperCase());
                  setRedeemError(null);
                }}
                placeholder="Masukkan kode voucher (contoh: CC-15K-A9F2C1)"
                aria-label="Kode Voucher CYBER CLOWNE"
                className="flex-1 min-h-[48px] rounded-lg border border-neutral-700 bg-[#050505] px-4 text-sm font-mono uppercase tracking-wider text-white placeholder:text-neutral-600 placeholder:normal-case placeholder:tracking-normal focus:border-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={redeeming || voucherCode.trim().length < 6}
                className="min-h-[48px] px-6 rounded-lg bg-white text-black font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-neutral-200 transition-colors disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                {redeeming ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memverifikasi Kode...</span>
                  </>
                ) : (
                  <span>Klaim Saldo (Redeem)</span>
                )}
              </button>
            </form>

            {redeemError && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-2.5 text-xs text-red-200"
              >
                {redeemError}
              </div>
            )}
          </section>

          {/* 1B. Package Selection & Direct WhatsApp Order */}
          <section className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">
                Belum Punya Kode? Pilih Paket & Beli Voucher via WhatsApp Admin
              </h3>
              <p className="text-xs sm:text-sm text-neutral-400">
                Pilih nominal paket di bawah, lalu klik tombol WhatsApp untuk memesan voucher
                melalui DANA, GoPay, atau QRIS Admin.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {PRESET_AMOUNTS.map((pkg) => {
                const active = selectedPreset === pkg.amount;
                return (
                  <button
                    key={pkg.amount}
                    type="button"
                    onClick={() => setSelectedPreset(pkg.amount)}
                    className={`text-left rounded-xl border p-5 transition-colors flex flex-col justify-between gap-3 ${
                      active
                        ? 'border-white bg-[#141414]'
                        : 'border-neutral-800 bg-[#0b0b0b] hover:border-neutral-700'
                    }`}
                  >
                    <div className="space-y-1">
                      <span className="text-xs text-neutral-400">{pkg.label}</span>
                      <div className="text-2xl font-bold font-mono tabular-nums text-white">
                        Rp {pkg.amount.toLocaleString('id-ID')}
                      </div>
                      {pkg.bonus > 0 && (
                        <div className="text-xs font-mono tabular-nums text-white pt-0.5">
                          +Bonus Rp {pkg.bonus.toLocaleString('id-ID')}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed">{pkg.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Custom Nominal Option */}
            <div
              onClick={() => setSelectedPreset('custom')}
              className={`rounded-xl border p-4 transition-colors cursor-pointer ${
                selectedPreset === 'custom'
                  ? 'border-white bg-[#141414]'
                  : 'border-neutral-800 bg-[#0b0b0b] hover:border-neutral-700'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-white">
                    Atau Pesan Nominal Bebas (Minimal Rp 10.000)
                  </span>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    Pembelian ≥ Rp 50.000 otomatis mendapatkan bonus saldo kredit.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono text-neutral-400">Rp</span>
                  <input
                    type="number"
                    min={10000}
                    step={1000}
                    value={customAmountStr}
                    onFocus={() => setSelectedPreset('custom')}
                    onChange={(e) => {
                      setSelectedPreset('custom');
                      setCustomAmountStr(e.target.value);
                    }}
                    aria-label="Nominal voucher bebas"
                    className="w-36 min-h-[42px] rounded-lg border border-neutral-700 bg-[#050505] px-3 text-sm font-mono tabular-nums text-white focus:border-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Order Summary + WhatsApp Direct CTA */}
            <div className="rounded-xl border border-neutral-800 bg-[#0c0c0c] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1 text-xs sm:text-sm">
                <div className="text-neutral-400">
                  Akun Penerima: <span className="font-mono text-white">{user.email}</span>
                </div>
                <div className="text-neutral-300">
                  Total Saldo Voucher:{' '}
                  <span className="font-bold font-mono tabular-nums text-white">
                    Rp {totalReceived.toLocaleString('id-ID')}
                  </span>
                  {computedBonus > 0 && (
                    <span className="text-neutral-400 font-mono">
                      {' '}
                      (Pokok Rp {effectiveAmount.toLocaleString('id-ID')} + Bonus Rp{' '}
                      {computedBonus.toLocaleString('id-ID')})
                    </span>
                  )}
                </div>
              </div>

              {amountValid ? (
                <a
                  href={whatsappOrderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-6 rounded-lg bg-[#25D366] text-black font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:brightness-105 transition-all whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Beli Voucher (DANA / GoPay / QRIS via Admin)</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="min-h-[48px] px-6 rounded-lg bg-neutral-800 text-neutral-500 font-semibold text-xs sm:text-sm cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  Minimal Nominal Rp 10.000
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: INSTANT PAYMENT GATEWAY (READY TO ENABLE LATER) */}
      {activeTopUpTab === 'gateway' && (
        <div className="space-y-6">
          {!settings.autoPaymentEnabled && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Wrench className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-amber-200">
                    Status: Segera Hadir (Dalam Pemeliharaan)
                  </div>
                  <p className="text-xs text-amber-100/80 leading-relaxed">
                    Saluran pembayaran otomatis instan sedang dalam tahap penyiapan integrasi Payment Gateway. Untuk isi ulang saldo saat ini, silakan gunakan tab Redeem Voucher & Order via WhatsApp Admin.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTopUpTab('voucher')}
                className="min-h-[42px] px-4 rounded-lg bg-white text-black text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-neutral-200"
              >
                Gunakan Voucher WA
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Step 1 & 2: Nominal + 5 Payment Gateway Methods */}
            <div className="lg:col-span-7 space-y-6">
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-white">
                  1. Pilih Nominal Isi Ulang
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PRESET_AMOUNTS.map((pkg) => {
                    const active = selectedPreset === pkg.amount;
                    return (
                      <button
                        key={pkg.amount}
                        type="button"
                        onClick={() => {
                          setSelectedPreset(pkg.amount);
                          setSuccessInfo(null);
                        }}
                        className={`text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-2 ${
                          active
                            ? 'border-white bg-[#141414]'
                            : 'border-neutral-800 bg-[#0b0b0b] hover:border-neutral-700'
                        }`}
                      >
                        <div>
                          <span className="text-[11px] text-neutral-400">{pkg.label}</span>
                          <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                            Rp {pkg.amount.toLocaleString('id-ID')}
                          </div>
                          {pkg.bonus > 0 && (
                            <div className="text-xs font-mono tabular-nums text-neutral-200 mt-1">
                              +Bonus Rp {pkg.bonus.toLocaleString('id-ID')}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Nominal */}
                <div
                  onClick={() => setSelectedPreset('custom')}
                  className={`rounded-xl border p-4 transition-colors cursor-pointer ${
                    selectedPreset === 'custom'
                      ? 'border-white bg-[#141414]'
                      : 'border-neutral-800 bg-[#0b0b0b] hover:border-neutral-700'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold text-white">
                        Nominal Bebas (Minimal Rp 10.000)
                      </span>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Pembelian ≥ Rp 50.000 otomatis mendapat bonus kredit.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono text-neutral-400">Rp</span>
                      <input
                        type="number"
                        min={10000}
                        step={1000}
                        value={customAmountStr}
                        onFocus={() => setSelectedPreset('custom')}
                        onChange={(e) => {
                          setSelectedPreset('custom');
                          setCustomAmountStr(e.target.value);
                          setSuccessInfo(null);
                        }}
                        aria-label="Nominal isi ulang bebas gateway"
                        className="w-36 min-h-[42px] rounded-lg border border-neutral-700 bg-[#050505] px-3 text-sm font-mono tabular-nums text-white focus:border-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* 5 Payment Gateway Methods */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">
                    2. Metode Pembayaran Otomatis (5 Saluran)
                  </h3>
                  <span className="text-xs font-mono text-neutral-400">
                    {settings.autoPaymentEnabled
                      ? 'Mode Otomatis Aktif'
                      : 'Segera Hadir (Dalam Pemeliharaan)'}
                  </span>
                </div>

                <div className="space-y-2">
                  {PAYMENT_METHODS.map((pm) => {
                    const active = selectedMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => {
                          setSelectedMethod(pm.id);
                          setGatewayError(null);
                        }}
                        className={`w-full min-h-[58px] rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                          active
                            ? 'border-white bg-[#141414]'
                            : 'border-neutral-800 bg-[#0b0b0b] hover:border-neutral-700'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`h-10 w-10 rounded-lg border flex items-center justify-center shrink-0 ${
                              active
                                ? 'border-white bg-white text-black'
                                : 'border-neutral-800 bg-[#050505] text-neutral-300'
                            }`}
                          >
                            {pm.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate">
                              {pm.name}
                            </div>
                            <div className="text-xs text-neutral-400 truncate">
                              {pm.subtitle}
                            </div>
                          </div>
                        </div>
                        <div className="text-[11px] font-mono text-neutral-400 shrink-0">
                          {settings.autoPaymentEnabled ? 'Siap' : 'Pemeliharaan'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Step 3: Interactive Payment Gateway Checkout Summary */}
            <div className="lg:col-span-5 rounded-xl border border-neutral-800 bg-[#0c0c0c] p-5 sm:p-6 space-y-5 lg:sticky lg:top-6">
              <div className="space-y-1 border-b border-neutral-800 pb-4">
                <h3 className="text-base font-bold text-white">
                  Ringkasan Pembayaran Otomatis
                </h3>
                <p className="text-xs text-neutral-400">
                  {settings.autoPaymentEnabled
                    ? 'Payment Gateway CYBER CLOWNE Pay aktif dan siap memverifikasi'
                    : 'Segera Hadir (Dalam Pemeliharaan) — Hubungkan via Panel Admin'}
                </p>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-neutral-300">
                  <span>Nominal Isi Ulang</span>
                  <span className="font-mono tabular-nums text-white">
                    Rp {effectiveAmount.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex justify-between text-neutral-300">
                  <span>Bonus Kredit</span>
                  <span className="font-mono tabular-nums text-white">
                    +Rp {computedBonus.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex justify-between border-t border-neutral-800 pt-2.5 font-bold text-white">
                  <span>Total Masuk ke Akun</span>
                  <span className="font-mono tabular-nums text-lg">
                    Rp {totalReceived.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-neutral-800 bg-[#060606] p-4 space-y-4">
                {selectedMethod === 'qris' && (
                  <div className="flex flex-col items-center text-center space-y-3">
                    <div className="text-xs font-medium text-neutral-300">
                      Scan QRIS Otomatis · CYBER CLOWNE PAY
                    </div>
                    <div
                      className={`p-3 bg-white rounded-xl ${
                        !settings.autoPaymentEnabled ? 'opacity-50' : ''
                      }`}
                    >
                      <QRCodeSVG value={qrisPayload} size={156} level="M" />
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-neutral-400">
                      {settings.autoPaymentEnabled
                        ? `Berlaku selama ${formatTimer(qrisSecondsLeft)} · NMID: ID1026CYBERCLOWNE`
                        : 'Pratinjau QRIS Gateway (Menunggu Aktivasi Admin)'}
                    </div>
                  </div>
                )}

                {(selectedMethod === 'gopay' || selectedMethod === 'dana') && (
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-white">
                      Verifikasi {selectedMethod === 'gopay' ? 'GoPay' : 'DANA'}
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-[11px] text-neutral-400">
                        Nomor HP Terdaftar
                      </label>
                      <input
                        type="tel"
                        disabled={!settings.autoPaymentEnabled}
                        value={walletPhone}
                        onChange={(e) => setWalletPhone(e.target.value)}
                        placeholder="081234567890"
                        className="w-full min-h-[42px] rounded-lg border border-neutral-800 bg-[#0d0d0d] px-3 text-sm font-mono text-white focus:border-white focus:outline-none disabled:opacity-50"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-[11px] text-neutral-400">
                        PIN / Kode Otorisasi
                      </label>
                      <input
                        type="password"
                        maxLength={6}
                        disabled={!settings.autoPaymentEnabled}
                        value={walletPin}
                        onChange={(e) => setWalletPin(e.target.value)}
                        placeholder="••••••"
                        className="w-full min-h-[42px] rounded-lg border border-neutral-800 bg-[#0d0d0d] px-3 text-sm font-mono text-white focus:border-white focus:outline-none disabled:opacity-50"
                      />
                    </div>
                  </div>
                )}

                {selectedMethod === 'google_play' && (
                  <div className="space-y-2.5 text-xs">
                    <div className="font-semibold text-white">Google Play Billing</div>
                    <div className="rounded-lg border border-neutral-800 bg-[#0d0d0d] p-3 space-y-1">
                      <div className="flex justify-between text-neutral-300">
                        <span>Akun Play Store</span>
                        <span className="font-mono text-white truncate max-w-[170px]">
                          {user.email}
                        </span>
                      </div>
                      <div className="flex justify-between text-neutral-300">
                        <span>Produk</span>
                        <span className="text-white">Kredit CYBER CLOWNE</span>
                      </div>
                      <div className="flex justify-between text-neutral-300">
                        <span>Metode</span>
                        <span className="text-white">Saldo Google Play</span>
                      </div>
                    </div>
                  </div>
                )}

                {selectedMethod === 'paypal' && (
                  <div className="space-y-3 text-xs">
                    <div className="font-semibold text-white">PayPal Express Checkout</div>
                    <div className="space-y-1.5">
                      <label className="block text-[11px] text-neutral-400">
                        Email Akun PayPal
                      </label>
                      <input
                        type="email"
                        disabled={!settings.autoPaymentEnabled}
                        value={paypalEmail}
                        onChange={(e) => setPaypalEmail(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-neutral-800 bg-[#0d0d0d] px-3 text-xs text-white focus:border-white focus:outline-none disabled:opacity-50"
                      />
                    </div>
                    <div className="flex justify-between text-neutral-400 font-mono tabular-nums pt-1">
                      <span>Estimasi Konversi USD</span>
                      <span className="text-white">
                        ≈ ${(effectiveAmount / 16000).toFixed(2)} USD
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {gatewayError && (
                <div className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
                  {gatewayError}
                </div>
              )}

              <button
                type="button"
                disabled={!settings.autoPaymentEnabled || !amountValid || processing}
                onClick={handleGatewayCheckout}
                className="w-full min-h-[48px] rounded-lg bg-white text-black font-semibold text-sm flex items-center justify-center gap-2 hover:bg-neutral-200 transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memverifikasi Pembayaran...</span>
                  </>
                ) : !settings.autoPaymentEnabled ? (
                  <span>Segera Hadir (Dalam Pemeliharaan)</span>
                ) : (
                  <span>
                    Bayar Otomatis Rp {effectiveAmount.toLocaleString('id-ID')}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Billing & Usage Ledger */}
      <section className="space-y-3 pt-2">
        <h3 className="text-sm font-semibold text-white">Riwayat Transaksi & Pemakaian</h3>
        <div className="rounded-xl border border-neutral-800 bg-[#0b0b0b] overflow-hidden">
          {loadingTx ? (
            <div className="p-6 text-xs text-neutral-500">Memuat riwayat transaksi...</div>
          ) : transactions.length === 0 ? (
            <div className="p-6 text-xs text-neutral-400">
              Belum ada transaksi isi ulang atau pemotongan saldo.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-neutral-800 text-neutral-400 bg-[#080808]">
                  <tr>
                    <th className="py-3 px-4 font-medium">ID</th>
                    <th className="py-3 px-4 font-medium">Keterangan</th>
                    <th className="py-3 px-4 font-medium">Waktu</th>
                    <th className="py-3 px-4 font-medium text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/70">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#111111]">
                      <td className="py-3 px-4 font-mono tabular-nums text-neutral-400 whitespace-nowrap">
                        {tx.id}
                      </td>
                      <td className="py-3 px-4 text-neutral-200">{tx.description}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-neutral-500 whitespace-nowrap">
                        {new Date(tx.createdAt).toLocaleString('id-ID')}
                      </td>
                      <td
                        className={`py-3 px-4 font-mono tabular-nums text-right font-semibold whitespace-nowrap ${
                          tx.type === 'TOPUP' ? 'text-white' : 'text-neutral-400'
                        }`}
                      >
                        {tx.type === 'TOPUP'
                          ? `+Rp ${(tx.amountIdr + tx.bonusIdr).toLocaleString('id-ID')}`
                          : `-Rp ${tx.amountIdr.toLocaleString('id-ID')}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
