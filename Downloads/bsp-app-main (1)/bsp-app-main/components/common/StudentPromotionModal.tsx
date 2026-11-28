import React from 'react';
import { Student, StudentYear, Department, DashboardDataSummary } from '../../types';
import { MOCK_DEPARTMENTS } from '../../constants';

interface StudentPromotionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmPromotion: () => void;
  students: Student[];
  departments?: Department[];
  dataSummary?: DashboardDataSummary | null;
}

const StudentPromotionModal: React.FC<StudentPromotionModalProps> = ({
  isOpen,
  onClose,
  onConfirmPromotion,
  students,
  departments = MOCK_DEPARTMENTS,
  dataSummary,
}) => {
  if (!isOpen) return null;

  // Calculate cohort transitions
  const activeStudents = students.filter(s => !s.isGraduated);
  const countForYear = (year: StudentYear) => dataSummary
    ? dataSummary.studentsByYear.find(item => item._id === year)?.total || 0
    : activeStudents.filter(student => student.year === year).length;
  const fyCount = countForYear(StudentYear.FY);
  const syCount = countForYear(StudentYear.SY);
  const tyCount = countForYear(StudentYear.TY);
  const totalEligible = fyCount + syCount + tyCount;

  const currentYearNum = new Date().getFullYear();
  const fromAcademicYear = `${currentYearNum - 1}-${currentYearNum.toString().slice(-2)}`;
  const toAcademicYear = `${currentYearNum}-${(currentYearNum + 1).toString().slice(-2)}`;

  // Department census breakdown
  const departmentBreakdown = departments.map(dept => {
    const deptStudents = activeStudents.filter(s => s.departmentId === dept.id);
    const countForDepartmentYear = (year: StudentYear) => dataSummary
      ? dataSummary.studentsByDepartmentYear.find(
          item => item._id.departmentId === dept.id && item._id.year === year,
        )?.total || 0
      : deptStudents.filter(student => student.year === year).length;
    const deptFy = countForDepartmentYear(StudentYear.FY);
    const deptSy = countForDepartmentYear(StudentYear.SY);
    const deptTy = countForDepartmentYear(StudentYear.TY);
    return {
      department: dept,
      fy: deptFy,
      sy: deptSy,
      ty: deptTy,
      total: deptFy + deptSy + deptTy,
    };
  });

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promotion-modal-title"
    >
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[94vh] max-w-3xl sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-200 my-0 sm:my-3 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 sm:px-6 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center font-bold text-white shadow-md text-lg shrink-0">
              🎓
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="promotion-modal-title" className="text-base sm:text-lg font-bold tracking-tight truncate">
                  Annual Student Academic Promotion
                </h2>
                <span className="text-[10px] font-mono uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold shrink-0">
                  AY Rollover
                </span>
              </div>
              <p className="text-xs text-slate-300 truncate">
                Progression from AY {fromAcademicYear} ➔ AY {toAcademicYear} across all departments
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors shrink-0 text-sm font-bold"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50/50">
          {/* Executive Overview Banner */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Principal Administrative Sanction
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              This action will systematically advance all currently enrolled students across every department to their next academic year.
              First Year (FY) students will shift to Second Year (SY), Second Year (SY) students will shift to Third Year (TY), and Third Year (TY) students will be awarded <strong>Graduated / Passed Out (Alumni)</strong> standing.
            </p>
          </div>

          {/* 3 Main Progression Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* FY to SY */}
            <div className="p-4 bg-white rounded-xl border border-blue-200 shadow-2xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                    FY ➔ SY
                  </span>
                  <span className="text-xs text-slate-400 font-mono">Stage 1</span>
                </div>
                <h4 className="text-xs font-bold text-slate-800">First Year to Second Year</h4>
                <p className="text-2xl font-black font-mono text-blue-700 mt-1">{fyCount}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Students advancing to 3rd & 4th semester</p>
              </div>
            </div>

            {/* SY to TY */}
            <div className="p-4 bg-white rounded-xl border border-indigo-200 shadow-2xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100">
                    SY ➔ TY
                  </span>
                  <span className="text-xs text-slate-400 font-mono">Stage 2</span>
                </div>
                <h4 className="text-xs font-bold text-slate-800">Second Year to Third Year</h4>
                <p className="text-2xl font-black font-mono text-indigo-700 mt-1">{syCount}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Students entering final year & capstone</p>
              </div>
            </div>

            {/* TY to Graduated */}
            <div className="p-4 bg-white rounded-xl border border-emerald-200 shadow-2xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    TY ➔ Graduated 🎓
                  </span>
                  <span className="text-xs text-slate-400 font-mono">Stage 3</span>
                </div>
                <h4 className="text-xs font-bold text-slate-800">Third Year to Diploma Alumni</h4>
                <p className="text-2xl font-black font-mono text-emerald-700 mt-1">{tyCount}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Students graduating with diploma award</p>
              </div>
            </div>
          </div>

          {/* Department Impact Roster */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <span>🏛️</span> Department Progression Census
              </h4>
              <span className="text-xs font-mono text-slate-500 font-semibold">
                Total Upgraded: <strong>{totalEligible}</strong>
              </span>
            </div>

            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 text-slate-600 border-b border-slate-200 text-[10px] font-semibold uppercase">
                    <th className="py-2.5 px-3">Department Name</th>
                    <th className="py-2.5 px-3 text-center">FY ➔ SY</th>
                    <th className="py-2.5 px-3 text-center">SY ➔ TY</th>
                    <th className="py-2.5 px-3 text-center">TY ➔ Graduated</th>
                    <th className="py-2.5 px-3 text-right">Total Impacted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departmentBreakdown.map(item => (
                    <tr key={item.department.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 font-semibold text-slate-800">
                        {item.department.name}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-blue-700 font-bold">
                        {item.fy}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-indigo-700 font-bold">
                        {item.sy}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-emerald-700 font-bold">
                        {item.ty}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {item.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Academic Records Assurance */}
          <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-2">
            <p className="font-bold text-emerald-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <span>🛡️</span> Data Preservation Guarantee
            </p>
            <ul className="space-y-1.5 text-[11px] text-slate-600">
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold">✓</span>
                <span>All previous attendance sessions and dates are retained in permanent archives.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold">✓</span>
                <span>Term work assessments, sessional test marks, and ward dossiers remain linked to student PRNs.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold">✓</span>
                <span>Graduated students remain visible in the administration console with Alumni status.</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="bg-slate-100 px-4 sm:px-6 py-3 border-t border-slate-200 flex flex-col xs:flex-row items-center justify-between gap-2.5 text-xs shrink-0">
          <span className="text-slate-500 text-[11px] hidden sm:inline">
            Action will apply to all 5 departments simultaneously.
          </span>
          <div className="flex items-center gap-2 w-full xs:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 xs:flex-none min-h-[44px] px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-semibold rounded-xl border border-slate-300 transition-colors shadow-2xs flex items-center justify-center"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={totalEligible === 0}
              onClick={() => {
                onConfirmPromotion();
                onClose();
              }}
              className={`flex-1 xs:flex-none min-h-[44px] px-5 py-2 text-white font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 ${
                totalEligible === 0
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700 active:scale-95 shadow-emerald-500/20'
              }`}
            >
              <span>Confirm & Promote All Students ({totalEligible})</span>
              <span>→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentPromotionModal;
