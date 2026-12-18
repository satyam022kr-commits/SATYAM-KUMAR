import * as XLSX from 'xlsx';
import { Student, Payment } from '../types';

export function exportStudentsToExcel(students: Student[], filename = 'Stepping_Stone_Academy_Students.xlsx') {
  const data = students.map((s, idx) => ({
    'S.No': idx + 1,
    'Admission No': s.admissionNo,
    'Student Name': s.fullName,
    'Class': s.currentClass,
    'Section': s.section || 'A',
    'Roll No': s.rollNo || '',
    'Gender': s.gender,
    'DOB': s.dob,
    'Father Name': s.fatherName,
    'Mother Name': s.motherName,
    'Parent Mobile': s.parentPhone,
    'Alternate Mobile': s.alternatePhone || '',
    'Address': s.address,
    'Admission Date': s.admissionDate,
    'Annual Fee (INR)': s.annualFee,
    'Fee Paid (INR)': s.totalFeePaid || 0,
    'Pending Fee (INR)': s.pendingFee ?? (s.annualFee - (s.totalFeePaid || 0)),
    'Status': s.status,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');
  XLSX.writeFile(workbook, filename);
}

export function exportFeeCollectionsToExcel(payments: Payment[], filename = 'Stepping_Stone_Fee_Collections.xlsx') {
  const data = payments.map((p, idx) => ({
    'S.No': idx + 1,
    'Receipt No': p.receiptNo,
    'Date': p.paidDate,
    'Student Name': p.studentName,
    'Admission No': p.admissionNo,
    'Class': p.class,
    'Amount (INR)': p.amount,
    'Fee Type': p.feeType,
    'Payment Method': p.paymentMethod,
    'Reference / Txn ID': p.referenceNo || 'N/A',
    'Collected By': p.collectedBy || 'Office',
    'Remarks': p.remarks || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Collections');
  XLSX.writeFile(workbook, filename);
}

export function exportPendingFeesToExcel(students: Student[], filename = 'Stepping_Stone_Pending_Fees.xlsx') {
  const pendingStudents = students.filter(
    (s) => (s.pendingFee ?? (s.annualFee - (s.totalFeePaid || 0))) > 0
  );

  const data = pendingStudents.map((s, idx) => {
    const pending = s.pendingFee ?? (s.annualFee - (s.totalFeePaid || 0));
    return {
      'S.No': idx + 1,
      'Admission No': s.admissionNo,
      'Student Name': s.fullName,
      'Class': s.currentClass,
      'Parent Mobile': s.parentPhone,
      'Father Name': s.fatherName,
      'Annual Fee (INR)': s.annualFee,
      'Paid Fee (INR)': s.totalFeePaid || 0,
      'Pending Dues (INR)': pending,
      'Address': s.address,
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Pending_Dues');
  XLSX.writeFile(workbook, filename);
}
