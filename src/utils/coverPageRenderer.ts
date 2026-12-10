import { jsPDF } from 'jspdf';
import { CoverPageFormData, IdLabelType, TermLabelType } from '../types/coverPage';
import { DCU_LOGOS } from '../data/dcuPoliticalScienceData';

// Standard A4 dimensions at 300 DPI
export const A4_WIDTH_PX = 2480;
export const A4_HEIGHT_PX = 3508;

let cachedDcuLogo: HTMLImageElement | null = null;
let cachedDcLogo: HTMLImageElement | null = null;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function getLogos(): Promise<{ dcu: HTMLImageElement | null; dc: HTMLImageElement | null }> {
  if (!cachedDcuLogo) {
    cachedDcuLogo =
      (await loadImage('/dcu-logo-clean.png')) ||
      (await loadImage('/dcu-logo.png')) ||
      (await loadImage(DCU_LOGOS.university));
  }
  if (!cachedDcLogo) {
    cachedDcLogo =
      (await loadImage('/dc-logo-clean.png')) ||
      (await loadImage(DCU_LOGOS.campus));
  }
  return { dcu: cachedDcuLogo, dc: cachedDcLogo };
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
export function toBanglaDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

const EN_DIGITS_MAP: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};
export function toEnglishDigits(input: string | number): string {
  return String(input).replace(/[০-৯]/g, (d) => EN_DIGITS_MAP[d] ?? d);
}

function localizeDigits(input: string, lang: 'bn' | 'en'): string {
  return lang === 'bn' ? toBanglaDigits(input) : toEnglishDigits(input);
}

function localizeTermValue(val: string, lang: 'bn' | 'en'): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '—';
  const pairs: [string, string][] = [
    ['১ম বর্ষ (সম্মান)', '1st Year (Honours)'],
    ['১ম বর্ষ (অনার্স)', '1st Year (Honours)'],
    ['২য় বর্ষ (সম্মান)', '2nd Year (Honours)'],
    ['২য় বর্ষ (অনার্স)', '2nd Year (Honours)'],
    ['৩য় বর্ষ (সম্মান)', '3rd Year (Honours)'],
    ['৩য় বর্ষ (অনার্স)', '3rd Year (Honours)'],
    ['৪র্থ বর্ষ (সম্মান)', '4th Year (Honours)'],
    ['৪র্থ বর্ষ (অনার্স)', '4th Year (Honours)'],
    ['১ম বর্ষ', '1st Year'],
    ['২য় বর্ষ', '2nd Year'],
    ['৩য় বর্ষ', '3rd Year'],
    ['৪র্থ বর্ষ', '4th Year'],
    ['১ম সেমিস্টার', '1st Semester'],
    ['২য় সেমিস্টার', '2nd Semester'],
    ['৩য় সেমিস্টার', '3rd Semester'],
    ['৪র্থ সেমিস্টার', '4th Semester'],
    ['৫ম সেমিস্টার', '5th Semester'],
    ['৬ষ্ঠ সেমিস্টার', '6th Semester'],
    ['৭ম সেমিস্টার', '7th Semester'],
    ['৮ম সেমিস্টার', '8th Semester'],
    ['১ম বর্ষ, ১ম সেমিস্টার', '1st Year, 1st Semester'],
    ['১ম বর্ষ, ২য় সেমিস্টার', '1st Year, 2nd Semester'],
    ['মাস্টার্স', 'Masters'],
  ];
  for (const [bnVal, enVal] of pairs) {
    if (lang === 'en' && trimmed === bnVal) return enVal;
    if (lang === 'bn' && trimmed.toLowerCase() === enVal.toLowerCase()) return bnVal;
  }
  if (lang === 'en') {
    const out = toEnglishDigits(trimmed)
      .replace(/১ম/g, '1st')
      .replace(/২য়/g, '2nd')
      .replace(/৩য়/g, '3rd')
      .replace(/৪র্থ/g, '4th')
      .replace(/৫ম/g, '5th')
      .replace(/৬ষ্ঠ/g, '6th')
      .replace(/৭ম/g, '7th')
      .replace(/৮ম/g, '8th')
      .replace(/বর্ষ/g, 'Year')
      .replace(/সেমিস্টার/g, 'Semester')
      .replace(/সম্মান|অনার্স/g, 'Honours')
      .replace(/মাস্টার্স/g, 'Masters');
    return out;
  }
  return toBanglaDigits(trimmed);
}

function localizeDepartment(val: string, lang: 'bn' | 'en'): string {
  const trimmed = (val || '').trim();
  if (!trimmed) {
    return lang === 'bn' ? 'রাষ্ট্রবিজ্ঞান বিভাগ' : 'Department of Political Science';
  }
  if (lang === 'en' && trimmed === 'রাষ্ট্রবিজ্ঞান বিভাগ') {
    return 'Department of Political Science';
  }
  if (
    lang === 'bn' &&
    (trimmed.toLowerCase() === 'department of political science' ||
      trimmed.toLowerCase() === 'political science')
  ) {
    return 'রাষ্ট্রবিজ্ঞান বিভাগ';
  }
  return trimmed;
}

function localizeDesignation(val: string, lang: 'bn' | 'en'): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '';
  if (lang === 'en') {
    const map: Record<string, string> = {
      'চেয়ারম্যান ও অধ্যাপক': 'Chairman & Professor',
      অধ্যাপক: 'Professor',
      'সহযোগী অধ্যাপক': 'Associate Professor',
      'সহকারী অধ্যাপক': 'Assistant Professor',
      প্রভাষক: 'Lecturer',
      'বিভাগীয় প্রধান': 'Head of Department',
    };
    return map[trimmed] || toEnglishDigits(trimmed);
  }
  return trimmed;
}

function localizeCampusName(val: string, lang: 'bn' | 'en'): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return lang === 'bn' ? 'ঢাকা কলেজ' : 'Dhaka College';
  if (lang === 'en') {
    if (trimmed === 'ঢাকা কলেজ') return 'Dhaka College';
    if (trimmed === 'ঢাকা কলেজ, ঢাকা') return 'Dhaka College, Dhaka';
  }
  if (lang === 'bn') {
    if (trimmed.toLowerCase() === 'dhaka college') return 'ঢাকা কলেজ';
    if (trimmed.toLowerCase() === 'dhaka college, dhaka') return 'ঢাকা কলেজ, ঢাকা';
  }
  return trimmed;
}

const BN_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
];
const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export function formatSubmissionDate(isoDate: string, lang: 'bn' | 'en'): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const [y, m, d] = parts;
  if (m < 1 || m > 12) return isoDate;

  if (lang === 'bn') {
    return `${toBanglaDigits(d)} ${BN_MONTHS[m - 1]}, ${toBanglaDigits(y)}`;
  }
  return `${d} ${EN_MONTHS[m - 1]}, ${y}`;
}

export function getIdLabelText(type: IdLabelType, lang: 'bn' | 'en', customLabel?: string): string {
  const cleanCustom = (customLabel || '').replace(/[:ঃ]+$/, '').trim();
  if (cleanCustom) {
    if (lang === 'en') {
      if (cleanCustom === 'ক্লাস রোল') return 'Class Roll';
      if (cleanCustom === 'রোল' || cleanCustom === 'রোল নং') return 'Roll No.';
      if (cleanCustom === 'আইডি' || cleanCustom === 'আইডি নং') return 'Student ID';
    } else {
      if (cleanCustom.toLowerCase() === 'class roll') return 'ক্লাস রোল';
      if (cleanCustom.toLowerCase() === 'roll' || cleanCustom.toLowerCase() === 'roll no.') return 'রোল নং';
      if (cleanCustom.toLowerCase() === 'student id' || cleanCustom.toLowerCase() === 'id') return 'আইডি নং';
    }
    return cleanCustom;
  }
  if (lang === 'bn') {
    if (type === 'student_id') return 'আইডি নং';
    if (type === 'roll') return 'রোল নং';
    return 'ক্লাস রোল';
  }
  if (type === 'student_id') return 'Student ID';
  if (type === 'roll') return 'Roll No.';
  return 'Class Roll';
}

export function getTermLabelText(type: TermLabelType, lang: 'bn' | 'en'): string {
  if (lang === 'bn') {
    if (type === 'semester') return 'সেমিস্টার';
    if (type === 'both') return 'বর্ষ ও সেমিস্টার';
    return 'বর্ষ';
  }
  if (type === 'semester') return 'Semester';
  if (type === 'both') return 'Year & Semester';
  return 'Year';
}

function getDocTypeLabel(docType: string, lang: 'bn' | 'en'): string {
  const mapBn: Record<string, string> = {
    Assignment: 'অ্যাসাইনমেন্ট',
    'Term Paper': 'টার্ম পেপার',
    Presentation: 'প্রেজেন্টেশন',
    'Lab Report': 'ল্যাব / ফিল্ড রিপোর্ট',
    'Field Report': 'ফিল্ড রিপোর্ট',
  };
  const mapEn: Record<string, string> = {
    অ্যাসাইনমেন্ট: 'ASSIGNMENT',
    'টার্ম পেপার': 'TERM PAPER',
    প্রেজেন্টেশন: 'PRESENTATION',
    'ল্যাব রিপোর্ট': 'LAB REPORT',
    'ফিল্ড রিপোর্ট': 'FIELD REPORT',
    Assignment: 'ASSIGNMENT',
    'Term Paper': 'TERM PAPER',
    Presentation: 'PRESENTATION',
    'Lab Report': 'LAB REPORT',
    'Field Report': 'FIELD REPORT',
  };
  if (lang === 'bn') {
    return mapBn[docType] || docType || 'অ্যাসাইনমেন্ট';
  }
  return mapEn[docType] || docType.toUpperCase() || 'ASSIGNMENT';
}

/**
 * Wraps text into lines that fit inside maxWidth
 */
function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const clean = (text || '').trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        // Long single token fallback
        lines.push(word);
        current = '';
      }
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Draws the image scaled cleanly inside a square box preserving aspect ratio
 */
function drawContainImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) {
  const ratio = Math.min(boxW / img.width, boxH / img.height);
  const drawW = img.width * ratio;
  const drawH = img.height * ratio;
  const x = boxX + (boxW - drawW) / 2;
  const y = boxY + (boxH - drawH) / 2;
  ctx.drawImage(img, x, y, drawW, drawH);
}

/**
 * Renders the full A4 Assignment Cover Page at 2480 x 3508 px (300 DPI)
 */
export async function renderCoverPageToCanvas(
  data: CoverPageFormData,
  targetCanvas?: HTMLCanvasElement
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed with system fallback
    }
  }

  const canvas = targetCanvas || document.createElement('canvas');
  canvas.width = A4_WIDTH_PX;
  canvas.height = A4_HEIGHT_PX;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const W = A4_WIDTH_PX;
  const H = A4_HEIGHT_PX;
  const isBn = data.language === 'bn';

  const bnFont = '"Hind Siliguri", "Noto Sans Bengali", sans-serif';
  const enFont = '"Plus Jakarta Sans", "Outfit", sans-serif';
  const enSerif = '"Playfair Display", Georgia, serif';
  const primaryFont = isBn ? bnFont : enFont;

  // Color Palette per Template
  const palettes = {
    website_dot: {
      outerBorder: '#0f172a',
      innerBorder: '#f97316',
      headingMain: '#0f172a',
      headingSub: '#c2410c',
      deptText: '#0f172a',
      accentLine: '#f97316',
      bannerBg: '#f97316',
      bannerBorder: '#ea580c',
      bannerText: '#0f172a',
      boxBg: '#ffffff',
      boxHeaderBg: '#fff7ed',
      boxBorder: '#fdba74',
      labelColor: '#475569',
      valueColor: '#0f172a',
    },
    classic: {
      outerBorder: '#0f172a',
      innerBorder: '#475569',
      headingMain: '#0f172a',
      headingSub: '#334155',
      deptText: '#0f172a',
      accentLine: '#1e293b',
      bannerBg: '#f8fafc',
      bannerBorder: '#0f172a',
      bannerText: '#0f172a',
      boxBg: '#ffffff',
      boxHeaderBg: '#f1f5f9',
      boxBorder: '#cbd5e1',
      labelColor: '#475569',
      valueColor: '#0f172a',
    },
    academic: {
      outerBorder: '#0c2340', // DCU Navy
      innerBorder: '#b45309', // Warm Academic Gold
      headingMain: '#0c2340',
      headingSub: '#7f1d1d', // DCU Maroon
      deptText: '#0c2340',
      accentLine: '#b45309',
      bannerBg: '#0c2340',
      bannerBorder: '#0c2340',
      bannerText: '#ffffff',
      boxBg: '#fcfcfd',
      boxHeaderBg: '#eff3f8',
      boxBorder: '#cbd5e1',
      labelColor: '#475569',
      valueColor: '#0c2340',
    },
    boxed: {
      outerBorder: '#1e293b',
      innerBorder: '#94a3b8',
      headingMain: '#0f172a',
      headingSub: '#9a3412',
      deptText: '#0f172a',
      accentLine: '#d97706',
      bannerBg: '#fffbeb',
      bannerBorder: '#d97706',
      bannerText: '#92400e',
      boxBg: '#f8fafc',
      boxHeaderBg: '#1e293b',
      boxBorder: '#cbd5e1',
      labelColor: '#475569',
      valueColor: '#0f172a',
    },
  };

  const theme = palettes[data.template] || palettes.website_dot;

  // 1. Clean White / Website Orange Dot Paper Background
  ctx.fillStyle = data.template === 'website_dot' ? '#fffdfa' : '#ffffff';
  ctx.fillRect(0, 0, W, H);

  if (data.template === 'website_dot') {
    ctx.save();
    ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
    const step = 64;
    const radius = 3.2;
    for (let dy = 32; dy < H; dy += step) {
      for (let dx = 32; dx < W; dx += step) {
        ctx.beginPath();
        ctx.arc(dx, dy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2. Page Margin & Double Frame Border
  const marginOuter = 110;
  const marginInner = 132;

  ctx.strokeStyle = theme.outerBorder;
  ctx.lineWidth = data.template === 'classic' ? 8 : 10;
  ctx.strokeRect(marginOuter, marginOuter, W - marginOuter * 2, H - marginOuter * 2);

  ctx.strokeStyle = theme.innerBorder;
  ctx.lineWidth = 3;
  ctx.strokeRect(marginInner, marginInner, W - marginInner * 2, H - marginInner * 2);

  // Corner decorative L-accents
  if (data.template === 'academic' || data.template === 'classic' || data.template === 'website_dot') {
    const cLen = 52;
    const cOff = 96;
    ctx.strokeStyle = theme.innerBorder;
    ctx.lineWidth = 5;
    // Top-left
    ctx.beginPath();
    ctx.moveTo(cOff, cOff + cLen);
    ctx.lineTo(cOff, cOff);
    ctx.lineTo(cOff + cLen, cOff);
    ctx.stroke();
    // Top-right
    ctx.beginPath();
    ctx.moveTo(W - cOff - cLen, cOff);
    ctx.lineTo(W - cOff, cOff);
    ctx.lineTo(W - cOff, cOff + cLen);
    ctx.stroke();
    // Bottom-left
    ctx.beginPath();
    ctx.moveTo(cOff, H - cOff - cLen);
    ctx.lineTo(cOff, H - cOff);
    ctx.lineTo(cOff + cLen, H - cOff);
    ctx.stroke();
    // Bottom-right
    ctx.beginPath();
    ctx.moveTo(W - cOff - cLen, H - cOff);
    ctx.lineTo(W - cOff, H - cOff);
    ctx.lineTo(W - cOff, H - cOff - cLen);
    ctx.stroke();
  }

  // 3. TOP HEADER: DUAL LOGOS SIDE BY SIDE
  const { dcu, dc } = await getLogos();
  const logoY = 205;
  const logoSize = 290;
  const centerX = W / 2;

  if (dcu) {
    drawContainImage(ctx, dcu, centerX - logoSize - 68, logoY, logoSize, logoSize);
  }
  // Vertical crisp hairline divider between the two logos
  ctx.strokeStyle = data.template === 'academic' ? '#d97706' : '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(centerX, logoY + 34);
  ctx.lineTo(centerX, logoY + logoSize - 34);
  ctx.stroke();

  if (dc) {
    drawContainImage(ctx, dc, centerX + 68, logoY, logoSize, logoSize);
  }

  // 4. UNIVERSITY, ATTACHED CAMPUS & DEPARTMENT TITLES
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const uniTitle = isBn ? 'ঢাকা সেন্ট্রাল ইউনিভার্সিটি' : 'DHAKA CENTRAL UNIVERSITY';
  const attachedLine = isBn
    ? 'সংযুক্তঃ ঢাকা কলেজ, ঢাকা'
    : 'Attached: Dhaka College, Dhaka';
  const deptLine = isBn
    ? 'রাষ্ট্রবিজ্ঞান বিভাগ'
    : 'Department of Political Science';

  // University Name
  ctx.fillStyle = theme.headingMain;
  ctx.font = isBn ? `700 80px ${bnFont}` : `800 72px ${enSerif}`;
  ctx.fillText(uniTitle, centerX, 605);

  // Attached Campus Line (Strictly সংযুক্তঃ / Attached:)
  ctx.fillStyle = theme.headingSub;
  ctx.font = isBn ? `600 48px ${bnFont}` : `600 44px ${enFont}`;
  ctx.fillText(attachedLine, centerX, 675);

  // Department Line
  ctx.fillStyle = theme.deptText;
  ctx.font = isBn ? `700 58px ${bnFont}` : `700 52px ${enFont}`;
  ctx.fillText(deptLine, centerX, 752);

  // Header Accent Divider
  ctx.strokeStyle = theme.accentLine;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(320, 808);
  ctx.lineTo(W - 320, 808);
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(460, 824);
  ctx.lineTo(W - 460, 824);
  ctx.stroke();

  // 5. DOCUMENT TYPE BANNER (Assignment / Term Paper / etc.)
  const baseDocLabel = getDocTypeLabel(data.docType, data.language);
  const localizedNo = data.assignmentNo.trim()
    ? localizeDigits(data.assignmentNo.trim(), data.language)
    : '';
  const fullDocLabel = localizedNo ? `${baseDocLabel} — ${localizedNo}` : baseDocLabel;

  ctx.font = isBn ? `700 50px ${bnFont}` : `800 46px ${enFont}`;
  const docTextWidth = ctx.measureText(fullDocLabel).width;
  const pillW = Math.max(660, Math.min(1680, docTextWidth + 170));
  const pillH = 102;
  const pillX = centerX - pillW / 2;
  const pillY = 882;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 14);
  ctx.fillStyle = theme.bannerBg;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = theme.bannerBorder;
  ctx.stroke();

  ctx.fillStyle = theme.bannerText;
  ctx.textBaseline = 'middle';
  ctx.fillText(fullDocLabel, centerX, pillY + pillH / 2 + 2);
  ctx.textBaseline = 'alphabetic';

  // 6. COURSE & TOPIC DETAILS CARD
  const contentX = 230;
  const contentW = W - contentX * 2;
  let curY = 1020;

  // Build dynamic course rows based on courseDisplay
  const courseCodeVal = data.courseCode.trim()
    ? localizeDigits(data.courseCode.trim(), data.language)
    : '—';
  const showBnTitle = (data.courseDisplay === 'both' || data.courseDisplay === 'bn') && data.courseTitleBn.trim();
  const showEnTitle = (data.courseDisplay === 'both' || data.courseDisplay === 'en') && data.courseTitleEn.trim();
  const topicVal = (data.topic || '').trim() || (isBn ? 'অ্যাসাইনমেন্টের শিরোনাম' : 'Assignment Topic');

  // Pre-measure heights for Course Box
  const labelColW = 460;
  const valStartX = contentX + labelColW + 48;
  const courseValMaxW = contentW - labelColW - 88;

  ctx.font = `600 44px ${bnFont}`;
  const bnLines = showBnTitle ? wrapLines(ctx, data.courseTitleBn, courseValMaxW, 2) : [];
  ctx.font = `600 42px ${enFont}`;
  const enLines = showEnTitle ? wrapLines(ctx, data.courseTitleEn, courseValMaxW, 2) : [];
  ctx.font = `700 46px ${primaryFont}`;
  const topicLines = wrapLines(ctx, topicVal, courseValMaxW, 3);

  const codeRowH = 92;
  const bnRowH = showBnTitle ? Math.max(94, bnLines.length * 58 + 38) : 0;
  const enRowH = showEnTitle ? Math.max(94, enLines.length * 56 + 38) : 0;
  const topicRowH = Math.max(108, topicLines.length * 60 + 42);

  const courseBoxH = codeRowH + bnRowH + enRowH + topicRowH;

  // Draw Course Table Outer Box
  drawRoundedRect(ctx, contentX, curY, contentW, courseBoxH, 18);
  ctx.fillStyle = theme.boxBg;
  ctx.fill();
  ctx.strokeStyle = theme.boxBorder;
  ctx.lineWidth = 3;
  ctx.stroke();

  let rowY = curY;

  const drawCourseRow = (
    label: string,
    lines: string[],
    rHeight: number,
    fontSpec: string,
    lineStep: number,
    isLast = false,
    isHighlight = false
  ) => {
    ctx.save();
    ctx.beginPath();
    if (rowY === curY && isLast) {
      ctx.roundRect(contentX, rowY, labelColW, rHeight, 18);
    } else if (rowY === curY) {
      ctx.roundRect(contentX, rowY, labelColW, rHeight, [18, 0, 0, 0]);
    } else if (isLast) {
      ctx.roundRect(contentX, rowY, labelColW, rHeight, [0, 0, 0, 18]);
    } else {
      ctx.rect(contentX, rowY, labelColW, rHeight);
    }
    ctx.fillStyle = data.template === 'academic' ? '#f1f5f9' : '#f8fafc';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = theme.boxBorder;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(contentX + labelColW, rowY);
    ctx.lineTo(contentX + labelColW, rowY + rHeight);
    ctx.stroke();

    if (!isLast) {
      ctx.beginPath();
      ctx.moveTo(contentX, rowY + rHeight);
      ctx.lineTo(contentX + contentW, rowY + rHeight);
      ctx.stroke();
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = theme.labelColor;
    ctx.font = `700 40px ${primaryFont}`;
    const labelY = rowY + rHeight / 2 + 13;
    ctx.fillText(label, contentX + 36, labelY);

    ctx.fillStyle = isHighlight ? theme.headingMain : theme.valueColor;
    ctx.font = fontSpec;
    const blockStartY = rowY + (rHeight - (lines.length - 1) * lineStep) / 2 + 13;
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, valStartX, blockStartY + idx * lineStep);
    });

    rowY += rHeight;
  };

  drawCourseRow(
    isBn ? 'কোর্স কোড' : 'Course Code',
    [courseCodeVal],
    codeRowH,
    `700 46px ${enFont}`,
    58,
    !showBnTitle && !showEnTitle && topicLines.length === 0
  );

  if (showBnTitle) {
    drawCourseRow(
      isBn ? 'কোর্সের নাম (বাংলা)' : 'Course Title (BN)',
      bnLines,
      bnRowH,
      `600 44px ${bnFont}`,
      58,
      false
    );
  }

  if (showEnTitle) {
    drawCourseRow(
      isBn ? 'কোর্সের নাম (English)' : 'Course Title',
      enLines,
      enRowH,
      `600 42px ${enFont}`,
      56,
      false
    );
  }

  drawCourseRow(
    isBn ? 'শিরোনাম / টপিক' : 'Topic / Title',
    topicLines,
    topicRowH,
    `700 46px ${primaryFont}`,
    60,
    true,
    true
  );

  curY += courseBoxH + 54;

  // 7. STACKED FULL-WIDTH SECTION: STUDENT BOX ON TOP, TEACHER BOX BELOW
  const bottomLimitY = H - 355;
  const availableBelowCourse = Math.max(820, bottomLimitY - curY);
  const boxHeaderH = 92;
  const isGroup = data.isGroupAssignment && data.groupMembers.length > 0;

  const drawCardShell = (x: number, y: number, w: number, h: number, title: string) => {
    drawRoundedRect(ctx, x, y, w, h, 20);
    ctx.fillStyle = theme.boxBg;
    ctx.fill();
    ctx.strokeStyle = theme.boxBorder;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, boxHeaderH, [20, 20, 0, 0]);
    ctx.fillStyle = data.template === 'boxed' ? '#1e293b' : theme.boxHeaderBg;
    ctx.fill();
    ctx.restore();

    if (data.template !== 'boxed') {
      ctx.strokeStyle = theme.boxBorder;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y + boxHeaderH);
      ctx.lineTo(x + w, y + boxHeaderH);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = data.template === 'boxed' ? '#ffffff' : theme.headingMain;
    ctx.font = `700 44px ${primaryFont}`;
    ctx.fillText(title, x + w / 2, y + 61);
  };

  if (!isGroup) {
    // Expand proportions nicely to make generous use of available A4 vertical space
    const stackGap = availableBelowCourse > 1250 ? 58 : 44;
    const targetTotalH = Math.min(availableBelowCourse - 40, 1460);
    const studentBoxH = Math.round(Math.max(580, Math.min(760, (targetTotalH - stackGap) * 0.57)));
    const teacherBoxH = Math.round(Math.max(430, Math.min(580, targetTotalH - stackGap - studentBoxH)));

    // 7A. FULL-WIDTH STUDENT BOX (FIRST)
    const idLabel = getIdLabelText(data.idLabelType, data.language, data.customIdLabel);
    const termLabel = getTermLabelText(data.termLabelType, data.language);
    const campusLocal = localizeCampusName(data.attachedCampus, data.language);
    const attachedVal = isBn ? `সংযুক্তঃ ${campusLocal}` : `Attached: ${campusLocal}`;
    const studentNameVal = data.studentName.trim() || '—';
    const idVal = data.idValue.trim() ? localizeDigits(data.idValue.trim(), data.language) : '—';
    const regVal = data.regNo.trim() ? localizeDigits(data.regNo.trim(), data.language) : '';
    const sessionVal = data.session.trim()
      ? localizeDigits(data.session.trim(), data.language)
      : isBn ? '২০২৫-২০২৬' : '2025-2026';
    const termVal = localizeTermValue(data.termValue, data.language);

    drawCardShell(
      contentX,
      curY,
      contentW,
      studentBoxH,
      isBn ? 'শিক্ষার্থীর তথ্য' : 'Submitted By'
    );

    const sBodyY = curY + boxHeaderH;
    const sBodyH = studentBoxH - boxHeaderH;
    const instRowH = Math.round(sBodyH * 0.28);
    const dataRowH = (sBodyH - instRowH) / 3;
    const padX = contentX + 54;
    const halfW = contentW / 2;

    const drawInfoCell = (
      cellX: number,
      cellY: number,
      cellW: number,
      cellH: number,
      label: string,
      value: string,
      isBigBold = false
    ) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.labelColor;
      ctx.font = `600 35px ${primaryFont}`;
      ctx.fillText(label, cellX, cellY + cellH * 0.37);

      ctx.fillStyle = isBigBold ? theme.headingMain : '#1e293b';
      ctx.font = isBigBold ? `700 48px ${primaryFont}` : `700 44px ${primaryFont}`;
      const maxValW = cellW - 70;
      ctx.fillText(value, cellX, cellY + cellH * 0.77, maxValW);
    };

    // Row 1: Student Name (Full width)
    drawInfoCell(
      padX,
      sBodyY,
      contentW - 80,
      dataRowH,
      isBn ? 'নামঃ' : 'Name:',
      studentNameVal,
      true
    );

    // Row 1/2 Horizontal Divider
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(contentX + 36, sBodyY + dataRowH);
    ctx.lineTo(contentX + contentW - 36, sBodyY + dataRowH);
    ctx.stroke();

    // Row 2: Roll/ID (Left) + Registration No (Right)
    const row2Y = sBodyY + dataRowH;
    if (regVal) {
      drawInfoCell(padX, row2Y, halfW - 60, dataRowH, `${idLabel}:`, idVal, true);
      // Vertical divider
      ctx.beginPath();
      ctx.moveTo(contentX + halfW, row2Y + 18);
      ctx.lineTo(contentX + halfW, row2Y + dataRowH - 18);
      ctx.stroke();
      drawInfoCell(
        contentX + halfW + 54,
        row2Y,
        halfW - 80,
        dataRowH,
        isBn ? 'রেজিস্ট্রেশন নং:' : 'Registration No.:',
        regVal
      );
    } else {
      drawInfoCell(padX, row2Y, contentW - 80, dataRowH, `${idLabel}:`, idVal, true);
    }

    // Row 2/3 Horizontal Divider
    ctx.beginPath();
    ctx.moveTo(contentX + 36, row2Y + dataRowH);
    ctx.lineTo(contentX + contentW - 36, row2Y + dataRowH);
    ctx.stroke();

    // Row 3: Session (Left) + Year/Semester (Right)
    const row3Y = row2Y + dataRowH;
    drawInfoCell(padX, row3Y, halfW - 60, dataRowH, isBn ? 'সেশন:' : 'Session:', sessionVal);
    ctx.beginPath();
    ctx.moveTo(contentX + halfW, row3Y + 18);
    ctx.lineTo(contentX + halfW, row3Y + dataRowH - 18);
    ctx.stroke();
    drawInfoCell(contentX + halfW + 54, row3Y, halfW - 80, dataRowH, `${termLabel}:`, termVal);

    // Row 4: University Name + Attached Campus Footer Strip inside Student Card
    const instY = sBodyY + dataRowH * 3;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(contentX + 2, instY, contentW - 4, instRowH - 2, [0, 0, 18, 18]);
    ctx.fillStyle =
      data.template === 'academic'
        ? '#f1f5f9'
        : data.template === 'website_dot'
        ? '#fff7ed'
        : '#f8fafc';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = theme.boxBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(contentX, instY);
    ctx.lineTo(contentX + contentW, instY);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.headingMain;
    ctx.font = `700 46px ${primaryFont}`;
    ctx.fillText(
      isBn ? 'ঢাকা সেন্ট্রাল ইউনিভার্সিটি' : 'Dhaka Central University',
      centerX,
      instY + instRowH * 0.43
    );

    ctx.fillStyle = theme.headingSub;
    ctx.font = `700 42px ${primaryFont}`;
    ctx.fillText(attachedVal, centerX, instY + instRowH * 0.8);

    // 7B. FULL-WIDTH TEACHER BOX (DIRECTLY BELOW STUDENT BOX)
    const teacherY = curY + studentBoxH + stackGap;
    drawCardShell(
      contentX,
      teacherY,
      contentW,
      teacherBoxH,
      isBn ? 'শিক্ষকের তথ্য' : 'Submitted To'
    );

    const teacherNameDisplay = (data.teacherName || '').trim() || (isBn ? 'শিক্ষকের নাম' : 'Teacher Name');
    const teacherDesigDisplay = localizeDesignation(data.teacherDesignation, data.language);
    const teacherDeptDisplay = localizeDepartment(data.teacherDepartment, data.language);
    const teacherCampusDisplay = isBn ? 'ঢাকা কলেজ, ঢাকা' : 'Dhaka College, Dhaka';

    const tLines: { text: string; font: string; color: string }[] = [
      { text: teacherNameDisplay, font: `700 54px ${primaryFont}`, color: theme.headingMain },
      ...(teacherDesigDisplay
        ? [{ text: teacherDesigDisplay, font: `600 45px ${primaryFont}`, color: '#1e293b' }]
        : []),
      { text: teacherDeptDisplay, font: `600 45px ${primaryFont}`, color: '#1e293b' },
      { text: teacherCampusDisplay, font: `700 47px ${primaryFont}`, color: theme.headingSub },
    ];

    const tBodyY = teacherY + boxHeaderH;
    const tBodyH = teacherBoxH - boxHeaderH;
    const lineGap = Math.min(78, Math.max(62, (tBodyH - 70) / tLines.length));
    const blockH = (tLines.length - 1) * lineGap;
    let tyCursor = tBodyY + (tBodyH - blockH) / 2 + 16;

    ctx.textAlign = 'center';
    for (const ln of tLines) {
      ctx.font = ln.font;
      ctx.fillStyle = ln.color;
      ctx.fillText(ln.text, centerX, tyCursor);
      tyCursor += lineGap;
    }
  } else {
    // Group Assignment Layout: Unlimited Members (auto 1-col or 2-col table), Teacher Box BELOW
    const gY = curY;
    const membersToShow = data.groupMembers;
    const totalMembers = membersToShow.length;
    const idLabel = getIdLabelText(data.idLabelType, data.language, data.customIdLabel);

    const stackGap = 40;
    const toBoxH = 290;
    const maxGroupBoxH = Math.max(460, bottomLimitY - gY - toBoxH - stackGap);
    const headerFootReserve = boxHeaderH + 62 + 86;
    const maxRowsSpace = maxGroupBoxH - headerFootReserve;

    const useTwoCols = totalMembers > 8;
    const rowsPerCol = useTwoCols ? Math.ceil(totalMembers / 2) : totalMembers;
    const rowH = Math.min(72, Math.max(36, Math.floor(maxRowsSpace / Math.max(1, rowsPerCol))));
    const gBoxH = Math.min(maxGroupBoxH, headerFootReserve + rowsPerCol * rowH);

    drawCardShell(
      contentX,
      gY,
      contentW,
      gBoxH,
      isBn
        ? `শিক্ষার্থীদের তথ্য (${toBanglaDigits(totalMembers)} জন)`
        : `Submitted By (${totalMembers} Students)`
    );

    if (!useTwoCols) {
      const col1X = contentX + 48;
      const col2X = contentX + 160;
      const col3X = contentX + 1040;
      const col4X = contentX + 1480;

      let ty = gY + boxHeaderH + 46;
      ctx.textAlign = 'left';
      ctx.fillStyle = theme.labelColor;
      ctx.font = `700 34px ${primaryFont}`;
      ctx.fillText('#', col1X, ty);
      ctx.fillText(isBn ? 'শিক্ষার্থীর নাম' : 'Student Name', col2X, ty);
      ctx.fillText(idLabel, col3X, ty);
      ctx.fillText(isBn ? 'রেজিস্ট্রেশন নং' : 'Reg. No.', col4X, ty);

      ctx.strokeStyle = theme.boxBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(contentX + 35, ty + 18);
      ctx.lineTo(contentX + contentW - 35, ty + 18);
      ctx.stroke();

      ty += Math.min(62, Math.round(rowH * 0.86));
      const textFontSize = rowH < 52 ? 29 : 34;
      membersToShow.forEach((m, idx) => {
        ctx.fillStyle = theme.headingMain;
        ctx.font = `600 ${textFontSize}px ${primaryFont}`;
        ctx.fillText(localizeDigits(String(idx + 1), data.language), col1X, ty);
        ctx.fillText((m.name || '—').trim(), col2X, ty, 840);
        ctx.fillText(m.idValue ? localizeDigits(m.idValue.trim(), data.language) : '—', col3X, ty, 400);
        ctx.fillText(m.regNo ? localizeDigits(m.regNo.trim(), data.language) : '—', col4X, ty, 460);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(contentX + 35, ty + Math.round(rowH * 0.28));
        ctx.lineTo(contentX + contentW - 35, ty + Math.round(rowH * 0.28));
        ctx.stroke();

        ty += rowH;
      });
    } else {
      // Compact 2-column table when 9+ members
      const halfColsX = [contentX + 30, contentX + contentW / 2 + 20];
      const colSpanW = contentW / 2 - 50;
      const textFontSize = Math.min(30, Math.max(21, Math.round(rowH * 0.56)));
      const headFontSize = Math.min(30, Math.max(23, textFontSize));

      // Center vertical separator
      ctx.strokeStyle = theme.boxBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(contentX + contentW / 2, gY + boxHeaderH + 14);
      ctx.lineTo(contentX + contentW / 2, gY + gBoxH - 76);
      ctx.stroke();

      [0, 1].forEach((colSide) => {
        const bx = halfColsX[colSide];
        const c1 = bx + 6;
        const c2 = bx + 68;
        const c3 = bx + colSpanW * 0.54;
        const c4 = bx + colSpanW * 0.77;

        let ty = gY + boxHeaderH + 42;
        ctx.textAlign = 'left';
        ctx.fillStyle = theme.labelColor;
        ctx.font = `700 ${headFontSize}px ${primaryFont}`;
        ctx.fillText('#', c1, ty);
        ctx.fillText(isBn ? 'নাম' : 'Name', c2, ty);
        ctx.fillText(idLabel, c3, ty, colSpanW * 0.22);
        ctx.fillText(isBn ? 'রেজি.' : 'Reg.', c4, ty);

        ctx.strokeStyle = theme.boxBorder;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx, ty + 14);
        ctx.lineTo(bx + colSpanW, ty + 14);
        ctx.stroke();

        ty += Math.min(48, Math.round(rowH * 0.85));
        const sliceStart = colSide === 0 ? 0 : rowsPerCol;
        const sliceEnd = colSide === 0 ? rowsPerCol : totalMembers;

        for (let idx = sliceStart; idx < sliceEnd; idx++) {
          const m = membersToShow[idx];
          ctx.fillStyle = theme.headingMain;
          ctx.font = `600 ${textFontSize}px ${primaryFont}`;
          ctx.fillText(localizeDigits(String(idx + 1), data.language), c1, ty);
          ctx.fillText((m.name || '—').trim(), c2, ty, c3 - c2 - 14);
          ctx.fillText(
            m.idValue ? localizeDigits(m.idValue.trim(), data.language) : '—',
            c3,
            ty,
            c4 - c3 - 12
          );
          ctx.fillText(
            m.regNo ? localizeDigits(m.regNo.trim(), data.language) : '—',
            c4,
            ty,
            bx + colSpanW - c4 - 6
          );

          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx, ty + Math.round(rowH * 0.25));
          ctx.lineTo(bx + colSpanW, ty + Math.round(rowH * 0.25));
          ctx.stroke();

          ty += rowH;
        }
      });
    }

    const termLabel = getTermLabelText(data.termLabelType, data.language);
    const campusLocal = localizeCampusName(data.attachedCampus, data.language);
    const attachedVal = isBn ? `সংযুক্তঃ ${campusLocal}` : `Attached: ${campusLocal}`;
    const sessionLocal = data.session.trim()
      ? localizeDigits(data.session.trim(), data.language)
      : isBn ? '২০২৫-২০২৬' : '2025-2026';
    const termLocal = data.termValue.trim() ? localizeTermValue(data.termValue, data.language) : '';
    const sharedMeta = [
      `${isBn ? 'সেশন' : 'Session'}: ${sessionLocal}`,
      termLocal ? `${termLabel}: ${termLocal}` : '',
      isBn ? 'ঢাকা সেন্ট্রাল ইউনিভার্সিটি' : 'Dhaka Central University',
      attachedVal,
    ]
      .filter(Boolean)
      .join('  •  ');

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.headingSub;
    ctx.font = `700 32px ${primaryFont}`;
    ctx.fillText(sharedMeta, centerX, gY + gBoxH - 28, contentW - 60);

    // Teacher Box BELOW Group Card
    const toY = gY + gBoxH + stackGap;
    drawCardShell(
      contentX,
      toY,
      contentW,
      toBoxH,
      isBn ? 'শিক্ষকের তথ্য' : 'Submitted To'
    );

    const tMidY = toY + boxHeaderH + (toBoxH - boxHeaderH) * 0.36;
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.headingMain;
    ctx.font = `700 48px ${primaryFont}`;
    ctx.fillText(data.teacherName.trim() || '—', centerX, tMidY);

    const subTeacherLine = [
      localizeDesignation(data.teacherDesignation, data.language),
      localizeDepartment(data.teacherDepartment, data.language),
      isBn ? 'ঢাকা কলেজ, ঢাকা' : 'Dhaka College, Dhaka',
    ]
      .filter(Boolean)
      .join('  •  ');
    ctx.fillStyle = theme.headingSub;
    ctx.font = `600 38px ${primaryFont}`;
    ctx.fillText(subTeacherLine, centerX, tMidY + 72, contentW - 80);
  }

  // 8. BOTTOM BAR: STUDENT SIGNATURE (LEFT), SUBMISSION DATE (CENTER), TEACHER SIGNATURE (RIGHT)
  const sigLineY = H - 260;
  const sigLabelY = sigLineY + 52;
  const sigW = 550;
  const formattedDate = formatSubmissionDate(data.submissionDate, data.language);

  // Bottom Left: Student's Signature
  const leftSigX = contentX + 10;
  ctx.strokeStyle = theme.outerBorder;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(leftSigX, sigLineY);
  ctx.lineTo(leftSigX + sigW, sigLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.labelColor;
  ctx.font = `700 35px ${primaryFont}`;
  ctx.fillText(
    isBn ? 'শিক্ষার্থীর স্বাক্ষর' : "Student's Signature",
    leftSigX + sigW / 2,
    sigLabelY
  );

  // Bottom Center: Date of Submission
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.labelColor;
  ctx.font = `600 33px ${primaryFont}`;
  ctx.fillText(isBn ? 'জমা দেওয়ার তারিখ:' : 'Date of Submission:', centerX, sigLineY - 12);

  ctx.fillStyle = theme.headingMain;
  ctx.font = `700 40px ${primaryFont}`;
  ctx.fillText(formattedDate, centerX, sigLabelY);

  // Bottom Right: Teacher's Signature & Remarks
  const rightSigX = W - contentX - 10 - sigW;
  ctx.strokeStyle = theme.outerBorder;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rightSigX, sigLineY);
  ctx.lineTo(rightSigX + sigW, sigLineY);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.labelColor;
  ctx.font = `700 35px ${primaryFont}`;
  ctx.fillText(
    isBn ? 'শিক্ষকের স্বাক্ষর ও মন্তব্য' : "Teacher's Signature & Remarks",
    rightSigX + sigW / 2,
    sigLabelY
  );

  return canvas;
}

function buildSafeFilename(data: CoverPageFormData, ext: 'jpg' | 'pdf'): string {
  const code = (data.courseCode || 'DCU-PS').replace(/[^a-zA-Z0-9-]/g, '');
  const idPart = (data.idValue || 'Cover').replace(/[^a-zA-Z0-9-]/g, '');
  return `DCU-Cover-${code}-${idPart}.${ext}`;
}

export async function downloadCoverPageAsJPG(data: CoverPageFormData): Promise<void> {
  const canvas = await renderCoverPageToCanvas(data);
  const jpgUrl = canvas.toDataURL('image/jpeg', 0.96);
  const link = document.createElement('a');
  link.href = jpgUrl;
  link.download = buildSafeFilename(data, 'jpg');
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function downloadCoverPageAsPDF(data: CoverPageFormData): Promise<void> {
  const canvas = await renderCoverPageToCanvas(data);
  const imgData = canvas.toDataURL('image/jpeg', 0.95);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  // Exact A4 dimensions: 210mm x 297mm
  pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  pdf.save(buildSafeFilename(data, 'pdf'));
}

/**
 * Generates individual A4 cover pages for ANY number of students (no cap)
 * combined into a single ready-to-print multi-page A4 PDF.
 */
export async function downloadBatchCoverPagesAsPDF(
  data: CoverPageFormData,
  onProgress?: (current: number, total: number) => void
): Promise<number> {
  const students = data.groupMembers.filter(
    (m) => m.name.trim() || m.idValue.trim() || m.regNo.trim()
  );
  if (students.length === 0) {
    await downloadCoverPageAsPDF({ ...data, isGroupAssignment: false });
    return 1;
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const sharedCanvas = document.createElement('canvas');

  for (let i = 0; i < students.length; i++) {
    onProgress?.(i + 1, students.length);
    await new Promise((resolve) => window.setTimeout(resolve, 0));

    const m = students[i];
    const individualData: CoverPageFormData = {
      ...data,
      isGroupAssignment: false,
      studentName: m.name,
      idValue: m.idValue,
      regNo: m.regNo,
    };

    const canvas = await renderCoverPageToCanvas(individualData, sharedCanvas);
    const imgData = canvas.toDataURL('image/jpeg', 0.9);
    if (i > 0) pdf.addPage('a4', 'portrait');
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  }

  const code = (data.courseCode || 'DCU-PS').replace(/[^a-zA-Z0-9-]/g, '');
  pdf.save(`DCU-Bulk-Covers-${code}-${students.length}pages.pdf`);
  return students.length;
}

export async function printCoverPage(data: CoverPageFormData): Promise<void> {
  const canvas = await renderCoverPageToCanvas(data);
  const imgData = canvas.toDataURL('image/png');

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    iframe.remove();
    await downloadCoverPageAsPDF(data);
    return;
  }

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.remove();
    }, 1000);
  };

  doc.open();
  doc.write(`<!DOCTYPE html>
  <html>
    <head>
      <meta charset="UTF-8" />
      <title>${data.courseCode || 'Assignment'} Cover Page</title>
      <style>
        @page { size: A4 portrait; margin: 0; }
        html, body { margin: 0; padding: 0; background: #fff; }
        img { width: 210mm; height: 297mm; display: block; object-fit: contain; }
      </style>
    </head>
    <body>
      <img id="cover-print-img" src="${imgData}" />
    </body>
  </html>`);
  doc.close();

  const imgEl = doc.getElementById('cover-print-img') as HTMLImageElement | null;
  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      void downloadCoverPageAsPDF(data);
    } finally {
      cleanup();
    }
  };

  if (imgEl && !imgEl.complete) {
    imgEl.onload = () => window.setTimeout(triggerPrint, 120);
  } else {
    window.setTimeout(triggerPrint, 120);
  }
}
