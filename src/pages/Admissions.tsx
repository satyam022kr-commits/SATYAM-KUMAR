import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  Camera,
  Upload,
  CheckCircle,
  AlertCircle,
  FileText,
  Calendar,
  Phone,
  MapPin,
  Building,
  CreditCard,
  X,
} from 'lucide-react';
import { SchoolClass, SCHOOL_CLASSES, StudentDocument } from '../types';
import { addStudent, generateAdmissionNumber, getSystemConfig } from '../services/db';
import { uploadStudentPhoto, uploadStudentDocument, formatStorageError } from '../services/storageService';
import { useAuth } from '../context/AuthContext';

interface AdmissionsProps {
  onAdmissionSuccess: (newStudentId: string) => void;
  onCancel: () => void;
}

export const Admissions: React.FC<AdmissionsProps> = ({ onAdmissionSuccess, onCancel }) => {
  const { userProfile } = useAuth();

  // Form Fields
  const [admissionNo, setAdmissionNo] = useState('');
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('2018-05-15');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [selectedClass, setSelectedClass] = useState<SchoolClass>('Class 1');
  const [section, setSection] = useState('A');
  const [rollNo, setRollNo] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [address, setAddress] = useState('Hemra Chauk, Begusarai, Bihar');
  const [admissionDate, setAdmissionDate] = useState(new Date().toISOString().split('T')[0]);
  const [previousSchool, setPreviousSchool] = useState('');
  const [annualFee, setAnnualFee] = useState<number>(12000);
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoStoragePath, setPhotoStoragePath] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [storageNote, setStorageNote] = useState('');
  const [documents, setDocuments] = useState<StudentDocument[]>([]);
  const [docTitle, setDocTitle] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Auto-fill Admission No & Class Fee Structure on load
  useEffect(() => {
    generateAdmissionNumber().then((no) => setAdmissionNo(no));
    loadClassDefaultFee('Class 1');
  }, []);

  const loadClassDefaultFee = async (cls: SchoolClass) => {
    try {
      const config = await getSystemConfig();
      const feeInfo = config.feeStructure[cls];
      if (feeInfo) {
        const total = (feeInfo.monthlyTuition * 12) + feeInfo.admissionFee + feeInfo.annualCharges;
        setAnnualFee(total);
      }
    } catch {
      setAnnualFee(12000);
    }
  };

  const handleClassChange = (newCls: SchoolClass) => {
    setSelectedClass(newCls);
    loadClassDefaultFee(newCls);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setStorageNote('');
    setUploadingPhoto(true);
    try {
      const storageKey = admissionNo || `adm_${Date.now()}`;
      const uploaded = await uploadStudentPhoto(storageKey, file);
      setPhotoUrl(uploaded.url);
      setPhotoStoragePath(uploaded.storagePath);
      setStorageNote('Photo uploaded securely to Firebase Storage.');
    } catch (err: any) {
      const storageReason = formatStorageError(err);
      // Graceful fallback: compress to compact JPEG data URL if Firebase Storage bucket/rules aren't active yet
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 320;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            setPhotoUrl(canvas.toDataURL('image/jpeg', 0.75));
          } else {
            setPhotoUrl(reader.result as string);
          }
          setPhotoStoragePath('');
          setStorageNote(`Saved as compressed inline photo (${storageReason})`);
        };
        img.onerror = () => setErrorMsg('Could not read selected photo image.');
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setStorageNote('');
    setUploadingDoc(true);
    try {
      const storageKey = admissionNo || `adm_${Date.now()}`;
      const uploaded = await uploadStudentDocument(storageKey, file);
      const newDoc: StudentDocument = {
        id: 'doc_' + Date.now(),
        title: docTitle.trim() || file.name,
        type: file.type,
        url: uploaded.url,
        storagePath: uploaded.storagePath,
        uploadDate: new Date().toISOString().split('T')[0],
      };
      setDocuments((prev) => [...prev, newDoc]);
      setDocTitle('');
      setStorageNote(`Document "${newDoc.title}" uploaded securely to Firebase Storage.`);
    } catch (err: any) {
      const storageReason = formatStorageError(err);
      // Fallback with size guard if Storage bucket/rules aren't enabled yet
      if (file.size > 350 * 1024) {
        setErrorMsg(`Document "${file.name}" is larger than 350 KB and Firebase Storage upload failed: ${storageReason}`);
        e.target.value = '';
        setUploadingDoc(false);
        return;
      }
      const existingBytes = documents.reduce((acc, d) => acc + (d.dataUrl?.length || 0), 0);
      if (existingBytes > 600 * 1024) {
        setErrorMsg('Total inline document size exceeds cloud limit (600 KB). Enable Firebase Storage rules for larger files.');
        e.target.value = '';
        setUploadingDoc(false);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const newDoc: StudentDocument = {
          id: 'doc_' + Date.now(),
          title: docTitle.trim() || file.name,
          type: file.type,
          dataUrl: reader.result as string,
          uploadDate: new Date().toISOString().split('T')[0],
        };
        setDocuments((prev) => [...prev, newDoc]);
        setDocTitle('');
        setStorageNote('Document attached inline (enable Firebase Storage rules for full cloud file storage).');
      };
      reader.readAsDataURL(file);
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleRemoveDoc = (id: string) => {
    setDocuments(documents.filter((d) => d.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!fullName.trim()) {
      setErrorMsg('Student Full Name is required.');
      return;
    }
    if (!fatherName.trim()) {
      setErrorMsg('Father\'s Name is required.');
      return;
    }
    if (!parentPhone.trim() || parentPhone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit Parent Mobile Number.');
      return;
    }

    setLoading(true);

    try {
      const studentPayload = {
        admissionNo,
        fullName: fullName.trim(),
        dob,
        gender,
        currentClass: selectedClass,
        section: section || 'A',
        rollNo: rollNo || '01',
        fatherName: fatherName.trim(),
        motherName: motherName.trim() || 'Parent',
        parentPhone: parentPhone.trim(),
        parentEmail: parentEmail.trim().toLowerCase(),
        alternatePhone: alternatePhone.trim(),
        address: address.trim(),
        admissionDate,
        previousSchool: previousSchool.trim(),
        annualFee: Number(annualFee) || 0,
        photoUrl: photoUrl || '',
        ...(photoStoragePath ? { photoStoragePath } : {}),
        documents,
        status: 'active' as const,
        academicHistory: [
          {
            sessionYear: '2026-2027',
            class: selectedClass,
            section: section || 'A',
            promotedDate: admissionDate,
            annualFee: Number(annualFee) || 0,
            feePaid: 0,
            remarks: 'New Admission',
          },
        ],
      };

      const newId = await addStudent(studentPayload, userProfile?.displayName || 'Admin Office');
      setSuccessMsg(`Student ${fullName} admitted successfully! Admission No: ${admissionNo}`);
      setTimeout(() => {
        onAdmissionSuccess(newId);
      }, 1500);
    } catch (err: any) {
      setErrorMsg('Admission submission error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Title Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-50 text-blue-700 rounded-xl">
              <UserPlus className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                New Student Admission Form
              </h1>
              <p className="text-xs text-slate-500">
                Stepping Stone Academy • Hemra Chauk, Begusarai • Academic Session 2026-2027
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Auto Generated ID:</span>
            <span className="px-3 py-1 bg-blue-100 text-blue-900 font-mono font-bold text-xs rounded-lg">
              {admissionNo || 'Generating...'}
            </span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs font-medium text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Admission Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Student Personal Details */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center text-xs">
              1
            </span>
            <span>Student Personal Information</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
            {/* Student Photo Section */}
            <div className="md:col-span-1 flex flex-col items-center">
              <div className="w-32 h-36 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center overflow-hidden relative group">
                {photoUrl ? (
                  <>
                    <img src={photoUrl} alt="Student" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotoUrl('')}
                      className="absolute inset-0 bg-slate-900/60 text-white text-xs opacity-0 group-hover:opacity-100 flex items-center justify-center transition"
                    >
                      Change Photo
                    </button>
                  </>
                ) : (
                  <label className="cursor-pointer flex flex-col items-center justify-center p-3 text-center">
                    <Camera className="w-6 h-6 text-slate-400 group-hover:text-blue-600 mb-1" />
                    <span className="text-[11px] font-semibold text-slate-500 group-hover:text-blue-600">
                      {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                    </span>
                    <span className="text-[9px] text-slate-400">JPG, PNG (Passport)</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingPhoto}
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Core Fields */}
            <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-semibold mb-1">
                  Full Name of Student <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Class for Admission <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedClass}
                  onChange={(e) => handleClassChange(e.target.value as SchoolClass)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs bg-white font-medium focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  {SCHOOL_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Section</label>
                <input
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value.toUpperCase())}
                  placeholder="A"
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Date of Birth <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Gender</label>
                <div className="flex gap-4 pt-1">
                  {(['Male', 'Female', 'Other'] as const).map((g) => (
                    <label key={g} className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        name="gender"
                        checked={gender === g}
                        onChange={() => setGender(g)}
                        className="text-blue-600"
                      />
                      <span>{g}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Parents & Contact Info */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center text-xs">
              2
            </span>
            <span>Parents & Contact Information</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Father's Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                placeholder="e.g. Ramesh Sharma"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">Mother's Full Name</label>
              <input
                type="text"
                value={motherName}
                onChange={(e) => setMotherName(e.target.value)}
                placeholder="e.g. Sunita Devi"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Primary Parent Mobile No. <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-medium">+91</span>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  className="w-full pl-12 pr-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Used for SMS notifications & Parent Portal login
              </span>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Alternate Mobile No.
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-medium">+91</span>
                <input
                  type="tel"
                  maxLength={10}
                  value={alternatePhone}
                  onChange={(e) => setAlternatePhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876500000"
                  className="w-full pl-12 pr-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">
                Parent Google Email (For Parent Portal Login Linking - Optional)
              </label>
              <input
                type="email"
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
                placeholder="e.g. parent.name@gmail.com"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                When the parent signs in with this Google email, they automatically see only their child&apos;s fees, attendance, and report cards.
              </span>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1">
                Residential Address (Village / Ward / Landmark, Begusarai)
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Near Shiv Mandir, Hemra Chauk, Begusarai, Bihar"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Academic & Fee Details */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center text-xs">
              3
            </span>
            <span>Academic History & Annual Fee Setup</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">Admission Date</label>
              <input
                type="date"
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Previous School Attended (If Any)
              </label>
              <input
                type="text"
                value={previousSchool}
                onChange={(e) => setPreviousSchool(e.target.value)}
                placeholder="e.g. St. Joseph Convent / Home"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Agreed Annual Fee (INR) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-medium">₹</span>
                <input
                  type="number"
                  min="0"
                  step="100"
                  required
                  value={annualFee}
                  onChange={(e) => setAnnualFee(Number(e.target.value))}
                  className="w-full pl-8 pr-3.5 py-2 border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Calculated from {selectedClass} standard fee schedule
              </span>
            </div>
          </div>
        </div>

        {/* Section 4: Required Documents Upload */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center text-xs">
              4
            </span>
            <span>Required Verification Documents</span>
          </h2>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Document Name (e.g. Aadhaar Card, Birth Certificate, TC)"
                className="w-full sm:w-80 px-3.5 py-2 border border-slate-300 rounded-lg text-xs outline-none"
              />
              <label className="cursor-pointer px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-2 transition">
                <Upload className="w-3.5 h-3.5 text-slate-600" />
                <span>{uploadingDoc ? 'Uploading...' : 'Upload Document File'}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  disabled={uploadingDoc}
                  onChange={handleAddDocument}
                  className="hidden"
                />
              </label>
            </div>
            {storageNote && (
              <p className="text-[11px] text-blue-700 font-medium">{storageNote}</p>
            )}

            {documents.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="font-medium text-slate-800 truncate">{doc.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDoc(doc.id)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">
                No documents uploaded yet. You can attach Aadhaar, Birth Certificate, or Previous School Transfer Certificate (TC).
              </p>
            )}
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 transition disabled:opacity-50"
          >
            <CheckCircle className="w-4 h-4" />
            <span>{loading ? 'Submitting Admission...' : 'Confirm & Complete Admission'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
