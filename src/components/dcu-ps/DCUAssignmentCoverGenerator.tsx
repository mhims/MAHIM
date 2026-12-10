import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Download,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import {
  INITIAL_PS_COURSES,
  INITIAL_PS_TEACHERS,
  PSCourse,
} from '../../data/dcuPoliticalScienceData';
import {
  CourseNameDisplay,
  CoverLanguage,
  CoverPageFormData,
  CoverTemplateId,
  GroupMember,
  IdLabelType,
  TermLabelType,
} from '../../types/coverPage';
import {
  A4_HEIGHT_PX,
  A4_WIDTH_PX,
  downloadCoverPageAsJPG,
  downloadCoverPageAsPDF,
  printCoverPage,
  renderCoverPageToCanvas,
} from '../../utils/coverPageRenderer';

interface DCUAssignmentCoverGeneratorProps {
  onBack: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const STUDENT_STORAGE_KEY = 'dcu_ps_cover_student_v1';

interface SavedStudentProfile {
  studentName: string;
  idLabelType: IdLabelType;
  idValue: string;
  regNo: string;
  session: string;
  termLabelType: TermLabelType;
  termValue: string;
  attachedCampus: string;
}

function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function loadSavedStudentProfile(): Partial<SavedStudentProfile> {
  try {
    const raw = localStorage.getItem(STUDENT_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<SavedStudentProfile>;
  } catch {
    return {};
  }
}

const DOC_TYPE_OPTIONS = [
  { value: 'Assignment', bn: 'অ্যাসাইনমেন্ট', en: 'Assignment' },
  { value: 'Term Paper', bn: 'টার্ম পেপার', en: 'Term Paper' },
  { value: 'Presentation', bn: 'প্রেজেন্টেশন', en: 'Presentation' },
  { value: 'Field Report', bn: 'ফিল্ড রিপোর্ট', en: 'Field Report' },
];

const TEMPLATE_OPTIONS: {
  id: CoverTemplateId;
  nameBn: string;
  nameEn: string;
  accent: string;
}[] = [
  {
    id: 'academic',
    nameBn: 'একাডেমিক নেভি ও গোল্ড',
    nameEn: 'Academic Navy & Gold',
    accent: 'bg-[#0c2340]',
  },
  {
    id: 'classic',
    nameBn: 'ক্ল্যাসিক ব্লাক অ্যান্ড হোয়াইট',
    nameEn: 'Classic Print B&W',
    accent: 'bg-zinc-900',
  },
  {
    id: 'boxed',
    nameBn: 'বক্সড ফরমাল',
    nameEn: 'Boxed Formal',
    accent: 'bg-amber-600',
  },
];

export const DCUAssignmentCoverGenerator: React.FC<DCUAssignmentCoverGeneratorProps> = ({
  onBack,
  isDark,
  onToggleTheme,
}) => {
  const defaultCourse = INITIAL_PS_COURSES[0];
  const defaultTeacher = INITIAL_PS_TEACHERS[0];

  const [formData, setFormData] = useState<CoverPageFormData>(() => {
    const saved = loadSavedStudentProfile();
    return {
      language: 'bn',
      template: 'academic',

      docType: 'Assignment',
      assignmentNo: '০১',
      topic: '',
      courseCode: defaultCourse.code,
      courseTitleBn: defaultCourse.titleBn,
      courseTitleEn: defaultCourse.titleEn,
      courseDisplay: 'both',

      teacherName: defaultTeacher.name,
      teacherDesignation: defaultTeacher.designation,
      teacherDepartment: 'রাষ্ট্রবিজ্ঞান বিভাগ',

      studentName: saved.studentName || '',
      idLabelType: saved.idLabelType || 'class_roll',
      idValue: saved.idValue || '',
      regNo: saved.regNo || '',
      session: saved.session || '২০২৫-২০২৬',
      termLabelType: saved.termLabelType || 'year',
      termValue: saved.termValue || '১ম বর্ষ (সম্মান)',
      attachedCampus: saved.attachedCampus || 'ঢাকা কলেজ',

      submissionDate: getTodayIsoDate(),

      isGroupAssignment: false,
      groupMembers: [
        { id: 'm-1', name: saved.studentName || '', idValue: saved.idValue || '', regNo: saved.regNo || '' },
        { id: 'm-2', name: '', idValue: '', regNo: '' },
      ],
    };
  });

  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(defaultTeacher.id);
  const [isRendering, setIsRendering] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<'pdf' | 'jpg' | 'print' | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [activeMobilePane, setActiveMobilePane] = useState<'form' | 'preview'>('form');

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderCounterRef = useRef<number>(0);

  // Sync student personal fields to localStorage automatically (no login required)
  useEffect(() => {
    try {
      const profile: SavedStudentProfile = {
        studentName: formData.studentName,
        idLabelType: formData.idLabelType,
        idValue: formData.idValue,
        regNo: formData.regNo,
        session: formData.session,
        termLabelType: formData.termLabelType,
        termValue: formData.termValue,
        attachedCampus: formData.attachedCampus,
      };
      localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore quota errors
    }
  }, [
    formData.studentName,
    formData.idLabelType,
    formData.idValue,
    formData.regNo,
    formData.session,
    formData.termLabelType,
    formData.termValue,
    formData.attachedCampus,
  ]);

  // Debounced live A4 canvas rendering (exact 1:1 with PDF/JPG output)
  useEffect(() => {
    const currentId = ++renderCounterRef.current;
    setIsRendering(true);

    const timer = window.setTimeout(async () => {
      try {
        const offscreen = await renderCoverPageToCanvas(formData);
        if (renderCounterRef.current !== currentId) return;

        const target = previewCanvasRef.current;
        if (target) {
          if (target.width !== A4_WIDTH_PX || target.height !== A4_HEIGHT_PX) {
            target.width = A4_WIDTH_PX;
            target.height = A4_HEIGHT_PX;
          }
          const ctx = target.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, target.width, target.height);
            ctx.drawImage(offscreen, 0, 0);
          }
        }
      } finally {
        if (renderCounterRef.current === currentId) {
          setIsRendering(false);
        }
      }
    }, 65);

    return () => window.clearTimeout(timer);
  }, [formData]);

  const isBn = formData.language === 'bn';

  // Switch language and smartly adapt untouched default Bangla/English values
  const handleLanguageChange = (nextLang: CoverLanguage) => {
    if (nextLang === formData.language) return;
    setFormData((prev) => {
      let nextSession = prev.session;
      if (nextLang === 'en' && prev.session.trim() === '২০২৫-২০২৬') nextSession = '2025-2026';
      if (nextLang === 'bn' && prev.session.trim() === '2025-2026') nextSession = '২০২৫-২০২৬';

      let nextCampus = prev.attachedCampus;
      if (nextLang === 'en' && prev.attachedCampus.trim() === 'ঢাকা কলেজ') nextCampus = 'Dhaka College';
      if (nextLang === 'bn' && prev.attachedCampus.trim().toLowerCase() === 'dhaka college') nextCampus = 'ঢাকা কলেজ';

      let nextDept = prev.teacherDepartment;
      if (nextLang === 'en' && prev.teacherDepartment.trim() === 'রাষ্ট্রবিজ্ঞান বিভাগ') {
        nextDept = 'Department of Political Science';
      }
      if (
        nextLang === 'bn' &&
        (prev.teacherDepartment.trim() === 'Department of Political Science' ||
          prev.teacherDepartment.trim() === 'Political Science')
      ) {
        nextDept = 'রাষ্ট্রবিজ্ঞান বিভাগ';
      }

      let nextTermVal = prev.termValue;
      const termPairs: [string, string][] = [
        ['১ম বর্ষ (সম্মান)', '1st Year (Honours)'],
        ['১ম বর্ষ', '1st Year'],
        ['১ম সেমিস্টার', '1st Semester'],
        ['২য় সেমিস্টার', '2nd Semester'],
        ['১ম বর্ষ, ১ম সেমিস্টার', '1st Year, 1st Semester'],
      ];
      for (const [bnV, enV] of termPairs) {
        if (nextLang === 'en' && prev.termValue.trim() === bnV) nextTermVal = enV;
        if (nextLang === 'bn' && prev.termValue.trim() === enV) nextTermVal = bnV;
      }

      let nextAssignNo = prev.assignmentNo;
      if (nextLang === 'en' && prev.assignmentNo === '০১') nextAssignNo = '01';
      if (nextLang === 'bn' && prev.assignmentNo === '01') nextAssignNo = '০১';

      return {
        ...prev,
        language: nextLang,
        session: nextSession,
        attachedCampus: nextCampus,
        teacherDepartment: nextDept,
        termValue: nextTermVal,
        assignmentNo: nextAssignNo,
      };
    });
  };

  // Match course flexibly by code, Bangla title, or English title
  const matchedCourse = useMemo<PSCourse | undefined>(() => {
    const codeNorm = formData.courseCode.trim().toLowerCase();
    if (!codeNorm) return undefined;
    return INITIAL_PS_COURSES.find((c) => c.code.toLowerCase() === codeNorm);
  }, [formData.courseCode]);

  const applyCatalogCourse = (course: PSCourse) => {
    setFormData((prev) => ({
      ...prev,
      courseCode: course.code,
      courseTitleBn: course.titleBn,
      courseTitleEn: course.titleEn,
    }));
  };

  // Two-way auto-fill when typing Course Code
  const handleCourseCodeInput = (val: string) => {
    const clean = val.trim().toLowerCase();
    const compact = clean.replace(/[\s-]/g, '');
    const exactMatch = INITIAL_PS_COURSES.find((c) => {
      const cLow = c.code.toLowerCase();
      const cCompact = cLow.replace(/[\s-]/g, '');
      return cLow === clean || cCompact === compact || (compact.length >= 3 && cCompact.includes(compact));
    });

    if (exactMatch && clean.length >= 4) {
      setFormData((prev) => ({
        ...prev,
        courseCode: val,
        courseTitleBn: exactMatch.titleBn,
        courseTitleEn: exactMatch.titleEn,
      }));
    } else {
      setFormData((prev) => ({ ...prev, courseCode: val }));
    }
  };

  // Two-way auto-fill when typing or picking Bangla Course Title
  const handleCourseTitleBnInput = (val: string) => {
    const clean = val.trim();
    const match = INITIAL_PS_COURSES.find(
      (c) => c.titleBn === clean || (clean.length >= 8 && c.titleBn.includes(clean))
    );
    if (match) {
      setFormData((prev) => ({
        ...prev,
        courseCode: match.code,
        courseTitleBn: val,
        courseTitleEn: match.titleEn,
      }));
    } else {
      setFormData((prev) => ({ ...prev, courseTitleBn: val }));
    }
  };

  // Two-way auto-fill when typing or picking English Course Title
  const handleCourseTitleEnInput = (val: string) => {
    const clean = val.trim().toLowerCase();
    const match = INITIAL_PS_COURSES.find(
      (c) => c.titleEn.toLowerCase() === clean || (clean.length >= 10 && c.titleEn.toLowerCase().includes(clean))
    );
    if (match) {
      setFormData((prev) => ({
        ...prev,
        courseCode: match.code,
        courseTitleBn: match.titleBn,
        courseTitleEn: val,
      }));
    } else {
      setFormData((prev) => ({ ...prev, courseTitleEn: val }));
    }
  };

  const handleTeacherSelect = (teacherId: string) => {
    setSelectedTeacherId(teacherId);
    if (teacherId === 'custom') return;
    const found = INITIAL_PS_TEACHERS.find((t) => t.id === teacherId);
    if (found) {
      setFormData((prev) => ({
        ...prev,
        teacherName: found.name,
        teacherDesignation: found.designation,
        teacherDepartment: isBn ? 'রাষ্ট্রবিজ্ঞান বিভাগ' : 'Department of Political Science',
      }));
    }
  };

  const handleTermPreset = (presetBn: string, presetEn: string, labelType: TermLabelType) => {
    setFormData((prev) => ({
      ...prev,
      termLabelType: labelType,
      termValue: isBn ? presetBn : presetEn,
    }));
  };

  const handleGroupMemberChange = (idx: number, field: keyof Omit<GroupMember, 'id'>, value: string) => {
    setFormData((prev) => {
      const updated = prev.groupMembers.map((m, i) => (i === idx ? { ...m, [field]: value } : m));
      return { ...prev, groupMembers: updated };
    });
  };

  const addGroupMember = () => {
    if (formData.groupMembers.length >= 6) return;
    setFormData((prev) => ({
      ...prev,
      groupMembers: [
        ...prev.groupMembers,
        { id: `m-${Date.now()}`, name: '', idValue: '', regNo: '' },
      ],
    }));
  };

  const removeGroupMember = (idx: number) => {
    if (formData.groupMembers.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      groupMembers: prev.groupMembers.filter((_, i) => i !== idx),
    }));
  };

  const handleResetStudentProfile = () => {
    localStorage.removeItem(STUDENT_STORAGE_KEY);
    setFormData((prev) => ({
      ...prev,
      studentName: '',
      idValue: '',
      regNo: '',
      session: prev.language === 'bn' ? '২০২৫-২০২৬' : '2025-2026',
      termLabelType: 'year',
      termValue: prev.language === 'bn' ? '১ম বর্ষ (সম্মান)' : '1st Year (Honours)',
      attachedCampus: prev.language === 'bn' ? 'ঢাকা কলেজ' : 'Dhaka College',
    }));
  };

  const handleExport = async (mode: 'pdf' | 'jpg' | 'print') => {
    setIsExporting(mode);
    try {
      if (mode === 'pdf') await downloadCoverPageAsPDF(formData);
      if (mode === 'jpg') await downloadCoverPageAsJPG(formData);
      if (mode === 'print') await printCoverPage(formData);
    } finally {
      setIsExporting(null);
    }
  };

  const handleCopyCoverLink = () => {
    const shareUrl = `${window.location.origin}/ps/cover`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    });
  };

  const idTypeOptions: { id: IdLabelType; bn: string; en: string }[] = [
    { id: 'roll', bn: 'রোল নং', en: 'Roll No.' },
    { id: 'class_roll', bn: 'ক্লাস রোল', en: 'Class Roll' },
    { id: 'student_id', bn: 'আইডি নং', en: 'Student ID' },
  ];

  const termTypeOptions: { id: TermLabelType; bn: string; en: string }[] = [
    { id: 'year', bn: 'বর্ষ', en: 'Year' },
    { id: 'semester', bn: 'সেমিস্টার', en: 'Semester' },
    { id: 'both', bn: 'বর্ষ ও সেমিস্টার', en: 'Year & Semester' },
  ];

  const courseDisplayOptions: { id: CourseNameDisplay; bn: string; en: string }[] = [
    { id: 'both', bn: 'বাংলা + English', en: 'Both (BN + EN)' },
    { id: 'bn', bn: 'শুধু বাংলা', en: 'Bangla Only' },
    { id: 'en', bn: 'শুধু English', en: 'English Only' },
  ];

  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-[#090d16] text-zinc-900 dark:text-zinc-100 flex flex-col font-sans transition-colors duration-200 selection:bg-amber-500 selection:text-black relative overflow-x-hidden pb-20 lg:pb-12">
      {/* Website's Signature Orange Dot-Dot Background */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-45 dark:opacity-20"
        style={{
          backgroundImage: 'radial-gradient(#f97316 0.8px, transparent 0.8px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Compact Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0d121f]/95 backdrop-blur-md border-b border-zinc-200/90 dark:border-zinc-800/90 shadow-xs">
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2">
          {/* Left: Back + Dual Brand Logos + Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
              title="পোর্টালে ফিরে যান"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">পোর্টালে ফিরুন</span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <img
                src="/dcu-logo-clean.png"
                alt="Dhaka Central University"
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain"
              />
              <span className="h-5 w-px bg-amber-500/40" />
              <img
                src="/dc-logo-clean.png"
                alt="Dhaka College"
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain"
              />
            </div>

            <div className="min-w-0 leading-tight">
              <h1 className="text-xs sm:text-sm font-black text-zinc-900 dark:text-zinc-100 truncate">
                অ্যাসাইনমেন্ট কভার পেজ জেনারেটর
              </h1>
              <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 truncate">
                ঢাকা সেন্ট্রাল ইউনিভার্সিটি • সংযুক্তঃ ঢাকা কলেজ
              </p>
            </div>
          </div>

          {/* Right: Language Switch + Copy Link + Theme Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="flex items-center bg-zinc-100 dark:bg-zinc-800/80 p-0.5 rounded-xl border border-zinc-200/80 dark:border-zinc-700/70">
              <button
                type="button"
                onClick={() => handleLanguageChange('bn')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  formData.language === 'bn'
                    ? 'bg-amber-500 text-black shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  formData.language === 'en'
                    ? 'bg-amber-500 text-black shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyCoverLink}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800/60 hover:border-amber-500/50 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition cursor-pointer"
              title="mahims.com/ps/cover লিংক কপি করুন"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-amber-500" />
                  <span>লিংক কপি</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-600" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-7 flex-1">
        {/* Intro Strip (Clean typography without badge clutter) */}
        <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              {isBn
                ? 'লগইন ছাড়াই ফ্রি • সঠিক A4 সাইজ (210 × 297 mm)'
                : 'No Login Required • Exact A4 Print Ready (210 × 297 mm)'}
            </p>
            <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white tracking-tight mt-0.5">
              {isBn
                ? 'কভার পেজ তৈরি করুন ও সরাসরি PDF / JPG ডাউনলোড করুন'
                : 'Generate & Download Assignment Cover Page'}
            </h2>
          </div>

          {/* Mobile View Switcher (Form vs Live A4 Preview) */}
          <div className="flex lg:hidden bg-white dark:bg-[#121826] p-1 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveMobilePane('form')}
              className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeMobilePane === 'form'
                  ? 'bg-amber-500 text-black'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              তথ্য লিখুন
            </button>
            <button
              type="button"
              onClick={() => setActiveMobilePane('preview')}
              className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeMobilePane === 'preview'
                  ? 'bg-amber-500 text-black'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              A4 প্রিভিউ দেখুন
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ===================================================================== */}
          {/* LEFT COLUMN: SMART FORM (7 cols on Desktop)                           */}
          {/* ===================================================================== */}
          <div
            className={`lg:col-span-6 xl:col-span-6 space-y-5 ${
              activeMobilePane === 'preview' ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* 1. Template & Language / Document Type Card */}
            <section className="bg-white/95 dark:bg-[#121826]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-black text-zinc-900 dark:text-white">
                    {isBn ? '১. ডিজাইন ও ডকুমেন্টের ধরন' : '1. Template & Document Type'}
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  A4 (300 DPI)
                </span>
              </div>

              {/* Template Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {TEMPLATE_OPTIONS.map((tpl) => {
                  const active = formData.template === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, template: tpl.id }))}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                        active
                          ? 'border-amber-500 bg-amber-500/10 dark:bg-amber-500/15 ring-1 ring-amber-500/40'
                          : 'border-zinc-200 dark:border-zinc-800 hover:border-amber-500/40 bg-zinc-50/70 dark:bg-zinc-900/40'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${tpl.accent}`} />
                      <span className="text-xs font-bold text-zinc-800 dark:text-zinc-100 leading-snug">
                        {isBn ? tpl.nameBn : tpl.nameEn}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Document Type & Assignment No */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'ডকুমেন্টের ধরন' : 'Document Type'}
                  </label>
                  <select
                    value={formData.docType}
                    onChange={(e) => setFormData((p) => ({ ...p, docType: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  >
                    {DOC_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isBn ? opt.bn : opt.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-5">
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'নম্বর (ঐচ্ছিক)' : 'Number (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={formData.assignmentNo}
                    onChange={(e) => setFormData((p) => ({ ...p, assignmentNo: e.target.value }))}
                    placeholder={isBn ? 'যেমন: ০১ (ফাঁকা রাখা যাবে)' : 'e.g. 01 (or leave blank)'}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>
              </div>
            </section>

            {/* 2. Course Details (Two-Way Auto-Fill!) & Assignment Topic */}
            <section className="bg-white/95 dark:bg-[#121826]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-black text-zinc-900 dark:text-white">
                    {isBn ? '২. কোর্স ও অ্যাসাইনমেন্টের শিরোনাম' : '2. Course & Assignment Topic'}
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {isBn ? 'কোড বা নাম লিখলে অটো বসবে' : 'Two-way auto-fill active'}
                </span>
              </div>

              {/* Quick Course Chips from Department Catalog */}
              <div>
                <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {isBn ? 'দ্রুত কোর্স নির্বাচন করুন:' : 'Quick Select Course:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {INITIAL_PS_COURSES.map((c) => {
                    const isSelected = matchedCourse?.code === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => applyCatalogCourse(c)}
                        title={`${c.titleBn} — ${c.titleEn}`}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500 text-black border-amber-500 shadow-2xs'
                            : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700/80 hover:border-amber-500/60'
                        }`}
                      >
                        {c.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Course Code + Display Language Option */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'কোর্স কোড' : 'Course Code'}
                  </label>
                  <input
                    type="text"
                    list="dcu-course-codes"
                    value={formData.courseCode}
                    onChange={(e) => handleCourseCodeInput(e.target.value)}
                    placeholder="PS-101 / HEIBD (21150)"
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-bold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                  <datalist id="dcu-course-codes">
                    {INITIAL_PS_COURSES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.titleBn}
                      </option>
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-7">
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'কভার পেজে কোর্সের নাম দেখাবে' : 'Show Course Title On Cover'}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {courseDisplayOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, courseDisplay: opt.id }))}
                        className={`px-2 py-2.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                          formData.courseDisplay === opt.id
                            ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-black border-zinc-900 dark:border-amber-500'
                            : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700/80 hover:border-amber-500/40'
                        }`}
                      >
                        {isBn ? opt.bn : opt.en}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bangla & English Course Name Inputs (Both trigger 2-way autofill) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'কোর্সের নাম (বাংলায়)' : 'Course Name (Bangla)'}
                  </label>
                  <input
                    type="text"
                    list="dcu-course-names-bn"
                    value={formData.courseTitleBn}
                    onChange={(e) => handleCourseTitleBnInput(e.target.value)}
                    placeholder="প্রাচীন ও মধ্যযুগীয় পাশ্চাত্য রাষ্ট্রচিন্তা"
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                  <datalist id="dcu-course-names-bn">
                    {INITIAL_PS_COURSES.map((c) => (
                      <option key={c.code} value={c.titleBn}>
                        {c.code}
                      </option>
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'কোর্সের নাম (ইংরেজিতে)' : 'Course Name (English)'}
                  </label>
                  <input
                    type="text"
                    list="dcu-course-names-en"
                    value={formData.courseTitleEn}
                    onChange={(e) => handleCourseTitleEnInput(e.target.value)}
                    placeholder="Ancient and Medieval Western Political Thought"
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                  <datalist id="dcu-course-names-en">
                    {INITIAL_PS_COURSES.map((c) => (
                      <option key={c.code} value={c.titleEn}>
                        {c.code}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Assignment Topic */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {isBn ? 'অ্যাসাইনমেন্টের শিরোনাম / টপিক' : 'Assignment Topic / Title'}
                </label>
                <textarea
                  rows={2}
                  value={formData.topic}
                  onChange={(e) => setFormData((p) => ({ ...p, topic: e.target.value }))}
                  placeholder={
                    isBn
                      ? 'যেমন: প্লেটোর আদর্শ রাষ্ট্রতত্ত্ব ও ন্যায়বিচারের ধারণা আলোচনা করো'
                      : 'e.g. Critical Analysis of Plato’s Theory of Ideal State and Justice'
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500 resize-y"
                />
              </div>
            </section>

            {/* 3. Student / Group Info (FIRST on cover page) */}
            <section className="bg-white/95 dark:bg-[#121826]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {formData.isGroupAssignment ? (
                    <Users className="w-4 h-4 text-amber-500" />
                  ) : (
                    <User className="w-4 h-4 text-amber-500" />
                  )}
                  <h3 className="text-sm font-black text-zinc-900 dark:text-white">
                    {isBn ? '৩. শিক্ষার্থীর তথ্য (Submitted By)' : '3. Submitted By (Student Info)'}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  {/* Individual vs Group Toggle */}
                  <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-xl border border-zinc-200 dark:border-zinc-700">
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, isGroupAssignment: false }))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        !formData.isGroupAssignment
                          ? 'bg-amber-500 text-black'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {isBn ? 'একক' : 'Individual'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, isGroupAssignment: true }))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        formData.isGroupAssignment
                          ? 'bg-amber-500 text-black'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {isBn ? 'গ্রুপ' : 'Group'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetStudentProfile}
                    title={isBn ? 'সেভ করা তথ্য মুছুন' : 'Reset student info'}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-500/10 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Roll / ID Label Selector (Required: Class Roll vs ID vs Roll No) */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {isBn ? 'রোল নাকি আইডি কোনটা লিখবেন?' : 'Select Roll / ID Label'}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {idTypeOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, idLabelType: opt.id }))}
                      className={`px-2 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        formData.idLabelType === opt.id
                          ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-black border-zinc-900 dark:border-amber-500'
                          : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700/80 hover:border-amber-500/40'
                      }`}
                    >
                      {isBn ? opt.bn : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Individual vs Group Fields */}
              {!formData.isGroupAssignment ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {isBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}
                    </label>
                    <input
                      type="text"
                      value={formData.studentName}
                      onChange={(e) => setFormData((p) => ({ ...p, studentName: e.target.value }))}
                      placeholder={isBn ? 'আপনার পূর্ণ নাম লিখুন' : 'Enter your full name'}
                      className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                        {isBn
                          ? idTypeOptions.find((x) => x.id === formData.idLabelType)?.bn
                          : idTypeOptions.find((x) => x.id === formData.idLabelType)?.en}
                      </label>
                      <input
                        type="text"
                        value={formData.idValue}
                        onChange={(e) => setFormData((p) => ({ ...p, idValue: e.target.value }))}
                        placeholder={isBn ? 'যেমন: ১০৪ / ২০২৫১১...' : 'e.g. 104 / 202511...'}
                        className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                        {isBn ? 'রেজিস্ট্রেশন নম্বর' : 'Registration No.'}
                      </label>
                      <input
                        type="text"
                        value={formData.regNo}
                        onChange={(e) => setFormData((p) => ({ ...p, regNo: e.target.value }))}
                        placeholder={isBn ? 'যেমন: ২৩১০৪৫...' : 'e.g. 231045...'}
                        className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {formData.groupMembers.map((member, idx) => (
                    <div
                      key={member.id}
                      className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                          {isBn ? `সদস্য #${idx + 1}` : `Member #${idx + 1}`}
                        </span>
                        {formData.groupMembers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeGroupMember(idx)}
                            className="p-1 text-zinc-400 hover:text-red-500 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={member.name}
                          onChange={(e) => handleGroupMemberChange(idx, 'name', e.target.value)}
                          placeholder={isBn ? 'নাম' : 'Name'}
                          className="sm:col-span-5 px-2.5 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold focus:outline-hidden focus:border-amber-500"
                        />
                        <input
                          type="text"
                          value={member.idValue}
                          onChange={(e) => handleGroupMemberChange(idx, 'idValue', e.target.value)}
                          placeholder={
                            isBn
                              ? idTypeOptions.find((x) => x.id === formData.idLabelType)?.bn
                              : idTypeOptions.find((x) => x.id === formData.idLabelType)?.en
                          }
                          className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold focus:outline-hidden focus:border-amber-500"
                        />
                        <input
                          type="text"
                          value={member.regNo}
                          onChange={(e) => handleGroupMemberChange(idx, 'regNo', e.target.value)}
                          placeholder={isBn ? 'রেজি. নং' : 'Reg. No.'}
                          className="sm:col-span-4 px-2.5 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold focus:outline-hidden focus:border-amber-500"
                        />
                      </div>
                    </div>
                  ))}
                  {formData.groupMembers.length < 6 && (
                    <button
                      type="button"
                      onClick={addGroupMember}
                      className="w-full py-2 rounded-xl border border-dashed border-amber-500/60 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isBn ? 'আরও সদস্য যোগ করুন (সর্বোচ্চ ৬ জন)' : 'Add Group Member (Max 6)'}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Year / Semester Label Selector + Quick Presets */}
              <div className="pt-1 space-y-2">
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  {isBn ? 'বর্ষ নাকি সেমিস্টার সিলেক্ট করুন' : 'Select Year / Semester'}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {termTypeOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, termLabelType: opt.id }))}
                      className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        formData.termLabelType === opt.id
                          ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-black border-zinc-900 dark:border-amber-500'
                          : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700/80 hover:border-amber-500/40'
                      }`}
                    >
                      {isBn ? opt.bn : opt.en}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTermPreset('১ম বর্ষ (সম্মান)', '1st Year (Honours)', 'year')}
                    className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-amber-500/20 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    {isBn ? '১ম বর্ষ (সম্মান)' : '1st Year (Honours)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTermPreset('১ম সেমিস্টার', '1st Semester', 'semester')}
                    className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-amber-500/20 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    {isBn ? '১ম সেমিস্টার' : '1st Semester'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTermPreset('১ম বর্ষ, ১ম সেমিস্টার', '1st Year, 1st Semester', 'both')}
                    className="px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-amber-500/20 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
                  >
                    {isBn ? '১ম বর্ষ, ১ম সেমিস্টার' : '1st Year, 1st Semester'}
                  </button>
                </div>

                <input
                  type="text"
                  value={formData.termValue}
                  onChange={(e) => setFormData((p) => ({ ...p, termValue: e.target.value }))}
                  placeholder={isBn ? 'যেমন: ১ম বর্ষ (সম্মান)' : 'e.g. 1st Year (Honours)'}
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                />
              </div>

              {/* Session (Auto 2025-2026) + Attached Campus + Submission Date */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'সেশন (অটো)' : 'Session (Auto)'}
                  </label>
                  <input
                    type="text"
                    value={formData.session}
                    onChange={(e) => setFormData((p) => ({ ...p, session: e.target.value }))}
                    placeholder={isBn ? '২০২৫-২০২৬' : '2025-2026'}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-bold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'সংযুক্তঃ (ক্যাম্পাস)' : 'Attached:'}
                  </label>
                  <input
                    type="text"
                    value={formData.attachedCampus}
                    onChange={(e) => setFormData((p) => ({ ...p, attachedCampus: e.target.value }))}
                    placeholder={isBn ? 'ঢাকা কলেজ' : 'Dhaka College'}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'জমা দেওয়ার তারিখ' : 'Submission Date'}
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={formData.submissionDate}
                      onChange={(e) => setFormData((p) => ({ ...p, submissionDate: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 4. Teacher Info (SECOND on cover page) */}
            <section className="bg-white/95 dark:bg-[#121826]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-black text-zinc-900 dark:text-white">
                  {isBn ? '৪. শিক্ষকের তথ্য (Submitted To)' : '4. Submitted To (Course Teacher)'}
                </h3>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {isBn ? 'বিভাগীয় শিক্ষক নির্বাচন করুন (অথবা নিচে লিখুন)' : 'Select Faculty Member'}
                </label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => handleTeacherSelect(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                >
                  {INITIAL_PS_TEACHERS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {t.designation}
                    </option>
                  ))}
                  <option value="custom">
                    {isBn ? '+ অন্য শিক্ষক (নিজে লিখুন)' : '+ Custom Teacher (Enter manually)'}
                  </option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'শিক্ষকের নাম' : 'Teacher Name'}
                  </label>
                  <input
                    type="text"
                    value={formData.teacherName}
                    onChange={(e) => {
                      setSelectedTeacherId('custom');
                      setFormData((p) => ({ ...p, teacherName: e.target.value }));
                    }}
                    placeholder="Professor / Lecturer Name"
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'পদবি' : 'Designation'}
                  </label>
                  <input
                    type="text"
                    value={formData.teacherDesignation}
                    onChange={(e) => {
                      setSelectedTeacherId('custom');
                      setFormData((p) => ({ ...p, teacherDesignation: e.target.value }));
                    }}
                    placeholder="Assistant Professor"
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {isBn ? 'বিভাগ' : 'Department'}
                </label>
                <input
                  type="text"
                  value={formData.teacherDepartment}
                  onChange={(e) => setFormData((p) => ({ ...p, teacherDepartment: e.target.value }))}
                  placeholder={isBn ? 'রাষ্ট্রবিজ্ঞান বিভাগ' : 'Department of Political Science'}
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                />
              </div>
            </section>
          </div>

          {/* ===================================================================== */}
          {/* RIGHT COLUMN: STICKY LIVE A4 PREVIEW + DOWNLOAD ACTIONS               */}
          {/* ===================================================================== */}
          <div
            className={`lg:col-span-6 xl:col-span-6 lg:sticky lg:top-20 space-y-4 ${
              activeMobilePane === 'form' ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* Primary Action Bar */}
            <div className="bg-white/95 dark:bg-[#121826]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-3.5 sm:p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-500" />
                  <span className="text-xs sm:text-sm font-black text-zinc-900 dark:text-white">
                    {isBn ? 'লাইভ A4 প্রিভিউ (210 × 297 mm)' : 'Live A4 Preview (210 × 297 mm)'}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  {isRendering ? (isBn ? 'আপডেট হচ্ছে...' : 'Rendering...') : isBn ? 'প্রিন্টের জন্য প্রস্তুত' : 'Ready'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={isExporting !== null}
                  onClick={() => handleExport('pdf')}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-black font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-98 cursor-pointer shadow-xs"
                >
                  <FileText className="w-4 h-4" />
                  <span>
                    {isExporting === 'pdf'
                      ? isBn ? 'তৈরি হচ্ছে...' : 'Exporting...'
                      : isBn ? 'A4 PDF ডাউনলোড' : 'Download A4 PDF'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isExporting !== null}
                  onClick={() => handleExport('jpg')}
                  className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-98 cursor-pointer shadow-xs"
                >
                  <ImageIcon className="w-4 h-4 text-amber-400" />
                  <span>
                    {isExporting === 'jpg'
                      ? isBn ? 'তৈরি হচ্ছে...' : 'Exporting...'
                      : isBn ? 'A4 JPG ডাউনলোড' : 'Download A4 JPG'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isExporting !== null}
                  onClick={() => handleExport('print')}
                  className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800/70 dark:hover:bg-zinc-700 disabled:opacity-60 text-zinc-800 dark:text-zinc-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-98 cursor-pointer border border-zinc-200 dark:border-zinc-700"
                >
                  <Printer className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>{isBn ? 'প্রিন্ট (A4)' : 'Print A4'}</span>
                </button>
              </div>
            </div>

            {/* Crisp White A4 Sheet Container */}
            <div className="bg-zinc-200/70 dark:bg-zinc-900/70 p-2 sm:p-4 rounded-2xl border border-zinc-300/70 dark:border-zinc-800">
              <div className="relative w-full aspect-[210/297] bg-white rounded-sm shadow-xl overflow-hidden border border-zinc-200">
                <canvas
                  ref={previewCanvasRef}
                  width={A4_WIDTH_PX}
                  height={A4_HEIGHT_PX}
                  className="w-full h-full block"
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Bottom Sticky Export Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0d121f]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 px-3 py-2 flex items-center gap-2 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <button
          type="button"
          disabled={isExporting !== null}
          onClick={() => handleExport('pdf')}
          className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>A4 PDF</span>
        </button>
        <button
          type="button"
          disabled={isExporting !== null}
          onClick={() => handleExport('jpg')}
          className="flex-1 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
          <span>A4 JPG</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveMobilePane(activeMobilePane === 'form' ? 'preview' : 'form')}
          className="px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-200 cursor-pointer"
        >
          {activeMobilePane === 'form' ? 'প্রিভিউ' : 'এডিট'}
        </button>
      </div>
    </div>
  );
};

export default DCUAssignmentCoverGenerator;
