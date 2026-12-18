import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Plus,
  Phone,
  Mail,
  BookOpen,
  X,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import { Teacher, SchoolClass, SCHOOL_CLASSES } from '../types';
import { getTeachers, addTeacher, updateTeacher } from '../services/db';
import { useAuth } from '../context/AuthContext';

export const TeachersManagement: React.FC = () => {
  const { userProfile, isAdmin } = useAuth();
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ text: string; isError: boolean } | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [qualification, setQualification] = useState('B.Ed, M.Sc');
  const [designation, setDesignation] = useState('Subject Teacher');
  const [assignedClasses, setAssignedClasses] = useState<SchoolClass[]>(['Class 1', 'Class 2']);
  const [assignedSubjects, setAssignedSubjects] = useState<string>('Mathematics, Science');
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().split('T')[0]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    loadTeachers();
  }, []);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 3500);
  };

  const loadTeachers = async () => {
    setLoading(true);
    try {
      const list = await getTeachers();
      setTeachers(list);
    } catch (e) {
      console.warn('Error loading teachers:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingTeacher(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setQualification('B.Ed / D.El.Ed');
    setDesignation('Subject Teacher');
    setAssignedClasses(['Class 1']);
    setAssignedSubjects('English, Hindi');
    setJoiningDate(new Date().toISOString().split('T')[0]);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (t: Teacher) => {
    setEditingTeacher(t);
    setFullName(t.fullName);
    setEmail(t.email);
    setPhone(t.phone);
    setQualification(t.qualification);
    setDesignation(t.designation);
    setAssignedClasses(t.assignedClasses || []);
    setAssignedSubjects((t.assignedSubjects || []).join(', '));
    setJoiningDate(t.joiningDate);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!fullName.trim() || !phone.trim()) {
      setFormError('Full Name and Mobile Phone are required.');
      return;
    }

    const payload = {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      qualification: qualification.trim(),
      designation: designation.trim(),
      joiningDate,
      assignedClasses,
      assignedSubjects: assignedSubjects
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      status: 'active' as const,
    };

    try {
      if (editingTeacher) {
        await updateTeacher(editingTeacher.id, payload, userProfile?.displayName || 'Admin');
        showToast(`Updated profile for ${payload.fullName}.`);
      } else {
        await addTeacher(payload, userProfile?.displayName || 'Admin');
        showToast(`Added faculty member ${payload.fullName}.`);
      }
      setIsModalOpen(false);
      await loadTeachers();
    } catch (e: any) {
      setFormError('Error saving teacher profile: ' + (e?.message || 'Permission denied'));
    }
  };

  const toggleClassAssignment = (cls: SchoolClass) => {
    if (assignedClasses.includes(cls)) {
      setAssignedClasses(assignedClasses.filter((c) => c !== cls));
    } else {
      setAssignedClasses([...assignedClasses, cls]);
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

      {/* Header Bar */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-blue-700" />
              <span>Teaching Staff &amp; Faculty Directory</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Stepping Stone Academy • Add school teachers with Google email to grant Teacher Portal access
            </p>
          </div>

          {isAdmin && (
            <button
              onClick={handleOpenAdd}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Faculty Member</span>
            </button>
          )}
        </div>
      </div>

      {/* Teachers Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading faculty directory...</div>
      ) : teachers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teachers.map((teacher) => (
            <div
              key={teacher.id}
              className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs hover:shadow-md transition flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-800 font-bold flex items-center justify-center text-base border border-blue-200">
                      {teacher.fullName[0]?.toUpperCase() || 'T'}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{teacher.fullName}</h3>
                      <p className="text-xs text-blue-700 font-medium">{teacher.designation}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 uppercase">
                    {teacher.status}
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Qualification: <strong className="text-slate-800">{teacher.qualification}</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{teacher.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{teacher.email || 'No email assigned'}</span>
                  </div>
                </div>

                {/* Assigned Classes */}
                <div className="mt-4 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Assigned Classes:</span>
                  <div className="flex flex-wrap gap-1">
                    {teacher.assignedClasses?.map((cls) => (
                      <span
                        key={cls}
                        className="px-2 py-0.5 bg-blue-50 text-blue-800 font-semibold text-[10px] rounded-md border border-blue-200"
                      >
                        {cls}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Assigned Subjects */}
                <div className="mt-3 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Subjects:</span>
                  <div className="flex flex-wrap gap-1">
                    {teacher.assignedSubjects?.map((sub) => (
                      <span
                        key={sub}
                        className="px-2 py-0.5 bg-slate-100 text-slate-700 font-medium text-[10px] rounded-md"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {isAdmin && (
                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    onClick={() => handleOpenEdit(teacher)}
                    className="px-3 py-1 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg transition"
                  >
                    Edit Profile
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center space-y-3">
          <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Teaching Staff Added Yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Add your school&apos;s faculty members here. Adding a teacher&apos;s Google Email automatically grants them limited Teacher Portal access for daily class attendance and marks entry.
          </p>
          {isAdmin && (
            <button
              onClick={handleOpenAdd}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Teacher</span>
            </button>
          )}
        </div>
      )}

      {/* Add / Edit Teacher Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden my-8">
            <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-5 flex items-center justify-between">
              <h3 className="font-bold text-sm">
                {editingTeacher ? 'Edit Teacher Profile' : 'Add Faculty Member'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-blue-200 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacher} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Shailesh Kumar"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Mobile Phone <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9471852001"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-medium"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Google Email (For Teacher Login)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="teacher.name@gmail.com"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Designation</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="Senior Mathematics Faculty"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Qualification</label>
                  <input
                    type="text"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="M.Sc, B.Ed"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">
                    Assigned Subjects (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={assignedSubjects}
                    onChange={(e) => setAssignedSubjects(e.target.value)}
                    placeholder="Mathematics, Science, English"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              {/* Class Selection Tags */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1.5">
                  Assigned Classes (Teachers view attendance &amp; marks for assigned classes)
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {SCHOOL_CLASSES.map((cls) => {
                    const isSelected = assignedClasses.includes(cls);
                    return (
                      <button
                        type="button"
                        key={cls}
                        onClick={() => toggleClassAssignment(cls)}
                        className={`p-1.5 rounded-lg text-[10px] font-bold border transition ${
                          isSelected
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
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
                  Save Faculty Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
