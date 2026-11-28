import React from 'react';
import { Teacher, Department } from '../types';
import Card from './common/Card';

interface TeacherProfileProps {
  teacher: Teacher;
  departments: Department[];
}

const TeacherProfile: React.FC<TeacherProfileProps> = ({ teacher, departments }) => {
  const assignedDepartments = teacher.departments
    .map(deptId => departments.find(d => d.id === deptId)?.name)
    .filter(Boolean);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">Faculty Profile</h1>
        <p className="text-xs sm:text-sm text-slate-500">Official institutional identity and department assignments</p>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 pb-6 border-b border-slate-100">
          <img
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl ring-4 ring-emerald-500/20 object-cover shadow-sm shrink-0"
            src={`https://ui-avatars.com/api/?name=${encodeURIComponent(teacher.name)}&background=0f172a&color=fff&bold=true&size=128`}
            alt={`${teacher.name}'s avatar`}
          />
          <div className="text-center sm:text-left flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1.5">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{teacher.name}</h2>
              <span className="text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 px-2 py-0.5 rounded-full font-semibold">
                {teacher.role}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">AMS Polytechnic · MSBTE Affiliated Faculty</p>
          </div>
        </div>
        
        <div className="pt-6">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4">
              <dt className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Teacher Code</dt>
              <dd className="mt-1.5 text-base sm:text-lg font-mono font-bold text-slate-900">{teacher.teacherCode}</dd>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4">
              <dt className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Mobile Number</dt>
              <dd className="mt-1.5 text-base sm:text-lg font-mono font-bold text-slate-900">{teacher.mobile}</dd>
            </div>
            <div className="sm:col-span-2 bg-slate-50 border border-slate-200/80 rounded-xl p-4">
              <dt className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Assigned Departments</dt>
              <dd className="flex flex-wrap gap-2">
                {assignedDepartments.length > 0 ? (
                  assignedDepartments.map(deptName => (
                    <span key={deptName} className="px-3 py-1 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl shadow-2xs">
                      🏛️ {deptName}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">No departments assigned.</span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </Card>
    </div>
  );
};

export default TeacherProfile;