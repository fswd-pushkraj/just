import React, { useState, useEffect } from 'react';
import { Student, UserRole, StudentYear, StudentDivision } from '../../types';
import { MOCK_DEPARTMENTS } from '../../constants';
import { UploadIcon, DownloadIcon } from './Icons';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (newStudents: Student[]) => void;
  existingStudents: Student[];
}

const BulkImportModal: React.FC<BulkImportModalProps> = ({ isOpen, onClose, onImport, existingStudents }) => {
    const [file, setFile] = useState<File | null>(null);
    const [errors, setErrors] = useState<string[]>([]);
    const [successMessage, setSuccessMessage] = useState<string>('');
    const [isProcessing, setIsProcessing] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setFile(null);
            setErrors([]);
            setSuccessMessage('');
            setIsProcessing(false);
        }
    }, [isOpen]);

    const handleDownloadTemplate = () => {
        const headers = "rollNumber,name,mobile,departmentId,year,division";
        const exampleRow = "ME-TY-C-19,Test Student,1234567890,c1,TY,C";
        
        const instructions = [
            "# INSTRUCTIONS",
            "# ------------",
            "# 1. Do not change the headers in the first row.",
            "# 2. Ensure each student has a unique rollNumber and mobile number.",
            "# 3. Use the exact 'departmentId', 'year', and 'division' values as specified below.",
            "#",
            "# Valid departmentId values:",
            ...MOCK_DEPARTMENTS.map(d => `#   ${d.id}: ${d.name}`),
            "#",
            `# Valid year values: ${Object.values(StudentYear).join(', ')}`,
            `# Valid division values: ${Object.values(StudentDivision).join(', ')}`,
        ];

        const csvContent = [headers, exampleRow, "", ...instructions].join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "student_import_template.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setErrors([]);
        setSuccessMessage('');
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const processImport = () => {
        if (!file) {
            setErrors(['Please select a file to import.']);
            return;
        }

        setIsProcessing(true);
        setErrors([]);
        setSuccessMessage('');

        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            const rows = text.split('\n').map(row => row.trim()).filter(row => row && !row.startsWith('#'));
            
            const headerRow = rows.shift()?.split(',').map(h => h.trim()) || [];
            const expectedHeaders = ["rollNumber", "name", "mobile", "departmentId", "year", "division"];
            if (JSON.stringify(headerRow) !== JSON.stringify(expectedHeaders)) {
                setErrors([`Invalid CSV headers. Expected: ${expectedHeaders.join(',')}`]);
                setIsProcessing(false);
                return;
            }

            const newStudents: Student[] = [];
            const validationErrors: string[] = [];
            const allMobiles = new Set(existingStudents.map(s => s.mobile));
            const allRollNumbers = new Set(existingStudents.map(s => s.rollNumber));

            rows.forEach((rowStr, index) => {
                const row = rowStr.split(',').map(v => v.trim());
                if (row.length !== expectedHeaders.length) {
                    validationErrors.push(`Row ${index + 2}: Incorrect number of columns. Expected ${expectedHeaders.length}, found ${row.length}.`);
                    return;
                }

                const [rollNumber, name, mobile, departmentId, year, division] = row;
                
                // --- Validation ---
                if (!rollNumber) validationErrors.push(`Row ${index + 2}: rollNumber is required.`);
                else if (allRollNumbers.has(rollNumber)) validationErrors.push(`Row ${index + 2}: rollNumber '${rollNumber}' already exists.`);

                if (!name) validationErrors.push(`Row ${index + 2}: name is required.`);
                
                if (!mobile) validationErrors.push(`Row ${index + 2}: mobile is required.`);
                else if (!/^\d{10}$/.test(mobile)) validationErrors.push(`Row ${index + 2}: mobile '${mobile}' must be 10 digits.`);
                else if (allMobiles.has(mobile)) validationErrors.push(`Row ${index + 2}: mobile '${mobile}' already exists.`);
                
                if (!departmentId) validationErrors.push(`Row ${index + 2}: departmentId is required.`);
                else if (!MOCK_DEPARTMENTS.some(d => d.id === departmentId)) validationErrors.push(`Row ${index + 2}: departmentId '${departmentId}' is invalid.`);
                
                if (!year) validationErrors.push(`Row ${index + 2}: year is required.`);
                else if (!Object.values(StudentYear).includes(year as StudentYear)) validationErrors.push(`Row ${index + 2}: year '${year}' is invalid.`);
                
                if (!division) validationErrors.push(`Row ${index + 2}: division is required.`);
                else if (!Object.values(StudentDivision).includes(division as StudentDivision)) validationErrors.push(`Row ${index + 2}: division '${division}' is invalid.`);
                
                if (validationErrors.length > errors.length) return;

                const newStudent: Student = {
                    id: `s-${Date.now()}-${index}`,
                    role: UserRole.Student,
                    rollNumber, name, mobile, departmentId, 
                    year: year as StudentYear, 
                    division: division as StudentDivision
                };
                newStudents.push(newStudent);
                allMobiles.add(mobile);
                allRollNumbers.add(rollNumber);
            });

            if (validationErrors.length > 0) {
                setErrors(validationErrors);
            } else {
                onImport(newStudents);
                setSuccessMessage(`${newStudents.length} students were successfully imported!`);
                setFile(null);
            }
            setIsProcessing(false);
        };
        
        reader.onerror = () => {
            setErrors(['Failed to read the file.']);
            setIsProcessing(false);
        };

        reader.readAsText(file);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex justify-center items-center p-0 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border border-slate-200 w-full sm:max-w-lg overflow-hidden flex flex-col my-0 sm:my-4" role="dialog" aria-modal="true" aria-labelledby="modal-title">
                {/* Header */}
                <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white text-lg font-bold shadow-md">
                            📥
                        </div>
                        <div>
                            <h3 id="modal-title" className="text-base sm:text-lg font-bold text-white tracking-tight">Bulk Import Students</h3>
                            <p className="text-xs text-slate-300">CSV enrollment batch processor</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors text-xs font-bold"
                        aria-label="Close"
                    >
                        ✕
                    </button>
                </div>

                <div className="p-5 sm:p-6 space-y-5 bg-white">
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center">1</span>
                            <span className="text-xs sm:text-sm font-bold text-slate-900">Download Official CSV Template</span>
                        </div>
                        <p className="text-xs text-slate-600 mb-3 ml-7">
                            Download the template file with predefined columns, fill it with your class roster, and save as CSV.
                        </p>
                        <div className="ml-7">
                            <button
                                onClick={handleDownloadTemplate}
                                className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 border border-slate-300 rounded-xl shadow-2xs text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors active:scale-98"
                            >
                                <DownloadIcon className="w-4 h-4 text-emerald-600"/>
                                Download CSV Template
                            </button>
                        </div>
                    </div>
                    
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center">2</span>
                            <span className="text-xs sm:text-sm font-bold text-slate-900">Upload Completed File</span>
                        </div>
                        <div className="ml-7">
                            <label
                                htmlFor="csv-upload"
                                className={`flex items-center justify-center w-full p-4 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                                    file ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-300 hover:border-emerald-500 bg-slate-50/50'
                                }`}
                            >
                                <UploadIcon className="w-5 h-5 mr-3 text-slate-500"/>
                                <span className="text-xs sm:text-sm font-medium text-slate-700 truncate">
                                    {file ? file.name : 'Click to select CSV file (.csv)'}
                                </span>
                            </label>
                            <input id="csv-upload" type="file" className="hidden" onChange={handleFileChange} accept=".csv" />
                        </div>
                    </div>

                    {successMessage && (
                        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs sm:text-sm font-medium">
                            ✓ {successMessage}
                        </div>
                    )}
                    
                    {errors.length > 0 && (
                        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-900 rounded-xl max-h-40 overflow-y-auto">
                            <p className="font-bold text-xs sm:text-sm mb-1.5">Please fix the following {errors.length} error(s):</p>
                            <ul className="list-disc list-inside text-xs space-y-1">
                                {errors.map((err, i) => <li key={i}>{err}</li>)}
                            </ul>
                        </div>
                    )}
                </div>

                <div className="bg-slate-50 px-5 sm:px-6 py-3.5 flex items-center justify-end gap-2.5 border-t border-slate-200 shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl shadow-2xs text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={processImport}
                        disabled={!file || isProcessing}
                        className="min-h-[44px] px-5 py-2 rounded-xl shadow-xs text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-98"
                    >
                        {isProcessing ? 'Processing...' : 'Import Students'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default BulkImportModal;
