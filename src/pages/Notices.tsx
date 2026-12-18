import React, { useState, useEffect } from 'react';
import { Bell, Plus, Trash2, AlertCircle, CheckCircle, X, Share2 } from 'lucide-react';
import { Notice } from '../types';
import { getNotices, publishNotice, deleteNotice } from '../services/db';
import { useAuth } from '../context/AuthContext';
import { ShareOptions } from '../services/shareService';

interface NoticesProps {
  onOpenShareModal?: (custom?: ShareOptions) => void;
}

export const Notices: React.FC<NoticesProps> = ({ onOpenShareModal }) => {
  const { userProfile, isAdmin } = useAuth();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ text: string; isError: boolean } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Publish Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetAudience, setTargetAudience] = useState<Notice['targetAudience']>('all');
  const [priority, setPriority] = useState<Notice['priority']>('normal');

  useEffect(() => {
    loadNotices();
  }, []);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 3500);
  };

  const loadNotices = async () => {
    setLoading(true);
    try {
      const list = await getNotices();
      setNotices(list);
    } catch (e) {
      console.warn('Error loading notices:', e);
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    try {
      await publishNotice(
        {
          title: title.trim(),
          content: content.trim(),
          targetAudience,
          priority,
          publishedDate: new Date().toISOString().split('T')[0],
          author: userProfile?.displayName || 'Aryan Raj (Sonu) - Founder',
        },
        userProfile?.displayName || 'Admin'
      );
      setIsModalOpen(false);
      setTitle('');
      setContent('');
      showToast('Official notice published!');
      await loadNotices();
    } catch (e: any) {
      showToast('Error publishing notice: ' + (e?.message || 'Permission denied'), true);
    }
  };

  const handleExecuteDelete = async (id: string) => {
    try {
      await deleteNotice(id, userProfile?.displayName || 'Admin');
      setNotices((prev) => prev.filter((n) => n.id !== id));
      showToast('Circular deleted.');
    } catch (e: any) {
      showToast('Error deleting circular: ' + (e?.message || 'Permission denied'), true);
    } finally {
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            toast.isError
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle className="w-4 h-4 shrink-0" />}
            <span>{toast.text}</span>
          </div>
          <button onClick={() => setToast(null)} className="p-0.5 hover:opacity-70">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-500" />
              <span>Official School Circulars &amp; Notice Board</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Stepping Stone Academy • Begusarai campus announcements for students, parents, and faculty
            </p>
          </div>

          {isAdmin && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Publish Notice</span>
            </button>
          )}
        </div>
      </div>

      {/* Notices List */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading school notices...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {notices.map((n) => (
            <div
              key={n.id}
              className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs hover:shadow-md transition flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      n.priority === 'urgent'
                        ? 'bg-rose-100 text-rose-800'
                        : n.priority === 'event'
                        ? 'bg-purple-100 text-purple-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {n.priority} Notice
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">{n.publishedDate}</span>
                </div>

                <h3 className="font-bold text-slate-900 text-sm mt-2">{n.title}</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed whitespace-pre-line">
                  {n.content}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <span className="capitalize font-semibold text-blue-900 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                    Audience: {n.targetAudience}
                  </span>
                  <span className="text-[10px]">By: {n.author}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      onOpenShareModal?.({
                        title: `School Notice: ${n.title}`,
                        text: `📢 *STEPPING STONE ACADEMY - Official Circular*\n\n📌 *${n.title}*\n\n${n.content}\n\n📅 Date: ${n.publishedDate}\nTarget: ${n.targetAudience.toUpperCase()}\nBy: ${n.author}\n\n🏫 Campus: Hemra Chauk, Begusarai, Bihar\nFounder: Aryan Raj (Sonu)`,
                        category: 'notice',
                      });
                    }}
                    className="text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition"
                    title="Share Notice via WhatsApp or Phone"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>

                  {isAdmin && confirmDeleteId !== n.id && (
                    <button
                      onClick={() => setConfirmDeleteId(n.id)}
                      className="text-slate-400 hover:text-rose-600 p-1 rounded-md transition"
                      title="Delete Circular"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {isAdmin && confirmDeleteId === n.id && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleExecuteDelete(n.id)}
                        className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold"
                      >
                        Confirm
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded text-[10px]"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Publish Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden my-8">
            <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-5 flex items-center justify-between">
              <h3 className="font-bold text-sm">Publish School Circular</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-blue-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Notice Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Winter Holiday Schedule / Examination Timetable"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Target Audience</label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as any)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                  >
                    <option value="all">Everyone (All)</option>
                    <option value="parents">Parents Only</option>
                    <option value="teachers">Teaching Staff Only</option>
                    <option value="students">Students Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                    <option value="event">Special Event</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Circular Content <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Enter official circular message..."
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl shadow-2xs"
                >
                  Publish Circular
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
