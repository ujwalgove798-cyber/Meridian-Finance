import React, { useRef, useState } from 'react';
import { Award, Building2, CheckCircle2, Image as ImageIcon, Trash2, Upload, Users } from 'lucide-react';

interface AboutViewProps {
  collegeLogoUrl: string | null;
  canManageLogo: boolean;
  onSaveCollegeLogo: (dataUrl: string) => Promise<void>;
  onClearCollegeLogo: () => Promise<void>;
}

const TEAM_MEMBERS = [
  {
    number: '01',
    name: 'Umesh',
    focus: 'Core Ledger & Database Architecture',
  },
  {
    number: '02',
    name: 'Ujwal G',
    focus: 'Authentication, Security & Admin Governance',
  },
  {
    number: '03',
    name: 'Thejas KM',
    focus: 'Analytics, Budgeting & Visualization',
  },
  {
    number: '04',
    name: 'Vishwas Reddy',
    focus: 'Frontend Architecture & Responsive UI',
  },
];

export const AboutView: React.FC<AboutViewProps> = ({
  collegeLogoUrl,
  canManageLogo,
  onSaveCollegeLogo,
  onClearCollegeLogo,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [logoStatus, setLogoStatus] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [savingLogo, setSavingLogo] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    setLogoStatus(null);

    if (!file.type.startsWith('image/')) {
      setLogoError('Please select a valid image file (PNG, JPG, WebP, or SVG).');
      return;
    }

    if (file.size > 400 * 1024) {
      setLogoError('Please select a college logo image under 400 KB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setLogoError('Unable to read the selected image file.');
        return;
      }
      setSavingLogo(true);
      try {
        await onSaveCollegeLogo(result);
        setLogoStatus('Official college logo updated.');
      } catch (err) {
        setLogoError(err instanceof Error ? err.message : 'Could not save logo.');
      } finally {
        setSavingLogo(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <main className="flex-1 bg-slate-50 py-10 lg:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Project Overview + Institution & Dedicated Logo Frame */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold tracking-wider uppercase text-emerald-700">
              About Our Project
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-normal [text-wrap:balance]">
              MERIDIAN EXPENSE TRACKER
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">
              Meridian Expense Tracker is a financial management application that helps users manage
              daily expenses, monitor their spending patterns, organize budgets and understand their
              financial activities through interactive analytics and reports.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-6 text-xs text-slate-500 border-t border-slate-100">
              <span>Firebase Authentication</span>
              <span aria-hidden="true">·</span>
              <span>Cloud Firestore RBAC</span>
              <span aria-hidden="true">·</span>
              <span>Real-Time Expense &amp; Budget Analytics</span>
            </div>
          </div>

          {/* Dedicated College Logo Area */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-6 flex flex-col items-center text-center space-y-4">
            <div
              data-testid="college-logo-area"
              className="w-full max-w-[260px] h-40 bg-white border border-slate-200 rounded-lg flex items-center justify-center p-4 overflow-hidden"
            >
              {collegeLogoUrl ? (
                <img
                  src={collegeLogoUrl}
                  alt="AMC Engineering College official logo"
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                  <ImageIcon className="w-8 h-8 text-slate-400" />
                  <p className="text-xs font-semibold text-slate-800">AMC ENGINEERING COLLEGE</p>
                  <p className="text-[11px] text-slate-500">
                    Official institutional logo slot
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900">AMC ENGINEERING COLLEGE</p>
              <p className="text-xs text-slate-600">Bengaluru, Karnataka.</p>
            </div>

            {logoError && (
              <p role="alert" className="text-xs text-red-600">
                {logoError}
              </p>
            )}
            {logoStatus && (
              <p className="text-xs text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {logoStatus}
              </p>
            )}

            {canManageLogo && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  aria-label="Upload AMC Engineering College official logo"
                />
                <button
                  type="button"
                  disabled={savingLogo}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{collegeLogoUrl ? 'Replace College Logo' : 'Upload College Logo'}</span>
                </button>
                {collegeLogoUrl && (
                  <button
                    type="button"
                    disabled={savingLogo}
                    onClick={async () => {
                      setLogoError(null);
                      setLogoStatus(null);
                      await onClearCollegeLogo();
                      setLogoStatus('Logo cleared.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Institution & Project Guide */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center gap-2.5 text-emerald-700">
              <Building2 className="w-5 h-5" />
              <h2 className="text-sm font-semibold text-slate-900">College Information</h2>
            </div>
            <p className="text-xl font-bold text-slate-900">AMC ENGINEERING COLLEGE</p>
            <p className="text-sm text-slate-600">Bengaluru, Karnataka.</p>
            <p className="text-xs text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
              Academic software engineering project focused on secure personal financial ledger
              management, role-based access control, and cloud analytics.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center gap-2.5 text-emerald-700">
              <Award className="w-5 h-5" />
              <h2 className="text-sm font-semibold text-slate-900">Project Guide</h2>
            </div>
            <p className="text-xl font-bold text-slate-900">Prof. Parthasarathy PV</p>
            <p className="text-sm text-slate-600">Faculty Mentor · AMC Engineering College</p>
            <p className="text-xs text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
              Guided system architecture, account governance workflow, security rules validation,
              and reporting capabilities.
            </p>
          </div>
        </section>

        {/* Team Members */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Project Team Members</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Contributors behind Meridian Expense Tracker
              </p>
            </div>
            <Users className="w-5 h-5 text-slate-400 shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {TEAM_MEMBERS.map((member) => (
              <div
                key={member.name}
                className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2.5"
              >
                <span className="text-xs font-mono font-semibold text-emerald-700">
                  {member.number}
                </span>
                <h3 className="text-base font-bold text-slate-900">{member.name}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{member.focus}</p>
                <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-200">
                  AMC Engineering College
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};
