export type SchoolClass =
  | 'Play Group'
  | 'Nursery'
  | 'LKG'
  | 'UKG'
  | 'Class 1'
  | 'Class 2'
  | 'Class 3'
  | 'Class 4'
  | 'Class 5'
  | 'Class 6'
  | 'Class 7'
  | 'Class 8';

export const SCHOOL_CLASSES: SchoolClass[] = [
  'Play Group',
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
];

export type UserRole = 'admin' | 'teacher' | 'parent' | 'guest';

export interface AdminRecord {
  id: string; // document id (UID)
  uid: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'admin';
  slot: 1 | 2 | 3;
  designation: string;
  phone?: string;
  phoneE164?: string;
  status?: 'active' | 'inactive';
  addedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  phone?: string;
  phoneE164?: string;
  linkedStudentIds?: string[];
  assignedClasses?: SchoolClass[];
  assignedSubjects?: string[];
  createdAt: string;
}

export interface AcademicHistoryEntry {
  sessionYear: string;
  class: SchoolClass;
  section: string;
  promotedDate: string;
  finalPercentage?: number;
  finalGrade?: string;
  annualFee: number;
  feePaid: number;
  remarks?: string;
}

export interface StudentDocument {
  id: string;
  title: string;
  type: string;
  dataUrl?: string;
  url?: string;
  storagePath?: string;
  uploadDate: string;
}

export interface Student {
  id: string;
  admissionNo: string;
  fullName: string;
  photoUrl?: string;
  photoStoragePath?: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  fatherName: string;
  motherName: string;
  parentPhone: string;
  parentPhoneE164?: string;
  parentEmail?: string;
  alternatePhone?: string;
  address: string;
  admissionDate: string;
  currentClass: SchoolClass;
  section: string;
  rollNo?: string;
  previousSchool?: string;
  annualFee: number;
  status: 'active' | 'passed_out' | 'transferred' | 'suspended';
  documents: StudentDocument[];
  academicHistory: AcademicHistoryEntry[];
  totalFeePaid?: number;
  pendingFee?: number;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque';

export interface Payment {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  class: SchoolClass;
  parentEmail?: string;
  parentPhoneE164?: string;
  amount: number;
  feeType: 'Admission Fee' | 'Monthly Tuition' | 'Quarterly Fee' | 'Annual Fee' | 'Examination Fee' | 'Transport' | 'Other';
  paymentMethod: PaymentMethod;
  referenceNo?: string; // UPI txn ID, Cheque No, Bank Ref
  paidDate: string;
  collectedBy: string;
  remarks?: string;
  createdAt: string;
}

export type AttendanceStatus = 'P' | 'A' | 'L'; // Present, Absent, Leave

export interface AttendanceRecord {
  id: string;
  class: SchoolClass;
  section: string;
  date: string; // YYYY-MM-DD
  records: Record<string, AttendanceStatus>; // studentId -> 'P' | 'A' | 'L'
  markedBy: string;
  updatedAt: string;
}

export interface ExamSubject {
  name: string;
  maxMarks: number;
  passMarks: number;
}

export interface Examination {
  id: string;
  examTitle: string;
  academicSession: string;
  classes: SchoolClass[];
  subjects: ExamSubject[];
  startDate: string;
  endDate: string;
  status: 'upcoming' | 'ongoing' | 'completed' | 'published';
  createdAt: string;
}

export interface SubjectMarkEntry {
  subjectName: string;
  maxMarks: number;
  marksObtained: number;
  grade?: string;
}

export interface ExamResult {
  id: string;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  class: SchoolClass;
  parentEmail?: string;
  parentPhoneE164?: string;
  marks: Record<string, number>; // subjectName -> marksObtained
  totalObtained: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  remarks?: string;
  updatedAt: string;
}

export interface Teacher {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  phoneE164?: string;
  qualification: string;
  designation: string;
  joiningDate: string;
  assignedClasses: SchoolClass[];
  assignedSubjects: string[];
  status: 'active' | 'inactive';
}

export interface Notice {
  id: string;
  title: string;
  content: string;
  targetAudience: 'all' | 'parents' | 'teachers' | 'students';
  priority: 'normal' | 'urgent' | 'event';
  publishedDate: string;
  author: string;
}

export interface AuditLog {
  id: string;
  action: string;
  category: 'admission' | 'payment' | 'promotion' | 'attendance' | 'exam' | 'security' | 'system';
  performedBy: string;
  details: string;
  timestamp: string;
}

export interface SchoolFeeStructure {
  [className: string]: {
    admissionFee: number;
    monthlyTuition: number;
    annualCharges: number;
    examFee: number;
  };
}

export interface SystemConfig {
  id: string;
  schoolName: string;
  location: string;
  founder: string;
  currentSession: string;
  feeStructure: SchoolFeeStructure;
  allowedAdminEmails: string[];
  apkDownloadUrl?: string;
}

export interface CloudBackupRecord {
  id: string;
  createdAt: string;
  createdBy: string;
  type: 'auto' | 'manual';
  summary: {
    studentsCount: number;
    paymentsCount: number;
    teachersCount: number;
    examsCount: number;
    resultsCount: number;
    noticesCount: number;
  };
  payloadJson: string;
}
