import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  MapPin,
  Phone,
  Mail,
  Award,
  Users,
  CheckCircle,
  Smartphone,
  Shield,
  ArrowRight,
  Clock,
  Sparkles,
  Heart,
  Compass,
  Share2,
  Download,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { SCHOOL_CLASSES, SchoolClass } from '../types';
import { ShareOptions } from '../services/shareService';
import { getSystemConfig } from '../services/db';

interface PublicWebsiteProps {
  onGoToPortal: (role?: string) => void;
  onOpenAndroidApk: () => void;
  onOpenShareModal?: (custom?: ShareOptions) => void;
}

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  onGoToPortal,
  onOpenAndroidApk,
  onOpenShareModal,
}) => {
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [inquiryClass, setInquiryClass] = useState<SchoolClass>('Class 1');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [apkDownloadUrl, setApkDownloadUrl] = useState('');

  const [inquiryError, setInquiryError] = useState('');

  useEffect(() => {
    getSystemConfig()
      .then((cfg) => {
        if (cfg.apkDownloadUrl) setApkDownloadUrl(cfg.apkDownloadUrl);
      })
      .catch(() => {});
  }, []);

  const buildInquiryWhatsAppUrl = () => {
    const cleanPhone = inquiryPhone.replace(/\D/g, '').slice(-10);
    const lines = [
      'Namaste, Admission Inquiry — STEPPING STONE ACADEMY',
      `Parent Name: ${inquiryName.trim()}`,
      `Mobile: +91 ${cleanPhone}`,
      `Class Seeking Admission: ${inquiryClass}`,
    ];
    if (inquiryMessage.trim()) {
      lines.push(`Message: ${inquiryMessage.trim()}`);
    }
    return `https://wa.me/919471852000?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = inquiryPhone.replace(/\D/g, '');
    if (!inquiryName.trim()) {
      setInquiryError('Please enter the parent or guardian full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setInquiryError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setInquiryError('');
    const waUrl = buildInquiryWhatsAppUrl();
    const anchor = document.createElement('a');
    anchor.href = waUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setSubmitted(true);
  };

  return (
    <div className="space-y-16 py-4">
      {/* Hero Section */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-950 text-white shadow-2xl p-8 sm:p-14 border border-blue-800/50">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.15),transparent_50%)]"></div>

        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="bg-amber-400 text-blue-950 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider shadow-sm">
              Admissions Open 2026-2027
            </span>
            <span className="bg-white/10 text-blue-200 border border-white/20 px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 backdrop-blur-xs">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              Hemra Chauk, Begusarai, Bihar
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              STEPPING STONE ACADEMY
            </h1>
            <p className="text-lg sm:text-xl text-blue-200 font-semibold">
              Begusarai's Premier Learning Institution for Play Group to Class 8
            </p>
          </div>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Founded and managed with dedication by <strong className="text-white font-bold">Aryan Raj (Sonu)</strong>, Stepping Stone Academy provides a holistic foundation of academic brilliance, moral values, discipline, and modern smart-learning methodologies for every child.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => onGoToPortal('admin')}
              className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-blue-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-lg flex items-center gap-2 transition"
            >
              <span>Access Management Portal</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => onGoToPortal('parent')}
              className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm rounded-xl backdrop-blur-xs border border-white/20 transition flex items-center gap-2"
            >
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Parent Portal</span>
            </button>

            {apkDownloadUrl && (
              <a
                href={apkDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download="Stepping-Stone-Academy.apk"
                className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-lg transition flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Download Android APK</span>
              </a>
            )}

            <button
              onClick={onOpenAndroidApk}
              className="px-5 py-3 bg-blue-800/80 hover:bg-blue-800 text-amber-300 border border-amber-400/30 font-bold text-xs sm:text-sm rounded-xl transition flex items-center gap-2"
            >
              <Smartphone className="w-4 h-4" />
              <span>{apkDownloadUrl ? 'Mobile App Install Guide' : 'Download / Install Android App'}</span>
            </button>

            <button
              onClick={() => onOpenShareModal?.()}
              className="px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 shadow-sm"
              title="Share School Website with Parents & Friends"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Website</span>
            </button>
          </div>
        </div>
      </section>

      {/* Founder Message Section */}
      <section className="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200 shadow-2xs">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
          <div className="md:col-span-1 flex flex-col items-center text-center">
            <div className="w-28 h-28 rounded-2xl bg-gradient-to-tr from-blue-900 to-indigo-700 text-white font-black text-4xl flex items-center justify-center shadow-md border-4 border-amber-400">
              AR
            </div>
            <h3 className="font-extrabold text-slate-900 text-lg mt-3">Aryan Raj (Sonu)</h3>
            <p className="text-xs font-bold text-blue-700">Founder & School Manager</p>
            <p className="text-xs text-slate-500 mt-0.5">Stepping Stone Academy, Begusarai</p>
          </div>

          <div className="md:col-span-2 space-y-4 text-slate-600 text-sm leading-relaxed">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              "Every Child Has the Potential to Shape a Brighter Tomorrow"
            </h2>
            <p>
              At <strong className="text-slate-900">Stepping Stone Academy</strong>, located at Hemra Chauk, Begusarai, our mission is to ensure that quality education is accessible, engaging, and transformative. From our foundational Play Group and Nursery batches to our high-performing Class 8 students, we build self-confidence, conceptual clarity, and strong ethics.
            </p>
            <p>
              We combine CBSE syllabus standards with personal mentorship, smart digital learning tools, interactive activity labs, and transparent communication with every parent.
            </p>
          </div>
        </div>
      </section>

      {/* Classes Offered (Play Group to Class 8) */}
      <section className="space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-extrabold text-blue-700 uppercase tracking-wider">
            Academic Spectrum
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
            Classes Offered: Play Group to Class 8
          </h2>
          <p className="text-xs text-slate-500">
            Age-appropriate, joyful, and rigorous education tailored for foundational and middle school excellence.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              title: 'Early Childhood Wing',
              classes: 'Play Group & Nursery',
              age: 'Age: 2.5 to 4 Years',
              desc: 'Montessori play-way methods, sensory exploration, phonics, rhymes, and foundational motor development.',
            },
            {
              title: 'Kindergarten Wing',
              classes: 'LKG & UKG',
              age: 'Age: 4 to 6 Years',
              desc: 'Reading fluency, foundational numeracy, environmental awareness, cursive handwriting, and social skills.',
            },
            {
              title: 'Primary School',
              classes: 'Class 1 to Class 5',
              age: 'Age: 6 to 11 Years',
              desc: 'CBSE curriculum: English, Hindi, Mathematics, Science, Social Studies, Computer Science, and General Knowledge.',
            },
            {
              title: 'Middle School',
              classes: 'Class 6 to Class 8',
              age: 'Age: 11 to 14 Years',
              desc: 'Advanced conceptual learning, laboratory demonstrations, Sanskrit/Urdu language option, and board exam preparation.',
            },
          ].map((item, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs hover:shadow-md transition flex flex-col justify-between space-y-3"
            >
              <div>
                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md uppercase">
                  {item.title}
                </span>
                <h3 className="font-extrabold text-slate-900 text-base mt-2">{item.classes}</h3>
                <div className="text-[11px] font-semibold text-blue-700 mt-0.5">{item.age}</div>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Online Admission Inquiry Form */}
      <section className="bg-blue-50/60 rounded-3xl p-8 sm:p-10 border border-blue-200">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="text-xs font-extrabold text-blue-700 uppercase tracking-wider">
              Begusarai Admissions
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Apply for Admission / Request a Campus Tour
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Parents in and around Begusarai can submit an admission inquiry online. Our office team will reach out to arrange an interaction with Founder Aryan Raj (Sonu) and issue the admission docket.
            </p>

            <div className="space-y-2 text-xs text-slate-700 pt-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-700" />
                <span>Hemra Chauk, Begusarai, Bihar - 851101</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-blue-700" />
                <span>Admission Helpline: +91 94718 52000 / +91 94718 52001</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-700" />
                <span>Visiting Hours: Monday - Saturday (8:00 AM to 3:00 PM)</span>
              </div>
            </div>
          </div>

          {/* Inquiry Form */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-md">
            {submitted ? (
              <div className="text-center py-8 space-y-3">
                <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto" />
                <h3 className="text-base font-bold text-slate-900">Ready to Send on WhatsApp</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  WhatsApp has been opened with your admission inquiry for the Stepping Stone Academy office (+91 94718 52000). Please tap Send in WhatsApp to complete your inquiry.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <a
                    href={buildInquiryWhatsAppUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition"
                  >
                    Open WhatsApp Again
                  </a>
                  <a
                    href="tel:+919471852000"
                    className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-bold rounded-xl transition"
                  >
                    Call Helpline
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setInquiryName('');
                      setInquiryPhone('');
                      setInquiryMessage('');
                    }}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
                  >
                    New Inquiry
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleInquirySubmit} className="space-y-3.5 text-xs">
                <h3 className="font-bold text-slate-900 text-sm pb-2 border-b border-slate-100">
                  Admission Inquiry Form
                </h3>

                {inquiryError && (
                  <p className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {inquiryError}
                  </p>
                )}

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Parent Full Name</label>
                  <input
                    type="text"
                    required
                    value={inquiryName}
                    onChange={(e) => setInquiryName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={inquiryPhone}
                    onChange={(e) => setInquiryPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Seeking Admission In</label>
                  <select
                    value={inquiryClass}
                    onChange={(e) => setInquiryClass(e.target.value as SchoolClass)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white outline-none"
                  >
                    {SCHOOL_CLASSES.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Message / Questions (Optional)</label>
                  <textarea
                    rows={2}
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    placeholder="e.g. Inquiring regarding school transport from Hemra Chauk"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl shadow-2xs transition"
                >
                  Send Inquiry via WhatsApp
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="pt-8 border-t border-slate-200 text-center text-xs text-slate-500 space-y-2">
        <div className="flex justify-center mb-2">
          <Logo size="sm" />
        </div>
        <p className="font-semibold text-slate-800">
          STEPPING STONE ACADEMY • Hemra Chauk, Begusarai, Bihar
        </p>
        <p>Founder / School Manager: Aryan Raj (Sonu) • Affiliated Standards: Play Group to Class 8</p>
        <p className="text-[11px] text-slate-400">
          Official School Management Web & Android Application.
        </p>
      </footer>
    </div>
  );
};
