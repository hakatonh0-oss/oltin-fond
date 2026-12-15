import React, { useEffect, useState } from 'react';
import { Download, FileText, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { Certificate, CertificateFile } from '../types';
import { fetchCertificateFile } from '../lib/firestoreService';
import { triggerDataUrlDownload } from '../lib/fileUtils';
import { formatUzDate } from '../lib/dateUtils';
import { CATEGORY_LABELS } from '../lib/scoring';

interface DocumentPreviewModalProps {
  certificate: Certificate | null;
  onClose: () => void;
  canViewFile: boolean;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  certificate,
  onClose,
  canViewFile,
}) => {
  const [fileData, setFileData] = useState<CertificateFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let active = true;
    setFileData(null);
    setZoom(1);
    if (!certificate || !certificate.fileId || !canViewFile) return;

    setLoading(true);
    fetchCertificateFile(certificate.fileId)
      .then((res) => {
        if (active) setFileData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [certificate, canViewFile]);

  if (!certificate) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0A1120]/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-6 py-4 bg-[#101B32] text-white flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-base font-bold truncate">{certificate.title}</h3>
            <p className="text-xs text-slate-300 truncate">
              {certificate.studentName} · {CATEGORY_LABELS[certificate.category]} · {certificate.levelOrGrade} · {formatUzDate(certificate.issueDate)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {fileData && (
              <>
                {fileData.mimeType !== 'application/pdf' && (
                  <>
                    <button
                      onClick={() => setZoom((z) => Math.max(0.6, z - 0.25))}
                      className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      title="Kichraytirish"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
                      className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      title="Kattalashtirish"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  onClick={() => triggerDataUrlDownload(fileData.dataUrl, fileData.fileName)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#101B32] text-xs font-semibold hover:bg-[#c6a12d] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Yuklab olish
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-6 flex items-center justify-center min-h-[380px]">
          {!canViewFile ? (
            <div className="text-center max-w-sm text-slate-600 text-sm">
              Maxfiy hujjat faylini ko‘rish huquqi faqat komissiya, kurs rahbari va administratorga berilgan.
            </div>
          ) : loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-[#101B32]" />
              Hujjat yuklanmoqda...
            </div>
          ) : fileData ? (
            fileData.mimeType === 'application/pdf' ? (
              <iframe
                src={fileData.dataUrl}
                title={certificate.title}
                className="w-full h-[65vh] rounded-xl border border-slate-300 bg-white"
              />
            ) : (
              <div className="overflow-auto max-h-[68vh] flex items-center justify-center">
                <img
                  src={fileData.dataUrl}
                  alt={certificate.title}
                  style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
                  className="max-w-full rounded-xl shadow-md transition-transform"
                />
              </div>
            )
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md text-center">
              <div className="w-12 h-12 rounded-xl bg-[#101B32] text-[#D4AF37] flex items-center justify-center mx-auto mb-4">
                <FileText className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-[#101B32] mb-1">
                {certificate.title}
              </h4>
              <p className="text-xs text-slate-500 mb-4">
                {certificate.issuer} · Berilgan sana: {formatUzDate(certificate.issueDate)}
              </p>
              <div className="text-left text-xs text-slate-600 space-y-1.5 bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div><strong>O‘quvchi:</strong> {certificate.studentName}</div>
                <div><strong>Daraja:</strong> {certificate.subType} — {certificate.levelOrGrade}</div>
                <div><strong>Ball:</strong> {certificate.calculatedPoints} ball</div>
                <div><strong>Fayl:</strong> {certificate.fileName || 'Elektron tasdiqnoma'}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
