import React, { useState, useEffect } from 'react';
import {
  Award,
  Plus,
  BookOpen,
  CheckCircle,
  Download,
  AlertCircle,
  FileSpreadsheet,
  X,
  Calendar,
  Save,
  Share2,
} from 'lucide-react';
import {
  Examination,
  ExamResult,
  Student,
  SchoolClass,
  SCHOOL_CLASSES,
  ExamSubject,
} from '../types';
import {
  getExaminations,
  createExamination,
  getExamResults,
  saveExamResult,
  getStudents,
} from '../services/db';
import { generateReportCardPDF } from '../services/pdfService';
import { useAuth } from '../context/AuthContext';
import { ShareOptions } from '../services/shareService';

interface ExaminationsProps {
  onOpenShareModal?: (custom?: ShareOptions) => void;
}

export const Examinations: React.FC<ExaminationsProps> = ({ onOpenShareModal }) => {
  const { userProfile, isAdmin, isTeacher } = useAuth();
  const [exams, setExams] = useState<Examination[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [selectedClass, setSelectedClass] = useState<SchoolClass>('Class 1');
  const [students, setStudents] = useState<Student[]>([]);
  const [results, setResults] = useState<Record<string, ExamResult>>({}); // studentId -> ExamResult
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError: boolean } | null>(null);

  // Create Exam Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [examTitleInput, setExamTitleInput] = useState('Half-Yearly Examination 2026');
  const [sessionInput, setSessionInput] = useState('2026-2027');
  const [subjectsList, setSubjectsList] = useState<ExamSubject[]>([
    { name: 'English', maxMarks: 100, passMarks: 33 },
    { name: 'Hindi', maxMarks: 100, passMarks: 33 },
    { name: 'Mathematics', maxMarks: 100, passMarks: 33 },
    { name: 'Science', maxMarks: 100, passMarks: 33 },
    { name: 'Social Science', maxMarks: 100, passMarks: 33 },
    { name: 'Computer Science', maxMarks: 50, passMarks: 17 },
  ]);
  const [newSubName, setNewSubName] = useState('');
  const [newSubMax, setNewSubMax] = useState(100);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    loadExams();
  }, []);

  const loadExams = async () => {
    setLoading(true);
    try {
      const eList = await getExaminations();
      setExams(eList);
      if (eList.length > 0) {
        setSelectedExamId(eList[0].id);
      } else if (isAdmin) {
        const defaultExamId = await createExamination(
          {
            examTitle: 'Term 1 Evaluation 2026',
            academicSession: '2026-2027',
            classes: SCHOOL_CLASSES,
            subjects: subjectsList,
            startDate: '2026-09-10',
            endDate: '2026-09-20',
            status: 'ongoing',
          },
          userProfile?.displayName || 'Aryan Raj (Sonu)'
        );
        const refreshed = await getExaminations();
        setExams(refreshed);
        setSelectedExamId(defaultExamId);
      }
    } catch (e) {
      console.warn('Error loading examinations:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedExamId && selectedClass) {
      loadClassStudentsAndResults();
    }
  }, [selectedExamId, selectedClass]);

  const loadClassStudentsAndResults = async () => {
    try {
      const [allStudents, examResults] = await Promise.all([
        getStudents(),
        getExamResults(selectedExamId),
      ]);
      const classStudents = allStudents.filter((s) => s.currentClass === selectedClass);
      setStudents(classStudents);

      const map: Record<string, ExamResult> = {};
      examResults.forEach((r) => {
        map[r.studentId] = r;
      });
      setResults(map);
    } catch (e) {
      console.warn('Error loading marks:', e);
    }
  };

  const handleMarkChange = (studentId: string, subjectName: string, value: number) => {
    const student = students.find((s) => s.id === studentId);
    const exam = exams.find((e) => e.id === selectedExamId);
    if (!student || !exam) return;

    const existing = results[studentId] || {
      id: `${selectedExamId}_${studentId}`,
      examId: selectedExamId,
      examTitle: exam.examTitle,
      studentId,
      studentName: student.fullName,
      admissionNo: student.admissionNo,
      class: student.currentClass,
      parentEmail: student.parentEmail || '',
      parentPhoneE164: student.parentPhoneE164 || (student.parentPhone ? `+91${student.parentPhone.replace(/\D/g, '').slice(-10)}` : ''),
      marks: {},
      totalObtained: 0,
      maxMarks: exam.subjects.reduce((a, s) => a + s.maxMarks, 0),
      percentage: 0,
      grade: 'E',
      remarks: 'Satisfactory progress',
      updatedAt: new Date().toISOString(),
    };

    const newMarks = { ...existing.marks, [subjectName]: value };
    const total = Object.values(newMarks).reduce((a, b) => a + (b || 0), 0);
    const pct = existing.maxMarks > 0 ? (total / existing.maxMarks) * 100 : 0;

    let grade = 'E';
    if (pct >= 90) grade = 'A1';
    else if (pct >= 80) grade = 'A2';
    else if (pct >= 70) grade = 'B1';
    else if (pct >= 60) grade = 'B2';
    else if (pct >= 50) grade = 'C';
    else if (pct >= 33) grade = 'D';

    setResults({
      ...results,
      [studentId]: {
        ...existing,
        parentEmail: student.parentEmail || existing.parentEmail || '',
        parentPhoneE164:
          student.parentPhoneE164 ||
          existing.parentPhoneE164 ||
          (student.parentPhone ? `+91${student.parentPhone.replace(/\D/g, '').slice(-10)}` : ''),
        marks: newMarks,
        totalObtained: total,
        percentage: pct,
        grade,
      },
    });
  };

  const handleSaveResult = async (studentId: string) => {
    const res = results[studentId];
    if (!res) return;

    setSavingId(studentId);
    try {
      await saveExamResult(res, userProfile?.displayName || 'Faculty Member');
      showToast(`Marks saved for ${res.studentName}!`);
    } catch (e: any) {
      showToast('Error saving marks: ' + (e?.message || 'Permission denied'), true);
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitleInput.trim() || subjectsList.length === 0) {
      showToast('Please provide an exam title and at least one subject.', true);
      return;
    }

    try {
      const newId = await createExamination(
        {
          examTitle: examTitleInput.trim(),
          academicSession: sessionInput.trim(),
          classes: SCHOOL_CLASSES,
          subjects: subjectsList,
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date().toISOString().split('T')[0],
          status: 'ongoing',
        },
        userProfile?.displayName || 'Admin'
      );
      showToast('Examination created successfully!');
      setIsCreateModalOpen(false);
      await loadExams();
      setSelectedExamId(newId);
    } catch (e: any) {
      showToast('Error creating exam: ' + (e?.message || 'Permission denied'), true);
    }
  };

  const handleAddSubject = () => {
    if (!newSubName.trim()) return;
    setSubjectsList([
      ...subjectsList,
      { name: newSubName.trim(), maxMarks: Number(newSubMax), passMarks: Math.round(Number(newSubMax) * 0.33) },
    ]);
    setNewSubName('');
  };

  const handleRemoveSubject = (idx: number) => {
    setSubjectsList(subjectsList.filter((_, i) => i !== idx));
  };

  const currentExam = exams.find((e) => e.id === selectedExamId);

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
              <Award className="w-5 h-5 text-amber-500" />
              <span>Examinations & Report Cards</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Stepping Stone Academy • Subject marks entry, percentage calculations, and CBSE report cards
            </p>
          </div>

          {isAdmin && (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow-2xs flex items-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Create Examination</span>
            </button>
          )}
        </div>

        {/* Exam & Class Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5 pt-4 border-t border-slate-100 text-xs">
          <div>
            <label className="block text-slate-600 font-semibold mb-1">Select Examination</label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white font-bold text-blue-900 outline-none"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.examTitle} ({ex.academicSession})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-600 font-semibold mb-1">Select Class for Marks Entry</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value as SchoolClass)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl bg-white font-bold text-slate-800 outline-none"
            >
              {SCHOOL_CLASSES.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Marks Entry Grid */}
      {currentExam && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="font-bold text-slate-900 text-xs">
              {currentExam.examTitle} • {selectedClass} Marks Register
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              Passing Mark: 33% • Automatic Grades
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/70 text-slate-600 font-bold text-[11px]">
                <tr>
                  <th className="px-4 py-3 min-w-[180px]">Student Name</th>
                  {currentExam.subjects.map((sub) => (
                    <th key={sub.name} className="px-2.5 py-3 text-center min-w-[90px]">
                      {sub.name}
                      <span className="block text-[9px] text-slate-400 font-normal">
                        Max {sub.maxMarks}
                      </span>
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center">Total</th>
                  <th className="px-3 py-3 text-center">%</th>
                  <th className="px-3 py-3 text-center">Grade</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {students.length > 0 ? (
                  students.map((st) => {
                    const res: ExamResult = results[st.id] || {
                      id: `${currentExam.id}_${st.id}`,
                      examId: currentExam.id,
                      examTitle: currentExam.examTitle,
                      studentId: st.id,
                      studentName: st.fullName,
                      admissionNo: st.admissionNo,
                      class: st.currentClass,
                      marks: {},
                      totalObtained: 0,
                      maxMarks: currentExam.subjects.reduce((a, s) => a + s.maxMarks, 0),
                      percentage: 0,
                      grade: 'E',
                      remarks: 'Satisfactory academic progress',
                      updatedAt: new Date().toISOString(),
                    };

                    return (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          <div>{st.fullName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">Adm: {st.admissionNo}</div>
                        </td>

                        {currentExam.subjects.map((sub) => {
                          const val = res.marks[sub.name] ?? '';
                          return (
                            <td key={sub.name} className="px-2.5 py-3 text-center">
                              <input
                                type="number"
                                min="0"
                                max={sub.maxMarks}
                                value={val}
                                onChange={(e) =>
                                  handleMarkChange(st.id, sub.name, Number(e.target.value))
                                }
                                placeholder="0"
                                className="w-16 px-2 py-1 border border-slate-300 rounded text-center font-bold text-slate-900 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                              />
                            </td>
                          );
                        })}

                        <td className="px-3 py-3 text-center font-bold text-slate-900">
                          {res.totalObtained}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-blue-700">
                          {res.percentage.toFixed(1)}%
                        </td>
                        <td className="px-3 py-3 text-center font-black text-emerald-700">
                          {res.grade}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveResult(st.id)}
                              disabled={savingId === st.id}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg text-[11px] transition"
                            >
                              <Save className="w-3 h-3 inline mr-1" />
                              <span>{savingId === st.id ? 'Saving...' : 'Save'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => generateReportCardPDF(currentExam, res as any, st)}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold rounded-lg text-[11px] transition"
                              title="Download Report Card PDF"
                            >
                              <Download className="w-3 h-3 inline mr-1" />
                              <span>Report Card</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onOpenShareModal?.({
                                  title: `Report Card - ${st.fullName} (${currentExam.examTitle})`,
                                  text: `🎓 *STEPPING STONE ACADEMY - Report Card*\n\nStudent: ${st.fullName} (${st.currentClass})\nAdmission No: ${st.admissionNo}\nExam: ${currentExam.examTitle}\nMarks: ${res.totalObtained} / ${res.maxMarks} (${res.percentage.toFixed(1)}%)\nGrade: ${res.grade}\n\n🏫 Campus: Hemra Chauk, Begusarai, Bihar`,
                                  category: 'report_card',
                                });
                              }}
                              className="p-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg transition"
                              title="Share Report Card"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={currentExam.subjects.length + 5}
                      className="text-center py-12 text-slate-400"
                    >
                      No students found in {selectedClass}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Examination Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden my-8">
            <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-300" />
                <h3 className="font-bold text-sm">Create New Examination</h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-blue-200 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Examination Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={examTitleInput}
                  onChange={(e) => setExamTitleInput(e.target.value)}
                  placeholder="e.g. Annual Final Examination 2026"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Academic Session</label>
                <input
                  type="text"
                  required
                  value={sessionInput}
                  onChange={(e) => setSessionInput(e.target.value)}
                  placeholder="2026-2027"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl font-medium"
                />
              </div>

              {/* Subject Config */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Subjects & Max Marks</label>
                <div className="space-y-2 mb-3">
                  {subjectsList.map((sub, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <span className="font-bold text-slate-800">{sub.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-slate-500">Max: {sub.maxMarks} (Pass: {sub.passMarks})</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSubject(idx)}
                          className="text-rose-500 hover:text-rose-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder="New Subject Name"
                    className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                  <input
                    type="number"
                    value={newSubMax}
                    onChange={(e) => setNewSubMax(Number(e.target.value))}
                    placeholder="Max"
                    className="w-20 px-2 py-1.5 border border-slate-300 rounded-lg text-xs text-center font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleAddSubject}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-bold"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl shadow-2xs"
                >
                  Create Exam
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
