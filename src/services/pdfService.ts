import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Payment, Student, ExamResult, Examination } from '../types';

// Convert number to Indian currency words
function numberToWords(num: number): string {
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  if (num === 0) return 'Zero Rupees Only';

  const formatTwoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    const t = Math.floor(n / 10);
    const o = n % 10;
    return tens[t] + (o > 0 ? ' ' + ones[o] : '');
  };

  const crore = Math.floor(num / 10000000);
  let rem = num % 10000000;
  const lakh = Math.floor(rem / 100000);
  rem = rem % 100000;
  const thousand = Math.floor(rem / 1000);
  rem = rem % 1000;
  const hundred = Math.floor(rem / 100);
  const rest = rem % 100;

  const parts: string[] = [];
  if (crore > 0) parts.push(formatTwoDigits(crore) + ' Crore');
  if (lakh > 0) parts.push(formatTwoDigits(lakh) + ' Lakh');
  if (thousand > 0) parts.push(formatTwoDigits(thousand) + ' Thousand');
  if (hundred > 0) parts.push(ones[hundred] + ' Hundred');
  if (rest > 0) parts.push(formatTwoDigits(rest));

  return parts.join(' ') + ' Rupees Only';
}

/**
 * Generates an official, high-resolution Fee Payment Receipt PDF
 */
export function generateFeeReceiptPDF(payment: Payment, student?: Student | null) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Top header background
  doc.setFillColor(15, 43, 92); // Deep Academy Navy
  doc.rect(0, 0, 210, 38, 'F');

  // School Name
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('STEPPING STONE ACADEMY', 105, 14, { align: 'center' });

  // School Subheader & Address
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Hemra Chauk, Begusarai, Bihar - 851101', 105, 21, { align: 'center' });
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.text('Founder / School Manager: Aryan Raj (Sonu) | Classes: Play Group to Class 8', 105, 27, {
    align: 'center',
  });
  doc.text('Contact: +91 94718 52000 | Email: steppingstone.begusarai@gmail.com', 105, 33, {
    align: 'center',
  });

  // Receipt Badge
  doc.setFillColor(243, 244, 246);
  doc.setDrawColor(209, 213, 219);
  doc.roundedRect(14, 44, 182, 12, 2, 2, 'FD');

  doc.setTextColor(15, 43, 92);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('OFFICIAL FEE PAYMENT RECEIPT', 20, 52);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(55, 65, 81);
  doc.text(`Receipt No: ${payment.receiptNo}`, 120, 52);
  doc.text(`Date: ${payment.paidDate}`, 175, 52);

  // Student Details Box
  doc.setDrawColor(229, 231, 235);
  doc.setFillColor(249, 250, 251);
  doc.roundedRect(14, 60, 182, 42, 2, 2, 'FD');

  doc.setFontSize(10);
  doc.setTextColor(75, 85, 99);

  // Left column
  doc.text('Student Full Name:', 20, 68);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(payment.studentName, 60, 68);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Admission Number:', 20, 76);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(payment.admissionNo, 60, 76);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Class & Section:', 20, 84);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(`${payment.class} - ${student?.section || 'A'}`, 60, 84);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Father\'s Name:', 20, 92);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(student?.fatherName || 'Parent / Guardian', 60, 92);

  // Right column
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Payment Method:', 115, 68);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(payment.paymentMethod, 155, 68);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Reference / Txn ID:', 115, 76);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(payment.referenceNo || 'N/A (Cash)', 155, 76);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Parent Mobile:', 115, 84);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(student?.parentPhone || 'Registered Mobile', 155, 84);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Collected By:', 115, 92);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(payment.collectedBy || 'Accounts Office', 155, 92);

  // Table of Fees
  const annualTotal = student?.annualFee || payment.amount;
  const alreadyPaid = (student?.totalFeePaid || payment.amount);
  const remainingDue = Math.max(0, annualTotal - alreadyPaid);

  autoTable(doc, {
    startY: 108,
    head: [['S.No', 'Particulars / Fee Description', 'Fee Category', 'Amount Paid (INR)']],
    body: [
      ['1', `${payment.feeType} Payment for ${payment.class}`, 'Tuition / Academy Fee', `₹ ${payment.amount.toLocaleString('en-IN')}`],
      ['', 'Total Current Transaction', '', `₹ ${payment.amount.toLocaleString('en-IN')}`],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [15, 43, 92],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'left',
    },
    columnStyles: {
      0: { cellWidth: 15, halign: 'center' },
      1: { cellWidth: 95 },
      2: { cellWidth: 40 },
      3: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
    },
    styles: {
      fontSize: 10,
      cellPadding: 4,
    },
  });

  // Calculate position after table
  const finalY = (doc as any).lastAutoTable.finalY || 135;

  // Amount in Words Box
  doc.setFillColor(243, 244, 246);
  doc.rect(14, finalY + 6, 182, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 43, 92);
  doc.text('Amount in Words:', 18, finalY + 12);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(31, 41, 55);
  doc.text(numberToWords(payment.amount), 52, finalY + 12);

  // Account Ledger Summary Box
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(14, finalY + 20, 182, 22, 2, 2, 'D');

  doc.setFontSize(9);
  doc.setTextColor(107, 114, 128);
  doc.text('Annual Fee Structure:', 20, finalY + 28);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(`₹ ${annualTotal.toLocaleString('en-IN')}`, 20, finalY + 36);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(107, 114, 128);
  doc.text('Total Paid till Date:', 85, finalY + 28);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 101, 52); // green
  doc.text(`₹ ${alreadyPaid.toLocaleString('en-IN')}`, 85, finalY + 36);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(107, 114, 128);
  doc.text('Current Remaining Due:', 145, finalY + 28);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(185, 28, 28); // red
  doc.text(`₹ ${remainingDue.toLocaleString('en-IN')}`, 145, finalY + 36);

  // Terms and Note
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text('Note: This is a computer generated official receipt. Fee once deposited is non-refundable.', 14, finalY + 50);
  doc.text('Please preserve this receipt for examination admit card issuance and academic session records.', 14, finalY + 54);

  // Signatures
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);

  doc.line(20, finalY + 80, 70, finalY + 80);
  doc.text('Cashier / Accountant', 25, finalY + 85);

  doc.line(140, finalY + 80, 190, finalY + 80);
  doc.setFont('helvetica', 'bold');
  doc.text('Aryan Raj (Sonu)', 148, finalY + 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Founder & School Manager', 144, finalY + 90);

  // Save / Download
  doc.save(`SSA_FeeReceipt_${payment.receiptNo}.pdf`);
}

/**
 * Generates an official CBSE-Pattern Student Report Card PDF
 */
export function generateReportCardPDF(
  exam: Examination,
  result: ExamResult,
  student: Student
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Header banner
  doc.setFillColor(15, 43, 92);
  doc.rect(0, 0, 210, 40, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('STEPPING STONE ACADEMY', 105, 15, { align: 'center' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Hemra Chauk, Begusarai, Bihar - 851101', 105, 22, { align: 'center' });
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.text('Founder / School Manager: Aryan Raj (Sonu) | Classes: Play Group to Class 8', 105, 28, {
    align: 'center',
  });
  doc.text(`ACADEMIC SESSION: ${exam.academicSession} | REPORT CARD`, 105, 34, { align: 'center' });

  // Examination title banner
  doc.setFillColor(238, 242, 255);
  doc.rect(14, 46, 182, 10, 'F');
  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(exam.examTitle.toUpperCase(), 105, 53, { align: 'center' });

  // Student Profile Grid
  doc.setDrawColor(209, 213, 219);
  doc.setFillColor(249, 250, 251);
  doc.roundedRect(14, 60, 182, 38, 2, 2, 'FD');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);

  doc.text('Student Name:', 20, 68);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(student.fullName, 55, 68);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Admission No:', 20, 76);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(student.admissionNo, 55, 76);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Class & Sec:', 20, 84);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(`${student.currentClass} - ${student.section || 'A'}`, 55, 84);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Roll Number:', 20, 92);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(student.rollNo || '01', 55, 92);

  // Right side
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Father\'s Name:', 115, 68);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(student.fatherName, 150, 68);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Mother\'s Name:', 115, 76);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(student.motherName, 150, 76);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Date of Birth:', 115, 84);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(student.dob || 'N/A', 150, 84);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Contact No:', 115, 92);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(student.parentPhone, 150, 92);

  const tableData = exam.subjects.map((sub, idx) => {
    const obtained = (result.marks && result.marks[sub.name] !== undefined) ? result.marks[sub.name] : 0;
    const pct = sub.maxMarks > 0 ? (obtained / sub.maxMarks) * 100 : 0;
    let grade = 'E';
    if (pct >= 90) grade = 'A1';
    else if (pct >= 80) grade = 'A2';
    else if (pct >= 70) grade = 'B1';
    else if (pct >= 60) grade = 'B2';
    else if (pct >= 50) grade = 'C';
    else if (pct >= 33) grade = 'D';

    return [
      String(idx + 1),
      sub.name,
      String(sub.maxMarks),
      String(sub.passMarks || 33),
      String(obtained),
      grade,
    ];
  });

  tableData.push([
    '',
    'GRAND TOTAL',
    String(result.maxMarks),
    '',
    String(result.totalObtained),
    result.grade,
  ]);

  autoTable(doc, {
    startY: 104,
    head: [['S.No', 'Subject Name', 'Max Marks', 'Pass Marks', 'Marks Obtained', 'Grade']],
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 43, 92],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 15, halign: 'center' },
      1: { cellWidth: 70 },
      2: { cellWidth: 25, halign: 'center' },
      3: { cellWidth: 25, halign: 'center' },
      4: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 19, halign: 'center', fontStyle: 'bold' },
    },
    styles: {
      fontSize: 9,
      cellPadding: 3.5,
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY || 160;

  // Performance Summary Card
  doc.setFillColor(243, 244, 246);
  doc.rect(14, finalY + 6, 182, 16, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 43, 92);
  doc.text(`Percentage: ${result.percentage.toFixed(1)}%`, 22, finalY + 16);
  doc.text(`Overall Grade: ${result.grade}`, 80, finalY + 16);
  doc.text(`Result: ${result.percentage >= 33 ? 'PASSED' : 'NEEDS IMPROVEMENT'}`, 135, finalY + 16);

  // Remarks
  if (result.remarks) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(55, 65, 81);
    doc.text(`Teacher Remarks: "${result.remarks}"`, 14, finalY + 29);
  }

  // Signatures
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);

  doc.line(20, finalY + 60, 60, finalY + 60);
  doc.text('Class Teacher', 27, finalY + 65);

  doc.line(85, finalY + 60, 125, finalY + 60);
  doc.text('Exam Controller', 90, finalY + 65);

  doc.line(150, finalY + 60, 190, finalY + 60);
  doc.setFont('helvetica', 'bold');
  doc.text('Aryan Raj (Sonu)', 155, finalY + 65);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Founder & Principal', 156, finalY + 70);

  doc.save(`SSA_ReportCard_${student.admissionNo}_${exam.examTitle}.pdf`);
}
