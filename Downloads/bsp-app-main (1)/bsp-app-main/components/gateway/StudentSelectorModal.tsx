import React, { useEffect, useRef, useState } from 'react';
import { Student, Department, StudentYear, StudentDivision } from '../../types';
import { fetchDataPage } from '../../utils/dataApi';

interface StudentSelectorModalProps {
  title: string;
  description: string;
  students: Student[];
  departments: Department[];
  initialStudent?: Student | null;
  onSelectStudent: (student: Student) => void;
  onClose: () => void;
}

const StudentSelectorModal: React.FC<StudentSelectorModalProps> = ({
  title,
  description,
  students,
  departments,
  initialStudent,
  onSelectStudent,
  onClose,
}) => {
  const [selectedDeptId, setSelectedDeptId] = useState<string>(initialStudent?.departmentId || 'c1');
  const [selectedYear, setSelectedYear] = useState<StudentYear>(initialStudent?.year || StudentYear.SY);
  const [selectedDivision, setSelectedDivision] = useState<StudentDivision>(initialStudent?.division || StudentDivision.B);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(initialStudent?.id || '');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [remoteStudents, setRemoteStudents] = useState<Student[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const querySequence = useRef(0);

  const filteredStudents = (remoteStudents || students).filter(s => {
    const matchesDept = s.departmentId === selectedDeptId;
    const matchesYear = s.year === selectedYear;
    const matchesDiv = s.division === selectedDivision;
    const matchesSearch = searchQuery === '' || 
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      s.rollNumber.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDept && matchesYear && matchesDiv && matchesSearch;
  });

  useEffect(() => {
    const sequence = ++querySequence.current;
    const timeout = window.setTimeout(async () => {
      setIsLoading(true);
      const page = await fetchDataPage<Student>('students', {
        departmentId: selectedDeptId,
        year: selectedYear,
        division: selectedDivision,
        search: searchQuery.trim() || undefined,
      });
      if (sequence !== querySequence.current) return;
      if (page) {
        setRemoteStudents(page.items);
        setNextCursor(page.nextCursor);
        setHasMore(page.hasMore);
      } else {
        setRemoteStudents(null);
        setNextCursor(null);
        setHasMore(false);
      }
      setIsLoading(false);
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [selectedDeptId, selectedYear, selectedDivision, searchQuery]);

  const handleLoadMore = async () => {
    if (!nextCursor || isLoading) return;
    setIsLoading(true);
    const page = await fetchDataPage<Student>('students', {
      departmentId: selectedDeptId,
      year: selectedYear,
      division: selectedDivision,
      search: searchQuery.trim() || undefined,
      cursor: nextCursor,
    });
    if (page) {
      setRemoteStudents(previous => [...(previous || []), ...page.items]);
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    }
    setIsLoading(false);
  };

  const selectedStudent =
    (remoteStudents || students).find(s => s.id === selectedStudentId)
    || (filteredStudents.length > 0 ? filteredStudents[0] : null);

  const handleConfirm = () => {
    if (selectedStudent) {
      onSelectStudent(selectedStudent);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[92vh] max-w-xl sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-200 my-0 sm:my-2 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center font-bold text-white shadow-md text-base sm:text-lg shrink-0">
              👤
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-base font-bold tracking-tight truncate">{title}</h2>
                <span className="text-[9px] sm:text-[10px] font-mono uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold shrink-0">
                  Directory Lookup
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                {description}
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

        <div className="space-y-4 p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-50/50">
          {/* Department Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Select Department
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {departments.map(dept => {
                const isSelected = selectedDeptId === dept.id;
                return (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => {
                      setSelectedDeptId(dept.id);
                      setSelectedStudentId('');
                    }}
                    className={`min-h-[44px] px-3 py-2 text-xs font-bold rounded-xl border text-left transition-all cursor-pointer shadow-2xs flex items-center justify-between ${
                      isSelected
                        ? 'border-emerald-600 bg-slate-900 text-white shadow-xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span>{dept.name}</span>
                    {isSelected && <span className="text-emerald-400 font-bold">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Year & Division */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Academic Year
              </label>
              <select
                value={selectedYear}
                onChange={e => {
                  setSelectedYear(e.target.value as StudentYear);
                  setSelectedStudentId('');
                }}
                className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs"
              >
                <option value={StudentYear.FY}>FY (First Year)</option>
                <option value={StudentYear.SY}>SY (Second Year)</option>
                <option value={StudentYear.TY}>TY (Third Year)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Class Division
              </label>
              <select
                value={selectedDivision}
                onChange={e => {
                  setSelectedDivision(e.target.value as StudentDivision);
                  setSelectedStudentId('');
                }}
                className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs"
              >
                <option value={StudentDivision.A}>Division A</option>
                <option value={StudentDivision.B}>Division B</option>
                <option value={StudentDivision.C}>Division C</option>
              </select>
            </div>
          </div>

          {/* Student Search & Selection */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Select Student ({filteredStudents.length}{hasMore ? '+' : ''} Found)
              </label>
              <span className="text-[11px] text-slate-500 font-medium">Official Class Roster</span>
            </div>

            <input
              type="text"
              placeholder="Search by student name or roll number..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] mb-2 px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs"
            />

            {filteredStudents.length === 0 ? (
              <div className="text-center py-6 bg-white rounded-xl border border-slate-200 text-xs text-slate-500">
                {isLoading ? 'Loading students…' : 'No students found matching this Department, Year, and Division combination.'}
              </div>
            ) : (
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white shadow-2xs">
                {filteredStudents.map(student => {
                  const isSelected = (selectedStudent && selectedStudent.id === student.id);
                  return (
                    <div
                      key={student.id}
                      onClick={() => setSelectedStudentId(student.id)}
                      className={`min-h-[44px] px-3.5 py-2.5 cursor-pointer flex items-center justify-between text-xs transition-colors ${
                        isSelected ? 'bg-slate-900 text-white font-medium' : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div>
                        <p className={`font-bold ${isSelected ? 'text-white' : 'text-slate-900'}`}>{student.name}</p>
                        <p className={`text-[11px] font-mono ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>Roll: {student.rollNumber}</p>
                      </div>
                      <div className="text-right">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                          isSelected ? 'bg-emerald-500 text-slate-950' : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}>
                          {student.year}-{student.division}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {hasMore && (
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={isLoading}
                className="w-full min-h-[40px] mt-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {isLoading ? 'Loading…' : 'Load more students'}
              </button>
            )}
          </div>

          {/* Selected Preview Box */}
          {selectedStudent && (
            <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div>
                <p className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider">Candidate Selected:</p>
                <p className="text-sm font-bold text-slate-900">{selectedStudent.name}</p>
                <p className="text-xs text-slate-600 font-mono">
                  Roll: {selectedStudent.rollNumber} · Year {selectedStudent.year} · Div {selectedStudent.division}
                </p>
              </div>
              <button
                type="button"
                onClick={handleConfirm}
                className="min-h-[44px] px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5"
              >
                <span>Open Profile</span>
                <span>→</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-4 sm:px-6 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span className="text-[11px]">MSBTE Institutional Academic Registry</span>
          <button
            onClick={onClose}
            className="min-h-[40px] px-4 py-1.5 border border-slate-300 rounded-xl bg-white hover:bg-slate-50 font-semibold text-slate-700 shadow-2xs transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default StudentSelectorModal;

