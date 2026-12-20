import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { toE164IN } from '../utils/phone';
import {
  Student,
  Payment,
  AttendanceRecord,
  Examination,
  ExamResult,
  Teacher,
  Notice,
  AuditLog,
  AdminRecord,
  SystemConfig,
  SchoolClass,
  SCHOOL_CLASSES,
  CloudBackupRecord,
} from '../types';

export const DEFAULT_SCHOOL_CONFIG: SystemConfig = {
  id: 'school_info',
  schoolName: 'STEPPING STONE ACADEMY',
  location: 'Hemra Chauk, Begusarai, Bihar',
  founder: 'Aryan Raj (Sonu)',
  currentSession: '2026-2027',
  allowedAdminEmails: ['satyam022kr@gmail.com', 'aryanraj.sonu@steppingstone.edu'],
  feeStructure: {
    'Play Group': { admissionFee: 2000, monthlyTuition: 800, annualCharges: 1500, examFee: 500 },
    'Nursery': { admissionFee: 2000, monthlyTuition: 850, annualCharges: 1500, examFee: 500 },
    'LKG': { admissionFee: 2500, monthlyTuition: 900, annualCharges: 1800, examFee: 600 },
    'UKG': { admissionFee: 2500, monthlyTuition: 950, annualCharges: 1800, examFee: 600 },
    'Class 1': { admissionFee: 3000, monthlyTuition: 1100, annualCharges: 2000, examFee: 700 },
    'Class 2': { admissionFee: 3000, monthlyTuition: 1150, annualCharges: 2000, examFee: 700 },
    'Class 3': { admissionFee: 3500, monthlyTuition: 1250, annualCharges: 2200, examFee: 800 },
    'Class 4': { admissionFee: 3500, monthlyTuition: 1300, annualCharges: 2200, examFee: 800 },
    'Class 5': { admissionFee: 4000, monthlyTuition: 1400, annualCharges: 2500, examFee: 900 },
    'Class 6': { admissionFee: 4500, monthlyTuition: 1550, annualCharges: 2800, examFee: 1000 },
    'Class 7': { admissionFee: 4500, monthlyTuition: 1650, annualCharges: 2800, examFee: 1000 },
    'Class 8': { admissionFee: 5000, monthlyTuition: 1800, annualCharges: 3000, examFee: 1200 },
  },
};

// Local storage fallback cache for fast offline viewing
const LOCAL_CACHE_PREFIX = 'ssa_cache_';
function saveCache<T>(key: string, data: T) {
  try {
    localStorage.setItem(LOCAL_CACHE_PREFIX + key, JSON.stringify(data));
  } catch (e) {
    console.warn('Cache write failed:', e);
  }
}

function getCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// -------------------------------------------------------------
// AUDIT LOGS
// -------------------------------------------------------------
export async function addAuditLog(
  action: string,
  category: AuditLog['category'],
  details: string,
  performedBy: string
): Promise<void> {
  const logData: Omit<AuditLog, 'id'> = {
    action,
    category,
    details,
    performedBy: performedBy || 'System Admin',
    timestamp: new Date().toISOString(),
  };

  try {
    await addDoc(collection(db, 'audit_logs'), logData);
  } catch (error) {
    console.warn('Could not write audit log to Firestore:', error);
  }
}

export async function getAuditLogs(): Promise<AuditLog[]> {
  if (!auth.currentUser) {
    return [];
  }
  const cached = getCache<AuditLog[]>('audit_logs') || [];
  try {
    const q = query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(50));
    const snap = await getDocs(q);
    const logs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
    if (logs.length > 0) saveCache('audit_logs', logs);
    return logs.length > 0 ? logs : cached;
  } catch (error) {
    console.warn('Could not fetch audit logs from Firestore, using cache:', error);
    return cached;
  }
}

// -------------------------------------------------------------
// SYSTEM CONFIG & 3 ADMINS MANAGEMENT
// -------------------------------------------------------------
export async function getSystemConfig(): Promise<SystemConfig> {
  try {
    const docRef = doc(db, 'system_config', 'school_info');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const cfg = { id: snap.id, ...(snap.data() as Omit<SystemConfig, 'id'>) };
      saveCache('system_config', cfg);
      return cfg;
    }
    if (auth.currentUser) {
      try {
        await setDoc(docRef, DEFAULT_SCHOOL_CONFIG);
      } catch {
        // Non-admin user cannot seed default config; return in-memory defaults
      }
    }
    return DEFAULT_SCHOOL_CONFIG;
  } catch (error) {
    const cached = getCache<SystemConfig>('system_config');
    if (cached) return cached;
    return DEFAULT_SCHOOL_CONFIG;
  }
}

export async function updateSystemConfig(config: Partial<SystemConfig>): Promise<void> {
  try {
    const docRef = doc(db, 'system_config', 'school_info');
    await setDoc(docRef, config, { merge: true });
    saveCache('system_config', config);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'system_config/school_info');
  }
}

// Fetch the strictly 3 authorized Admin accounts (Admin-only list)
export async function getAdminRecords(): Promise<AdminRecord[]> {
  if (!auth.currentUser) return [];
  try {
    const snap = await getDocs(collection(db, 'admins'));
    const records = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminRecord, 'id'>) }));
    // Deduplicate by slot preferring canonical slot_1/slot_2/slot_3 IDs
    const bySlot = new Map<number, AdminRecord>();
    records.forEach((rec) => {
      const existing = bySlot.get(rec.slot);
      if (!existing || rec.id.startsWith('slot_')) {
        bySlot.set(rec.slot, rec);
      }
    });
    const deduped = Array.from(bySlot.values()).sort((a, b) => a.slot - b.slot);
    saveCache('admin_records', deduped);
    return deduped;
  } catch (error) {
    const cached = getCache<AdminRecord[]>('admin_records');
    return cached || [];
  }
}

// Scoped query for signed-in user to check if their email OR verified phone matches any Admin slot without listing all admins
export async function getAdminRecordForCurrentUser(
  email: string,
  uid: string,
  phoneNumber?: string
): Promise<AdminRecord | null> {
  if (!auth.currentUser) return null;
  try {
    const cleanEmail = email.toLowerCase().trim();
    if (cleanEmail) {
      const q = query(collection(db, 'admins'), where('email', '==', cleanEmail));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        return { id: d.id, ...(d.data() as Omit<AdminRecord, 'id'>) };
      }
    }
    const cleanPhoneE164 = toE164IN(phoneNumber);
    if (cleanPhoneE164) {
      const pq = query(collection(db, 'admins'), where('phoneE164', '==', cleanPhoneE164));
      const psnap = await getDocs(pq);
      if (!psnap.empty) {
        const d = psnap.docs[0];
        return { id: d.id, ...(d.data() as Omit<AdminRecord, 'id'>) };
      }
    }
    const uidSnap = await getDoc(doc(db, 'admins', uid));
    if (uidSnap.exists()) {
      return { id: uidSnap.id, ...(uidSnap.data() as Omit<AdminRecord, 'id'>) };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setAdminSlot(
  slot: 1 | 2 | 3,
  uid: string,
  email: string,
  displayName: string,
  designation: string,
  performedBy: string,
  phone?: string,
  status: 'active' | 'inactive' = 'active'
): Promise<void> {
  const canonicalId = `slot_${slot}`;
  const cleanEmail = email.toLowerCase().trim();
  const cleanPhone = (phone || '').trim();
  const cleanPhoneE164 = toE164IN(cleanPhone);
  const resolvedUid = uid.trim() || canonicalId;
  const adminDoc: Omit<AdminRecord, 'id'> = {
    uid: resolvedUid,
    email: cleanEmail,
    displayName: displayName.trim(),
    role: slot === 1 ? 'super_admin' : 'admin',
    slot,
    designation: designation.trim(),
    phone: cleanPhone,
    phoneE164: cleanPhoneE164,
    status,
    addedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'admins', canonicalId), adminDoc);
    // Also mirror under Firebase UID if a real UID was provided
    if (resolvedUid && resolvedUid !== canonicalId && !resolvedUid.startsWith('slot_')) {
      await setDoc(doc(db, 'admins', resolvedUid), adminDoc);
    }
    await addAuditLog(
      `Assigned Admin Slot ${slot}`,
      'security',
      `Assigned slot ${slot} to ${adminDoc.displayName} (${cleanEmail}, Status: ${status})`,
      performedBy
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${canonicalId}`);
  }
}

export async function toggleAdminSlotStatus(
  docIdOrUid: string,
  slot: number,
  newStatus: 'active' | 'inactive',
  performedBy: string,
  linkedUid?: string
): Promise<void> {
  try {
    const canonicalId = `slot_${slot}`;
    try {
      await updateDoc(doc(db, 'admins', canonicalId), { status: newStatus });
    } catch {
      await updateDoc(doc(db, 'admins', docIdOrUid), { status: newStatus });
    }
    if (linkedUid && linkedUid !== canonicalId && !linkedUid.startsWith('slot_') && !linkedUid.startsWith('admin_slot')) {
      try {
        await updateDoc(doc(db, 'admins', linkedUid), { status: newStatus });
      } catch {
        // Ignore if UID mirror doc doesn't exist yet
      }
    }
    await addAuditLog(
      `${newStatus === 'active' ? 'Activated' : 'Deactivated'} Admin Slot ${slot}`,
      'security',
      `Changed status of admin slot ${slot} to ${newStatus}`,
      performedBy
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `admins/slot_${slot}`);
  }
}

export async function removeAdminSlot(
  docIdOrUid: string,
  slot: number,
  performedBy: string,
  linkedUid?: string
): Promise<void> {
  try {
    const canonicalId = `slot_${slot}`;
    try {
      await deleteDoc(doc(db, 'admins', canonicalId));
    } catch {
      // Ignore if not at canonical path
    }
    if (docIdOrUid && docIdOrUid !== canonicalId) {
      try {
        await deleteDoc(doc(db, 'admins', docIdOrUid));
      } catch {
        // Ignore
      }
    }
    if (linkedUid && linkedUid !== canonicalId && linkedUid !== docIdOrUid) {
      try {
        await deleteDoc(doc(db, 'admins', linkedUid));
      } catch {
        // Ignore
      }
    }
    await addAuditLog(
      `Revoked Admin Slot ${slot}`,
      'security',
      `Removed admin rights for Slot ${slot}`,
      performedBy
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/slot_${slot}`);
  }
}

// -------------------------------------------------------------
// STUDENTS MANAGEMENT
// -------------------------------------------------------------
export async function generateAdmissionNumber(): Promise<string> {
  const year = new Date().getFullYear();
  try {
    const snap = await getDocs(collection(db, 'students'));
    const count = snap.size + 1;
    return `SSA-${year}-${String(count).padStart(4, '0')}`;
  } catch {
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    return `SSA-${year}-${randomSuffix}`;
  }
}

export async function addStudent(
  studentData: Omit<Student, 'id' | 'createdAt' | 'updatedAt'>,
  performedBy: string
): Promise<string> {
  const now = new Date().toISOString();
  const admissionNo = studentData.admissionNo || (await generateAdmissionNumber());
  const newStudent: Omit<Student, 'id'> = {
    ...studentData,
    parentEmail: studentData.parentEmail ? studentData.parentEmail.toLowerCase().trim() : '',
    parentPhoneE164: toE164IN(studentData.parentPhone),
    admissionNo,
    totalFeePaid: 0,
    pendingFee: studentData.annualFee,
    academicHistory: studentData.academicHistory || [],
    documents: studentData.documents || [],
    createdAt: now,
    updatedAt: now,
  };

  try {
    const docRef = await addDoc(collection(db, 'students'), newStudent);
    await addAuditLog(
      'New Student Admission',
      'admission',
      `Admitted ${newStudent.fullName} into ${newStudent.currentClass} (Adm No: ${admissionNo})`,
      performedBy
    );
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'students');
    throw error;
  }
}

export async function updateStudent(
  studentId: string,
  updatedData: Partial<Student>,
  performedBy: string
): Promise<void> {
  try {
    const docRef = doc(db, 'students', studentId);
    const dataToUpdate: Partial<Student> = {
      ...updatedData,
      ...(updatedData.parentEmail !== undefined
        ? { parentEmail: updatedData.parentEmail.toLowerCase().trim() }
        : {}),
      ...(updatedData.parentPhone !== undefined
        ? { parentPhoneE164: toE164IN(updatedData.parentPhone) }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    await updateDoc(docRef, dataToUpdate);
    await addAuditLog(
      'Updated Student Profile',
      'admission',
      `Updated details for student ID ${studentId}`,
      performedBy
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${studentId}`);
  }
}

export async function deleteStudent(
  studentId: string,
  studentName: string,
  admissionNo: string,
  performedBy: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'students', studentId));
    await addAuditLog(
      'Deleted Student Record',
      'admission',
      `Deleted student: ${studentName} (${admissionNo})`,
      performedBy
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${studentId}`);
  }
}

// Student Promotion logic: Preserves permanent history
export async function promoteStudent(
  student: Student,
  targetClass: SchoolClass,
  newAnnualFee: number,
  remarks: string,
  performedBy: string
): Promise<void> {
  const currentSession = '2026-2027';
  const historyEntry = {
    sessionYear: currentSession,
    class: student.currentClass,
    section: student.section || 'A',
    promotedDate: new Date().toISOString().split('T')[0],
    annualFee: student.annualFee,
    feePaid: student.totalFeePaid || 0,
    remarks: remarks || `Promoted to ${targetClass}`,
  };

  const updatedHistory = [...(student.academicHistory || []), historyEntry];

  try {
    const docRef = doc(db, 'students', student.id);
    await updateDoc(docRef, {
      currentClass: targetClass,
      annualFee: newAnnualFee,
      academicHistory: updatedHistory,
      updatedAt: new Date().toISOString(),
    });

    await addAuditLog(
      'Student Promotion',
      'promotion',
      `Promoted ${student.fullName} (${student.admissionNo}) from ${student.currentClass} to ${targetClass}`,
      performedBy
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
  }
}

export async function getStudents(): Promise<Student[]> {
  if (!auth.currentUser) return [];
  try {
    const snap = await getDocs(collection(db, 'students'));
    const students = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Student, 'id'>),
    }));

    // Reconcile totalFeePaid and pendingFee with recorded payments
    const payments = getCache<Payment[]>('payments_list') || [];
    const reconciled = students.map((s) => {
      const studentPayments = payments.filter((p) => p.studentId === s.id);
      if (studentPayments.length > 0) {
        const sumPaid = studentPayments.reduce((acc, p) => acc + (p.amount || 0), 0);
        const actualPaid = Math.max(sumPaid, s.totalFeePaid || 0);
        return {
          ...s,
          totalFeePaid: actualPaid,
          pendingFee: Math.max(0, s.annualFee - actualPaid),
        };
      }
      return s;
    });

    saveCache('students_list', reconciled);
    return reconciled;
  } catch (error) {
    const cached = getCache<Student[]>('students_list');
    if (cached) return cached;
    return [];
  }
}

// Scoped query for Parents so Firestore rules evaluate parentEmail == request.auth.token.email without list error
export async function getStudentsByParentEmail(email: string): Promise<Student[]> {
  if (!auth.currentUser || !email.trim()) return [];
  try {
    const cleanEmail = email.toLowerCase().trim();
    const q = query(collection(db, 'students'), where('parentEmail', '==', cleanEmail));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }));
  } catch {
    return [];
  }
}

// Scoped query for Phone Auth Parents matching normalized E.164 phone number
export async function getStudentsByParentPhone(phoneNumber: string): Promise<Student[]> {
  const cleanPhoneE164 = toE164IN(phoneNumber);
  if (!auth.currentUser || !cleanPhoneE164) return [];
  try {
    const q = query(collection(db, 'students'), where('parentPhoneE164', '==', cleanPhoneE164));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }));
  } catch {
    return [];
  }
}

export async function getStudentById(id: string): Promise<Student | null> {
  if (!auth.currentUser) return null;
  try {
    const snap = await getDoc(doc(db, 'students', id));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<Student, 'id'>) };
    }
    return null;
  } catch (error) {
    const cached = getCache<Student[]>('students_list');
    return cached?.find((s) => s.id === id) || null;
  }
}

// -------------------------------------------------------------
// FEE PAYMENTS & RECEIPTS (IMMUTABLE LEDGER)
// -------------------------------------------------------------
export async function generateReceiptNumber(): Promise<string> {
  const year = new Date().getFullYear();
  try {
    const snap = await getDocs(collection(db, 'payments'));
    const count = snap.size + 1;
    return `SSA-REC-${year}-${String(count).padStart(5, '0')}`;
  } catch {
    const random = Math.floor(10000 + Math.random() * 90000);
    return `SSA-REC-${year}-${random}`;
  }
}

export async function recordPayment(
  paymentData: Omit<Payment, 'id' | 'receiptNo' | 'createdAt'>,
  performedBy: string
): Promise<Payment> {
  const receiptNo = await generateReceiptNumber();
  const now = new Date().toISOString();

  const newPayment: Omit<Payment, 'id'> = {
    ...paymentData,
    receiptNo,
    createdAt: now,
  };

  try {
    // 1. Create immutable payment document in Firestore
    const docRef = await addDoc(collection(db, 'payments'), newPayment);
    const createdPayment: Payment = { id: docRef.id, ...newPayment };

    // 2. Update Student cached totals
    try {
      const studentDocRef = doc(db, 'students', paymentData.studentId);
      const studentSnap = await getDoc(studentDocRef);
      if (studentSnap.exists()) {
        const studentData = studentSnap.data() as Student;
        const newPaid = (studentData.totalFeePaid || 0) + paymentData.amount;
        const newPending = Math.max(0, studentData.annualFee - newPaid);
        await updateDoc(studentDocRef, {
          totalFeePaid: newPaid,
          pendingFee: newPending,
          updatedAt: now,
        });
      }
    } catch (e) {
      console.warn('Could not update student balance cache:', e);
    }

    // 3. Cache locally so offline / immediate updates work without lag
    const existingCache = getCache<Payment[]>('payments_list') || [];
    saveCache('payments_list', [createdPayment, ...existingCache]);

    // 4. Log financial event in audit trail
    await addAuditLog(
      'Fee Collection',
      'payment',
      `Collected ₹${paymentData.amount} for ${paymentData.studentName} (${paymentData.admissionNo}) - Receipt: ${receiptNo} (${paymentData.paymentMethod})`,
      performedBy
    );

    return createdPayment;
  } catch (error) {
    // If network fails, still save to local ledger so payment record is preserved
    console.error('Failed to write payment to Firestore:', error);
    const fallbackPayment: Payment = {
      id: 'local_pay_' + Date.now(),
      ...newPayment,
    };
    const existingCache = getCache<Payment[]>('payments_list') || [];
    saveCache('payments_list', [fallbackPayment, ...existingCache]);
    return fallbackPayment;
  }
}

export async function getPayments(studentId?: string): Promise<Payment[]> {
  if (!auth.currentUser) {
    return [];
  }
  const cached = getCache<Payment[]>('payments_list') || [];

  try {
    let q;
    if (studentId) {
      q = query(collection(db, 'payments'), where('studentId', '==', studentId));
    } else {
      q = query(collection(db, 'payments'), limit(200));
    }
    const snap = await getDocs(q);
    const payments = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Payment, 'id'>),
    }));

    // Client-side sort to avoid missing Firestore index errors
    payments.sort((a, b) => {
      const timeA = new Date(a.paidDate || a.createdAt).getTime();
      const timeB = new Date(b.paidDate || b.createdAt).getTime();
      return timeB - timeA;
    });

    if (!studentId && payments.length > 0) {
      saveCache('payments_list', payments);
    }

    return payments;
  } catch (error) {
    console.warn('Could not fetch payments from Firestore, falling back to local cache:', error);
    if (studentId) {
      return cached.filter((p) => p.studentId === studentId);
    }
    return cached;
  }
}

// -------------------------------------------------------------
// ATTENDANCE MANAGEMENT & BULK OPERATIONS
// -------------------------------------------------------------
export async function saveAttendance(
  className: SchoolClass,
  section: string,
  date: string,
  records: Record<string, 'P' | 'A' | 'L'>,
  markedBy: string
): Promise<void> {
  const docId = `${className.replace(/\s+/g, '_')}_${section}_${date}`;
  const attendanceDoc: Omit<AttendanceRecord, 'id'> = {
    class: className,
    section,
    date,
    records,
    markedBy,
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'attendance', docId), attendanceDoc);
    saveCache(`attendance_${docId}`, attendanceDoc);
    await addAuditLog(
      'Marked Attendance',
      'attendance',
      `Recorded attendance for ${className} Sec ${section} on ${date}`,
      markedBy
    );
  } catch (error) {
    saveCache(`attendance_${docId}`, attendanceDoc);
    console.warn('Attendance written to local cache (offline mode):', error);
  }
}

export async function saveBulkAttendance(
  className: SchoolClass,
  section: string,
  date: string,
  records: Record<string, 'P' | 'A' | 'L'>,
  markedBy: string,
  bulkMode: string,
  reason?: string
): Promise<void> {
  const docId = `${className.replace(/\s+/g, '_')}_${section}_${date}`;
  const attendanceDoc = {
    class: className,
    section,
    date,
    records,
    markedBy,
    bulkMode: bulkMode || 'Whole Class Update',
    notes: reason || '',
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'attendance', docId), attendanceDoc);
    saveCache(`attendance_${docId}`, attendanceDoc);

    const totalStudents = Object.keys(records).length;
    const presentCount = Object.values(records).filter((s) => s === 'P').length;
    const absentCount = Object.values(records).filter((s) => s === 'A').length;
    const leaveCount = Object.values(records).filter((s) => s === 'L').length;

    await addAuditLog(
      'Bulk Class Attendance Update',
      'attendance',
      `Bulk marked ${totalStudents} students for ${className} (Sec ${section}) on ${date}: ${presentCount} Present, ${absentCount} Absent, ${leaveCount} Leave. Reason: ${reason || 'Regular Session'}`,
      markedBy
    );
  } catch (error) {
    saveCache(`attendance_${docId}`, attendanceDoc);
    console.warn('Bulk attendance saved to local cache:', error);
  }
}

export async function saveBulkAttendanceDateRange(
  className: SchoolClass,
  section: string,
  dates: string[],
  records: Record<string, 'P' | 'A' | 'L'>,
  markedBy: string,
  reason: string
): Promise<void> {
  for (const dt of dates) {
    await saveBulkAttendance(className, section, dt, records, markedBy, 'Multi-Day Range', reason);
  }
}

export async function getAttendanceByDateAndClass(
  className: SchoolClass,
  date: string,
  section = 'A'
): Promise<AttendanceRecord | null> {
  const docId = `${className.replace(/\s+/g, '_')}_${section}_${date}`;
  try {
    const snap = await getDoc(doc(db, 'attendance', docId));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<AttendanceRecord, 'id'>) };
    }
    return null;
  } catch (error) {
    return null;
  }
}

export async function getStudentAttendanceSummary(studentId: string): Promise<{
  totalDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  percentage: number;
}> {
  try {
    const snap = await getDocs(collection(db, 'attendance'));
    let total = 0;
    let present = 0;
    let absent = 0;
    let leave = 0;

    snap.docs.forEach((doc) => {
      const data = doc.data() as AttendanceRecord;
      if (data.records && data.records[studentId]) {
        total++;
        const status = data.records[studentId];
        if (status === 'P') present++;
        else if (status === 'A') absent++;
        else if (status === 'L') leave++;
      }
    });

    const percentage = total > 0 ? Math.round((present / total) * 100) : 100;
    return { totalDays: total, presentDays: present, absentDays: absent, leaveDays: leave, percentage };
  } catch {
    return { totalDays: 0, presentDays: 0, absentDays: 0, leaveDays: 0, percentage: 100 };
  }
}

// -------------------------------------------------------------
// EXAMINATIONS & REPORT CARDS
// -------------------------------------------------------------
export async function createExamination(
  examData: Omit<Examination, 'id' | 'createdAt'>,
  performedBy: string
): Promise<string> {
  const newExam: Omit<Examination, 'id'> = {
    ...examData,
    createdAt: new Date().toISOString(),
  };

  try {
    const docRef = await addDoc(collection(db, 'examinations'), newExam);
    await addAuditLog(
      'Created Examination',
      'exam',
      `Created ${newExam.examTitle} for session ${newExam.academicSession}`,
      performedBy
    );
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'examinations');
    throw error;
  }
}

export async function getExaminations(): Promise<Examination[]> {
  const cached = getCache<Examination[]>('examinations_list') || [];
  try {
    const snap = await getDocs(collection(db, 'examinations'));
    const exams = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Examination, 'id'>) }));
    if (exams.length > 0) saveCache('examinations_list', exams);
    return exams.length > 0 ? exams : cached;
  } catch (error) {
    console.warn('Could not fetch examinations from Firestore, using cache:', error);
    return cached;
  }
}

export async function saveExamResult(
  resultData: Omit<ExamResult, 'id' | 'updatedAt'>,
  performedBy: string
): Promise<string> {
  const docId = `${resultData.examId}_${resultData.studentId}`;
  const now = new Date().toISOString();
  const resultDoc: Omit<ExamResult, 'id'> = {
    ...resultData,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'results', docId), resultDoc);
    await addAuditLog(
      'Updated Exam Marks',
      'exam',
      `Entered marks for ${resultData.studentName} in ${resultData.examTitle}`,
      performedBy
    );
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `results/${docId}`);
    throw error;
  }
}

export async function getExamResults(examId?: string, studentId?: string): Promise<ExamResult[]> {
  if (!auth.currentUser) return [];
  const cached = getCache<ExamResult[]>('results_list') || [];
  try {
    let q;
    if (examId && studentId) {
      q = query(collection(db, 'results'), where('examId', '==', examId), where('studentId', '==', studentId));
    } else if (examId) {
      q = query(collection(db, 'results'), where('examId', '==', examId));
    } else if (studentId) {
      q = query(collection(db, 'results'), where('studentId', '==', studentId));
    } else {
      q = query(collection(db, 'results'));
    }

    const snap = await getDocs(q);
    const results = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExamResult, 'id'>) }));
    if (!examId && !studentId && results.length > 0) {
      saveCache('results_list', results);
    }
    return results;
  } catch (error) {
    console.warn('Could not fetch exam results from Firestore, using cache:', error);
    if (studentId) {
      return cached.filter((r) => r.studentId === studentId);
    }
    return cached;
  }
}

// -------------------------------------------------------------
// TEACHERS & STAFF MANAGEMENT
// -------------------------------------------------------------
export async function addTeacher(
  teacherData: Omit<Teacher, 'id'>,
  performedBy: string
): Promise<string> {
  const normalizedTeacher: Omit<Teacher, 'id'> = {
    ...teacherData,
    email: teacherData.email ? teacherData.email.toLowerCase().trim() : '',
    phoneE164: toE164IN(teacherData.phone),
  };
  try {
    const docRef = await addDoc(collection(db, 'teachers'), normalizedTeacher);
    await addAuditLog(
      'Added Teacher Profile',
      'system',
      `Added faculty member: ${normalizedTeacher.fullName} (${normalizedTeacher.designation})`,
      performedBy
    );
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'teachers');
    throw error;
  }
}

export async function updateTeacher(
  teacherId: string,
  teacherData: Partial<Teacher>,
  performedBy: string
): Promise<void> {
  const normalizedUpdate: Partial<Teacher> = {
    ...teacherData,
    ...(teacherData.email !== undefined ? { email: teacherData.email.toLowerCase().trim() } : {}),
    ...(teacherData.phone !== undefined ? { phoneE164: toE164IN(teacherData.phone) } : {}),
  };
  try {
    await updateDoc(doc(db, 'teachers', teacherId), normalizedUpdate);
    await addAuditLog(
      'Updated Teacher Profile',
      'system',
      `Updated profile for teacher ID: ${teacherId}`,
      performedBy
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teachers/${teacherId}`);
  }
}

export async function getTeachers(): Promise<Teacher[]> {
  if (!auth.currentUser) return [];
  const cached = getCache<Teacher[]>('teachers_list') || [];
  try {
    const snap = await getDocs(collection(db, 'teachers'));
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Teacher, 'id'>) }));
    saveCache('teachers_list', list);
    return list;
  } catch (error) {
    console.warn('Could not fetch teachers from Firestore, using cache:', error);
    return cached;
  }
}

export async function getTeacherByEmail(email: string): Promise<Teacher | null> {
  if (!auth.currentUser || !email.trim()) return null;
  try {
    const cleanEmail = email.toLowerCase().trim();
    const q = query(collection(db, 'teachers'), where('email', '==', cleanEmail));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      return { id: d.id, ...(d.data() as Omit<Teacher, 'id'>) };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getTeacherByPhone(phoneNumber: string): Promise<Teacher | null> {
  const cleanPhoneE164 = toE164IN(phoneNumber);
  if (!auth.currentUser || !cleanPhoneE164) return null;
  try {
    const q = query(collection(db, 'teachers'), where('phoneE164', '==', cleanPhoneE164));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      return { id: d.id, ...(d.data() as Omit<Teacher, 'id'>) };
    }
    return null;
  } catch {
    return null;
  }
}

// -------------------------------------------------------------
// NOTICES & ANNOUNCEMENTS
// -------------------------------------------------------------
export async function publishNotice(
  noticeData: Omit<Notice, 'id'>,
  performedBy: string
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, 'notices'), noticeData);
    await addAuditLog(
      'Published Notice',
      'system',
      `Published circular: "${noticeData.title}" for ${noticeData.targetAudience}`,
      performedBy
    );
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notices');
    throw error;
  }
}

export async function getNotices(): Promise<Notice[]> {
  try {
    const q = query(collection(db, 'notices'), orderBy('publishedDate', 'desc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Notice, 'id'>) }));
  } catch (error) {
    // Return sample notices for landing page fallback if empty
    return [
      {
        id: 'notice_1',
        title: 'New Session 2026-2027 Admissions Open',
        content: 'Stepping Stone Academy invites applications for admissions from Play Group to Class 8. Visit the school office at Hemra Chauk, Begusarai or register online through the portal.',
        targetAudience: 'all',
        priority: 'urgent',
        publishedDate: new Date().toISOString().split('T')[0],
        author: 'Aryan Raj (Sonu) - Founder',
      },
      {
        id: 'notice_2',
        title: 'Upcoming Periodic Test & Examination Schedule',
        content: 'The first term assessments will commence next month. Students and parents are advised to check the subject syllabus and timetable.',
        targetAudience: 'all',
        priority: 'normal',
        publishedDate: new Date().toISOString().split('T')[0],
        author: 'Examination Controller',
      },
    ];
  }
}

export async function deleteNotice(noticeId: string, performedBy: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notices', noticeId));
    await addAuditLog('Deleted Notice', 'system', `Deleted notice ID: ${noticeId}`, performedBy);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notices/${noticeId}`);
  }
}

// -------------------------------------------------------------
// BACKUP & RESTORE UTILITY (CLOUD SNAPSHOTS + JSON RECOVERY)
// -------------------------------------------------------------
export async function exportAllDataAsJSON(): Promise<string> {
  const [students, payments, teachers, exams, results, notices, config, admins] = await Promise.all([
    getStudents(),
    getPayments(),
    getTeachers(),
    getExaminations(),
    getExamResults(),
    getNotices(),
    getSystemConfig(),
    getAdminRecords(),
  ]);

  const backupPayload = {
    school: 'STEPPING STONE ACADEMY',
    location: 'Hemra Chauk, Begusarai, Bihar',
    founder: 'Aryan Raj (Sonu)',
    backupTimestamp: new Date().toISOString(),
    version: '2.0',
    data: {
      systemConfig: config,
      admins,
      students,
      payments,
      teachers,
      examinations: exams,
      results,
      notices,
    },
  };

  return JSON.stringify(backupPayload, null, 2);
}

export async function createCloudBackupSnapshot(
  performedBy: string,
  type: 'auto' | 'manual' = 'manual'
): Promise<CloudBackupRecord> {
  const [students, payments, teachers, exams, results, notices, config, admins] = await Promise.all([
    getStudents(),
    getPayments(),
    getTeachers(),
    getExaminations(),
    getExamResults(),
    getNotices(),
    getSystemConfig(),
    getAdminRecords(),
  ]);

  // Build snapshot payload; keep under Firestore 1MB limit by compacting large attachments if needed
  const compactStudents = students.map((s) => ({
    ...s,
    documents: (s.documents || []).map((docItem) => ({
      ...docItem,
      dataUrl: docItem.dataUrl && docItem.dataUrl.length > 40000 ? '[COMPACTED_IN_CLOUD_SNAPSHOT]' : docItem.dataUrl,
    })),
  }));

  const payload = {
    school: 'STEPPING STONE ACADEMY',
    location: 'Hemra Chauk, Begusarai, Bihar',
    founder: 'Aryan Raj (Sonu)',
    backupTimestamp: new Date().toISOString(),
    version: '2.0',
    data: {
      systemConfig: config,
      admins,
      students: compactStudents,
      payments,
      teachers,
      examinations: exams,
      results,
      notices,
    },
  };

  let payloadJson = JSON.stringify(payload);
  if (payloadJson.length > 850000) {
    // Strip photo base64 strings if dataset grows huge so snapshot metadata remains safely under 1MB
    const strippedStudents = compactStudents.map((s) => ({ ...s, photoUrl: '' }));
    payloadJson = JSON.stringify({ ...payload, data: { ...payload.data, students: strippedStudents } });
  }

  const now = new Date().toISOString();
  const backupDoc: Omit<CloudBackupRecord, 'id'> = {
    createdAt: now,
    createdBy: performedBy || 'System Admin',
    type,
    summary: {
      studentsCount: students.length,
      paymentsCount: payments.length,
      teachersCount: teachers.length,
      examsCount: exams.length,
      resultsCount: results.length,
      noticesCount: notices.length,
    },
    payloadJson,
  };

  const backupId = `backup_${Date.now()}`;
  try {
    await setDoc(doc(db, 'backups', backupId), backupDoc);
    localStorage.setItem('ssa_last_backup_ts', now);
    localStorage.setItem('ssa_last_auto_backup_date', now.split('T')[0]);
    await addAuditLog(
      type === 'auto' ? 'Automatic Daily Cloud Backup' : 'Manual Cloud Backup Snapshot',
      'system',
      `Saved snapshot (${students.length} students, ${payments.length} receipts)`,
      performedBy
    );
    return { id: backupId, ...backupDoc };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `backups/${backupId}`);
    throw error;
  }
}

export async function getCloudBackups(): Promise<CloudBackupRecord[]> {
  if (!auth.currentUser) return [];
  const cached = getCache<CloudBackupRecord[]>('cloud_backups') || [];
  try {
    const q = query(collection(db, 'backups'), orderBy('createdAt', 'desc'), limit(15));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CloudBackupRecord, 'id'>) }));
    saveCache('cloud_backups', list);
    return list;
  } catch {
    return cached;
  }
}

export async function ensureDailyAutoBackup(performedBy: string): Promise<CloudBackupRecord | null> {
  if (!auth.currentUser) return null;
  const today = new Date().toISOString().split('T')[0];
  const lastDate = localStorage.getItem('ssa_last_auto_backup_date');
  if (lastDate === today) return null;
  try {
    return await createCloudBackupSnapshot(performedBy, 'auto');
  } catch {
    return null;
  }
}

export async function restoreFromBackupJSON(
  jsonString: string,
  performedBy: string
): Promise<{
  studentsRestored: number;
  teachersRestored: number;
  examsRestored: number;
  resultsRestored: number;
  noticesRestored: number;
}> {
  const parsed = JSON.parse(jsonString);
  if (!parsed || parsed.school !== 'STEPPING STONE ACADEMY' || !parsed.data) {
    throw new Error('Invalid backup file format. Please select a valid STEPPING STONE ACADEMY JSON backup.');
  }

  const data = parsed.data;
  let studentsRestored = 0;
  let teachersRestored = 0;
  let examsRestored = 0;
  let resultsRestored = 0;
  let noticesRestored = 0;

  if (Array.isArray(data.students)) {
    for (const s of data.students) {
      if (s && s.id) {
        await setDoc(doc(db, 'students', s.id), s, { merge: true });
        studentsRestored++;
      }
    }
  }

  if (Array.isArray(data.teachers)) {
    for (const t of data.teachers) {
      if (t && t.id) {
        await setDoc(doc(db, 'teachers', t.id), t, { merge: true });
        teachersRestored++;
      }
    }
  }

  if (Array.isArray(data.examinations)) {
    for (const ex of data.examinations) {
      if (ex && ex.id) {
        await setDoc(doc(db, 'examinations', ex.id), ex, { merge: true });
        examsRestored++;
      }
    }
  }

  if (Array.isArray(data.results)) {
    for (const res of data.results) {
      if (res && res.id) {
        await setDoc(doc(db, 'results', res.id), res, { merge: true });
        resultsRestored++;
      }
    }
  }

  if (Array.isArray(data.notices)) {
    for (const n of data.notices) {
      if (n && n.id) {
        await setDoc(doc(db, 'notices', n.id), n, { merge: true });
        noticesRestored++;
      }
    }
  }

  if (data.systemConfig && data.systemConfig.schoolName) {
    await setDoc(doc(db, 'system_config', 'school_info'), data.systemConfig, { merge: true });
  }

  await addAuditLog(
    'Database Restore Executed',
    'system',
    `Restored ${studentsRestored} students, ${teachersRestored} teachers, ${examsRestored} exams, ${resultsRestored} results, ${noticesRestored} notices from backup`,
    performedBy
  );

  return {
    studentsRestored,
    teachersRestored,
    examsRestored,
    resultsRestored,
    noticesRestored,
  };
}
