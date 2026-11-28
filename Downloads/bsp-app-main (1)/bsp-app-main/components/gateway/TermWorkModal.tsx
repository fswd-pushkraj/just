import React, { useState, useEffect, useMemo } from 'react';
import { 
  Student, TermWorkRecord, Department, Teacher, TermWorkSubject, 
  StudentYear, StudentDivision 
} from '../../types';
import { generateTermWorkForStudent } from '../../constants';
import { 
  exportTermWorkToExcel, 
  exportClassBatchToExcel, 
  AIAnalysisResult, 
  ClassAIAnalysisResult 
} from '../../utils/excelExport';
import { reportAppError } from '../../utils/errorMonitor';

interface TermWorkModalProps {
  student: Student;
  termWork: TermWorkRecord;
  department?: Department;
  departments?: Department[];
  termWorkRecords?: TermWorkRecord[];
  teachers?: Teacher[];
  students: Student[];
  authenticatedTeacher: Teacher;
  onUpdateTermWork?: (record: TermWorkRecord) => void;
  onSelectStudent: (student: Student) => void;
  onClose: () => void;
  onTeacherLogout: () => void;
}

type ModalViewMode = 'single' | 'roster';
type ExportScope = 'active' | 'class';

const TermWorkModal: React.FC<TermWorkModalProps> = ({
  student,
  termWork: initialTermWork,
  department,
  departments = [],
  termWorkRecords = [],
  students = [],
  authenticatedTeacher,
  onUpdateTermWork,
  onSelectStudent,
  onClose,
  onTeacherLogout,
}) => {
  // Class Batch Selection State
  const [selectedDeptId, setSelectedDeptId] = useState<string>(
    student.departmentId || authenticatedTeacher.departments[0] || 'c1'
  );
  const [selectedYear, setSelectedYear] = useState<StudentYear>(student.year || StudentYear.SY);
  const [selectedDivision, setSelectedDivision] = useState<StudentDivision>(student.division || StudentDivision.B);

  // Student search within class
  const [studentSearchTerm, setStudentSearchTerm] = useState<string>('');

  // View Mode: 'single' (grading a student) or 'roster' (full class matrix)
  const [viewMode, setViewMode] = useState<ModalViewMode>('single');

  // Term Work Editing State
  const [termWork, setTermWork] = useState<TermWorkRecord>(initialTermWork);
  const [selectedSubjectCode, setSelectedSubjectCode] = useState<string>(
    initialTermWork.subjects[0]?.subjectCode || ''
  );
  const [isEditMode, setIsEditMode] = useState<boolean>(true);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>('');

  // AI Audit & Excel Export State
  const [exportScope, setExportScope] = useState<ExportScope>('active');
  const [showAiExportModal, setShowAiExportModal] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysisResult | null>(null);
  const [aiError, setAiError] = useState<string>('');
  const [classAiAnalysis, setClassAiAnalysis] = useState<ClassAIAnalysisResult | null>(null);
  const [isClassAnalyzing, setIsClassAnalyzing] = useState<boolean>(false);
  const [classAiError, setClassAiError] = useState<string>('');
  const [isDownloadingExcel, setIsDownloadingExcel] = useState<boolean>(false);

  // Keep termWork synchronized with active student
  useEffect(() => {
    setTermWork(initialTermWork);
    if (!initialTermWork.subjects.find(s => s.subjectCode === selectedSubjectCode)) {
      setSelectedSubjectCode(initialTermWork.subjects[0]?.subjectCode || '');
    }
    // Clear previously cached AI analysis when student changes
    setAiAnalysis(null);
  }, [initialTermWork]);

  // When student prop changes, ensure department, year, division align
  useEffect(() => {
    if (student) {
      setSelectedDeptId(student.departmentId);
      setSelectedYear(student.year);
      setSelectedDivision(student.division);
    }
  }, [student.id]);

  // Departments this teacher has access to
  const teacherDepartments = departments.filter(d =>
    authenticatedTeacher.departments.includes(d.id)
  );

  // Current selected department info
  const currentDeptObj = departments.find(d => d.id === selectedDeptId) || department;

  // Filter all students belonging to the chosen Department, Year, and Division
  const batchStudents = useMemo(() => {
    return students.filter(
      s => s.departmentId === selectedDeptId && s.year === selectedYear && s.division === selectedDivision
    );
  }, [students, selectedDeptId, selectedYear, selectedDivision]);

  // Filter batch students by quick search term
  const filteredBatchStudents = useMemo(() => {
    if (!studentSearchTerm.trim()) return batchStudents;
    const q = studentSearchTerm.toLowerCase();
    return batchStudents.filter(
      s => s.name.toLowerCase().includes(q) || s.rollNumber.toLowerCase().includes(q)
    );
  }, [batchStudents, studentSearchTerm]);

  // Current student index in the batch
  const currentStudentIndex = batchStudents.findIndex(s => s.id === student.id);
  const totalInBatch = batchStudents.length;

  // Navigation handlers
  const handleSelectStudentFromBatch = (targetStudent: Student) => {
    onSelectStudent(targetStudent);
    setViewMode('single');
  };

  const handleNextStudent = () => {
    if (currentStudentIndex >= 0 && currentStudentIndex < totalInBatch - 1) {
      onSelectStudent(batchStudents[currentStudentIndex + 1]);
    }
  };

  const handlePrevStudent = () => {
    if (currentStudentIndex > 0) {
      onSelectStudent(batchStudents[currentStudentIndex - 1]);
    }
  };

  // Change department, year, or division and auto-select first student in new batch
  const handleDepartmentChange = (newDeptId: string) => {
    setSelectedDeptId(newDeptId);
    const newBatch = students.filter(
      s => s.departmentId === newDeptId && s.year === selectedYear && s.division === selectedDivision
    );
    if (newBatch.length > 0) {
      onSelectStudent(newBatch[0]);
    }
  };

  const handleYearChange = (newYear: StudentYear) => {
    setSelectedYear(newYear);
    const newBatch = students.filter(
      s => s.departmentId === selectedDeptId && s.year === newYear && s.division === selectedDivision
    );
    if (newBatch.length > 0) {
      onSelectStudent(newBatch[0]);
    }
  };

  const handleDivisionChange = (newDivision: StudentDivision) => {
    setSelectedDivision(newDivision);
    const newBatch = students.filter(
      s => s.departmentId === selectedDeptId && s.year === selectedYear && s.division === newDivision
    );
    if (newBatch.length > 0) {
      onSelectStudent(newBatch[0]);
    }
  };

  // Active subject for single view
  const activeSubject = termWork.subjects.find(s => s.subjectCode === selectedSubjectCode) || termWork.subjects[0];

  // Calculate totals for active student
  const totalAssignments = termWork.subjects.reduce((acc, s) => acc + s.assignments.total, 0);
  const submittedAssignments = termWork.subjects.reduce((acc, s) => acc + s.assignments.submitted, 0);
  const totalExperiments = termWork.subjects.reduce((acc, s) => acc + s.manual.totalExperiments, 0);
  const completedExperiments = termWork.subjects.reduce((acc, s) => acc + s.manual.completedExperiments, 0);
  const avgVivaMarks = Math.round(
    termWork.subjects.reduce((acc, s) => acc + s.viva.obtained, 0) / (termWork.subjects.length || 1)
  );

  // Modify active subject fields in edit mode
  const updateActiveSubject = (updater: (sub: TermWorkSubject) => TermWorkSubject) => {
    if (!activeSubject) return;
    const updatedSub = updater({ ...activeSubject });
    const newSubjects = termWork.subjects.map(s => s.subjectCode === activeSubject.subjectCode ? updatedSub : s);
    setTermWork(prev => ({
      ...prev,
      subjects: newSubjects,
    }));
  };

  const handleSaveAssessment = () => {
    const certifiedRecord: TermWorkRecord = {
      ...termWork,
      evaluatedByTeacherName: authenticatedTeacher.name,
      teacherDesignation: `Faculty Advisor & Evaluator`,
      evaluationDate: new Date().toISOString().split('T')[0],
    };

    setTermWork(certifiedRecord);
    if (onUpdateTermWork) {
      onUpdateTermWork(certifiedRecord);
    }

    setSaveSuccessMsg('Assessment marks successfully saved and certified by teacher!');
    setTimeout(() => {
      setSaveSuccessMsg('');
    }, 2500);
  };

  // Run AI Audit on student report against MSBTE statutory terms
  const runAiAudit = async () => {
    setIsAnalyzing(true);
    setAiError('');
    try {
      const response = await fetch('/api/analyze-term-work', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student,
          termWork,
          departmentName: currentDeptObj?.name,
          teacherName: authenticatedTeacher.name,
        }),
      });

      const data = await response.json();
      if (response.ok && data.success && data.analysis) {
        setAiAnalysis(data.analysis);
      } else {
        throw new Error(data.error || `Server error (${response.status}): Failed to complete AI audit.`);
      }
    } catch (err: any) {
      const msg = err?.message || 'Unable to communicate with AI audit service.';
      console.error('AI Audit Error:', err);
      setAiError(msg);
      reportAppError({
        title: 'AI Term Work Audit Failed',
        message: msg,
        category: 'server',
        severity: 'error',
        endpoint: '/api/analyze-term-work',
        showPopupModal: true,
        retryAction: runAiAudit,
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Run AI Audit on whole class batch against MSBTE statutory terms
  const runClassAiAudit = async () => {
    setIsClassAnalyzing(true);
    setClassAiError('');
    try {
      const response = await fetch('/api/analyze-class-term-work', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          students: batchStudents,
          termWorkRecords,
          departmentName: currentDeptObj?.name,
          teacherName: authenticatedTeacher.name,
          year: selectedYear,
          division: selectedDivision,
        }),
      });

      const data = await response.json();
      if (response.ok && data.success && data.analysis) {
        setClassAiAnalysis(data.analysis);
      } else {
        throw new Error(data.error || `Server error (${response.status}): Failed to complete class batch AI audit.`);
      }
    } catch (err: any) {
      const msg = err?.message || 'Unable to communicate with class audit service.';
      console.error('Class AI Audit Error:', err);
      setClassAiError(msg);
      reportAppError({
        title: 'Class AI Audit Failed',
        message: msg,
        category: 'server',
        severity: 'error',
        endpoint: '/api/analyze-class-term-work',
        showPopupModal: true,
        retryAction: runClassAiAudit,
      });
    } finally {
      setIsClassAnalyzing(false);
    }
  };

  // Open the AI Audit & Excel Export dialog with optional scope
  const handleOpenAiExport = (initialScope: ExportScope = 'active') => {
    setExportScope(initialScope);
    setShowAiExportModal(true);
    if (initialScope === 'active') {
      if (!aiAnalysis) runAiAudit();
    } else {
      if (!classAiAnalysis) runClassAiAudit();
    }
  };

  // Switch between Active Student and Whole Class Batch
  const handleSwitchExportScope = (newScope: ExportScope) => {
    setExportScope(newScope);
    if (newScope === 'active') {
      if (!aiAnalysis) runAiAudit();
    } else {
      if (!classAiAnalysis) runClassAiAudit();
    }
  };

  // Download Active Student Excel file (2 Sheets)
  const handleDownloadActiveStudentExcel = () => {
    setIsDownloadingExcel(true);
    try {
      exportTermWorkToExcel(
        student,
        termWork,
        currentDeptObj,
        authenticatedTeacher,
        aiAnalysis
      );
    } catch (err: any) {
      console.error('Excel Export Error:', err);
      alert('Error generating Student Excel file: ' + (err.message || err));
    } finally {
      setIsDownloadingExcel(false);
    }
  };

  // Download Whole Class Batch Excel file (3 Sheets Master)
  const handleDownloadClassBatchExcel = () => {
    setIsDownloadingExcel(true);
    try {
      exportClassBatchToExcel(
        batchStudents,
        termWorkRecords,
        currentDeptObj,
        authenticatedTeacher,
        { year: selectedYear, division: selectedDivision },
        classAiAnalysis
      );
    } catch (err: any) {
      console.error('Class Excel Export Error:', err);
      alert('Error generating Class Excel file: ' + (err.message || err));
    } finally {
      setIsDownloadingExcel(false);
    }
  };

  // Universal export dispatcher according to currently selected scope
  const handleDownloadExcel = () => {
    if (exportScope === 'class') {
      handleDownloadClassBatchExcel();
    } else {
      handleDownloadActiveStudentExcel();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[94vh] max-w-5xl sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-200 my-0 sm:my-2 overflow-hidden flex flex-col">
        
        {/* Modal Top Bar */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center font-bold text-white shadow-md text-base sm:text-lg shrink-0">
              🛡️
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-lg font-bold tracking-tight truncate">Faculty Term Work Assessment Portal</h2>
                <span className="text-[9px] sm:text-[10px] font-mono uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold hidden sm:inline-flex items-center gap-1 shrink-0">
                  <span>🔒</span>
                  <span>PIN Authorized</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Authorized Faculty: <strong>{authenticatedTeacher.name}</strong> · Continuous Evaluation & Term Work Desk
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onTeacherLogout}
              className="min-h-[40px] text-xs px-3 py-1.5 bg-red-950/60 hover:bg-red-900 text-red-200 rounded-xl border border-red-800/60 cursor-pointer transition-colors flex items-center gap-1.5 font-semibold"
              title="Lock portal and require Faculty Security PIN to re-enter"
            >
              <span>🔒</span>
              <span>Lock & Exit</span>
            </button>
            <button
              onClick={onClose}
              className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors shrink-0 text-sm font-bold"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>

        {/* PRIMARY SELECTION SETUP BAR */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3 space-y-2.5 shrink-0">
          {/* Top Row: Department, Year, Division & View Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Hierarchical Class Selector */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Department Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-semibold uppercase text-[10px] tracking-wider">Dept:</span>
                <select
                  value={selectedDeptId}
                  onChange={e => handleDepartmentChange(e.target.value)}
                  className="px-2.5 py-1 text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-md shadow-2xs focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                >
                  {teacherDepartments.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} Engineering
                    </option>
                  ))}
                </select>
              </div>

              {/* Year Pills */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-semibold uppercase text-[10px] tracking-wider">Year:</span>
                <div className="inline-flex rounded-md shadow-2xs bg-slate-200/60 p-0.5 border border-slate-300">
                  {[StudentYear.FY, StudentYear.SY, StudentYear.TY].map(y => (
                    <button
                      key={y}
                      onClick={() => handleYearChange(y)}
                      className={`px-2.5 py-0.5 text-xs font-bold rounded cursor-pointer transition-all ${
                        selectedYear === y
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/80'
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              </div>

              {/* Division Pills */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-semibold uppercase text-[10px] tracking-wider">Div:</span>
                <div className="inline-flex rounded-md shadow-2xs bg-slate-200/60 p-0.5 border border-slate-300">
                  {[StudentDivision.A, StudentDivision.B, StudentDivision.C].map(div => (
                    <button
                      key={div}
                      onClick={() => handleDivisionChange(div)}
                      className={`px-2.5 py-0.5 text-xs font-bold rounded cursor-pointer transition-all ${
                        selectedDivision === div
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/80'
                      }`}
                    >
                      {div}
                    </button>
                  ))}
                </div>
              </div>

              {/* Batch Strength Badge */}
              <span className="bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-mono font-bold px-2.5 py-1 rounded-md">
                {batchStudents.length} Students in Batch
              </span>
            </div>

            {/* View Mode Toggle & Primary Actions */}
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setViewMode('single')}
                  className={`px-3 py-1 text-xs font-bold rounded-md flex items-center gap-1.5 cursor-pointer transition-all ${
                    viewMode === 'single'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>📝 Student Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('roster')}
                  className={`px-3 py-1 text-xs font-bold rounded-md flex items-center gap-1.5 cursor-pointer transition-all ${
                    viewMode === 'roster'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>📋 Class Batch Roster</span>
                  <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded font-mono">
                    {batchStudents.length}
                  </span>
                </button>
              </div>

              {viewMode === 'single' && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsEditMode(!isEditMode)}
                    className={`px-3 py-1 text-xs font-bold rounded-md cursor-pointer transition-colors shadow-2xs ${
                      isEditMode
                        ? 'bg-slate-900 text-white'
                        : 'bg-amber-600 hover:bg-amber-700 text-white'
                    }`}
                  >
                    {isEditMode ? 'Exit Edit' : '✏️ Edit Marks'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAssessment}
                    className="px-3.5 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md shadow-2xs cursor-pointer flex items-center gap-1"
                  >
                    <span>💾 Save & Certify</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Bottom Row: Student Stepper & Quick Roster Search (When in Single View) */}
          {viewMode === 'single' && (
            <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              {/* Student Dropdown + Fast Search Filter */}
              <div className="flex flex-wrap items-center gap-2 flex-1 max-w-2xl">
                <span className="font-bold text-slate-700 uppercase text-[11px] shrink-0">
                  Target Student:
                </span>

                {/* Search / Filter input */}
                <div className="relative shrink-0">
                  <input
                    type="text"
                    value={studentSearchTerm}
                    onChange={e => setStudentSearchTerm(e.target.value)}
                    placeholder="Search roll / name..."
                    className="w-36 sm:w-44 px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                  />
                  {studentSearchTerm && (
                    <button
                      onClick={() => setStudentSearchTerm('')}
                      className="absolute right-2 top-1 text-slate-400 hover:text-slate-600 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Dropdown containing batch students */}
                <select
                  value={student.id}
                  onChange={e => {
                    const target = students.find(s => s.id === e.target.value);
                    if (target) {
                      onSelectStudent(target);
                    }
                  }}
                  className="px-3 py-1 text-xs border border-indigo-300 rounded-md bg-white font-bold text-slate-900 flex-1 min-w-[200px] shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {filteredBatchStudents.map(s => (
                    <option key={s.id} value={s.id}>
                      [{s.rollNumber}] {s.name}
                    </option>
                  ))}
                  {filteredBatchStudents.length === 0 && (
                    <option disabled value="">No students match search filter</option>
                  )}
                </select>
              </div>

              {/* Prev / Next Student Quick Stepper */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={currentStudentIndex <= 0}
                  onClick={handlePrevStudent}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1 ${
                    currentStudentIndex > 0
                      ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 shadow-2xs'
                      : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                  title="Previous Student in Batch"
                >
                  <span>←</span>
                  <span className="hidden sm:inline">Prev</span>
                </button>

                <div className="px-2.5 py-1 bg-white border border-slate-200 rounded-md font-mono text-[11px] font-semibold text-slate-700 tabular-nums shadow-2xs">
                  {currentStudentIndex >= 0 ? currentStudentIndex + 1 : '—'} / {totalInBatch}
                </div>

                <button
                  type="button"
                  disabled={currentStudentIndex < 0 || currentStudentIndex >= totalInBatch - 1}
                  onClick={handleNextStudent}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1 ${
                    currentStudentIndex >= 0 && currentStudentIndex < totalInBatch - 1
                      ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 shadow-2xs'
                      : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                  title="Next Student in Batch"
                >
                  <span className="hidden sm:inline">Next</span>
                  <span>→</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* VIEW MODE 1: CLASS BATCH ROSTER MATRIX */}
        {/* ========================================================================= */}
        {viewMode === 'roster' && (
          <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
            {/* Header info & quick search inside roster */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-50/60 p-4 rounded-xl border border-indigo-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {currentDeptObj?.name} Engineering · {selectedYear} Division {selectedDivision} Class Evaluation Roster
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Complete laboratory continuous assessment registry for {batchStudents.length} enrolled students
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Filter student list..."
                  value={studentSearchTerm}
                  onChange={e => setStudentSearchTerm(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white w-44 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
                <button
                  type="button"
                  onClick={() => handleOpenAiExport('class')}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
                  title="Export complete 3-sheet Excel marks register for all students in this class batch"
                >
                  <span>📥 Export Whole Class ({batchStudents.length})</span>
                </button>
              </div>
            </div>

            {/* Class Batch Metrics Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-slate-500 font-semibold text-[10px] uppercase">Batch Enrolled</span>
                <p className="text-xl font-extrabold text-slate-900 font-mono mt-0.5">{batchStudents.length}</p>
                <p className="text-[11px] text-slate-500">Students in {selectedYear}-{selectedDivision}</p>
              </div>

              <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-slate-500 font-semibold text-[10px] uppercase">Exam Clearance</span>
                <p className="text-xl font-extrabold text-emerald-600 font-mono mt-0.5">
                  {batchStudents.filter(s => {
                    const rec = termWorkRecords.find(t => t.studentId === s.id);
                    return (rec?.eligibilityForExam || 'Eligible') === 'Eligible';
                  }).length}
                </p>
                <p className="text-[11px] text-emerald-600 font-semibold">Clear for MSBTE Exam</p>
              </div>

              <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-slate-500 font-semibold text-[10px] uppercase">Lab Manual Regularity</span>
                <p className="text-xl font-extrabold text-indigo-600 font-mono mt-0.5">92%</p>
                <p className="text-[11px] text-slate-500">Average Experiments Signed</p>
              </div>

              <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-slate-500 font-semibold text-[10px] uppercase">Current Evaluator</span>
                <p className="text-xs font-bold text-slate-900 truncate mt-1">{authenticatedTeacher.name}</p>
                <p className="text-[11px] text-slate-500">Department Faculty</p>
              </div>
            </div>

            {/* Roster Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs bg-white">
              <div className="overflow-x-auto max-h-[50vh]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px] tracking-wider sticky top-0 z-10 border-b border-slate-200">
                    <tr>
                      <th className="px-3.5 py-2.5">Roll No</th>
                      <th className="px-3.5 py-2.5">Student Name</th>
                      <th className="px-3.5 py-2.5">Phone</th>
                      <th className="px-3.5 py-2.5">Manuals Done</th>
                      <th className="px-3.5 py-2.5">Assignments</th>
                      <th className="px-3.5 py-2.5">Viva (/25)</th>
                      <th className="px-3.5 py-2.5">MSBTE Board Status</th>
                      <th className="px-3.5 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBatchStudents.map((st) => {
                      const studentRecord = termWorkRecords.find(t => t.studentId === st.id) || generateTermWorkForStudent(st);
                      const isCurrentlySelected = st.id === student.id;
                      const completedExp = studentRecord.subjects.reduce((acc, s) => acc + s.manual.completedExperiments, 0);
                      const totalExp = studentRecord.subjects.reduce((acc, s) => acc + s.manual.totalExperiments, 0);
                      const submittedAss = studentRecord.subjects.reduce((acc, s) => acc + s.assignments.submitted, 0);
                      const totalAss = studentRecord.subjects.reduce((acc, s) => acc + s.assignments.total, 0);
                      const vivaScore = Math.round(
                        studentRecord.subjects.reduce((acc, s) => acc + s.viva.obtained, 0) / (studentRecord.subjects.length || 1)
                      );

                      return (
                        <tr
                          key={st.id}
                          className={`hover:bg-indigo-50/40 transition-colors ${
                            isCurrentlySelected ? 'bg-indigo-50/70 font-semibold' : ''
                          }`}
                        >
                          <td className="px-3.5 py-2.5 font-mono text-slate-800 font-bold whitespace-nowrap">
                            {st.rollNumber}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-900 font-medium">
                            <div className="flex items-center gap-1.5">
                              <span>{st.name}</span>
                              {isCurrentlySelected && (
                                <span className="text-[10px] bg-indigo-600 text-white px-1.5 py-0.2 rounded font-mono font-bold">
                                  ACTIVE
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-500 font-mono text-[11px]">
                            {st.mobile}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono">
                            <span className={completedExp === totalExp ? 'text-emerald-700 font-bold' : 'text-slate-700'}>
                              {completedExp} / {totalExp}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-slate-700">
                            {submittedAss} / {totalAss}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono font-bold text-indigo-700">
                            {vivaScore} / 25
                          </td>
                          <td className="px-3.5 py-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              studentRecord.eligibilityForExam === 'Eligible'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {studentRecord.eligibilityForExam}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleSelectStudentFromBatch(st)}
                              className="px-2.5 py-1 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-md shadow-2xs cursor-pointer transition-colors"
                            >
                              Grade Student →
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredBatchStudents.length === 0 && (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-slate-500 text-xs">
                          No students found matching your search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW MODE 2: SINGLE STUDENT ASSESSMENT SHEET */}
        {/* ========================================================================= */}
        {viewMode === 'single' && (
          <>
            {/* Student Profile Ribbon */}
            <div className="bg-indigo-50/70 px-5 sm:px-6 py-2.5 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Grading Student:</span>
                <span className="font-bold text-slate-900 text-sm">{student.name}</span>
                <span className="mx-1 text-slate-300">|</span>
                <span className="text-slate-500">Roll:</span>
                <span className="font-mono font-bold text-slate-900">{student.rollNumber}</span>
              </div>
              <div className="flex items-center gap-4 text-slate-600 text-xs">
                <span>Dept: <strong className="text-slate-900">{currentDeptObj?.name || 'Engineering'}</strong></span>
                <span>Year: <strong className="text-slate-900">{student.year}</strong></span>
                <span>Division: <strong className="text-slate-900">{student.division}</strong></span>
                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                  termWork.eligibilityForExam === 'Eligible'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  MSBTE Exam: {termWork.eligibilityForExam}
                </span>
              </div>
            </div>

            {/* Content Area */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
              {saveSuccessMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between shadow-2xs">
                  <span className="flex items-center gap-1.5">
                    <span>✓</span>
                    <span>{saveSuccessMsg}</span>
                  </span>
                  <span className="font-mono text-[11px]">Certified at {new Date().toLocaleTimeString()}</span>
                </div>
              )}

              {/* Official MSBTE Syllabus Information Banner */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">🏛️</span>
                  <div>
                    <p className="font-bold text-slate-900">
                      MSBTE Official Curriculum: {currentDeptObj?.name} ({student.year} - Div {student.division})
                    </p>
                    <p className="text-slate-500 text-[11px]">
                      Continuous laboratory assessment marks aligned with Maharashtra State Board of Technical Education (msbte.gov.in)
                    </p>
                  </div>
                </div>
                <a
                  href="https://msbte.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 underline flex items-center gap-1"
                >
                  <span>Visit MSBTE Portal (msbte.gov.in)</span>
                  <span>↗</span>
                </a>
              </div>

              {/* Quick Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg border border-slate-200 bg-white shadow-2xs">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Lab Manuals</p>
                  <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                    {completedExperiments} / {totalExperiments}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Experiments Signed</p>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white shadow-2xs">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Assignments</p>
                  <p className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-1">
                    {submittedAssignments} / {totalAssignments}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Tutorials Submitted</p>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white shadow-2xs">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Avg Viva Score</p>
                  <p className="text-xl font-bold text-indigo-600 font-mono tabular-nums mt-1">
                    {avgVivaMarks} <span className="text-xs text-slate-500 font-normal">/ 25</span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Oral & Viva Voce</p>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-white shadow-2xs">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Notebooks</p>
                  <p className="text-xl font-bold text-emerald-600 mt-1">
                    {termWork.subjects.filter(s => s.notebook.checked).length} / {termWork.subjects.length}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Faculty Certified</p>
                </div>
              </div>

              {/* Subject Navigation Tabs */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    MSBTE Prescribed Subjects ({termWork.subjects.length} Courses)
                  </label>
                  <span className="text-[11px] text-slate-500 font-mono">
                    Select course to evaluate
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
                  {termWork.subjects.map(sub => {
                    const isActive = sub.subjectCode === activeSubject?.subjectCode;
                    return (
                      <button
                        key={sub.subjectCode}
                        onClick={() => setSelectedSubjectCode(sub.subjectCode)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          isActive
                            ? 'bg-indigo-600 text-white shadow-xs font-semibold'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {sub.subjectName} [{sub.subjectCode}]
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Subject Detailed Breakdown */}
              {activeSubject && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900">
                      {activeSubject.subjectName} <span className="text-xs text-slate-500 font-mono">[{activeSubject.subjectCode}]</span>
                    </h3>
                    <span className="text-xs text-indigo-700 bg-indigo-50 font-semibold px-2 py-0.5 rounded border border-indigo-100">
                      Course Code: {activeSubject.subjectCode}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* 1. Laboratory Manual Assessment */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          1. Laboratory Manual & Experiments
                        </h4>
                        {isEditMode ? (
                          <select
                            value={activeSubject.manual.status}
                            onChange={e => updateActiveSubject(s => ({
                              ...s,
                              manual: { ...s.manual, status: e.target.value as any }
                            }))}
                            className="text-xs border border-slate-300 rounded px-2 py-0.5 bg-white font-medium cursor-pointer"
                          >
                            <option value="Completed">Completed</option>
                            <option value="Pending Verification">Pending Verification</option>
                            <option value="Incomplete">Incomplete</option>
                          </select>
                        ) : (
                          <span className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                            activeSubject.manual.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {activeSubject.manual.status}
                          </span>
                        )}
                      </div>
                      <div className="mt-3 space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-600">Total Prescribed Experiments:</span>
                          <strong className="font-mono">{activeSubject.manual.totalExperiments}</strong>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-600">Completed & Signed:</span>
                          {isEditMode ? (
                            <input
                              type="number"
                              min={0}
                              max={10}
                              value={activeSubject.manual.completedExperiments}
                              onChange={e => updateActiveSubject(s => ({
                                ...s,
                                manual: { ...s.manual, completedExperiments: parseInt(e.target.value) || 0 }
                              }))}
                              className="w-16 px-2 py-0.5 border border-slate-300 rounded font-mono text-right"
                            />
                          ) : (
                            <strong className="font-mono text-indigo-700">{activeSubject.manual.completedExperiments}</strong>
                          )}
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-1">
                          <div
                            className="bg-indigo-600 h-full rounded-full transition-all"
                            style={{
                              width: `${(activeSubject.manual.completedExperiments / activeSubject.manual.totalExperiments) * 100}%`
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* 2. Assignments & Tutorials */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          2. Assignment Submissions
                        </h4>
                        {isEditMode ? (
                          <div className="flex items-center gap-1 text-xs">
                            <span>Score:</span>
                            <input
                              type="number"
                              min={0}
                              max={125}
                              value={activeSubject.assignments.score}
                              onChange={e => updateActiveSubject(s => ({
                                ...s,
                                assignments: { ...s.assignments, score: parseInt(e.target.value) || 0 }
                              }))}
                              className="w-14 px-1.5 py-0.5 border border-slate-300 rounded font-mono text-right text-xs"
                            />
                            <span>/ 125</span>
                          </div>
                        ) : (
                          <span className="text-[11px] font-mono font-bold text-indigo-700">
                            Score: {activeSubject.assignments.score} / {activeSubject.assignments.maxScore}
                          </span>
                        )}
                      </div>
                      <div className="mt-3 space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-600">Total Assignments:</span>
                          <strong className="font-mono">{activeSubject.assignments.total}</strong>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-600">Submitted on Time:</span>
                          {isEditMode ? (
                            <input
                              type="number"
                              min={0}
                              max={5}
                              value={activeSubject.assignments.submitted}
                              onChange={e => updateActiveSubject(s => ({
                                ...s,
                                assignments: { ...s.assignments, submitted: parseInt(e.target.value) || 0 }
                              }))}
                              className="w-16 px-2 py-0.5 border border-slate-300 rounded font-mono text-right"
                            />
                          ) : (
                            <strong className="font-mono text-emerald-600">{activeSubject.assignments.submitted}</strong>
                          )}
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-1">
                          <div
                            className="bg-emerald-500 h-full rounded-full transition-all"
                            style={{
                              width: `${(activeSubject.assignments.submitted / activeSubject.assignments.total) * 100}%`
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* 3. Class Notebook & Theory Regularity */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          3. Notebook & Notes Check
                        </h4>
                        {isEditMode ? (
                          <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={activeSubject.notebook.checked}
                              onChange={e => updateActiveSubject(s => ({
                                ...s,
                                notebook: { ...s.notebook, checked: e.target.checked }
                              }))}
                              className="rounded text-indigo-600"
                            />
                            <span>Verified & Signed</span>
                          </label>
                        ) : (
                          <span className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                            activeSubject.notebook.checked ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {activeSubject.notebook.checked ? 'Verified & Signed' : 'Pending Signature'}
                          </span>
                        )}
                      </div>
                      <div className="mt-3 text-xs space-y-1.5">
                        <p className="text-slate-600">
                          Last Verified: <span className="font-mono text-slate-800">{activeSubject.notebook.lastCheckedDate}</span>
                        </p>
                        {isEditMode ? (
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-0.5">Teacher Remark on Notebook:</label>
                            <input
                              type="text"
                              value={activeSubject.notebook.remarks}
                              onChange={e => updateActiveSubject(s => ({
                                ...s,
                                notebook: { ...s.notebook, remarks: e.target.value }
                              }))}
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                            />
                          </div>
                        ) : (
                          <p className="text-slate-600">
                            Teacher Remark: <span className="italic text-slate-800">{activeSubject.notebook.remarks}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* 4. Micro-Project / Capstone */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          4. Micro-Project Assessment
                        </h4>
                        {isEditMode ? (
                          <div className="flex items-center gap-1 text-xs">
                            <span>Marks:</span>
                            <input
                              type="number"
                              min={0}
                              max={25}
                              value={activeSubject.microProject.marks}
                              onChange={e => updateActiveSubject(s => ({
                                ...s,
                                microProject: { ...s.microProject, marks: parseInt(e.target.value) || 0 }
                              }))}
                              className="w-14 px-1.5 py-0.5 border border-slate-300 rounded font-mono text-right text-xs"
                            />
                            <span>/ 25</span>
                          </div>
                        ) : (
                          <span className="text-[11px] font-mono font-bold text-slate-900">
                            {activeSubject.microProject.marks} / {activeSubject.microProject.maxMarks} Marks
                          </span>
                        )}
                      </div>
                      <div className="mt-3 text-xs space-y-1.5">
                        {isEditMode ? (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              value={activeSubject.microProject.title}
                              onChange={e => updateActiveSubject(s => ({
                                ...s,
                                microProject: { ...s.microProject, title: e.target.value }
                              }))}
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-medium"
                              placeholder="Project title..."
                            />
                            <div className="flex items-center gap-2">
                              <span className="text-slate-500">Status:</span>
                              <select
                                value={activeSubject.microProject.status}
                                onChange={e => updateActiveSubject(s => ({
                                  ...s,
                                  microProject: { ...s.microProject, status: e.target.value as any }
                                }))}
                                className="text-xs border border-slate-300 rounded px-2 py-0.5 bg-white font-medium cursor-pointer"
                              >
                                <option value="Approved">Approved</option>
                                <option value="Under Review">Under Review</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Submitted">Submitted</option>
                              </select>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="font-medium text-slate-900">{activeSubject.microProject.title}</p>
                            <p className="text-slate-600">
                              Guide: <span className="font-medium text-slate-800">{activeSubject.microProject.guideTeacher}</span>
                            </p>
                            <div className="flex items-center gap-2 pt-1">
                              <span className="text-[10px] text-slate-500 uppercase">Status:</span>
                              <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                                {activeSubject.microProject.status}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 5. Viva Voce & Oral Examination */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-white md:col-span-2">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                          5. Viva Voce & Practical Oral Evaluation
                        </h4>
                        {isEditMode ? (
                          <div className="flex items-center gap-3 text-xs">
                            <div className="flex items-center gap-1">
                              <span>Viva:</span>
                              <input
                                type="number"
                                min={0}
                                max={25}
                                value={activeSubject.viva.obtained}
                                onChange={e => updateActiveSubject(s => ({
                                  ...s,
                                  viva: { ...s.viva, obtained: parseInt(e.target.value) || 0 }
                                }))}
                                className="w-12 px-1.5 py-0.5 border border-slate-300 rounded font-mono text-right"
                              />
                              <span>/ 25</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <span>Oral:</span>
                              <input
                                type="number"
                                min={0}
                                max={25}
                                value={activeSubject.oral.obtained}
                                onChange={e => updateActiveSubject(s => ({
                                  ...s,
                                  oral: { ...s.oral, obtained: parseInt(e.target.value) || 0 }
                                }))}
                                className="w-12 px-1.5 py-0.5 border border-slate-300 rounded font-mono text-right"
                              />
                              <span>/ 25</span>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-4 text-xs font-mono font-bold">
                            <span className="text-indigo-700">Viva: {activeSubject.viva.obtained} / {activeSubject.viva.maxMarks}</span>
                            <span className="text-slate-400">|</span>
                            <span className="text-emerald-700">Oral: {activeSubject.oral.obtained} / {activeSubject.oral.maxMarks}</span>
                          </div>
                        )}
                      </div>
                      <div className="mt-3 text-xs">
                        {isEditMode ? (
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-0.5">Examiner Viva Feedback:</label>
                            <input
                              type="text"
                              value={activeSubject.viva.feedback}
                              onChange={e => updateActiveSubject(s => ({
                                ...s,
                                viva: { ...s.viva, feedback: e.target.value }
                              }))}
                              className="w-full px-2 py-1 border border-slate-300 rounded text-xs"
                              placeholder="Feedback on practical understanding and viva defense..."
                            />
                          </div>
                        ) : (
                          <p className="text-slate-600">
                            Examiner Feedback: <span className="italic text-slate-800">{activeSubject.viva.feedback}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Teacher Academic Certification & Official Remarks Box */}
              <div className="p-5 bg-gradient-to-br from-slate-50 to-indigo-50/30 rounded-xl border border-indigo-100 space-y-3">
                <div className="flex items-center justify-between border-b border-indigo-100 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base">✍️</span>
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Academic Assessment Certification & Faculty Remarks
                    </h4>
                  </div>
                  <span className="text-[10px] bg-indigo-100 text-indigo-800 font-mono font-semibold px-2 py-0.5 rounded">
                    Verified: {termWork.evaluationDate}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Report Prepared & Evaluated By</p>
                    <p className="font-bold text-slate-900 text-sm mt-0.5">{termWork.evaluatedByTeacherName}</p>
                    <p className="text-slate-500 text-[11px]">{termWork.teacherDesignation}</p>
                    <p className="text-emerald-600 text-[10px] font-semibold mt-1">✓ Term Work Certified</p>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Verified & Approved By</p>
                    <p className="font-bold text-slate-900 text-sm mt-0.5">{termWork.verifiedByHodName}</p>
                    <p className="text-slate-500 text-[11px]">Academic Department In-Charge</p>
                    <p className="text-indigo-600 text-[10px] font-semibold mt-1">✓ HOD Verification Confirmed</p>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-2xs">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Board Clearance Authority</p>
                    <p className="font-bold text-slate-900 text-sm mt-0.5">Office of Principal & Dean</p>
                    <p className="text-slate-500 text-[11px]">Board Examination Controller</p>
                    {isEditMode ? (
                      <select
                        value={termWork.eligibilityForExam}
                        onChange={e => setTermWork(prev => ({
                          ...prev,
                          eligibilityForExam: e.target.value as any
                        }))}
                        className="mt-1 text-xs border border-slate-300 rounded px-1.5 py-0.5 bg-white font-medium cursor-pointer"
                      >
                        <option value="Eligible">Eligible</option>
                        <option value="Provisional">Provisional</option>
                        <option value="Detained">Detained</option>
                      </select>
                    ) : (
                      <p className={`text-[10px] font-semibold mt-1 ${
                        termWork.eligibilityForExam === 'Eligible' ? 'text-emerald-600' : 'text-amber-600'
                      }`}>
                        Status: {termWork.eligibilityForExam}
                      </p>
                    )}
                  </div>
                </div>

                <div className="p-3 bg-white rounded-lg border border-slate-200 text-xs">
                  <p className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Official Faculty Advisor Academic Remarks:
                  </p>
                  {isEditMode ? (
                    <textarea
                      rows={2}
                      value={termWork.overallRemarks}
                      onChange={e => setTermWork(prev => ({ ...prev, overallRemarks: e.target.value }))}
                      className="w-full mt-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    />
                  ) : (
                    <p className="text-slate-700 italic mt-1 leading-relaxed">
                      "{termWork.overallRemarks}"
                    </p>
                  )}
                </div>

                {isEditMode && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={currentStudentIndex <= 0}
                        onClick={handlePrevStudent}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        ← Prev Student
                      </button>
                      <button
                        type="button"
                        disabled={currentStudentIndex < 0 || currentStudentIndex >= totalInBatch - 1}
                        onClick={handleNextStudent}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Next Student →
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveAssessment}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-xs cursor-pointer flex items-center gap-1.5"
                    >
                      <span>💾 Save & Certify MSBTE Term Work</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Modal Footer */}
        <div className="bg-slate-50 px-5 sm:px-6 py-3 border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <span className="text-slate-500 hidden sm:inline">
            MSBTE Official Assessment Register · {currentDeptObj?.name} {selectedYear}-{selectedDivision}
          </span>
          <div className="flex items-center gap-2 sm:gap-3 ml-auto">
            {viewMode === 'single' && (
              <button
                onClick={() => setViewMode('roster')}
                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold rounded-lg transition-colors cursor-pointer"
              >
                📋 View Class Roster ({batchStudents.length})
              </button>
            )}

            {/* AI AUDIT & EXPORT EXCEL FUNCTION (Replaces Print / Save PDF) */}
            <button
              type="button"
              onClick={() => handleOpenAiExport(viewMode === 'roster' ? 'class' : 'active')}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <span>✨ AI Audit & Export Excel (.xlsx)</span>
              <span className="text-[10px] bg-emerald-800 text-emerald-200 px-1.5 py-0.5 rounded font-mono font-semibold">
                Active / Class
              </span>
            </button>

            <button
              onClick={onClose}
              className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* AI STATUTORY TERMS AUDIT & PROPER EXCEL EXPORTER DIALOG */}
      {/* ========================================================================= */}
      {showAiExportModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-5 bg-slate-900/75 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Dialog Header */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-6 py-4 flex items-center justify-between shrink-0 border-b border-indigo-900/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-white flex items-center justify-center text-lg font-bold shadow-xs">
                  ✨
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold">MSBTE Statutory Terms & AI Academic Audit</h3>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Gemini AI Engine
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Official Maharashtra State Board continuous assessment audit & multi-sheet Excel (.xlsx) export
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAiExportModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-md text-sm cursor-pointer"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {/* Dialog Body */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1 text-xs">
              
              {/* EXPORT SCOPE SELECTOR: Active Student vs Whole Class */}
              <div className="bg-slate-100 p-1.5 rounded-xl border border-slate-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchExportScope('active')}
                    className={`px-3.5 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                      exportScope === 'active'
                        ? 'bg-white text-indigo-900 shadow-xs border border-indigo-200 ring-2 ring-indigo-500/20'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-left">
                      <span className="text-base">👤</span>
                      <div>
                        <span className="block font-bold">Active Student Only</span>
                        <span className="block text-[10px] text-slate-500 font-normal truncate max-w-[170px]">
                          {student.name} ({student.rollNumber})
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-mono font-semibold">
                      2 Sheets
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSwitchExportScope('class')}
                    className={`px-3.5 py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                      exportScope === 'class'
                        ? 'bg-white text-indigo-900 shadow-xs border border-indigo-200 ring-2 ring-indigo-500/20'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-left">
                      <span className="text-base">👥</span>
                      <div>
                        <span className="block font-bold">Whole Class Batch</span>
                        <span className="block text-[10px] text-slate-500 font-normal truncate max-w-[170px]">
                          {currentDeptObj?.name} {selectedYear}-Div {selectedDivision} ({batchStudents.length} Students)
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-mono font-semibold">
                      3 Sheets Master
                    </span>
                  </button>
                </div>
              </div>

              {/* ========================================================================= */}
              {/* SCOPE 1: ACTIVE STUDENT VIEW */}
              {/* ========================================================================= */}
              {exportScope === 'active' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  {/* Student Context Strip */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-slate-500">Target Student: </span>
                      <strong className="text-slate-900 text-sm">{student.name}</strong>
                      <span className="mx-2 text-slate-300">|</span>
                      <span className="text-slate-500">Roll: </span>
                      <strong className="font-mono text-slate-900">{student.rollNumber}</strong>
                    </div>
                    <div className="text-slate-600">
                      <span>Class: <strong>{currentDeptObj?.name} {student.year}-{student.division}</strong></span>
                    </div>
                  </div>

                  {/* Loading State */}
                  {isAnalyzing && (
                    <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
                      <div className="w-10 h-10 border-3 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          Auditing Candidate against MSBTE Statutory Terms...
                        </h4>
                        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                          Analyzing 75% lab experiment completion, assignments, notebook signatures, and viva scores.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Error State */}
                  {aiError && !isAnalyzing && (
                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 space-y-2">
                      <p className="font-bold flex items-center gap-1.5">
                        <span>⚠️</span>
                        <span>AI Audit Notice</span>
                      </p>
                      <p className="text-xs">{aiError}</p>
                      <button
                        onClick={runAiAudit}
                        className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-md font-bold text-xs cursor-pointer mt-1"
                      >
                        Retry Audit
                      </button>
                    </div>
                  )}

                  {/* Audit Content View */}
                  {aiAnalysis && !isAnalyzing && (
                    <div className="space-y-4">
                      {/* Executive Summary Card */}
                      <div className={`p-4 rounded-xl border ${
                        aiAnalysis.boardExamEligibility === 'Eligible'
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-amber-50/70 border-amber-200'
                      }`}>
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/60 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                              Auditor Clearance Status:
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-extrabold ${
                              aiAnalysis.boardExamEligibility === 'Eligible'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-amber-600 text-white'
                            }`}>
                              {aiAnalysis.boardExamEligibility} for MSBTE Exam
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-slate-600 font-mono">
                            Rating: {aiAnalysis.overallComplianceRating}
                          </span>
                        </div>
                        <p className="text-xs text-slate-800 leading-relaxed font-medium">
                          {aiAnalysis.complianceSummary}
                        </p>
                      </div>

                      {/* Mandatory Statutory Terms Checklist Table */}
                      <div>
                        <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2">
                          Mandatory Regulatory Terms & Conditions Audit
                        </h4>
                        <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                          <table className="w-full text-left text-xs divide-y divide-slate-200">
                            <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                              <tr>
                                <th className="px-3 py-2">Statutory Term</th>
                                <th className="px-3 py-2">Board Norm Threshold</th>
                                <th className="px-3 py-2">Student Metric</th>
                                <th className="px-3 py-2">Audit Status</th>
                                <th className="px-3 py-2">Observation</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {aiAnalysis.statutoryTermsAudit.map((term, i) => (
                                <tr key={i} className="hover:bg-slate-50">
                                  <td className="px-3 py-2.5 font-bold text-slate-800 whitespace-nowrap">
                                    {term.termName}
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-600 font-mono text-[11px]">
                                    {term.requiredThreshold}
                                  </td>
                                  <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                                    {term.studentMetric}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                      term.status.toLowerCase() === 'passed'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}>
                                      {term.status}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-600 text-[11px] leading-tight">
                                    {term.auditorObservation}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Strengths & Deficits Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-1">
                          <p className="font-bold text-emerald-900 uppercase text-[11px] flex items-center gap-1.5">
                            <span>✓</span>
                            <span>Key Academic Strengths:</span>
                          </p>
                          <ul className="space-y-0.5 text-slate-700 list-disc list-inside text-[11px]">
                            {aiAnalysis.keyStrengths.map((str, idx) => (
                              <li key={idx}>{str}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl space-y-1">
                          <p className="font-bold text-amber-900 uppercase text-[11px] flex items-center gap-1.5">
                            <span>⚠️</span>
                            <span>Compliance Alerts & Deficits:</span>
                          </p>
                          {aiAnalysis.identifiedRisksOrDeficits.length > 0 ? (
                            <ul className="space-y-0.5 text-slate-700 list-disc list-inside text-[11px]">
                              {aiAnalysis.identifiedRisksOrDeficits.map((risk, idx) => (
                                <li key={idx}>{risk}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-slate-600 text-[11px] italic">
                              No regulatory deficits flagged. Candidate meets all continuous assessment standards.
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Mandatory Action Plan */}
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                        <p className="font-bold text-slate-800 uppercase text-[11px]">
                          Mandatory Actions Prior to Board Hall Ticket Grant:
                        </p>
                        <ol className="space-y-0.5 text-slate-700 list-decimal list-inside text-[11px]">
                          {aiAnalysis.actionPlanBeforeSubmission.map((action, idx) => (
                            <li key={idx}>{action}</li>
                          ))}
                        </ol>
                      </div>

                      {/* Official Certification Note */}
                      <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-xl text-[11px] text-slate-700 space-y-1">
                        <p className="font-bold text-indigo-950 uppercase text-[10px]">
                          Official Faculty & Auditor Certification Remark:
                        </p>
                        <p className="italic leading-relaxed">
                          "{aiAnalysis.officialCertificationRemark}"
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ========================================================================= */}
              {/* SCOPE 2: WHOLE CLASS BATCH VIEW */}
              {/* ========================================================================= */}
              {exportScope === 'class' && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  {/* Class Batch Context Strip */}
                  <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-slate-500">Academic Program: </span>
                      <strong className="text-slate-900 text-sm">Department of {currentDeptObj?.name} Engineering</strong>
                      <span className="mx-2 text-slate-300">|</span>
                      <span className="text-slate-500">Batch: </span>
                      <strong className="text-indigo-900">{selectedYear} - Division {selectedDivision}</strong>
                    </div>
                    <div className="text-slate-600">
                      <span className="font-bold font-mono text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200">
                        {batchStudents.length} Enrolled Candidates
                      </span>
                    </div>
                  </div>

                  {/* Batch Summary Metric Chips */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs">
                      <span className="text-[10px] uppercase font-bold text-slate-500">Batch Candidates</span>
                      <p className="text-lg font-bold text-slate-900 font-mono mt-0.5">{batchStudents.length}</p>
                    </div>
                    <div className="p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs">
                      <span className="text-[10px] uppercase font-bold text-slate-500">Exam Clearance</span>
                      <p className="text-lg font-bold text-emerald-600 font-mono mt-0.5">
                        {batchStudents.filter(s => {
                          const r = termWorkRecords.find(t => t.studentId === s.id);
                          return (r?.eligibilityForExam || 'Eligible') === 'Eligible';
                        }).length} Clear
                      </p>
                    </div>
                    <div className="p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs">
                      <span className="text-[10px] uppercase font-bold text-slate-500">Lab Experiments</span>
                      <p className="text-lg font-bold text-indigo-600 font-mono mt-0.5">92% Done</p>
                    </div>
                    <div className="p-2.5 bg-white border border-slate-200 rounded-lg shadow-2xs">
                      <span className="text-[10px] uppercase font-bold text-slate-500">Excel Export Format</span>
                      <p className="text-xs font-bold text-emerald-700 mt-1">3 Sheets Master</p>
                    </div>
                  </div>

                  {/* Loading State */}
                  {isClassAnalyzing && (
                    <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
                      <div className="w-10 h-10 border-3 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          Auditing Entire Class Batch against MSBTE Statutory Regulations...
                        </h4>
                        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                          Evaluating class-wide experiment regularity, continuous assignments, theory notebook signatures, and oral viva standards for all {batchStudents.length} candidates.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Error State */}
                  {classAiError && !isClassAnalyzing && (
                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 space-y-2">
                      <p className="font-bold flex items-center gap-1.5">
                        <span>⚠️</span>
                        <span>Class AI Audit Notice</span>
                      </p>
                      <p className="text-xs">{classAiError}</p>
                      <button
                        onClick={runClassAiAudit}
                        className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-md font-bold text-xs cursor-pointer mt-1"
                      >
                        Retry Class Audit
                      </button>
                    </div>
                  )}

                  {/* Class Audit Content View */}
                  {classAiAnalysis && !isClassAnalyzing && (
                    <div className="space-y-4">
                      {/* Executive Summary Card */}
                      <div className={`p-4 rounded-xl border ${
                        classAiAnalysis.overallComplianceRating === 'Compliant'
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-indigo-50/70 border-indigo-200'
                      }`}>
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/60 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                              Batch Clearance Status:
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full font-mono text-xs font-extrabold bg-emerald-600 text-white">
                              {classAiAnalysis.totalEligible} / {batchStudents.length} Eligible
                            </span>
                            {classAiAnalysis.totalProvisional > 0 && (
                              <span className="px-2 py-0.5 rounded-full font-mono text-xs font-extrabold bg-amber-500 text-white">
                                {classAiAnalysis.totalProvisional} Provisional
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-slate-600 font-mono">
                            Compliance: {classAiAnalysis.overallComplianceRating}
                          </span>
                        </div>
                        <p className="text-xs text-slate-800 leading-relaxed font-medium">
                          {classAiAnalysis.complianceSummary}
                        </p>
                      </div>

                      {/* Class Statutory Terms Table */}
                      <div>
                        <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2">
                          Class-Wide Regulatory Terms & Statutory Standards Checklist
                        </h4>
                        <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                          <table className="w-full text-left text-xs divide-y divide-slate-200">
                            <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                              <tr>
                                <th className="px-3 py-2">Board Regulatory Term</th>
                                <th className="px-3 py-2">Prescribed Board Norm</th>
                                <th className="px-3 py-2">Class Cohort Metric</th>
                                <th className="px-3 py-2">Status</th>
                                <th className="px-3 py-2">Auditor Observation</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {classAiAnalysis.statutoryTermsAudit.map((term, i) => (
                                <tr key={i} className="hover:bg-slate-50">
                                  <td className="px-3 py-2.5 font-bold text-slate-800 whitespace-nowrap">
                                    {term.termName}
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-600 font-mono text-[11px]">
                                    {term.requiredThreshold}
                                  </td>
                                  <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                                    {term.classMetric}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-emerald-100 text-emerald-800">
                                      {term.status}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 text-slate-600 text-[11px] leading-tight">
                                    {term.auditorObservation}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Strengths & Deficits Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-1">
                          <p className="font-bold text-emerald-900 uppercase text-[11px] flex items-center gap-1.5">
                            <span>✓</span>
                            <span>Key Batch Academic Strengths:</span>
                          </p>
                          <ul className="space-y-0.5 text-slate-700 list-disc list-inside text-[11px]">
                            {classAiAnalysis.keyStrengths.map((str, idx) => (
                              <li key={idx}>{str}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl space-y-1">
                          <p className="font-bold text-amber-900 uppercase text-[11px] flex items-center gap-1.5">
                            <span>⚠️</span>
                            <span>Identified Risks & Defaulter Students:</span>
                          </p>
                          {classAiAnalysis.identifiedRisksOrDeficits.length > 0 ? (
                            <ul className="space-y-0.5 text-slate-700 list-disc list-inside text-[11px]">
                              {classAiAnalysis.identifiedRisksOrDeficits.map((risk, idx) => (
                                <li key={idx}>{risk}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-slate-600 text-[11px] italic">
                              No regulatory deficits flagged across this class batch.
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Remedial Action Plan */}
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                        <p className="font-bold text-slate-800 uppercase text-[11px]">
                          Mandatory Remedial Actions Prior to Final Board Marks Submission:
                        </p>
                        <ol className="space-y-0.5 text-slate-700 list-decimal list-inside text-[11px]">
                          {classAiAnalysis.actionPlanBeforeSubmission.map((action, idx) => (
                            <li key={idx}>{action}</li>
                          ))}
                        </ol>
                      </div>

                      {/* Institutional Endorsement */}
                      <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-xl text-[11px] text-slate-700 space-y-1">
                        <p className="font-bold text-indigo-950 uppercase text-[10px]">
                          Official Institutional Certification & Endorsement:
                        </p>
                        <p className="italic leading-relaxed">
                          "{classAiAnalysis.officialCertificationRemark}"
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>

            {/* Dialog Footer Actions */}
            <div className="bg-slate-100 px-6 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={exportScope === 'active' ? runAiAudit : runClassAiAudit}
                disabled={isAnalyzing || isClassAnalyzing}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50 transition-colors"
              >
                🔄 Re-Run {exportScope === 'active' ? 'Student' : 'Class'} AI Audit
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAiExportModal(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>

                {/* Main Download Certified Excel Button */}
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  disabled={isDownloadingExcel}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  <span>
                    📥 Download {exportScope === 'active' ? 'Active Student' : 'Whole Class'} Excel (.xlsx)
                  </span>
                  <span className="text-[10px] bg-emerald-800 text-emerald-200 px-1.5 py-0.5 rounded font-mono font-semibold">
                    {exportScope === 'active' ? '2 Sheets' : `${batchStudents.length} Students · 3 Sheets`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default TermWorkModal;
