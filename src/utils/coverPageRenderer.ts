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
  let curY = 1020;

  // Build dynamic course rows based on courseDisplay
  const courseCodeVal = (data.courseCode || '').trim() || '—';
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
    const idLabel = getIdLabelText(data.idLabelType, data.language);
    const termLabel = getTermLabelText(data.termLabelType, data.language);
    const attachedVal = isBn
      ? `সংযুক্তঃ ${data.attachedCampus.trim() || 'ঢাকা কলেজ'}`
      : `Attached: ${data.attachedCampus.trim() || 'Dhaka College'}`;
    const studentNameVal = data.studentName.trim() || '—';
    const idVal = data.idValue.trim() || '—';
    const regVal = data.regNo.trim();
    const sessionVal = data.session.trim() || (isBn ? '২০২৫-২০২৬' : '2025-2026');
    const termVal = data.termValue.trim() || '—';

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
    ctx.fillStyle = data.template === 'academic' ? '#f1f5f9' : '#f8fafc';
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
    const teacherDesigDisplay = (data.teacherDesignation || '').trim();
    const teacherDeptDisplay =
      (data.teacherDepartment || '').trim() ||
      (isBn ? 'রাষ্ট্রবিজ্ঞান বিভাগ' : 'Department of Political Science');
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
    // Group Assignment Layout: Full-Width Student Group Card FIRST, Teacher Box BELOW
    const gY = curY;
    const membersToShow = data.groupMembers.slice(0, 6);
    const rowH = 74;
    const gBoxH = boxHeaderH + 68 + membersToShow.length * rowH + 92;

    drawCardShell(
      contentX,
      gY,
      contentW,
      gBoxH,
      isBn ? 'শিক্ষার্থীদের তথ্য (গ্রুপ)' : 'Submitted By (Group)'
    );

    const idLabel = getIdLabelText(data.idLabelType, data.language);
    const col1X = contentX + 48;
    const col2X = contentX + 160;
    const col3X = contentX + 1040;
    const col4X = contentX + 1480;

    let ty = gY + boxHeaderH + 54;
    ctx.textAlign = 'left';
    ctx.fillStyle = theme.labelColor;
    ctx.font = `700 35px ${primaryFont}`;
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

    ty += 68;
    membersToShow.forEach((m, idx) => {
      ctx.fillStyle = theme.headingMain;
      ctx.font = `600 36px ${primaryFont}`;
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
    ctx.font = `700 33px ${primaryFont}`;
    ctx.fillText(sharedMeta, centerX, gY + gBoxH - 32);

    // Teacher Box BELOW Group Card
    const toY = gY + gBoxH + 44;
    const toBoxH = Math.min(390, Math.max(290, bottomLimitY - toY));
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
      data.teacherDesignation.trim(),
      data.teacherDepartment.trim() || (isBn ? 'রাষ্ট্রবিজ্ঞান বিভাগ' : 'Department of Political Science'),
      isBn ? 'ঢাকা কলেজ, ঢাকা' : 'Dhaka College, Dhaka',
    ]
      .filter(Boolean)
      .join('  •  ');
    ctx.fillStyle = theme.headingSub;
    ctx.font = `600 38px ${primaryFont}`;
    ctx.fillText(subTeacherLine, centerX, tMidY + 72);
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
