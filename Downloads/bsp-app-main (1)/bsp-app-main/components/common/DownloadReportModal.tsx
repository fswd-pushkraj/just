import React, { useEffect } from 'react';
import { FileTextIcon } from './Icons';

// These libraries are loaded via script tags in index.html and will be available on the window object.
declare const jsPDF: any;
declare const XLSX: any;

interface DownloadReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: Record<string, any>[];
  filenamePrefix: string;
}

const DownloadReportModal: React.FC<DownloadReportModalProps> = ({ isOpen, onClose, data, filenamePrefix }) => {
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    const originalTouchAction = document.body.style.touchAction;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
      document.body.style.touchAction = originalTouchAction;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDownloadExcel = () => {
    if (data.length === 0) return;
    try {
      const ws = (window as any).XLSX.utils.json_to_sheet(data);
      const wb = (window as any).XLSX.utils.book_new();
      (window as any).XLSX.utils.book_append_sheet(wb, ws, "Report");
      (window as any).XLSX.writeFile(wb, `${filenamePrefix}.xlsx`);
    } catch (error) {
        console.error("Error generating Excel file:", error);
        alert("Sorry, there was an error generating the Excel file.");
    }
    onClose();
  };
    
  const handleDownloadPDF = () => {
    if (data.length === 0) return;
    try {
        const doc = new (window as any).jspdf.jsPDF();
        const headers = [Object.keys(data[0])];
        const body = data.map(row => Object.values(row));

        doc.autoTable({
            head: headers,
            body: body,
            styles: {
                fontSize: 8,
            },
            headStyles: {
                fillColor: [30, 41, 59] // slate-800
            }
        });
        doc.save(`${filenamePrefix}.pdf`);
    } catch(error) {
        console.error("Error generating PDF file:", error);
        alert("Sorry, there was an error generating the PDF file.");
    }
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[99999] flex justify-center items-center p-4 overscroll-contain animate-fadeIn"
      style={{ touchAction: 'none' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white text-sm font-bold shadow-xs">
              📊
            </div>
            <h3 id="modal-title" className="text-sm sm:text-base font-bold text-white tracking-tight">Export Academic Report</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors text-xs font-bold"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="p-5 sm:p-6 text-center bg-white">
          <p className="text-xs sm:text-sm text-slate-600 mb-5">Select your preferred archival format:</p>
          <div className="space-y-3">
            <button
              onClick={handleDownloadPDF}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 transition-all shadow-xs active:scale-98"
            >
              <FileTextIcon className="w-4 h-4" />
              Download as Official PDF
            </button>
            <button
              onClick={handleDownloadExcel}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-xs active:scale-98"
            >
              <FileTextIcon className="w-4 h-4" />
              Download as Excel Spreadsheet (.xlsx)
            </button>
          </div>
        </div>

        <div className="bg-slate-50 px-5 py-3 flex justify-end border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl shadow-2xs text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default DownloadReportModal;
