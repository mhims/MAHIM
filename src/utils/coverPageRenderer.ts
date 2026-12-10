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

const BN_MONTHS = [
  'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
];
const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export function formatSubmissionDate(isoDate: string, lang: 'bn' | 'en'): string {
  if (!isoDate) return lang === 'bn' ? '—' : '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const [y, m, d] = parts;
  if (m < 1 || m > 12) return isoDate;

  if (lang === 'bn') {
    return `${toBanglaDigits(d)} ${BN_MONTHS[m - 1]}, ${toBanglaDigits(y)}`;
  }
  return `${d} ${EN_MONTHS[m - 1]}, ${y}`;
}

export function getIdLabelText(type: IdLabelType, lang: 'bn' | 'en'): string {
  if (lang === 'bn') {
    if (type === 'class_roll') return 'ক্লাস রোল';
    if (type === 'student_id') return 'আইডি নং';
    return 'রোল নং';
  }
  if (type === 'class_roll') return 'Class Roll';
  if (type === 'student_id') return 'Student ID';
  return 'Roll No.';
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

  const theme = palettes[data.template] || palettes.academic;

  // 1. Pure Crisp White A4 Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // 2. Page Margin & Double Frame Border
  const marginOuter = 110;
  const marginInner = 132;

  ctx.strokeStyle = theme.outerBorder;
  ctx.lineWidth = data.template === 'classic' ? 8 : 10;
  ctx.strokeRect(marginOuter, marginOuter, W - marginOuter * 2, H - marginOuter * 2);

  ctx.strokeStyle = theme.innerBorder;
  ctx.lineWidth = 3;
  ctx.strokeRect(marginInner, marginInner, W - marginInner * 2, H - marginInner * 2);

  // Corner decorative L-accents for academic template
  if (data.template === 'academic' || data.template === 'classic') {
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
  const fullDocLabel = data.assignmentNo.trim()
    ? `${baseDocLabel} — ${isBn ? toBanglaDigits(data.assignmentNo.trim()) : data.assignmentNo.trim()}`
    : baseDocLabel;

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
  let curY = 1040;

  // Build dynamic course rows based on courseDisplay
  const courseCodeVal = (data.courseCode || '').trim() || '—';
  const showBnTitle = (data.courseDisplay === 'both' || data.courseDisplay === 'bn') && data.courseTitleBn.trim();
  const showEnTitle = (data.courseDisplay === 'both' || data.courseDisplay === 'en') && data.courseTitleEn.trim();
  const topicVal = (data.topic || '').trim() || (isBn ? 'অ্যাসাইনমেন্টের শিরোনাম' : 'Assignment Topic');

  // Pre-measure heights for Course Box
  ctx.font = `600 42px ${bnFont}`;
  const bnLines = showBnTitle ? wrapLines(ctx, data.courseTitleBn, contentW - 510, 2) : [];
  ctx.font = `600 40px ${enFont}`;
  const enLines = showEnTitle ? wrapLines(ctx, data.courseTitleEn, contentW - 510, 2) : [];
  ctx.font = `700 44px ${primaryFont}`;
  const topicLines = wrapLines(ctx, topicVal, contentW - 510, 3);

  const rowPaddingY = 22;
  const lineH = 54;
  const codeRowH = 84;
  const bnRowH = showBnTitle ? Math.max(84, bnLines.length * lineH + rowPaddingY * 1.4) : 0;
  const enRowH = showEnTitle ? Math.max(84, enLines.length * lineH + rowPaddingY * 1.4) : 0;
  const topicRowH = Math.max(96, topicLines.length * 58 + rowPaddingY * 1.5);

  const courseBoxH = codeRowH + bnRowH + enRowH + topicRowH;

  // Draw Course Table Outer Box
  drawRoundedRect(ctx, contentX, curY, contentW, courseBoxH, 16);
  ctx.fillStyle = theme.boxBg;
  ctx.fill();
  ctx.strokeStyle = theme.boxBorder;
  ctx.lineWidth = 3;
  ctx.stroke();

  const labelColW = 440;
  const valStartX = contentX + labelColW + 44;
  let rowY = curY;

  const drawCourseRow = (label: string, lines: string[], rHeight: number, fontSpec: string, isLast = false, isHighlight = false) => {
    // Label column subtle bg
    ctx.save();
    ctx.beginPath();
    if (rowY === curY && isLast) {
      ctx.roundRect(contentX, rowY, labelColW, rHeight, 16);
    } else if (rowY === curY) {
      ctx.roundRect(contentX, rowY, labelColW, rHeight, [16, 0, 0, 0]);
    } else if (isLast) {
      ctx.roundRect(contentX, rowY, labelColW, rHeight, [0, 0, 0, 16]);
    } else {
      ctx.rect(contentX, rowY, labelColW, rHeight);
    }
    ctx.fillStyle = data.template === 'academic' ? '#f1f5f9' : '#f8fafc';
    ctx.fill();
    ctx.restore();

    // Vertical divider
    ctx.strokeStyle = theme.boxBorder;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(contentX + labelColW, rowY);
    ctx.lineTo(contentX + labelColW, rowY + rHeight);
    ctx.stroke();

    // Horizontal bottom divider
    if (!isLast) {
      ctx.beginPath();
      ctx.moveTo(contentX, rowY + rHeight);
      ctx.lineTo(contentX + contentW, rowY + rHeight);
      ctx.stroke();
    }

    // Label text
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.labelColor;
    ctx.font = `700 38px ${primaryFont}`;
    const labelY = rowY + rHeight / 2 + 12;
    ctx.fillText(label, contentX + 34, labelY);

    // Value lines
    ctx.fillStyle = isHighlight ? theme.headingMain : theme.valueColor;
    ctx.font = fontSpec;
    const blockStartY = rowY + (rHeight - (lines.length - 1) * 54) / 2 + 12;
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, valStartX, blockStartY + idx * 54);
    });

    rowY += rHeight;
  };

  drawCourseRow(
    isBn ? 'কোর্স কোড' : 'Course Code',
    [courseCodeVal],
    codeRowH,
    `700 44px ${enFont}`,
    !showBnTitle && !showEnTitle && topicLines.length === 0
  );

  if (showBnTitle) {
    drawCourseRow(
      isBn ? 'কোর্সের নাম (বাংলা)' : 'Course Title (BN)',
      bnLines,
      bnRowH,
      `600 42px ${bnFont}`,
      false
    );
  }

  if (showEnTitle) {
    drawCourseRow(
      isBn ? 'কোর্সের নাম (English)' : 'Course Title',
      enLines,
      enRowH,
      `600 40px ${enFont}`,
      false
    );
  }

  drawCourseRow(
    isBn ? 'শিরোনাম / টপিক' : 'Topic / Title',
    topicLines,
    topicRowH,
    `700 44px ${primaryFont}`,
    true,
    true
  );

  curY += courseBoxH + 65;

  // 7. SUBMITTED BY (LEFT) & SUBMITTED TO (RIGHT) SECTION
  const twoColGap = 64;
  const colW = (contentW - twoColGap) / 2;

  const boxHeaderH = 84;
  const isGroup = data.isGroupAssignment && data.groupMembers.length > 0;

  type PersonEntry = {
    label?: string;
    value: string;
    bold?: boolean;
    accent?: boolean;
    tightBottom?: boolean;
  };

  if (!isGroup) {
    const leftX = contentX;
    const rightX = contentX + colW + twoColGap;

    const idLabel = getIdLabelText(data.idLabelType, data.language);
    const termLabel = getTermLabelText(data.termLabelType, data.language);
    const attachedVal = isBn
      ? `সংযুক্তঃ ${data.attachedCampus.trim() || 'ঢাকা কলেজ'}`
      : `Attached: ${data.attachedCampus.trim() || 'Dhaka College'}`;

    const studentEntries: PersonEntry[] = [
      { label: isBn ? 'নামঃ' : 'Name:', value: data.studentName.trim() || '—', bold: true },
      { label: `${idLabel}:`, value: data.idValue.trim() || '—', bold: true },
    ];

    if (data.regNo.trim()) {
      studentEntries.push({
        label: isBn ? 'রেজিস্ট্রেশন নং:' : 'Registration No.:',
        value: data.regNo.trim(),
      });
    }

    studentEntries.push({
      label: isBn ? 'সেশন:' : 'Session:',
      value: data.session.trim() || (isBn ? '২০২৫-২০২৬' : '2025-2026'),
    });

    if (data.termValue.trim()) {
      studentEntries.push({
        label: `${termLabel}:`,
        value: data.termValue.trim(),
      });
    }

    studentEntries.push(
      {
        value: isBn ? 'ঢাকা সেন্ট্রাল ইউনিভার্সিটি' : 'Dhaka Central University',
        bold: true,
        tightBottom: true,
      },
      {
        value: attachedVal,
        accent: true,
      }
    );

    const teacherNameDisplay = (data.teacherName || '').trim() || (isBn ? 'শিক্ষকের নাম' : 'Teacher Name');
    const teacherDesigDisplay = (data.teacherDesignation || '').trim();
    const teacherDeptDisplay =
      (data.teacherDepartment || '').trim() ||
      (isBn ? 'রাষ্ট্রবিজ্ঞান বিভাগ' : 'Department of Political Science');
    const teacherCampusDisplay = isBn ? 'ঢাকা কলেজ, ঢাকা' : 'Dhaka College, Dhaka';

    const teacherEntries: PersonEntry[] = [
      { value: teacherNameDisplay, bold: true },
      ...(teacherDesigDisplay ? [{ value: teacherDesigDisplay }] : []),
      { value: teacherDeptDisplay },
      { value: teacherCampusDisplay, accent: true },
    ];

    const measurePersonEntriesHeight = (entries: PersonEntry[], bw: number): number => {
      const innerMaxW = bw - 84;
      let totalH = boxHeaderH + 60;
      for (const item of entries) {
        if (!item.value && !item.label) continue;
        if (item.label) totalH += 40;
        ctx.font = item.bold ? `700 40px ${primaryFont}` : `600 37px ${primaryFont}`;
        const wrapped = wrapLines(ctx, item.value || '—', innerMaxW, 2);
        totalH += wrapped.length * 46 + (item.tightBottom ? 10 : 16);
      }
      return totalH + 24;
    };

    const maxAvailableBoxH = H - 360 - curY;
    const neededLeftH = measurePersonEntriesHeight(studentEntries, colW);
    const neededRightH = measurePersonEntriesHeight(teacherEntries, colW);
    const boxH = Math.min(Math.max(neededLeftH, neededRightH, 760), Math.max(760, maxAvailableBoxH));

    const drawPersonBox = (
      bx: number,
      by: number,
      bw: number,
      bh: number,
      headerTitle: string,
      entries: PersonEntry[]
    ) => {
      drawRoundedRect(ctx, bx, by, bw, bh, 18);
      ctx.fillStyle = theme.boxBg;
      ctx.fill();
      ctx.strokeStyle = theme.boxBorder;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Box Header Strip
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, boxHeaderH, [18, 18, 0, 0]);
      ctx.fillStyle = data.template === 'boxed' ? '#1e293b' : theme.boxHeaderBg;
      ctx.fill();
      ctx.restore();

      if (data.template !== 'boxed') {
        ctx.strokeStyle = theme.boxBorder;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx, by + boxHeaderH);
        ctx.lineTo(bx + bw, by + boxHeaderH);
        ctx.stroke();
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = data.template === 'boxed' ? '#ffffff' : theme.headingMain;
      ctx.font = `700 40px ${primaryFont}`;
      ctx.fillText(headerTitle, bx + bw / 2, by + 56);

      // Entries
      ctx.textAlign = 'left';
      let ey = by + boxHeaderH + 60;
      const innerMaxW = bw - 84;

      for (const item of entries) {
        if (!item.value && !item.label) continue;

        if (item.label) {
          ctx.fillStyle = theme.labelColor;
          ctx.font = `600 32px ${primaryFont}`;
          ctx.fillText(item.label, bx + 42, ey);
          ey += 40;
        }

        ctx.fillStyle = item.accent
          ? theme.headingSub
          : item.bold
          ? theme.headingMain
          : '#1e293b';
        ctx.font = item.bold
          ? `700 40px ${primaryFont}`
          : `600 37px ${primaryFont}`;

        const wrapped = wrapLines(ctx, item.value || '—', innerMaxW, 2);
        for (const wLine of wrapped) {
          ctx.fillText(wLine, bx + 42, ey);
          ey += 46;
        }
        ey += item.tightBottom ? 10 : 16;
      }
    };

    // Left Box: Student FIRST ("শিক্ষার্থীর ঘরের পর শিক্ষকের ঘর থাকবে")
    drawPersonBox(
      leftX,
      curY,
      colW,
      boxH,
      isBn ? 'শিক্ষার্থীর তথ্য' : 'Submitted By',
      studentEntries
    );

    // Right Box: Teacher SECOND
    drawPersonBox(
      rightX,
      curY,
      colW,
      boxH,
      isBn ? 'শিক্ষকের তথ্য' : 'Submitted To',
      teacherEntries
    );
  } else {
    // Group Assignment Layout: Student Group Members Card FIRST, Teacher Box SECOND
    const gY = curY;
    const membersToShow = data.groupMembers.slice(0, 6);
    const rowH = 70;
    const gBoxH = 74 + 66 + membersToShow.length * rowH + 86;

    drawRoundedRect(ctx, contentX, gY, contentW, gBoxH, 16);
    ctx.fillStyle = theme.boxBg;
    ctx.fill();
    ctx.strokeStyle = theme.boxBorder;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(contentX, gY, contentW, 74, [16, 16, 0, 0]);
    ctx.fillStyle = data.template === 'boxed' ? '#1e293b' : theme.boxHeaderBg;
    ctx.fill();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = data.template === 'boxed' ? '#ffffff' : theme.headingMain;
    ctx.font = `700 38px ${primaryFont}`;
    ctx.fillText(
      isBn ? 'শিক্ষার্থীদের তথ্য (গ্রুপ)' : 'Submitted By (Group)',
      centerX,
      gY + 50
    );

    const idLabel = getIdLabelText(data.idLabelType, data.language);
    const col1X = contentX + 48;
    const col2X = contentX + 160;
    const col3X = contentX + 1040;
    const col4X = contentX + 1480;

    // Table Headers
    let ty = gY + 122;
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.labelColor;
    ctx.font = `700 33px ${primaryFont}`;
    ctx.fillText('#', col1X, ty);
    ctx.fillText(isBn ? 'শিক্ষার্থীর নাম' : 'Student Name', col2X, ty);
    ctx.fillText(idLabel, col3X, ty);
    ctx.fillText(isBn ? 'রেজিস্ট্রেশন নং' : 'Reg. No.', col4X, ty);

    ctx.strokeStyle = theme.boxBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(contentX + 35, ty + 20);
    ctx.lineTo(contentX + contentW - 35, ty + 20);
    ctx.stroke();

    ty += 66;
    membersToShow.forEach((m, idx) => {
      ctx.fillStyle = theme.headingMain;
      ctx.font = `600 34px ${primaryFont}`;
      ctx.fillText(isBn ? toBanglaDigits(idx + 1) : String(idx + 1), col1X, ty);
      ctx.fillText((m.name || '—').slice(0, 32), col2X, ty);
      ctx.fillText((m.idValue || '—').slice(0, 16), col3X, ty);
      ctx.fillText((m.regNo || '—').slice(0, 18), col4X, ty);

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(contentX + 35, ty + 22);
      ctx.lineTo(contentX + contentW - 35, ty + 22);
      ctx.stroke();

      ty += rowH;
    });

    // Shared Session, Term, University, Attached Campus Footer inside Group card
    const termLabel = getTermLabelText(data.termLabelType, data.language);
    const attachedVal = isBn
      ? `সংযুক্তঃ ${data.attachedCampus.trim() || 'ঢাকা কলেজ'}`
      : `Attached: ${data.attachedCampus.trim() || 'Dhaka College'}`;
    const sharedMeta = [
      `${isBn ? 'সেশন' : 'Session'}: ${data.session.trim() || (isBn ? '২০২৫-২০২৬' : '2025-2026')}`,
      data.termValue.trim() ? `${termLabel}: ${data.termValue.trim()}` : '',
      isBn ? 'ঢাকা সেন্ট্রাল ইউনিভার্সিটি' : 'Dhaka Central University',
      attachedVal,
    ]
      .filter(Boolean)
      .join('  •  ');

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.headingSub;
    ctx.font = `700 31px ${primaryFont}`;
    ctx.fillText(sharedMeta, centerX, gY + gBoxH - 30);

    // Teacher Box SECOND (below Student Group Box)
    const toY = gY + gBoxH + 38;
    const toBoxH = 265;
    drawRoundedRect(ctx, contentX, toY, contentW, toBoxH, 16);
    ctx.fillStyle = theme.boxBg;
    ctx.fill();
    ctx.strokeStyle = theme.boxBorder;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(contentX, toY, contentW, 74, [16, 16, 0, 0]);
    ctx.fillStyle = data.template === 'boxed' ? '#1e293b' : theme.boxHeaderBg;
    ctx.fill();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = data.template === 'boxed' ? '#ffffff' : theme.headingMain;
    ctx.font = `700 38px ${primaryFont}`;
    ctx.fillText(isBn ? 'শিক্ষকের তথ্য' : 'Submitted To', centerX, toY + 50);

    ctx.fillStyle = theme.headingMain;
    ctx.font = `700 42px ${primaryFont}`;
    ctx.fillText(data.teacherName.trim() || '—', centerX, toY + 138);

    const subTeacherLine = [
      data.teacherDesignation.trim(),
      data.teacherDepartment.trim() || (isBn ? 'রাষ্ট্রবিজ্ঞান বিভাগ' : 'Department of Political Science'),
      isBn ? 'ঢাকা কলেজ, ঢাকা' : 'Dhaka College, Dhaka',
    ]
      .filter(Boolean)
      .join('  •  ');
    ctx.fillStyle = theme.labelColor;
    ctx.font = `600 32px ${primaryFont}`;
    ctx.fillText(subTeacherLine, centerX, toY + 204);
  }

  // 8. BOTTOM SUBMISSION DATE & TEACHER SIGNATURE LINE
  const bottomY = H - 300;
  const formattedDate = formatSubmissionDate(data.submissionDate, data.language);

  ctx.textAlign = 'left';
  ctx.fillStyle = theme.labelColor;
  ctx.font = `600 36px ${primaryFont}`;
  ctx.fillText(isBn ? 'জমা দেওয়ার তারিখ:' : 'Date of Submission:', contentX + 10, bottomY - 12);

  ctx.fillStyle = theme.headingMain;
  ctx.font = `700 42px ${primaryFont}`;
  ctx.fillText(formattedDate, contentX + 10, bottomY + 46);

  // Teacher's Signature Line on Bottom Right
  const sigX = W - contentX - 540;
  ctx.strokeStyle = theme.outerBorder;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sigX, bottomY + 4);
  ctx.lineTo(W - contentX - 10, bottomY + 4);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = theme.labelColor;
  ctx.font = `600 34px ${primaryFont}`;
  ctx.fillText(
    isBn ? 'শিক্ষকের স্বাক্ষর ও মন্তব্য' : "Teacher's Signature & Remarks",
    sigX + 265,
    bottomY + 52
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
