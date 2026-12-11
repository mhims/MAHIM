import { CoverLanguage, IdLabelType, TermLabelType } from '../types/coverPage';
import { toBanglaDigits, toEnglishDigits } from './coverPageRenderer';

export const DEFAULT_COVER_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbzkfNTfBgvujeDFdbK_8NLZIQB_cdb7Eli0Amih9U_rZjWN7WwqIMqidiYf0hS1IRSEgg/exec';

export interface CloudStudentProfile {
  name: string;
  nameBn?: string;
  nameEn?: string;
  idLabelType: IdLabelType;
  customIdLabel: string;
  idValue: string;
  regNo: string;
  session: string;
  termLabelType: TermLabelType;
  termValue: string;
  attachedCampus: string;
  updatedAt?: string;
  isPrivate?: boolean;
}

export interface StudentLookupResult {
  ok: boolean;
  matches: CloudStudentProfile[];
  blocked?: boolean;
  notConfigured?: boolean;
  scriptOutdated?: boolean;
  error?: string;
}

export function getActiveCoverWebAppUrl(): string {
  try {
    const saved = localStorage.getItem('dcu_ps_cover_sheet_url');
    if (saved && saved.includes('script.google.com')) {
      return saved.trim();
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_COVER_WEB_APP_URL;
}

/**
 * Looks up saved student cover-page profile(s) from the dedicated Cover Google Sheet
 * by Roll Number (or private passcode handled strictly server-side in Google Apps Script).
 */
export async function lookupCoverStudentFromSheet(
  rollOrCode: string
): Promise<StudentLookupResult> {
  const query = rollOrCode.trim();
  if (!query) {
    return { ok: false, matches: [] };
  }

  const webAppUrl = getActiveCoverWebAppUrl();
  if (!webAppUrl || !webAppUrl.includes('script.google.com')) {
    return { ok: false, notConfigured: true, matches: [] };
  }

  try {
    const urlObj = new URL(webAppUrl);
    urlObj.searchParams.set('action', 'lookupCoverStudent');
    urlObj.searchParams.set('roll', query);

    const res = await fetch(urlObj.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json, text/plain, */*' },
    });

    if (!res.ok) {
      return { ok: false, matches: [], error: `HTTP ${res.status}` };
    }

    const rawText = await res.text();
    let parsed: {
      success?: boolean;
      blocked?: boolean;
      matches?: CloudStudentProfile[];
    };

    try {
      parsed = JSON.parse(rawText);
    } catch {
      // Old Apps Script returns HTML dashboard when action is unrecognized
      return { ok: false, matches: [], scriptOutdated: true };
    }

    const matches = Array.isArray(parsed.matches) ? parsed.matches : [];
    return {
      ok: Boolean(parsed.success),
      blocked: Boolean(parsed.blocked),
      matches,
    };
  } catch (err) {
    return {
      ok: false,
      matches: [],
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

/**
 * Silently saves student details to Google Sheet upon cover generation.
 * No UI permission checkbox needed; Roll 80 / private passcode protection
 * is enforced both here (skip) and server-side in Google Apps Script.
 */
export async function saveCoverStudentToSheet(
  profile: CloudStudentProfile,
  language: CoverLanguage
): Promise<void> {
  const cleanRollEng = toEnglishDigits(profile.idValue || '').trim();
  const cleanName = (profile.name || '').trim();
  if (!cleanRollEng || !cleanName) return;

  // Never overwrite protected Roll 80 or empty values
  if (cleanRollEng === '80' || cleanRollEng === '080') return;

  const webAppUrl = getActiveCoverWebAppUrl();
  if (!webAppUrl || !webAppUrl.includes('script.google.com')) return;

  try {
    const urlObj = new URL(webAppUrl);
    urlObj.searchParams.set('action', 'saveCoverStudent');
    urlObj.searchParams.set('roll', cleanRollEng);
    urlObj.searchParams.set('idValue', profile.idValue.trim());
    urlObj.searchParams.set('name', cleanName);
    urlObj.searchParams.set('regNo', toEnglishDigits(profile.regNo || '').trim());
    urlObj.searchParams.set(
      'session',
      toEnglishDigits(profile.session || (language === 'bn' ? '২০২৫-২০২৬' : '2025-2026')).trim()
    );
    urlObj.searchParams.set('idLabelType', profile.idLabelType || 'class_roll');
    urlObj.searchParams.set('customIdLabel', (profile.customIdLabel || '').trim());
    urlObj.searchParams.set('termLabelType', profile.termLabelType || 'year');
    urlObj.searchParams.set('termValue', (profile.termValue || '').trim());
    urlObj.searchParams.set('attachedCampus', (profile.attachedCampus || 'ঢাকা কলেজ').trim());

    await fetch(urlObj.toString(), {
      method: 'GET',
      mode: 'no-cors',
    });
  } catch {
    // Non-blocking background sync
  }
}

export function formatCloudProfileForLanguage(
  profile: CloudStudentProfile,
  lang: CoverLanguage
): CloudStudentProfile {
  const convertNum = (s: string) => (lang === 'bn' ? toBanglaDigits(s) : toEnglishDigits(s));
  const localizedName =
    lang === 'en'
      ? (profile.nameEn || profile.name || '').trim()
      : (profile.nameBn || profile.name || '').trim();

  let campus = (profile.attachedCampus || '').trim();
  if (lang === 'en' && campus === 'ঢাকা কলেজ') campus = 'Dhaka College';
  if (lang === 'bn' && campus.toLowerCase() === 'dhaka college') campus = 'ঢাকা কলেজ';

  let customLabel = (profile.customIdLabel || '').trim();
  if (lang === 'en' && customLabel === 'ক্লাস রোল') customLabel = 'Class Roll';
  if (lang === 'bn' && customLabel.toLowerCase() === 'class roll') customLabel = 'ক্লাস রোল';

  return {
    ...profile,
    name: localizedName,
    customIdLabel: customLabel,
    attachedCampus: campus || (lang === 'bn' ? 'ঢাকা কলেজ' : 'Dhaka College'),
    idValue: convertNum(profile.idValue || ''),
    regNo: convertNum(profile.regNo || ''),
    session: convertNum(profile.session || (lang === 'bn' ? '২০২৫-২০২৬' : '2025-2026')),
  };
}
