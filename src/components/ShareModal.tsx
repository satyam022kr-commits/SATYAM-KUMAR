import React, { useState } from 'react';
import {
  Share2,
  X,
  Copy,
  Check,
  MessageCircle,
  Users,
  GraduationCap,
  HeartHandshake,
  ShieldAlert,
  FileText,
  Smartphone,
  ExternalLink,
} from 'lucide-react';
import { executeShare, openWhatsAppShare, SHARE_TEMPLATES, getAppBaseUrl, ShareOptions } from '../services/shareService';
import { useAuth } from '../context/AuthContext';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  customShare?: ShareOptions;
}

export const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose, customShare }) => {
  const { isAdmin } = useAuth();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'custom'>(customShare ? 'custom' : 'all');

  if (!isOpen) return null;

  const baseUrl = getAppBaseUrl();

  const handleShare = async (key: string, options: ShareOptions) => {
    const res = await executeShare(options);
    if (res.success) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    }
  };

  const handleWhatsApp = (text: string, url?: string) => {
    openWhatsAppShare(text, url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-900 via-blue-950 to-indigo-950 p-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 p-2 border border-white/20 flex items-center justify-center">
              <Share2 className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="font-bold text-base">Share STEPPING STONE ACADEMY</h3>
              <p className="text-xs text-blue-200">Official Portal & Application Sharing</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content list */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {customShare && (
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
                  Targeted Share Item
                </span>
                <span className="text-[11px] bg-blue-600 text-white px-2 py-0.5 rounded-full font-medium">
                  {customShare.category || 'Record'}
                </span>
              </div>
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">{customShare.title}</h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-3">
                {customShare.text}
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => handleShare('custom', customShare)}
                  className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-blue-900 text-white font-bold text-xs hover:bg-blue-800 transition"
                >
                  {copiedKey === 'custom' ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                  <span>{copiedKey === 'custom' ? 'Link Copied!' : 'Share Now'}</span>
                </button>
                <button
                  onClick={() => handleWhatsApp(customShare.text, customShare.url)}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
          )}

          {/* Quick Sharing Cards */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">
              Official School Channels
            </h4>

            {/* 1. Share with Public */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 transition flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex gap-3">
                <div className="p-2.5 rounded-lg bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 shrink-0 mt-0.5">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="font-bold text-xs text-slate-900 dark:text-white">Share App with Public</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">School info, admissions, location & prospectus</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleWhatsApp(SHARE_TEMPLATES.public.text, baseUrl)}
                  className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                  title="Share on WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleShare('public', { ...SHARE_TEMPLATES.public, url: baseUrl })}
                  className="p-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-100 hover:text-blue-700 transition"
                  title="Share or Copy Link"
                >
                  {copiedKey === 'public' ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* 2. Share with Parents */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 transition flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex gap-3">
                <div className="p-2.5 rounded-lg bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 shrink-0 mt-0.5">
                  <HeartHandshake className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="font-bold text-xs text-slate-900 dark:text-white">Share with Parents</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Parent portal for attendance, dues & report cards</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleWhatsApp(SHARE_TEMPLATES.parents.text, baseUrl)}
                  className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                  title="Share on WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleShare('parents', { ...SHARE_TEMPLATES.parents, url: baseUrl })}
                  className="p-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-100 hover:text-blue-700 transition"
                  title="Share or Copy Link"
                >
                  {copiedKey === 'parents' ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* 3. Share with Students */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 transition flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex gap-3">
                <div className="p-2.5 rounded-lg bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="font-bold text-xs text-slate-900 dark:text-white">Share with Students</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Timetable, syllabus, examinations & notices</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleWhatsApp(SHARE_TEMPLATES.students.text, baseUrl)}
                  className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                  title="Share on WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleShare('students', { ...SHARE_TEMPLATES.students, url: baseUrl })}
                  className="p-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-100 hover:text-blue-700 transition"
                  title="Share or Copy Link"
                >
                  {copiedKey === 'students' ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* 4. Share Admission Link */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 transition flex items-start justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex gap-3">
                <div className="p-2.5 rounded-lg bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="font-bold text-xs text-slate-900 dark:text-white">Share Admission Form</h5>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Direct admission application link for new students</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleWhatsApp(SHARE_TEMPLATES.admissions.text, `${baseUrl}#admission`)}
                  className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                  title="Share on WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleShare('admissions', { ...SHARE_TEMPLATES.admissions, url: `${baseUrl}#admission` })}
                  className="p-2 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-100 hover:text-blue-700 transition"
                  title="Share or Copy Link"
                >
                  {copiedKey === 'admissions' ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* 5. Share Admin Login Link - STRICTLY VISIBLE TO AUTHORIZED ADMINS ONLY */}
            {isAdmin && (
              <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  <div className="p-2.5 rounded-lg bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 shrink-0 mt-0.5">
                    <ShieldAlert className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h5 className="font-bold text-xs text-amber-950 dark:text-amber-200">Share Admin Portal Link</h5>
                      <span className="text-[9px] bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 font-extrabold px-1.5 py-0.2 rounded">ADMIN ONLY</span>
                    </div>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300">
                      For Principal Sir & Authorized Teachers. Only approved accounts can log in.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleWhatsApp(SHARE_TEMPLATES.adminLink.text, baseUrl)}
                    className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                    title="Send to Admin on WhatsApp"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleShare('adminLink', { ...SHARE_TEMPLATES.adminLink, url: baseUrl })}
                    className="p-2 rounded-lg bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 hover:bg-amber-300 transition"
                    title="Copy Admin Link"
                  >
                    {copiedKey === 'adminLink' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <div className="flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-blue-600" />
            <span>Works across Android, iPhone, WhatsApp & Web</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-bold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
