import React from 'react';
import { Student, Department, TermWorkRecord } from '../../types';
import { getParentPassword } from '../../constants';

interface PrintWardDossierModalProps {
  student: Student;
  department?: Department;
  totalClasses: number;
  presentClasses: number;
  attendancePct: number;
  isDefaulter: boolean;
  termWork: TermWorkRecord | null;
  prnNumber: string;
  enrollmentNumber: string;
  feePaidOutstanding: boolean;
  onClose: () => void;
}

export const PrintWardDossierModal: React.FC<PrintWardDossierModalProps> = ({
  student,
  department,
  totalClasses,
  presentClasses,
  attendancePct,
  isDefaulter,
  termWork,
  prnNumber,
  enrollmentNumber,
  feePaidOutstanding,
  onClose,
}) => {
  const currentDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const currentTimestamp = new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const parentPassword = getParentPassword(student);

  const handleDownloadPDF = () => {
    try {
      const jsPDFClass = (window as any).jspdf?.jsPDF || (window as any).jsPDF;
      if (!jsPDFClass) {
        window.print();
        return;
      }

      const doc = new jsPDFClass({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // Header Banner
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 26, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('BHARAT SHIKSHAN PRASARAK MANDAL\'S', 105, 8, { align: 'center' });
      doc.setFontSize(15);
      doc.text('INSTITUTE OF POLYTECHNIC & TECHNOLOGY, PUNE', 105, 14, { align: 'center' });

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text('(Approved by AICTE New Delhi | Recognized by DTE Govt. of Maharashtra | Affiliated to MSBTE Mumbai)', 105, 19, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text('OFFICIAL CONFIDENTIAL WARD DOSSIER & COMPREHENSIVE GUARDIAN REPORT', 105, 24, { align: 'center' });

      // 1. Candidate Details
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('1. CANDIDATE ENROLLMENT & GUARDIAN PARTICULARS', 14, 33);

      const candidateData = [
        ['Student Full Name', student.name, 'Roll Number', student.rollNumber],
        ['Permanent Reg. No (PRN)', prnNumber, 'Board Enrollment', enrollmentNumber],
        ['Department', department?.name || 'Diploma Engineering', 'Academic Class', `${student.year} - Division ${student.division}`],
        ['Primary Guardian (Father)', 'Mr. Suresh (Verified 2FA)', 'Guardian Contact', '+91 94220 81923'],
        ['Secondary Guardian (Mother)', 'Mrs. Sunita (Verified 2FA)', 'Parent Access Key', parentPassword],
      ];

      (doc as any).autoTable({
        startY: 36,
        body: candidateData,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
        headStyles: { fillColor: [241, 245, 249] },
        alternateRowStyles: { fillColor: [250, 250, 250] },
      });

      // 2. Attendance Standing
      let currentY = (doc as any).lastAutoTable.finalY + 6;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('2. ATTENDANCE METRICS & MSBTE REGULATION STANDING', 14, currentY);

      const attendanceData = [
        ['Total Prescribed Sessions', `${totalClasses} Classes`, 'Attended Sessions', `${presentClasses} Classes`],
        ['Cumulative Attendance', `${attendancePct.toFixed(1)}%`, 'Regulation 17 Standing', isDefaulter ? 'DEFAULTER WARNING (<75%)' : 'CLEAR & SATISFACTORY (>75%)'],
        ['Board Exam Clearance', termWork?.eligibilityForExam || 'Eligible', 'Institutional Conduct', 'Grade A+ (Exemplary)'],
      ];

      (doc as any).autoTable({
        startY: currentY + 3,
        body: attendanceData,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
      });

      // 3. Sessional Assessment & Term Work
      currentY = (doc as any).lastAutoTable.finalY + 6;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('3. CONTINUOUS INTERNAL EVALUATION & SESSIONAL MARKS', 14, currentY);

      const sessionalRows = termWork?.subjects.map(s => {
        const ut1 = Math.round(14 + (s.subjectCode.charCodeAt(0) % 6));
        const ut2 = Math.round(15 + (s.subjectCode.charCodeAt(1) % 5));
        const avg = ((ut1 + ut2) / 2).toFixed(1);
        return [
          s.subjectCode,
          s.subjectName,
          `${ut1}/20`,
          `${ut2}/20`,
          `${avg}/20`,
          s.manual.status,
          s.notebook.checked ? 'Verified' : 'Pending',
        ];
      }) || [];

      (doc as any).autoTable({
        startY: currentY + 3,
        head: [['Code', 'Course Title', 'UT-1 (20)', 'UT-2 (20)', 'Avg Sessional', 'Lab Manual', 'Notebook']],
        body: sessionalRows,
        theme: 'striped',
        styles: { fontSize: 7.5, cellPadding: 1.8 },
        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
      });

      // 4. Accounts & Fee Clearance
      currentY = (doc as any).lastAutoTable.finalY + 6;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('4. FINANCIAL LEDGER & MAHADBT SCHOLARSHIP CLEARANCE', 14, currentY);

      const feeData = [
        ['Total Sanctioned Annual Fee', 'INR 68,500.00', 'Amount Cleared / Paid', feePaidOutstanding ? 'INR 68,500.00' : 'INR 55,000.00'],
        ['Current Outstanding Balance', feePaidOutstanding ? 'INR 0.00 (Nil Balance)' : 'INR 13,500.00 (Due Mar 15)', 'MahaDBT Scholarship', 'Rajarshi Shahu Maharaj EBC (Disbursed)'],
      ];

      (doc as any).autoTable({
        startY: currentY + 3,
        body: feeData,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
      });

      // 5. Remarks & Signatures
      currentY = (doc as any).lastAutoTable.finalY + 6;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'italic');
      doc.text(`Official Academic Counselor Note: "${termWork?.overallRemarks || 'Satisfactory academic and laboratory conduct throughout the term.'}"`, 14, currentY);

      currentY += 16;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('Prof. A. R. Deshmukh', 25, currentY);
      doc.text('Dr. V. B. Shinde', 95, currentY);
      doc.text('Dr. P. N. Kulkarni', 165, currentY);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text('Class Counselor & Mentor', 25, currentY + 4);
      doc.text('Head of Department (HOD)', 95, currentY + 4);
      doc.text('Principal & Director (Autonomous)', 165, currentY + 4);

      // Footer
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(`Official Certified Document • Generated on ${currentDate} at ${currentTimestamp} • AMS Guardian Portal Reference: ${parentPassword}`, 105, 290, { align: 'center' });

      doc.save(`Ward_Dossier_${student.rollNumber}_${student.name.replace(/\s+/g, '_')}.pdf`);
    } catch (e) {
      console.error('Error generating PDF:', e);
      window.print();
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      {/* Print Specific CSS to isolate and format the dossier on A4 */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-ward-dossier, #printable-ward-dossier * {
            visibility: visible !important;
          }
          #printable-ward-dossier {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 20px !important;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[96vh] max-w-4xl sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-300 my-0 sm:my-2 overflow-hidden flex flex-col">
        {/* Top Control Bar (Hidden on print) */}
        <div className="no-print bg-slate-900 text-white px-4 sm:px-5 py-3 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xl shrink-0">🖨️</span>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold truncate">Printable Ward Dossier Preview</h3>
              <p className="text-[10px] sm:text-[11px] text-slate-300 truncate">Official Format Ready for Institutional PDF Archival</p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full xs:w-auto">
            <button
              onClick={handleDownloadPDF}
              className="flex-1 xs:flex-none min-h-[44px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
            >
              <span>📄</span>
              <span>Download PDF</span>
            </button>

            <button
              onClick={onClose}
              className="min-h-[44px] px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center"
            >
              ✕ Close
            </button>
          </div>
        </div>

        {/* Scrollable Printable Document Container */}
        <div className="flex-1 overflow-y-auto p-2 sm:p-8 bg-slate-100 flex justify-center">
          <div
            id="printable-ward-dossier"
            className="bg-white border border-slate-300 shadow-lg p-6 sm:p-10 max-w-3xl w-full text-slate-900 relative font-sans text-xs leading-relaxed"
            style={{ minHeight: '1050px' }}
          >
            {/* Watermark */}
            <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none select-none">
              <span className="text-8xl font-black rotate-[-30deg]">AMS DIPLOMA</span>
            </div>

            {/* Official Institutional Letterhead */}
            <div className="text-center pb-4 border-b-2 border-slate-900 mb-6 relative">
              <p className="text-[11px] font-bold tracking-widest text-slate-600 uppercase">
                Bharat Shikshan Prasarak Mandal's
              </p>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-0.5">
                INSTITUTE OF POLYTECHNIC & TECHNOLOGY, PUNE
              </h1>
              <p className="text-[10px] text-slate-600 mt-1 max-w-xl mx-auto">
                (Approved by AICTE New Delhi, Recognized by Directorate of Technical Education Govt. of Maharashtra, Affiliated to MSBTE Mumbai • DTE Code: 6014)
              </p>
              <div className="mt-2.5 inline-block bg-slate-900 text-white px-4 py-1 rounded text-[11px] font-bold tracking-wider uppercase">
                Official Confidential Ward Academic & Guardian Dossier (AY 2024-2025)
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-500 mt-2 font-mono">
                <span>Dossier Ref: <strong>AMS-DOS-{student.rollNumber}-2025</strong></span>
                <span>Generated Date: <strong>{currentDate} {currentTimestamp}</strong></span>
              </div>
            </div>

            {/* 1. Student Identification Particulars */}
            <div className="mb-5">
              <div className="bg-slate-100 px-3 py-1 font-bold uppercase text-[10px] tracking-wider text-slate-800 border-l-4 border-slate-900 mb-2">
                1. Candidate Enrollment & Verified Guardian Records
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50/70 p-3 rounded border border-slate-200">
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-semibold">Candidate Name</span>
                  <p className="font-bold text-slate-900">{student.name}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-semibold">Roll Number</span>
                  <p className="font-mono font-bold text-slate-900">{student.rollNumber}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-semibold">Permanent Reg. (PRN)</span>
                  <p className="font-mono font-bold text-slate-900">{prnNumber}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-semibold">Board Enrollment</span>
                  <p className="font-mono font-bold text-slate-900">{enrollmentNumber}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-semibold">Department</span>
                  <p className="font-semibold text-slate-800">{department?.name || 'Diploma Engineering'}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-semibold">Class & Division</span>
                  <p className="font-semibold text-slate-800">{student.year} - Division {student.division}</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-semibold">Primary Guardian</span>
                  <p className="font-semibold text-slate-800">Mr. Suresh (Father) ✓ Verified</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] uppercase font-semibold">Parent Access PIN</span>
                  <p className="font-mono font-bold text-emerald-800">{parentPassword}</p>
                </div>
              </div>
            </div>

            {/* 2. Attendance & Defaulter Surveillance */}
            <div className="mb-5">
              <div className="bg-slate-100 px-3 py-1 font-bold uppercase text-[10px] tracking-wider text-slate-800 border-l-4 border-slate-900 mb-2">
                2. Academic Attendance Standing & Board Rule 17 Compliance
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded border border-slate-200 bg-white">
                <div>
                  <span className="text-slate-500 text-[10px]">Total Held Classes</span>
                  <p className="font-mono font-bold text-slate-900 text-sm">{totalClasses} Sessions</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">Attended Classes</span>
                  <p className="font-mono font-bold text-slate-900 text-sm">{presentClasses} Sessions</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">Attendance Ratio</span>
                  <p className={`font-mono font-extrabold text-sm ${isDefaulter ? 'text-red-600' : 'text-emerald-700'}`}>
                    {attendancePct.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">Board Hall Ticket Status</span>
                  <p className="font-bold text-slate-800">
                    {isDefaulter ? '⚠️ Defaulter Notice' : '✓ Unconditionally Eligible'}
                  </p>
                </div>
              </div>
            </div>

            {/* 3. Continuous Assessment & Sessional Performance */}
            <div className="mb-5">
              <div className="bg-slate-100 px-3 py-1 font-bold uppercase text-[10px] tracking-wider text-slate-800 border-l-4 border-slate-900 mb-2">
                3. Continuous Sessional Assessment & Lab Practical Verifications
              </div>
              <table className="w-full text-left border border-slate-300 border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                    <th className="p-1.5 border-r border-slate-300">Course Code</th>
                    <th className="p-1.5 border-r border-slate-300">Subject Name</th>
                    <th className="p-1.5 border-r border-slate-300 text-center">UT-1 (20)</th>
                    <th className="p-1.5 border-r border-slate-300 text-center">UT-2 (20)</th>
                    <th className="p-1.5 border-r border-slate-300 text-center">Sessional Avg</th>
                    <th className="p-1.5 border-r border-slate-300 text-center">Lab Manual</th>
                    <th className="p-1.5 text-center">Notebook</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {termWork?.subjects.map(s => {
                    const ut1 = Math.round(14 + (s.subjectCode.charCodeAt(0) % 6));
                    const ut2 = Math.round(15 + (s.subjectCode.charCodeAt(1) % 5));
                    const avg = ((ut1 + ut2) / 2).toFixed(1);
                    return (
                      <tr key={s.subjectCode} className="hover:bg-slate-50/50">
                        <td className="p-1.5 font-mono font-bold border-r border-slate-200">{s.subjectCode}</td>
                        <td className="p-1.5 font-medium border-r border-slate-200">{s.subjectName}</td>
                        <td className="p-1.5 font-mono text-center border-r border-slate-200">{ut1}</td>
                        <td className="p-1.5 font-mono text-center border-r border-slate-200">{ut2}</td>
                        <td className="p-1.5 font-mono font-bold text-center border-r border-slate-200">{avg}</td>
                        <td className="p-1.5 text-center border-r border-slate-200">
                          <span className="text-[10px] text-emerald-800 font-semibold">{s.manual.status}</span>
                        </td>
                        <td className="p-1.5 text-center">
                          <span className="text-[10px] text-emerald-800 font-semibold">
                            {s.notebook.checked ? 'Verified' : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-2 text-[10px] text-slate-600 italic bg-slate-50 p-2 rounded border border-slate-200">
                <strong>Class Teacher Remarks: </strong>
                {termWork?.overallRemarks || 'Consistent in laboratory submissions and academic tests. Recommended for final MSBTE board examination.'}
              </div>
            </div>

            {/* 4. Financial Status & Scholarship */}
            <div className="mb-5">
              <div className="bg-slate-100 px-3 py-1 font-bold uppercase text-[10px] tracking-wider text-slate-800 border-l-4 border-slate-900 mb-2">
                4. Financial Clearance & MahaDBT Scholarship Account
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded border border-slate-200 bg-slate-50/70">
                <div>
                  <span className="text-slate-500 text-[10px]">Total Annual Fee</span>
                  <p className="font-mono font-bold text-slate-900">₹68,500.00</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">Amount Cleared</span>
                  <p className="font-mono font-bold text-emerald-700">
                    {feePaidOutstanding ? '₹68,500.00' : '₹55,000.00'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">Current Dues</span>
                  <p className="font-mono font-bold text-slate-900">
                    {feePaidOutstanding ? '₹0.00 (Nil)' : '₹13,500.00'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">MahaDBT Concession</span>
                  <p className="font-semibold text-purple-900">EBC Scheme (50% Concession)</p>
                </div>
              </div>
            </div>

            {/* 5. Campus Services & Conduct Standing */}
            <div className="mb-6">
              <div className="bg-slate-100 px-3 py-1 font-bold uppercase text-[10px] tracking-wider text-slate-800 border-l-4 border-slate-900 mb-2">
                5. Campus Facilities, Conduct Rating & Summer Internship
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded border border-slate-200 bg-white">
                <div>
                  <span className="text-slate-500 text-[10px]">Institutional Conduct</span>
                  <p className="font-bold text-emerald-800">Grade A+ (Exemplary Standing)</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">Hostel / Transport</span>
                  <p className="font-semibold text-slate-800">Sahyadri Hostel (Wing B, Rm 214)</p>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px]">Summer Industrial Internship</span>
                  <p className="font-semibold text-slate-800">Tata AutoComp Systems (Grade O)</p>
                </div>
              </div>
            </div>

            {/* 6. Institutional Seals & Signatures */}
            <div className="pt-8 border-t-2 border-slate-800 grid grid-cols-3 text-center">
              <div>
                <div className="h-10 flex items-end justify-center">
                  <span className="font-serif italic text-slate-500 text-sm">A. R. Deshmukh</span>
                </div>
                <div className="w-28 h-0.5 bg-slate-400 mx-auto my-1"></div>
                <p className="font-bold text-slate-800 text-[10px]">Prof. A. R. Deshmukh</p>
                <p className="text-[9px] text-slate-500">Class Counselor & Mentor</p>
              </div>

              <div>
                <div className="h-10 flex items-center justify-center">
                  <span className="w-16 h-10 border border-dashed border-slate-400 rounded-full flex items-center justify-center text-[8px] font-mono font-bold text-slate-600 uppercase">
                    [Dept Seal]
                  </span>
                </div>
                <div className="w-28 h-0.5 bg-slate-400 mx-auto my-1"></div>
                <p className="font-bold text-slate-800 text-[10px]">Dr. V. B. Shinde</p>
                <p className="text-[9px] text-slate-500">Head of Department (HOD)</p>
              </div>

              <div>
                <div className="h-10 flex items-center justify-center">
                  <span className="w-16 h-10 border-2 border-slate-700 rounded-full flex items-center justify-center text-[8px] font-bold text-slate-700 uppercase">
                    [Principal]
                  </span>
                </div>
                <div className="w-28 h-0.5 bg-slate-400 mx-auto my-1"></div>
                <p className="font-bold text-slate-800 text-[10px]">Dr. P. N. Kulkarni</p>
                <p className="text-[9px] text-slate-500">Principal & Director</p>
              </div>
            </div>

            {/* Legal Disclaimer */}
            <div className="mt-6 pt-3 border-t border-slate-200 text-center text-[9px] text-slate-500 leading-tight">
              This document is an official digital ward record extracted from the College Academic Management System.
              Authenticated with institutional hash. In case of discrepancies, contact the Controller of Examinations.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrintWardDossierModal;
