import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Facebook,
  FileStack,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Instagram,
  Layers,
  ListPlus,
  Loader2,
  MessageCircle,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { DEFAULT_SETTINGS } from '../../data/defaultData';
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
  downloadBatchCoverPagesAsPDF,
  downloadCoverPageAsJPG,
  downloadCoverPageAsPDF,
  printCoverPage,
  renderCoverPageToCanvas,
  toBanglaDigits,
  toEnglishDigits,
} from '../../utils/coverPageRenderer';
import {
  CloudStudentProfile,
  formatCloudProfileForLanguage,
  lookupCoverStudentFromSheet,
  saveCoverStudentToSheet,
} from '../../utils/coverStudentSync';
import { navigateTo } from '../../utils/navigation';
import { WhatsAppButton } from '../WhatsAppButton';

interface DCUAssignmentCoverGeneratorProps {
  onBack: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const STUDENT_STORAGE_KEY = 'dcu_ps_cover_student_v1';

type StudentCoverMode = 'single' | 'bulk' | 'group';

interface SavedStudentProfile {
  studentName: string;
  idLabelType: IdLabelType;
  customIdLabel: string;
  idValue: string;
  regNo: string;
  session: string;
  termLabelType: TermLabelType;
  termValue: string;
  attachedCampus: string;
  template?: CoverTemplateId;
  defaultTemplateVersion?: number;
  language?: CoverLanguage;
  studentMode?: StudentCoverMode;
  groupMembers?: GroupMember[];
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
  isDot?: boolean;
}[] = [
  {
    id: 'website_dot',
    nameBn: 'ওয়েবসাইট থিম (কমলা ডট)',
    nameEn: 'Website Orange Dot',
    accent: 'bg-orange-500',
    isDot: true,
  },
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
    const initialLang: CoverLanguage = saved.language === 'en' ? 'en' : 'bn';
    const initialIdType: IdLabelType =
      saved.idLabelType === 'student_id' ? 'student_id' : 'class_roll';
    const defaultCustomId =
      initialLang === 'bn'
        ? initialIdType === 'student_id'
          ? 'আইডি নং'
          : 'ক্লাস রোল'
        : initialIdType === 'student_id'
        ? 'Student ID'
        : 'Class Roll';

    const savedMembers =
      Array.isArray(saved.groupMembers) && saved.groupMembers.length > 0
        ? saved.groupMembers
        : [
            {
              id: 'm-1',
              name: saved.studentName || '',
              idValue: saved.idValue || '',
              regNo: saved.regNo || '',
            },
            { id: 'm-2', name: '', idValue: '', regNo: '' },
          ];

    return {
      language: initialLang,
      template:
        saved.defaultTemplateVersion === 2 && saved.template
          ? saved.template
          : 'academic',

      docType: 'Assignment',
      assignmentNo: initialLang === 'bn' ? '০১' : '01',
      topic: '',
      courseCode: defaultCourse.code,
      courseTitleBn: defaultCourse.titleBn,
      courseTitleEn: defaultCourse.titleEn,
      courseDisplay: initialLang === 'en' ? 'en' : 'both',

      teacherName: defaultTeacher.name,
      teacherDesignation: defaultTeacher.designation,
      teacherDepartment:
        initialLang === 'bn' ? 'রাষ্ট্রবিজ্ঞান বিভাগ' : 'Department of Political Science',

      studentName: saved.studentName || '',
      idLabelType: initialIdType,
      customIdLabel: saved.customIdLabel || defaultCustomId,
      idValue: saved.idValue || '',
      regNo: saved.regNo || '',
      session: saved.session || (initialLang === 'bn' ? '২০২৫-২০২৬' : '2025-2026'),
      termLabelType: saved.termLabelType || 'year',
      termValue:
        saved.termValue || (initialLang === 'bn' ? '১ম বর্ষ (সম্মান)' : '1st Year (Honours)'),
      attachedCampus:
        saved.attachedCampus || (initialLang === 'bn' ? 'ঢাকা কলেজ' : 'Dhaka College'),

      submissionDate: getTodayIsoDate(),

      isGroupAssignment: false,
      groupMembers: savedMembers,
    };
  });

  const [studentMode, setStudentMode] = useState<StudentCoverMode>(() => {
    const saved = loadSavedStudentProfile();
    if (saved.studentMode === 'bulk' || saved.studentMode === 'group') return saved.studentMode;
    return 'single';
  });
  const [bulkPreviewIdx, setBulkPreviewIdx] = useState<number>(0);

  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(defaultTeacher.id);
  const [isRendering, setIsRendering] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<'pdf' | 'jpg' | 'print' | 'batch' | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [activeMobilePane, setActiveMobilePane] = useState<'form' | 'preview'>('form');
  const [showBulkPaste, setShowBulkPaste] = useState<boolean>(false);
  const [bulkPasteText, setBulkPasteText] = useState<string>('');

  // Cross-device Google Sheet Lookup states
  const [isLookingUpRoll, setIsLookingUpRoll] = useState<boolean>(false);
  const [lookupStatus, setLookupStatus] = useState<{
    type: 'found' | 'not_found' | 'multiple' | 'outdated' | 'error';
    message: string;
  } | null>(null);
  const [lookupMatches, setLookupMatches] = useState<CloudStudentProfile[]>([]);
  const [matchFilterSession, setMatchFilterSession] = useState<string>('ALL');
  const [matchFilterCampus, setMatchFilterCampus] = useState<string>('ALL');

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderCounterRef = useRef<number>(0);
  const skipNextAutoLookupRef = useRef<boolean>(false);
  const lastLookedUpQueryRef = useRef<string>('');
  const bilingualStudentNamesRef = useRef<{ bn?: string; en?: string } | null>(null);

  const filledMembers = useMemo(
    () =>
      formData.groupMembers.filter((m) => m.name.trim() || m.idValue.trim() || m.regNo.trim()),
    [formData.groupMembers]
  );

  // Sync student details & preferences to localStorage automatically (no login required)
  useEffect(() => {
    try {
      const profile: SavedStudentProfile = {
        studentName: formData.studentName,
        idLabelType: formData.idLabelType,
        customIdLabel: formData.customIdLabel || '',
        idValue: formData.idValue,
        regNo: formData.regNo,
        session: formData.session,
        termLabelType: formData.termLabelType,
        termValue: formData.termValue,
        attachedCampus: formData.attachedCampus,
        template: formData.template,
        defaultTemplateVersion: 2,
        language: formData.language,
        studentMode,
        groupMembers: formData.groupMembers,
      };
      localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore quota errors
    }
  }, [
    formData.studentName,
    formData.idLabelType,
    formData.customIdLabel,
    formData.idValue,
    formData.regNo,
    formData.session,
    formData.termLabelType,
    formData.termValue,
    formData.attachedCampus,
    formData.template,
    formData.language,
    studentMode,
    formData.groupMembers,
  ]);

  // Keep bulk preview page index aligned 1:1 with formData.groupMembers rows
  const activeBulkList = formData.groupMembers;
  const safeBulkIdx = Math.min(bulkPreviewIdx, Math.max(0, activeBulkList.length - 1));

  // Build effective form data for live preview canvas
  const previewFormData = useMemo<CoverPageFormData>(() => {
    if (studentMode === 'bulk') {
      const member = activeBulkList[safeBulkIdx];
      return {
        ...formData,
        isGroupAssignment: false,
        studentName: member?.name || '',
        idValue: member?.idValue || '',
        regNo: member?.regNo || '',
      };
    }
    return {
      ...formData,
      isGroupAssignment: studentMode === 'group',
    };
  }, [formData, studentMode, activeBulkList, safeBulkIdx]);

  // Debounced live A4 canvas rendering (exact 1:1 with PDF/JPG output)
  useEffect(() => {
    const currentId = ++renderCounterRef.current;
    setIsRendering(true);

    const timer = window.setTimeout(async () => {
      try {
        const offscreen = await renderCoverPageToCanvas(previewFormData);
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
  }, [previewFormData]);

  const isBn = formData.language === 'bn';

  // Switch language and smartly adapt course display, numerals, labels, & default values
  const handleLanguageChange = (nextLang: CoverLanguage) => {
    if (nextLang === formData.language) return;
    setFormData((prev) => {
      const nextSession =
        nextLang === 'en' ? toEnglishDigits(prev.session) : toBanglaDigits(prev.session);

      let nextCampus = prev.attachedCampus;
      if (nextLang === 'en' && prev.attachedCampus.trim() === 'ঢাকা কলেজ') {
        nextCampus = 'Dhaka College';
      }
      if (nextLang === 'bn' && prev.attachedCampus.trim().toLowerCase() === 'dhaka college') {
        nextCampus = 'ঢাকা কলেজ';
      }

      let nextDept = prev.teacherDepartment;
      if (nextLang === 'en' && prev.teacherDepartment.trim() === 'রাষ্ট্রবিজ্ঞান বিভাগ') {
        nextDept = 'Department of Political Science';
      }
      if (
        nextLang === 'bn' &&
        (prev.teacherDepartment.trim().toLowerCase() === 'department of political science' ||
          prev.teacherDepartment.trim().toLowerCase() === 'political science')
      ) {
        nextDept = 'রাষ্ট্রবিজ্ঞান বিভাগ';
      }

      let nextTermVal = prev.termValue;
      const termPairs: [string, string][] = [
        ['১ম বর্ষ (সম্মান)', '1st Year (Honours)'],
        ['১ম বর্ষ (অনার্স)', '1st Year (Honours)'],
        ['২য় বর্ষ (সম্মান)', '2nd Year (Honours)'],
        ['৩য় বর্ষ (সম্মান)', '3rd Year (Honours)'],
        ['৪র্থ বর্ষ (সম্মান)', '4th Year (Honours)'],
        ['১ম বর্ষ', '1st Year'],
        ['২য় বর্ষ', '2nd Year'],
        ['৩য় বর্ষ', '3rd Year'],
        ['৪র্থ বর্ষ', '4th Year'],
        ['১ম সেমিস্টার', '1st Semester'],
        ['২য় সেমিস্টার', '2nd Semester'],
        ['৩য় সেমিস্টার', '3rd Semester'],
        ['৪র্থ সেমিস্টার', '4th Semester'],
        ['১ম বর্ষ, ১ম সেমিস্টার', '1st Year, 1st Semester'],
        ['১ম বর্ষ, ২য় সেমিস্টার', '1st Year, 2nd Semester'],
      ];
      for (const [bnV, enV] of termPairs) {
        if (nextLang === 'en' && prev.termValue.trim() === bnV) nextTermVal = enV;
        if (nextLang === 'bn' && prev.termValue.trim().toLowerCase() === enV.toLowerCase()) {
          nextTermVal = bnV;
        }
      }
      if (nextTermVal === prev.termValue) {
        nextTermVal = nextLang === 'en' ? toEnglishDigits(prev.termValue) : toBanglaDigits(prev.termValue);
      }

      const nextAssignNo =
        nextLang === 'en' ? toEnglishDigits(prev.assignmentNo) : toBanglaDigits(prev.assignmentNo);

      let nextCustomId = prev.customIdLabel || '';
      if (nextLang === 'en') {
        if (nextCustomId === 'ক্লাস রোল' || !nextCustomId) nextCustomId = 'Class Roll';
        else if (nextCustomId === 'রোল' || nextCustomId === 'রোল নং') nextCustomId = 'Roll No.';
        else if (nextCustomId === 'আইডি নং' || nextCustomId === 'আইডি') nextCustomId = 'Student ID';
      } else {
        if (nextCustomId.toLowerCase() === 'class roll' || !nextCustomId) nextCustomId = 'ক্লাস রোল';
        else if (nextCustomId.toLowerCase() === 'roll' || nextCustomId.toLowerCase() === 'roll no.') {
          nextCustomId = 'রোল নং';
        } else if (nextCustomId.toLowerCase() === 'student id' || nextCustomId.toLowerCase() === 'id') {
          nextCustomId = 'আইডি নং';
        }
      }

      // When switching to English, ensure only English Course Title renders by default unless changed
      const nextCourseDisplay: CourseNameDisplay =
        nextLang === 'en' ? 'en' : prev.courseDisplay === 'en' ? 'both' : prev.courseDisplay;

      const bilingual = bilingualStudentNamesRef.current;
      const nextStudentName =
        nextLang === 'en' && bilingual?.en
          ? bilingual.en
          : nextLang === 'bn' && bilingual?.bn
          ? bilingual.bn
          : prev.studentName;

      return {
        ...prev,
        language: nextLang,
        courseDisplay: nextCourseDisplay,
        studentName: nextStudentName,
        session: nextSession,
        attachedCampus: nextCampus,
        teacherDepartment: nextDept,
        termValue: nextTermVal,
        assignmentNo: nextAssignNo,
        customIdLabel: nextCustomId,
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

  const handleModeSwitch = (mode: StudentCoverMode) => {
    setStudentMode(mode);
    setFormData((prev) => ({
      ...prev,
      isGroupAssignment: mode === 'group',
    }));
  };

  const addGroupMembersCount = (count = 1) => {
    setFormData((prev) => ({
      ...prev,
      groupMembers: [
        ...prev.groupMembers,
        ...Array.from({ length: count }, (_, idx) => ({
          id: `m-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          name: '',
          idValue: '',
          regNo: '',
        })),
      ],
    }));
  };

  const handleApplyBulkPaste = () => {
    const lines = bulkPasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const parsed: GroupMember[] = lines.map((rawLine, i) => {
      // Strip optional leading serial numbers like "1. " or "1) "
      const line = rawLine.replace(/^\d+[.)]\s+/, '');
      // Split by comma, tab, pipe, semicolon, or " - "
      const parts = line
        .split(/\s*(?:,|\t|\||;|\s-\s)\s*/)
        .map((p) => p.trim())
        .filter((p, idx, arr) => idx < 3 && (p !== '' || arr.length <= 3));
      return {
        id: `m-bulk-${Date.now()}-${i}`,
        name: parts[0] || '',
        idValue: parts[1] || '',
        regNo: parts[2] || '',
      };
    });

    setFormData((prev) => ({
      ...prev,
      groupMembers: parsed,
    }));
    setBulkPreviewIdx(0);
    setBulkPasteText('');
    setShowBulkPaste(false);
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
    setBulkPreviewIdx(0);
    setFormData((prev) => ({
      ...prev,
      studentName: '',
      idLabelType: 'class_roll',
      customIdLabel: prev.language === 'bn' ? 'ক্লাস রোল' : 'Class Roll',
      idValue: '',
      regNo: '',
      session: prev.language === 'bn' ? '২০২৫-২০২৬' : '2025-2026',
      termLabelType: 'year',
      termValue: prev.language === 'bn' ? '১ম বর্ষ (সম্মান)' : '1st Year (Honours)',
      attachedCampus: prev.language === 'bn' ? 'ঢাকা কলেজ' : 'Dhaka College',
      groupMembers: [
        { id: 'm-1', name: '', idValue: '', regNo: '' },
        { id: 'm-2', name: '', idValue: '', regNo: '' },
      ],
    }));
  };

  const applyCloudProfile = (rawProfile: CloudStudentProfile, statusMessage?: string) => {
    const localized = formatCloudProfileForLanguage(rawProfile, formData.language);
    skipNextAutoLookupRef.current = true;
    lastLookedUpQueryRef.current = localized.idValue.trim();

    if (rawProfile.nameBn || rawProfile.nameEn) {
      bilingualStudentNamesRef.current = {
        bn: rawProfile.nameBn || rawProfile.name,
        en: rawProfile.nameEn || rawProfile.name,
      };
    } else {
      bilingualStudentNamesRef.current = null;
    }

    setFormData((prev) => ({
      ...prev,
      studentName: localized.name || prev.studentName,
      idLabelType: localized.idLabelType || prev.idLabelType,
      customIdLabel: localized.customIdLabel || prev.customIdLabel,
      idValue: localized.idValue || prev.idValue,
      regNo: localized.regNo || prev.regNo,
      session: localized.session || prev.session,
      termLabelType: localized.termLabelType || prev.termLabelType,
      termValue: localized.termValue || prev.termValue,
      attachedCampus: localized.attachedCampus || prev.attachedCampus,
    }));
    setLookupMatches([]);
    setLookupStatus({
      type: 'found',
      message:
        statusMessage ||
        (isBn
          ? 'আগের সেভ করা তথ্য পাওয়া গেছে ও অটো বসে গেছে!'
          : 'Saved profile loaded automatically!'),
    });
  };

  const handleLookupByRoll = async (overrideQuery?: string) => {
    const query = (overrideQuery ?? formData.idValue).trim();
    if (!query || isLookingUpRoll) return;

    lastLookedUpQueryRef.current = query;
    setIsLookingUpRoll(true);
    setLookupStatus(null);
    setLookupMatches([]);

    try {
      const res = await lookupCoverStudentFromSheet(query);

      if (res.notConfigured) {
        if (!overrideQuery) {
          setLookupStatus({
            type: 'outdated',
            message: isBn
              ? 'নতুন গুগল শিটের Web App URL এখনো যুক্ত করা হয়নি।'
              : 'Dedicated Cover Google Sheet URL is not connected yet.',
          });
        }
        return;
      }

      if (res.scriptOutdated) {
        setLookupStatus({
          type: 'outdated',
          message: isBn
            ? 'গুগল অ্যাপস স্ক্রিপ্টে নতুন ভার্সন আপডেট করুন।'
            : 'Please update your Google Apps Script deployment.',
        });
        return;
      }

      if (res.error) {
        setLookupStatus({
          type: 'error',
          message: isBn
            ? 'ইন্টারনেট বা গুগল শিট সংযোগে সমস্যা হয়েছে।'
            : 'Could not reach Google Sheet.',
        });
        return;
      }

      if (res.matches.length === 0) {
        setLookupStatus({
          type: 'not_found',
          message: isBn
            ? 'এই রোলে আগে সেভ করা তথ্য পাওয়া যায়নি। প্রথমবার হলে নিচে লিখুন, ডাউনলোড করলেই সেভ হবে।'
            : 'No saved record found for this roll yet. Fill below and download to save.',
        });
        return;
      }

      if (res.matches.length === 1) {
        applyCloudProfile(res.matches[0]);
        return;
      }

      // Multiple matches (different sessions or attached colleges share the same roll)
      const has2526 = res.matches.some((m) =>
        toEnglishDigits(m.session || '').includes('2025-2026')
      );
      setMatchFilterSession(has2526 ? '2025-2026' : 'ALL');
      setMatchFilterCampus('ALL');
      setLookupMatches(res.matches);
      setLookupStatus({
        type: 'multiple',
        message: isBn
          ? `এই রোলে ${toBanglaDigits(res.matches.length)}টি প্রোফাইল পাওয়া গেছে — নিচে সেশন/কলেজ থেকে বাছাই করুন:`
          : `${res.matches.length} records match this roll — select your session/campus below:`,
      });
    } finally {
      setIsLookingUpRoll(false);
    }
  };

  // Auto-trigger cloud lookup cleanly when user types a secret passcode or stops typing Roll in single mode
  useEffect(() => {
    if (studentMode !== 'single') return;
    const val = formData.idValue.trim();
    if (!val || val.length < 2) return;

    if (skipNextAutoLookupRef.current) {
      skipNextAutoLookupRef.current = false;
      return;
    }
    if (val === lastLookedUpQueryRef.current) return;

    // Auto-lookup on alphanumeric passcodes (length >= 6) or when user hasn't typed a name yet
    const looksLikePasscode = /[a-zA-Z]{4,}/.test(val);
    const shouldAutoLookup = looksLikePasscode || !formData.studentName.trim();
    if (!shouldAutoLookup) return;

    const timer = window.setTimeout(() => {
      void handleLookupByRoll(val);
    }, 650);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.idValue, studentMode]);

  const handleExport = async (mode: 'pdf' | 'jpg' | 'print' | 'batch') => {
    const effectiveMode = mode === 'pdf' && studentMode === 'bulk' ? 'batch' : mode;
    setIsExporting(effectiveMode);
    setBatchProgress(null);
    try {
      const exportData: CoverPageFormData = {
        ...formData,
        isGroupAssignment: studentMode === 'group',
      };
      if (effectiveMode === 'pdf') await downloadCoverPageAsPDF(exportData);
      if (effectiveMode === 'jpg') await downloadCoverPageAsJPG(exportData);
      if (effectiveMode === 'print') await printCoverPage(exportData);
      if (effectiveMode === 'batch') {
        await downloadBatchCoverPagesAsPDF(exportData, (current, total) => {
          setBatchProgress({ current, total });
        });
      }

      // Silently save student details to Google Sheet without any checkbox
      if (studentMode === 'single' && formData.studentName.trim() && formData.idValue.trim()) {
        void saveCoverStudentToSheet(
          {
            name: formData.studentName,
            idLabelType: formData.idLabelType,
            customIdLabel: formData.customIdLabel || '',
            idValue: formData.idValue,
            regNo: formData.regNo,
            session: formData.session,
            termLabelType: formData.termLabelType,
            termValue: formData.termValue,
            attachedCampus: formData.attachedCampus,
          },
          formData.language
        );
      } else if (studentMode === 'bulk') {
        filledMembers.slice(0, 60).forEach((m) => {
          if (m.name.trim() && m.idValue.trim()) {
            void saveCoverStudentToSheet(
              {
                name: m.name,
                idLabelType: formData.idLabelType,
                customIdLabel: formData.customIdLabel || '',
                idValue: m.idValue,
                regNo: m.regNo,
                session: formData.session,
                termLabelType: formData.termLabelType,
                termValue: formData.termValue,
                attachedCampus: formData.attachedCampus,
              },
              formData.language
            );
          }
        });
      }
    } finally {
      setIsExporting(null);
      setBatchProgress(null);
    }
  };

  const handleCopyCoverLink = () => {
    const shareUrl = `${window.location.origin}/ps/cover`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    });
  };

  // Only "Class Roll" and "Student ID" presets (no duplicate "Roll No.") + editable label input
  const idTypeOptions: { id: IdLabelType; bn: string; en: string }[] = [
    { id: 'class_roll', bn: 'ক্লাস রোল', en: 'Class Roll' },
    { id: 'student_id', bn: 'আইডি নং', en: 'Student ID' },
  ];

  const handleSelectIdType = (opt: { id: IdLabelType; bn: string; en: string }) => {
    setFormData((p) => ({
      ...p,
      idLabelType: opt.id,
      customIdLabel: isBn ? opt.bn : opt.en,
    }));
  };

  const termTypeOptions: { id: TermLabelType; bn: string; en: string }[] = [
    { id: 'year', bn: 'বর্ষ', en: 'Year' },
    { id: 'semester', bn: 'সেমিস্টার', en: 'Semester' },
    { id: 'both', bn: 'বর্ষ ও সেমিস্টার', en: 'Year & Semester' },
  ];

  const courseDisplayOptions: { id: CourseNameDisplay; bn: string; en: string }[] = [
    { id: 'both', bn: 'বাংলা + English', en: 'Both (BN + EN)' },
    { id: 'bn', bn: 'বাংলা নাম', en: 'Bangla Title' },
    { id: 'en', bn: 'English নাম', en: 'English Title' },
  ];

  const filledMemberCount = useMemo(
    () =>
      formData.groupMembers.filter((m) => m.name.trim() || m.idValue.trim() || m.regNo.trim())
        .length,
    [formData.groupMembers]
  );

  const switchMobilePane = (pane: 'form' | 'preview') => {
    setActiveMobilePane(pane);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-[#090d16] text-zinc-900 dark:text-zinc-100 flex flex-col font-sans transition-colors duration-200 selection:bg-amber-500 selection:text-black relative overflow-x-hidden pb-24 lg:pb-12">
      {/* Website's Signature Orange Dot-Dot Background */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-50 dark:opacity-20"
        style={{
          backgroundImage: 'radial-gradient(#f97316 0.9px, transparent 0.9px)',
          backgroundSize: '22px 22px',
        }}
      />

      {/* Compact Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#0c111d]/90 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-800/80">
        <div className="w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2">
          {/* Left: Back + Short Single-Line Title (No 2 Logos, No Truncation) */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 active:scale-[0.97] dark:bg-zinc-800/90 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-bold flex items-center gap-1.5 transition-all duration-150 cursor-pointer shrink-0 touch-manipulation"
              title={isBn ? 'পোর্টালে ফিরে যান' : 'Back to Portal'}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline whitespace-nowrap">{isBn ? 'পোর্টালে ফিরুন' : 'Back'}</span>
            </button>

            <h1 className="text-sm sm:text-base font-black text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0 tracking-tight">
              {isBn ? 'কভার পেজ' : 'Cover Page'}
            </h1>
          </div>

          {/* Right: Language Switch + Copy Link + Theme Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="flex items-center bg-zinc-100 dark:bg-zinc-800/90 p-0.5 rounded-xl border border-zinc-200/80 dark:border-zinc-700/70">
              <button
                type="button"
                onClick={() => handleLanguageChange('bn')}
                className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer whitespace-nowrap touch-manipulation ${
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
                className={`min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer whitespace-nowrap touch-manipulation ${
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
              className="hidden sm:flex min-h-[38px] items-center gap-1.5 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800/60 hover:border-amber-500/50 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition cursor-pointer whitespace-nowrap"
              title="mahims.com/ps/cover"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {isBn ? 'কপি হয়েছে' : 'Copied'}
                  </span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-amber-500" />
                  <span>{isBn ? 'লিংক কপি' : 'Copy Link'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 active:scale-95 transition-all duration-150 cursor-pointer touch-manipulation"
            >
              {isDark ? <Sun className="w-4.5 h-4.5 text-amber-400" /> : <Moon className="w-4.5 h-4.5 text-zinc-600" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 flex-1">
        {/* Clean Minimal Page Title + Mobile Pane Switcher */}
        <div className="mb-4 sm:mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-[17px] sm:text-xl font-extrabold text-zinc-900 dark:text-white tracking-tight leading-snug text-balance">
            {isBn ? 'অ্যাসাইনমেন্ট কভার পেজ জেনারেটর' : 'Assignment Cover Page Generator'}
            <span className="font-semibold text-zinc-400 dark:text-zinc-500 mx-1.5">-</span>
            <span className="text-amber-600 dark:text-amber-400">mahims.com</span>
          </h2>

          {/* Mobile View Switcher (Form vs Live A4 Preview) */}
          <div className="grid grid-cols-2 lg:hidden bg-zinc-100/90 dark:bg-zinc-900/90 p-1 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 shadow-2xs">
            <button
              type="button"
              onClick={() => switchMobilePane('form')}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-extrabold transition-all duration-150 cursor-pointer touch-manipulation ${
                activeMobilePane === 'form'
                  ? 'bg-white dark:bg-amber-500 text-zinc-900 dark:text-black shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {isBn ? 'তথ্য লিখুন' : 'Edit Form'}
            </button>
            <button
              type="button"
              onClick={() => switchMobilePane('preview')}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-extrabold transition-all duration-150 cursor-pointer touch-manipulation ${
                activeMobilePane === 'preview'
                  ? 'bg-white dark:bg-amber-500 text-zinc-900 dark:text-black shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {isBn ? 'A4 প্রিভিউ দেখুন' : 'A4 Preview'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ===================================================================== */}
          {/* LEFT COLUMN: SMART FORM                                               */}
          {/* ===================================================================== */}
          <div
            className={`lg:col-span-6 xl:col-span-6 space-y-4 sm:space-y-5 ${
              activeMobilePane === 'preview' ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* 1. Language, Template & Document Type Card */}
            <section className="bg-white/95 dark:bg-[#111726]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-4 sm:p-5 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-4">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-500 shrink-0" />
                <h3 className="text-sm font-black text-zinc-900 dark:text-white">
                  {isBn ? '১. কভারের ভাষা, থিম ও ডকুমেন্ট' : '1. Cover Language, Theme & Type'}
                </h3>
              </div>

              {/* Prominent Full Cover Language Toggle */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {isBn
                    ? 'পুরো কভার পেজের ভাষা (সব লেখা ও স্বাক্ষর)'
                    : 'Full Cover Page Language (Header to Signature)'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('bn')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-[13px] font-black border transition-all duration-150 active:scale-[0.98] cursor-pointer touch-manipulation ${
                      formData.language === 'bn'
                        ? 'bg-amber-500 text-black border-amber-500 shadow-xs'
                        : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700/80 hover:border-amber-500/40'
                    }`}
                  >
                    {isBn ? 'সম্পূর্ণ বাংলা কভার' : 'Bangla Cover'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('en')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-[13px] font-black border transition-all duration-150 active:scale-[0.98] cursor-pointer touch-manipulation ${
                      formData.language === 'en'
                        ? 'bg-amber-500 text-black border-amber-500 shadow-xs'
                        : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700/80 hover:border-amber-500/40'
                    }`}
                  >
                    {isBn ? 'শুধু English (সব ইংরেজি)' : 'All English Cover'}
                  </button>
                </div>
              </div>

              {/* 4 Template Themes (Rich Mobile-Friendly Cards with Mini Cover Previews) */}
              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  {isBn ? 'কভারের থিম / ডিজাইন' : 'Cover Theme'}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {TEMPLATE_OPTIONS.map((tpl) => {
                    const active = formData.template === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, template: tpl.id }))}
                        className={`min-h-[58px] p-2.5 sm:p-3 rounded-2xl border text-left transition-all duration-200 active:scale-[0.98] cursor-pointer flex items-center justify-between gap-2 touch-manipulation ${
                          active
                            ? 'border-amber-500 bg-amber-500/12 dark:bg-amber-500/15 ring-1 ring-amber-500/40 shadow-xs'
                            : 'border-zinc-200/90 dark:border-zinc-800 hover:border-amber-500/40 bg-zinc-50/80 dark:bg-zinc-900/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-8 rounded-md shrink-0 relative overflow-hidden border shadow-2xs flex items-center justify-center ${
                              tpl.id === 'academic'
                                ? 'bg-white border-[#0c2340] border-2'
                                : tpl.id === 'classic'
                                ? 'bg-white border-zinc-900 border-2'
                                : tpl.id === 'boxed'
                                ? 'bg-white border-amber-600/80 border'
                                : 'bg-[#fffdfa] border-orange-300'
                            }`}
                            style={
                              tpl.isDot
                                ? {
                                    backgroundColor: '#fffdfa',
                                    backgroundImage: 'radial-gradient(#f97316 1.25px, transparent 1.25px)',
                                    backgroundSize: '4.5px 4.5px',
                                  }
                                : undefined
                            }
                          >
                            {tpl.id === 'academic' && (
                              <span className="w-3.5 h-5 border border-[#b45309]/70 rounded-[2px]" />
                            )}
                            {tpl.id === 'boxed' && (
                              <span className="absolute top-0 inset-x-0 h-2 bg-amber-500" />
                            )}
                            {tpl.id === 'classic' && (
                              <span className="w-3.5 h-5 border border-zinc-400 rounded-[1px]" />
                            )}
                          </span>
                          <span className="text-[12px] sm:text-xs font-bold text-zinc-800 dark:text-zinc-100 leading-snug">
                            {isBn ? tpl.nameBn : tpl.nameEn}
                          </span>
                        </div>
                        {active && (
                          <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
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
                    placeholder={isBn ? 'যেমন: ০১ (ফাঁকা রাখা যাবে)' : 'e.g. 01 (optional)'}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>
              </div>
            </section>

            {/* 2. Course Details (Two-Way Auto-Fill) & Assignment Topic */}
            <section className="bg-white/95 dark:bg-[#111726]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-4 sm:p-5 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-500 shrink-0" />
                  <h3 className="text-sm font-black text-zinc-900 dark:text-white">
                    {isBn ? '২. কোর্স ও অ্যাসাইনমেন্টের শিরোনাম' : '2. Course & Assignment Topic'}
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {isBn ? 'কোড বা নাম লিখলে অটো বসবে' : 'Two-way auto-fill'}
                </span>
              </div>

              {/* Quick Course Chips from Department Catalog (Swipeable on Mobile) */}
              <div>
                <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {isBn ? 'দ্রুত কোর্স নির্বাচন করুন:' : 'Quick Select Course:'}
                </p>
                <div className="flex sm:flex-wrap items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {INITIAL_PS_COURSES.map((c) => {
                    const isSelected = matchedCourse?.code === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => applyCatalogCourse(c)}
                        title={`${c.titleBn} — ${c.titleEn}`}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-150 active:scale-95 cursor-pointer whitespace-nowrap shrink-0 touch-manipulation ${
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-bold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                  <datalist id="dcu-course-codes">
                    {INITIAL_PS_COURSES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {isBn ? c.titleBn : c.titleEn}
                      </option>
                    ))}
                  </datalist>
                </div>

                <div className="sm:col-span-7">
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'কভার পেজে কোর্সের নাম দেখাবে' : 'Course Title Format'}
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {courseDisplayOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, courseDisplay: opt.id }))}
                        className={`min-h-[44px] px-2 py-2 rounded-xl text-[11px] font-bold border transition-all duration-150 active:scale-[0.98] cursor-pointer touch-manipulation ${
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

              {/* Bangla & English Course Name Inputs */}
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500 resize-y"
                />
              </div>
            </section>

            {/* 3. Student / Bulk Multi-Page / Group Info */}
            <section className="bg-white/95 dark:bg-[#111726]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-4 sm:p-5 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    {studentMode === 'bulk' ? (
                      <FileStack className="w-4 h-4 text-amber-500" />
                    ) : studentMode === 'group' ? (
                      <Users className="w-4 h-4 text-amber-500" />
                    ) : (
                      <User className="w-4 h-4 text-amber-500" />
                    )}
                    <h3 className="text-sm font-black text-zinc-900 dark:text-white">
                      {isBn ? '৩. শিক্ষার্থীর তথ্য (Submitted By)' : '3. Submitted By (Student Info)'}
                    </h3>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {studentMode === 'bulk'
                      ? isBn
                        ? 'একই অ্যাসাইনমেন্টে সবার জন্য আলাদা পেজ তৈরি হয়ে ১টি PDF-এ সেভ হবে।'
                        : 'Generates 1 individual A4 cover page per student inside a single multi-page PDF.'
                      : studentMode === 'group'
                      ? isBn
                        ? 'একটি কভার পেজেই গ্রুপের সব শিক্ষার্থীর নাম দেখাবে।'
                        : 'Lists all group members together on one cover page.'
                      : isBn
                      ? 'নাম, রোল ও রেজিস্ট্রেশন এই ব্রাউজারে অটো সেভ থাকবে।'
                      : 'Your name, roll, and registration auto-save in this browser.'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                  {/* 3 Modes: Single | Bulk Multi-Page PDF | Group Table */}
                  <div className="grid grid-cols-3 sm:inline-flex flex-1 sm:flex-initial items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-xl border border-zinc-200 dark:border-zinc-700">
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('single')}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all duration-150 cursor-pointer whitespace-nowrap touch-manipulation ${
                        studentMode === 'single'
                          ? 'bg-amber-500 text-black shadow-2xs'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {isBn ? 'একক' : 'Single'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('bulk')}
                      title={
                        isBn
                          ? '১০+ জনের আলাদা আলাদা কভার পেজ একটি PDF-এ ডাউনলোড করুন'
                          : 'Bulk individual cover pages in one PDF'
                      }
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all duration-150 cursor-pointer whitespace-nowrap touch-manipulation ${
                        studentMode === 'bulk'
                          ? 'bg-amber-500 text-black shadow-2xs'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {isBn ? 'বাল্ক (PDF)' : 'Bulk PDF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('group')}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all duration-150 cursor-pointer whitespace-nowrap touch-manipulation ${
                        studentMode === 'group'
                          ? 'bg-amber-500 text-black shadow-2xs'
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
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-red-500 hover:bg-red-500/10 active:scale-95 transition cursor-pointer shrink-0 touch-manipulation"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Roll/ID Selector: ONLY Class Roll & Student ID + Editable Label Field */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  {isBn
                    ? 'ক্লাস রোল / আইডি নির্বাচন করুন (চাইলে লেবেল এডিট করে শুধু রোল লিখতে পারবেন)'
                    : 'Select Class Roll / ID (Edit label anytime)'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-7 grid grid-cols-2 gap-1.5">
                    {idTypeOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectIdType(opt)}
                        className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border transition-all duration-150 active:scale-[0.98] cursor-pointer touch-manipulation ${
                          formData.idLabelType === opt.id
                            ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-black border-zinc-900 dark:border-amber-500'
                            : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700/80 hover:border-amber-500/40'
                        }`}
                      >
                        {isBn ? opt.bn : opt.en}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={formData.customIdLabel || ''}
                    onChange={(e) => setFormData((p) => ({ ...p, customIdLabel: e.target.value }))}
                    placeholder={isBn ? 'লেবেল এডিট: রোল / ক্লাস রোল' : 'Label: Roll / Class Roll'}
                    title={isBn ? 'কভার পেজে প্রদর্শিত লেবেল এডিট করুন' : 'Edit printed label'}
                    className="sm:col-span-5 min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-xs font-bold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Single vs Bulk / Group Member Fields */}
              {studentMode === 'single' ? (
                <div className="space-y-3">
                  {/* Roll / ID + Cross-Device Cloud Lookup */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                        {formData.customIdLabel?.trim() || (isBn ? 'ক্লাস রোল' : 'Class Roll')}{' '}
                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                          {isBn ? '(লিখলে আগের তথ্য আসবে)' : '(auto-loads saved info)'}
                        </span>
                      </label>
                      <div className="flex items-stretch gap-1.5">
                        <input
                          type="text"
                          value={formData.idValue}
                          onChange={(e) => {
                            setLookupStatus(null);
                            setLookupMatches([]);
                            setFormData((p) => ({ ...p, idValue: e.target.value }));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleLookupByRoll();
                            }
                          }}
                          placeholder={isBn ? 'যেমন: ১০৪ (লিখে খুঁজুন)' : 'e.g. 104 (Enter to load)'}
                          className="min-w-0 min-h-[44px] flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                        />
                        <button
                          type="button"
                          disabled={isLookingUpRoll || !formData.idValue.trim()}
                          onClick={() => void handleLookupByRoll()}
                          title={isBn ? 'রোল দিয়ে আগের তথ্য খুঁজুন' : 'Load saved info by Roll'}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.97] disabled:opacity-50 text-black text-xs font-black flex items-center gap-1.5 transition cursor-pointer shrink-0 touch-manipulation"
                        >
                          {isLookingUpRoll ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Search className="w-3.5 h-3.5" />
                          )}
                          <span>{isBn ? 'আনুন' : 'Find'}</span>
                        </button>
                      </div>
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
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {/* Lookup Status & Multi-Session / Multi-Campus Filter */}
                  {lookupStatus && (
                    <div
                      className={`px-3 py-2 rounded-xl text-[11px] font-semibold border ${
                        lookupStatus.type === 'found'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                          : lookupStatus.type === 'multiple'
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                          : 'bg-zinc-100 dark:bg-zinc-800/70 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {lookupStatus.message}
                    </div>
                  )}

                  {lookupMatches.length > 1 && (() => {
                    const uniqueSessions = Array.from<string>(
                      new Set<string>(lookupMatches.map((m) => toEnglishDigits(m.session || '2025-2026')))
                    );
                    const uniqueCampuses = Array.from<string>(
                      new Set<string>(lookupMatches.map((m) => (m.attachedCampus || 'ঢাকা কলেজ').trim()))
                    );
                    const filteredMatches = lookupMatches.filter((m) => {
                      const sMatch =
                        matchFilterSession === 'ALL' ||
                        toEnglishDigits(m.session || '') === matchFilterSession;
                      const cMatch =
                        matchFilterCampus === 'ALL' ||
                        (m.attachedCampus || '').trim() === matchFilterCampus;
                      return sMatch && cMatch;
                    });

                    return (
                      <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/30 space-y-2.5">
                        <div className="flex flex-wrap gap-1.5 items-center">
                          <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300">
                            {isBn ? 'সেশন ফিল্টার:' : 'Session:'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setMatchFilterSession('ALL')}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                              matchFilterSession === 'ALL'
                                ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-black'
                                : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700'
                            }`}
                          >
                            {isBn ? 'সব' : 'All'}
                          </button>
                          {uniqueSessions.map((s) => (
                            <button
                              key={s}
                              type="button"
                              onClick={() => setMatchFilterSession(s)}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                                matchFilterSession === s
                                  ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-black'
                                  : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700'
                              }`}
                            >
                              {isBn ? toBanglaDigits(s) : s}
                            </button>
                          ))}
                        </div>

                        {uniqueCampuses.length > 1 && (
                          <div className="flex flex-wrap gap-1.5 items-center">
                            <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300">
                              {isBn ? 'কলেজ:' : 'College:'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setMatchFilterCampus('ALL')}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                                matchFilterCampus === 'ALL'
                                  ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-black'
                                  : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700'
                              }`}
                            >
                              {isBn ? 'সব' : 'All'}
                            </button>
                            {uniqueCampuses.map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setMatchFilterCampus(c)}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                                  matchFilterCampus === c
                                    ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-black'
                                    : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700'
                                }`}
                              >
                                {c}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="space-y-1.5 max-h-44 overflow-y-auto">
                          {(filteredMatches.length > 0 ? filteredMatches : lookupMatches).map(
                            (m, idx) => (
                              <button
                                key={`${m.name}-${m.session}-${idx}`}
                                type="button"
                                onClick={() => applyCloudProfile(m)}
                                className="w-full text-left p-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:border-amber-500 transition cursor-pointer flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                                    {m.name}
                                  </p>
                                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                    {isBn ? toBanglaDigits(m.session) : toEnglishDigits(m.session)} •{' '}
                                    {m.attachedCampus}
                                    {m.regNo ? ` • Reg: ${m.regNo}` : ''}
                                  </p>
                                </div>
                                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                                  {isBn ? 'নির্বাচন' : 'Select'}
                                </span>
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {isBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}
                    </label>
                    <input
                      type="text"
                      value={formData.studentName}
                      onChange={(e) => setFormData((p) => ({ ...p, studentName: e.target.value }))}
                      placeholder={isBn ? 'আপনার পূর্ণ নাম লিখুন' : 'Enter your full name'}
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Bulk Mode Info Banner */}
                  {studentMode === 'bulk' && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                      <span>
                        {isBn
                          ? `কোর্স, টপিক, শিক্ষক ও সেশন সবার একই থাকবে — শুধু প্রতিটি শিক্ষার্থীর আলাদা A4 পেজ মিলে ১টি ${filledMemberCount || formData.groupMembers.length} পেজের PDF হবে।`
                          : `Shared course/teacher/session across all ${filledMemberCount || formData.groupMembers.length} pages in one PDF (PDF only).`}
                      </span>
                    </div>
                  )}

                  {/* Bulk Paste Helper Toggle + Member Count */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                      {isBn
                        ? `তালিকায়: ${formData.groupMembers.length} জন (পূরণকৃত: ${filledMemberCount} জন)`
                        : `Students: ${formData.groupMembers.length} (Filled: ${filledMemberCount})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowBulkPaste(!showBulkPaste)}
                      className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-amber-500/20 text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 cursor-pointer"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                      <span>{isBn ? 'একসাথে লিস্ট পেস্ট করুন (Excel / মেসেজ)' : 'Bulk Paste List'}</span>
                    </button>
                  </div>

                  {showBulkPaste && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                      <p className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                        {isBn
                          ? 'প্রতি লাইনে: নাম, রোল, রেজিস্ট্রেশন (কমা / Tab / হাইফেন দিয়ে) পেস্ট করে "লিস্টে যোগ করুন" চাপুন:'
                          : 'One student per line (Name, Roll, Reg No):'}
                      </p>
                      <textarea
                        rows={5}
                        value={bulkPasteText}
                        onChange={(e) => setBulkPasteText(e.target.value)}
                        placeholder={
                          isBn
                            ? 'মাহিম, ১০১, ২৩১০৪৫০১\nরাফি, ১০২, ২৩১০৪৫০২\nসাদিয়া, ১০৩, ২৩১০৪৫০৩'
                            : 'Mahim, 101, 23104501\nRafi, 102, 23104502'
                        }
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 text-xs font-mono focus:outline-hidden focus:border-amber-500"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowBulkPaste(false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                        >
                          {isBn ? 'বাতিল' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={handleApplyBulkPaste}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 text-black text-xs font-black cursor-pointer"
                        >
                          {isBn ? 'লিস্টে যোগ করুন' : 'Apply List'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {formData.groupMembers.map((member, idx) => (
                      <div
                        key={member.id}
                        onClick={() => {
                          if (studentMode === 'bulk') setBulkPreviewIdx(idx);
                        }}
                        className={`p-3 rounded-xl border space-y-2 transition ${
                          studentMode === 'bulk' && safeBulkIdx === idx
                            ? 'bg-amber-500/5 border-amber-500/60 dark:bg-amber-500/10'
                            : 'bg-zinc-50 dark:bg-zinc-900/70 border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              {isBn
                                ? studentMode === 'bulk'
                                  ? `পেজ #${idx + 1} (শিক্ষার্থী)`
                                  : `শিক্ষার্থী #${idx + 1}`
                                : studentMode === 'bulk'
                                ? `Page #${idx + 1}`
                                : `Student #${idx + 1}`}
                            </span>
                            {studentMode === 'bulk' && safeBulkIdx === idx && (
                              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                • {isBn ? 'প্রিভিউতে দেখাচ্ছে' : 'Previewing'}
                              </span>
                            )}
                          </div>
                          {formData.groupMembers.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeGroupMember(idx);
                              }}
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
                            placeholder={formData.customIdLabel?.trim() || (isBn ? 'ক্লাস রোল' : 'Class Roll')}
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
                  </div>

                  {/* Quick Add Rows + Bulk Multi-Page PDF Export */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addGroupMembersCount(1)}
                      className="flex-1 min-w-[140px] py-2.5 px-3 rounded-xl border border-dashed border-amber-500/70 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isBn ? '+১ জন যোগ করুন' : 'Add Student'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => addGroupMembersCount(5)}
                      className="py-2.5 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:border-amber-500/50 text-zinc-700 dark:text-zinc-200 text-xs font-bold cursor-pointer"
                    >
                      {isBn ? '+৫ জন' : '+5 Rows'}
                    </button>

                    <button
                      type="button"
                      disabled={isExporting !== null || filledMemberCount === 0}
                      onClick={() => handleExport('batch')}
                      className="flex-1 min-w-[190px] py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-black text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer shadow-xs"
                    >
                      <FileStack className="w-3.5 h-3.5" />
                      <span>
                        {isExporting === 'batch' && batchProgress
                          ? isBn
                            ? `PDF তৈরি হচ্ছে (${batchProgress.current}/${batchProgress.total})...`
                            : `Building (${batchProgress.current}/${batchProgress.total})...`
                          : isBn
                          ? `সবার আলাদা পেজ ১টি PDF (${filledMemberCount} পেজ)`
                          : `Download Multi-Page PDF (${filledMemberCount})`}
                      </span>
                    </button>
                  </div>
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
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-bold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isBn ? 'জমা দেওয়ার তারিখ' : 'Submission Date'}
                  </label>
                  <input
                    type="date"
                    value={formData.submissionDate}
                    onChange={(e) => setFormData((p) => ({ ...p, submissionDate: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>
              </div>
            </section>

            {/* 4. Teacher Info (SECOND on cover page) */}
            <section className="bg-white/95 dark:bg-[#111726]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-4 sm:p-5 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-4">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-amber-500 shrink-0" />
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
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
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
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 text-[15px] sm:text-sm font-semibold text-zinc-900 dark:text-white focus:outline-hidden focus:border-amber-500"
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
            <div className="bg-white/95 dark:bg-[#111726]/95 backdrop-blur-xs rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 p-3.5 sm:p-4 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-500" />
                  <span className="text-xs sm:text-sm font-black text-zinc-900 dark:text-white">
                    {isBn ? 'লাইভ A4 প্রিভিউ (210 × 297 mm)' : 'Live A4 Preview (210 × 297 mm)'}
                  </span>
                </div>

                {studentMode === 'bulk' ? (
                  <div className="flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700">
                    <button
                      type="button"
                      disabled={safeBulkIdx <= 0}
                      onClick={() => setBulkPreviewIdx((i) => Math.max(0, i - 1))}
                      className="p-0.5 text-zinc-700 dark:text-zinc-200 disabled:opacity-30 cursor-pointer"
                      aria-label="Previous cover page"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] font-bold text-zinc-800 dark:text-zinc-100 tabular-nums">
                      {isBn
                        ? `পেজ ${safeBulkIdx + 1} / ${activeBulkList.length}`
                        : `Page ${safeBulkIdx + 1} / ${activeBulkList.length}`}
                    </span>
                    <button
                      type="button"
                      disabled={safeBulkIdx >= activeBulkList.length - 1}
                      onClick={() =>
                        setBulkPreviewIdx((i) => Math.min(activeBulkList.length - 1, i + 1))
                      }
                      className="p-0.5 text-zinc-700 dark:text-zinc-200 disabled:opacity-30 cursor-pointer"
                      aria-label="Next cover page"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                    {isRendering
                      ? isBn
                        ? 'আপডেট হচ্ছে...'
                        : 'Rendering...'
                      : isBn
                      ? 'প্রিন্টের জন্য প্রস্তুত'
                      : 'Ready'}
                  </span>
                )}
              </div>

              {studentMode === 'bulk' ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isExporting !== null || filledMemberCount === 0}
                    onClick={() => handleExport('batch')}
                    className="w-full px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-black font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-98 cursor-pointer shadow-xs"
                  >
                    <FileStack className="w-4 h-4" />
                    <span>
                      {isExporting === 'batch' && batchProgress
                        ? isBn
                          ? `মাল্টি-পেজ PDF তৈরি হচ্ছে (${batchProgress.current}/${batchProgress.total})...`
                          : `Generating Multi-Page PDF (${batchProgress.current}/${batchProgress.total})...`
                        : isBn
                        ? `সবাইকে একসাথে A4 PDF ডাউনলোড (${filledMemberCount}টি পেজ)`
                        : `Download All Pages in One A4 PDF (${filledMemberCount} Pages)`}
                    </span>
                  </button>
                  <p className="text-[11px] font-semibold text-center text-zinc-500 dark:text-zinc-400">
                    {isBn
                      ? 'বাল্ক মোডে বেশি পেজ থাকায় শুধুমাত্র মাল্টি-পেজ A4 PDF ডাউনলোড প্রযোজ্য।'
                      : 'Bulk mode exports strictly as a single multi-page A4 PDF.'}
                  </p>
                </div>
              ) : (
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
                        ? isBn
                          ? 'তৈরি হচ্ছে...'
                          : 'Exporting...'
                        : isBn
                        ? 'A4 PDF ডাউনলোড'
                        : 'Download A4 PDF'}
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
                        ? isBn
                          ? 'তৈরি হচ্ছে...'
                          : 'Exporting...'
                        : isBn
                        ? 'A4 JPG ডাউনলোড'
                        : 'Download A4 JPG'}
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
              )}
            </div>

            {/* Crisp A4 Sheet Container */}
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

      {/* Website Brand Footer (Strictly on Webpage Only, Never on Cover Page) */}
      <footer className="relative z-10 mt-8 py-8 px-4 text-center select-none max-w-7xl mx-auto w-full border-t border-zinc-200/70 dark:border-zinc-800/70">
        <div className="flex flex-col items-center justify-center gap-2">
          <a
            href="https://mahims.com"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (
                typeof window !== 'undefined' &&
                (window.location.hostname === 'mahims.com' ||
                  window.location.hostname === 'www.mahims.com' ||
                  window.location.hostname === 'localhost')
              ) {
                e.preventDefault();
                navigateTo('home');
              }
            }}
            className="group inline-flex flex-col items-center justify-center gap-2 transition-all duration-200 hover:scale-105 active:scale-95 focus:outline-hidden"
            title={isBn ? 'মূল ওয়েবসাইট mahims.com-এ যান' : 'Visit mahims.com'}
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white dark:bg-[#121826] p-1.5 border border-zinc-200 dark:border-zinc-800 shadow-sm group-hover:shadow-md group-hover:border-amber-500/50 transition-all flex items-center justify-center">
              <img
                src="/logo.png"
                alt="mahims.com"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'https://res.cloudinary.com/drvyjj7td/image/upload/v1791540199/logo_df1onj.png';
                }}
              />
            </div>
            <div className="flex flex-col items-center">
              <span className="font-bold text-sm sm:text-base text-zinc-800 dark:text-zinc-200 group-hover:text-amber-500 transition-colors">
                {isBn ? 'মাহিমস ডট কম' : "Mahim's World"}
              </span>
              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-mono tracking-wider underline decoration-amber-500/40 underline-offset-2">
                mahims.com
              </span>
            </div>
          </a>
          <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300 mt-1">
            {isBn ? 'প্রস্তুতকারক: মাহিম ইবনে খুদি' : 'Created by: Mahim Ibne Khudi'}
          </p>

          {/* Social Links: Facebook -> Instagram -> WhatsApp */}
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <a
              href={DEFAULT_SETTINGS.facebookUrl || 'https://facebook.com/mahim2005'}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              title="Facebook"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#121826] border border-zinc-200 dark:border-zinc-800 text-[#1877F2] hover:bg-[#1877F2] hover:text-white hover:border-[#1877F2] shadow-xs flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95"
            >
              <Facebook className="w-4 h-4" />
            </a>

            <a
              href={DEFAULT_SETTINGS.instagramUrl || 'https://instagram.com/_mahim_official_'}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              title="Instagram"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#121826] border border-zinc-200 dark:border-zinc-800 text-[#E1306C] hover:bg-[#E1306C] hover:text-white hover:border-[#E1306C] shadow-xs flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95"
            >
              <Instagram className="w-4 h-4" />
            </a>

            <a
              href={DEFAULT_SETTINGS.whatsappLink || 'https://wa.me/@mahim.wp'}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              title="WhatsApp"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#121826] border border-zinc-200 dark:border-zinc-800 text-[#25D366] hover:bg-[#25D366] hover:text-white hover:border-[#25D366] shadow-xs flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Sticky Export Dock */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[62px] bg-white/92 dark:bg-[#0c111d]/92 backdrop-blur-xl border-t border-zinc-200/80 dark:border-zinc-800/80 px-3.5 flex items-center gap-2 shadow-[0_-8px_28px_rgba(0,0,0,0.08)]">
        {studentMode === 'bulk' ? (
          <button
            type="button"
            disabled={isExporting !== null || filledMemberCount === 0}
            onClick={() => handleExport('batch')}
            className="flex-1 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.98] disabled:opacity-60 text-black font-black text-xs flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer touch-manipulation"
          >
            <FileStack className="w-4 h-4" />
            <span>
              {isExporting === 'batch' && batchProgress
                ? `${batchProgress.current}/${batchProgress.total}...`
                : isBn
                ? `বাল্ক PDF (${filledMemberCount} পেজ)`
                : `Bulk PDF (${filledMemberCount})`}
            </span>
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={isExporting !== null}
              onClick={() => handleExport('pdf')}
              className="flex-1 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-black font-black text-xs flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer touch-manipulation"
            >
              <Download className="w-4 h-4" />
              <span>A4 PDF</span>
            </button>
            <button
              type="button"
              disabled={isExporting !== null}
              onClick={() => handleExport('jpg')}
              className="flex-1 min-h-[44px] rounded-xl bg-zinc-900 dark:bg-zinc-800 active:scale-[0.98] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer touch-manipulation"
            >
              <ImageIcon className="w-4 h-4 text-amber-400" />
              <span>A4 JPG</span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => switchMobilePane(activeMobilePane === 'form' ? 'preview' : 'form')}
          className="min-h-[44px] px-3.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white/80 dark:bg-zinc-900/80 active:scale-[0.97] text-xs font-extrabold text-zinc-800 dark:text-zinc-100 transition-all duration-150 cursor-pointer whitespace-nowrap touch-manipulation"
        >
          {activeMobilePane === 'form'
            ? isBn
              ? 'প্রিভিউ'
              : 'Preview'
            : isBn
            ? 'এডিট'
            : 'Edit'}
        </button>
      </div>

      <WhatsAppButton
        autoOpenAfterMs={2000}
        autoCloseAfterOpenMs={6500}
        positionClassName="fixed bottom-[74px] right-3.5 lg:bottom-6 lg:right-6 z-50 flex flex-col items-end font-sans select-none"
      />
    </div>
  );
};

export default DCUAssignmentCoverGenerator;
