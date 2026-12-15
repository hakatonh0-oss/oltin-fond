import React, { useState } from 'react';
import { Award, ShieldCheck, Users, Eye, LogIn, AlertCircle } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';

interface LoginViewProps {
  onSuccess?: () => void;
  externalError?: string | null;
}

export const LoginView: React.FC<LoginViewProps> = ({ onSuccess, externalError }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(externalError || null);

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onSuccess?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setError('Kirish oynasi yopildi. Davom etish uchun qaytadan urinib ko‘ring.');
      } else if (msg.includes('popup-blocked')) {
        setError('Brauzer kirish oynasini blokladi. Iltimos, qalqib chiquvchi oynalarga ruxsat bering.');
      } else {
        setError('Tizimga kirishda xatolik yuz berdi. Internet aloqasini tekshiring.');
      }
    } finally {
      setLoading(false);
    }
  };

  const roles = [
    {
      icon: ShieldCheck,
      title: 'Super administrator',
      desc: 'Barcha ma’lumotlar, mezonlar, foydalanuvchi huquqlari va hisobotlarni boshqaradi.',
    },
    {
      icon: Award,
      title: 'Saralash komissiyasi',
      desc: 'Sertifikat va diplomlarni tekshiradi, tasdiqlaydi yoki rad etadi, reytingni nazorat qiladi.',
    },
    {
      icon: Users,
      title: 'Kurs rahbari',
      desc: 'O‘z kursi va guruhidagi o‘quvchilarni kiritadi, tavsifnoma va hujjatlarni yuklaydi.',
    },
    {
      icon: Eye,
      title: 'Kuzatuvchi',
      desc: 'Tasdiqlangan Oltin fond reytingi va umumiy statistikani ko‘rish huquqiga ega.',
    },
  ];

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#0A1120] text-white">
      {/* Left Institutional Showcase */}
      <div className="lg:col-span-7 relative flex flex-col justify-between p-8 lg:p-14 overflow-hidden min-h-[380px]">
        <img
          src="/src/assets/images/login_campus_hero_1797312070576.jpg"
          alt="Andijon akademik litseyi kutubxonasi"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A1120] via-[#101B32]/82 to-[#101B32]/55" />

        <div className="relative z-10 flex items-center gap-4">
          <img
            src="/src/assets/images/lyceum_emblem_gold_1797312069547.jpg"
            alt="Oltin Fond gerbi"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-xl object-cover border border-[#D4AF37]/50 shadow-lg"
          />
          <div>
            <p className="text-xs font-medium tracking-widest uppercase text-[#D4AF37]">
              Andijon akademik litseyi
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              OLTIN FOND
            </h1>
          </div>
        </div>

        <div className="relative z-10 max-w-2xl mt-12">
          <h2 className="text-3xl lg:text-4xl font-bold leading-tight text-balance mb-4">
            Iqtidorli o‘quvchilarni 100 ballik mezon asosida saralash va reyting tizimi
          </h2>
          <p className="text-slate-300 text-base leading-relaxed mb-8 max-w-xl">
            O‘quvchilarning akademik o‘zlashtirishi, fan olimpiadalari, milliy va xalqaro sertifikatlari, sport hamda ijodiy yutuqlarini yagona elektron bazada shaffof baholash platformasi.
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            {roles.map((r) => {
              const Icon = r.icon;
              return (
                <div
                  key={r.title}
                  className="bg-[#101B32]/80 backdrop-blur-sm border border-white/10 rounded-xl p-4"
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <Icon className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    <span className="text-sm font-semibold text-white">{r.title}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{r.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 pt-8 text-xs text-slate-400 flex items-center gap-3">
          <span>Andijon akademik litseyi</span>
          <span aria-hidden="true">·</span>
          <span>100 ballik rasmiy baholash reglamenti</span>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="lg:col-span-5 bg-[#F4F6FA] text-[#101B32] flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 shadow-sm">
          <div className="mb-8">
            <div className="w-12 h-12 rounded-xl bg-[#101B32] flex items-center justify-center mb-5 border border-[#D4AF37]/40">
              <Award className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <h2 className="text-2xl font-bold text-[#101B32] mb-2">
              Platformaga kirish
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Xavfsiz rolga asoslangan kirish uchun Google hisobingizdan foydalaning. Vakolatingiz tizim ma’muriyati tomonidan avtomatik aniqlanadi.
            </p>
          </div>

          {(error || externalError) && (
            <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error || externalError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl bg-[#101B32] text-white font-semibold text-sm hover:bg-[#182745] active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer shadow-sm"
          >
            <LogIn className="w-4 h-4 text-[#D4AF37]" />
            {loading ? 'Kirilmoqda...' : 'Google hisobi orqali kirish'}
          </button>

          <div className="mt-8 pt-6 border-t border-slate-100 space-y-2.5 text-xs text-slate-500">
            <div className="flex items-center justify-between">
              <span>Oltin fond chegarasi</span>
              <span className="font-mono-num font-semibold text-[#101B32]">60 – 100 ball</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Zaxira tarkibi</span>
              <span className="font-mono-num font-semibold text-[#101B32]">50 – 59 ball</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Minimal o‘zlashtirish sharti</span>
              <span className="font-mono-num font-semibold text-[#101B32]">80% va yuqori</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
