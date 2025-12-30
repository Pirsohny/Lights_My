/**
 * Parser for power outage schedules from Telegram messages
 */

export interface TimeInterval {
  start: string; // HH:MM
  end: string;   // HH:MM
}

export interface ParsedSchedule {
  date: Date;
  dateStr: string;
  subgroup: string;
  intervals: TimeInterval[];
  isUpdate: boolean;
  oldIntervals?: TimeInterval[];
  confidence: number;
  source: string;
  sourceUrl: string;
  rawText: string;
  messageId: string;
}

// Ukrainian month names
const MONTHS_UA: Record<string, number> = {
  'січня': 0, 'січень': 0,
  'лютого': 1, 'лютий': 1,
  'березня': 2, 'березень': 2,
  'квітня': 3, 'квітень': 3,
  'травня': 4, 'травень': 4,
  'червня': 5, 'червень': 5,
  'липня': 6, 'липень': 6,
  'серпня': 7, 'серпень': 7,
  'вересня': 8, 'вересень': 8,
  'жовтня': 9, 'жовтень': 9,
  'листопада': 10, 'листопад': 10,
  'грудня': 11, 'грудень': 11,
};

// Kyiv city markers (positive)
const KYIV_CITY_MARKERS = [
  /\bКиїв\s*[|:]/i,
  /\bКиїв\b(?!\s*(?:ська|щина|ської|ська область|обл))/i,
  /\bКиев\b(?!\s*(?:ская|щина|ской|ская область|обл))/i,
  /\bKyiv\b/i,
  /(?:Правий|Лівий)\s+берег/i,
  /правобережж/i,
  /лівобережж/i,
];

// Kyiv region markers (negative - exclude)
const KYIV_REGION_MARKERS = [
  /Київ(?:ська|щина)/i,
  /Киев(?:ская|щина)/i,
  /Київськ(?:а|ої)\s+област/i,
  /Киевск(?:ая|ой)\s+област/i,
  /\bобласт[ьі]\b/i,
  /\bОТГ\b/i,
  /\bрайон\b/i,
];

/**
 * Check if text refers to Kyiv city (not region)
 */
export function isKyivCity(text: string): { isCity: boolean; confidence: number } {
  // Check for region markers first (negative)
  for (const pattern of KYIV_REGION_MARKERS) {
    if (pattern.test(text)) {
      return { isCity: false, confidence: 0.9 };
    }
  }

  // Check for city markers (positive)
  for (const pattern of KYIV_CITY_MARKERS) {
    if (pattern.test(text)) {
      return { isCity: true, confidence: 0.9 };
    }
  }

  // Ambiguous - has "Київ" but no clear markers
  if (/\b[Кк]и[їе]в\b/.test(text)) {
    return { isCity: true, confidence: 0.5 };
  }

  return { isCity: false, confidence: 0.0 };
}

/**
 * Parse date from text
 */
export function parseDate(text: string): Date | null {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Pattern: DD.MM.YYYY
  const fullDateMatch = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (fullDateMatch) {
    const day = parseInt(fullDateMatch[1]);
    const month = parseInt(fullDateMatch[2]) - 1;
    const year = parseInt(fullDateMatch[3]);
    try {
      return new Date(year, month, day);
    } catch {
      // Invalid date
    }
  }

  // Pattern: DD.MM (without year) - but NOT subgroup patterns
  const shortDateMatches = text.matchAll(/(\d{1,2})\.(\d{1,2})(?!\.\d)/g);
  for (const match of shortDateMatches) {
    const day = parseInt(match[1]);
    const month = parseInt(match[2]);
    
    // Check if this looks like a subgroup
    const startPos = match.index || 0;
    const prefix = text.slice(Math.max(0, startPos - 15), startPos).toLowerCase();
    if (['група', 'підгрупа', 'подгруппа', 'группа'].some(w => prefix.includes(w))) {
      continue;
    }
    
    // Validate as date
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      let year = now.getFullYear();
      let result = new Date(year, month - 1, day);
      
      // If date is too far in the past, it might be next year
      const thirtyDaysAgo = new Date(today);
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      if (result < thirtyDaysAgo) {
        result = new Date(year + 1, month - 1, day);
      }
      return result;
    }
  }

  // Pattern: DD місяць YYYY or DD місяць
  for (const [monthName, monthNum] of Object.entries(MONTHS_UA)) {
    const pattern = new RegExp(`(\\d{1,2})\\s+${monthName}(?:\\s+(\\d{4}))?`, 'i');
    const match = text.match(pattern);
    if (match) {
      const day = parseInt(match[1]);
      const year = match[2] ? parseInt(match[2]) : now.getFullYear();
      try {
        return new Date(year, monthNum, day);
      } catch {
        // Invalid date
      }
    }
  }

  // Relative dates
  if (/(?:на\s+)?(?:сьогодні|сегодня|today)/i.test(text)) {
    return today;
  }
  if (/(?:на\s+)?(?:завтра|tomorrow)/i.test(text)) {
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow;
  }

  return null;
}

/**
 * Parse time interval from text
 */
export function parseTimeInterval(text: string): TimeInterval | null {
  // Normalize dashes
  const normalized = text.replace(/[—–]/g, '-');

  // Pattern: з HH:MM до/по HH:MM
  let match = normalized.match(/[зс]\s*(\d{1,2})[:\.](\d{2})\s*(?:до|по)\s*(\d{1,2})[:\.](\d{2})/i);
  if (match) {
    return {
      start: `${match[1].padStart(2, '0')}:${match[2]}`,
      end: `${match[3].padStart(2, '0')}:${match[4]}`,
    };
  }

  // Pattern: HH:MM-HH:MM
  match = normalized.match(/(\d{1,2})[:\.](\d{2})\s*-\s*(\d{1,2})[:\.](\d{2})/);
  if (match) {
    return {
      start: `${match[1].padStart(2, '0')}:${match[2]}`,
      end: `${match[3].padStart(2, '0')}:${match[4]}`,
    };
  }

  return null;
}

/**
 * Parse all intervals from text
 */
export function parseIntervals(text: string): TimeInterval[] {
  const intervals: TimeInterval[] = [];
  const seen = new Set<string>();

  // Pattern: з HH:MM до HH:MM
  const pattern1 = /[зс]\s*(\d{1,2})[:\.](\d{2})\s*(?:до|по)\s*(\d{1,2})[:\.](\d{2})/gi;
  for (const match of text.matchAll(pattern1)) {
    const interval: TimeInterval = {
      start: `${match[1].padStart(2, '0')}:${match[2]}`,
      end: `${match[3].padStart(2, '0')}:${match[4]}`,
    };
    const key = `${interval.start}-${interval.end}`;
    if (!seen.has(key)) {
      seen.add(key);
      intervals.push(interval);
    }
  }

  // Pattern: HH:MM-HH:MM
  const normalized = text.replace(/[—–]/g, '-');
  const pattern2 = /(\d{1,2})[:\.](\d{2})\s*-\s*(\d{1,2})[:\.](\d{2})/g;
  for (const match of normalized.matchAll(pattern2)) {
    const interval: TimeInterval = {
      start: `${match[1].padStart(2, '0')}:${match[2]}`,
      end: `${match[3].padStart(2, '0')}:${match[4]}`,
    };
    const key = `${interval.start}-${interval.end}`;
    if (!seen.has(key)) {
      seen.add(key);
      intervals.push(interval);
    }
  }

  // Sort by start time
  intervals.sort((a, b) => {
    const [aH, aM] = a.start.split(':').map(Number);
    const [bH, bM] = b.start.split(':').map(Number);
    return aH * 60 + aM - (bH * 60 + bM);
  });

  return intervals;
}

/**
 * Find section related to target subgroup
 */
export function findSubgroupSection(text: string, subgroup: string): string | null {
  const escapedSubgroup = subgroup.replace('.', '\\.');
  const lines = text.split('\n');

  // Find the line that starts the subgroup section
  let startIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const pattern = new RegExp(`(?:підгрупа|подгруппа|група|группа)?\\s*${escapedSubgroup}`, 'i');
    if (pattern.test(lines[i])) {
      startIdx = i;
      break;
    }
  }

  if (startIdx === -1) {
    // Try simpler pattern
    for (let i = 0; i < lines.length; i++) {
      if (new RegExp(`\\b${escapedSubgroup}\\b`).test(lines[i])) {
        startIdx = i;
        break;
      }
    }
  }

  if (startIdx === -1) {
    return null;
  }

  // Find where this section ends
  let endIdx = lines.length;
  for (let i = startIdx + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Stop at next subgroup marker
    if (/(?:підгрупа|подгруппа|група|группа)\s*\d+\.\d+/i.test(line)) {
      if (!new RegExp(escapedSubgroup).test(line)) {
        endIdx = i;
        break;
      }
    }
    
    // Also stop at standalone subgroup numbers
    const match = line.match(/(\d+\.\d+)\s*(?:відключення|отключения|вимкнення)?:/i);
    if (match && match[1] !== subgroup) {
      endIdx = i;
      break;
    }
  }

  const section = lines.slice(startIdx, endIdx).join('\n');
  return section.trim() || null;
}

/**
 * Parse "Було/Стало" diff format
 */
export function parseDiffFormat(text: string, subgroup: string): { old: TimeInterval[]; new: TimeInterval[] } | null {
  if (!/(?:було|было|was)/i.test(text)) return null;
  if (!/(?:стало|стало|became|now)/i.test(text)) return null;

  const section = findSubgroupSection(text, subgroup);
  if (!section) return null;

  const byloMatch = section.match(/(?:було|было)[:\s]*([^\n]*(?:\n(?!стало)[^\n]*)*)/i);
  const staloMatch = section.match(/(?:стало|стало)[:\s]*([^\n]*(?:\n(?!було)[^\n]*)*)/i);

  if (byloMatch && staloMatch) {
    const oldIntervals = parseIntervals(byloMatch[1]);
    const newIntervals = parseIntervals(staloMatch[1]);
    if (oldIntervals.length > 0 || newIntervals.length > 0) {
      return { old: oldIntervals, new: newIntervals };
    }
  }

  return null;
}

/**
 * Main parsing function
 */
export function parseMessage(
  text: string,
  subgroup: string,
  source: string,
  messageId: string
): ParsedSchedule | null {
  if (!text || text.length < 10) return null;

  // Check if this is about Kyiv city
  const { isCity, confidence } = isKyivCity(text);
  if (!isCity) return null;

  // Parse date
  const date = parseDate(text);
  if (!date) return null;

  const dateStr = date.toLocaleDateString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  // Check for diff format first
  const diff = parseDiffFormat(text, subgroup);
  if (diff) {
    return {
      date,
      dateStr,
      subgroup,
      intervals: diff.new,
      isUpdate: true,
      oldIntervals: diff.old,
      confidence,
      source,
      sourceUrl: `https://t.me/${source}/${messageId}`,
      rawText: text.slice(0, 500),
      messageId,
    };
  }

  // Find subgroup section
  const section = findSubgroupSection(text, subgroup);
  if (!section) return null;

  // Parse intervals from section
  let intervals = parseIntervals(section);
  let finalConfidence = confidence;

  if (intervals.length === 0) {
    // Try parsing from entire text
    intervals = parseIntervals(text);
    if (intervals.length === 0) return null;
    finalConfidence *= 0.7;
  }

  return {
    date,
    dateStr,
    subgroup,
    intervals,
    isUpdate: false,
    confidence: finalConfidence,
    source,
    sourceUrl: `https://t.me/${source}/${messageId}`,
    rawText: text.slice(0, 500),
    messageId,
  };
}

/**
 * Normalize intervals to string for comparison
 */
export function normalizeIntervals(intervals: TimeInterval[]): string {
  const sorted = [...intervals].sort((a, b) => {
    const [aH, aM] = a.start.split(':').map(Number);
    const [bH, bM] = b.start.split(':').map(Number);
    return aH * 60 + aM - (bH * 60 + bM);
  });
  return sorted.map(i => `${i.start}-${i.end}`).join(';');
}

/**
 * Format intervals for display
 */
export function formatIntervals(intervals: TimeInterval[]): string {
  if (intervals.length === 0) return 'немає відключень';
  return intervals.map(i => `${i.start}–${i.end}`).join('; ');
}

/**
 * Compute fingerprint for deduplication
 */
export function computeFingerprint(dateStr: string, subgroup: string, intervals: TimeInterval[]): string {
  const data = `${dateStr}|${subgroup}|${normalizeIntervals(intervals)}`;
  // Simple hash
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    const char = data.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}
