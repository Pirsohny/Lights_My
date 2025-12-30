/**
 * Telegram channel scraper
 * Fetches messages from public channel web view (t.me/s/channel)
 */

import * as cheerio from 'cheerio';
import { parseMessage, ParsedSchedule, computeFingerprint } from './parser';

export interface TelegramMessage {
  id: string;
  text: string;
  date: Date;
  hasPhoto: boolean;
}

export interface ChannelData {
  username: string;
  title: string;
  messages: TelegramMessage[];
}

/**
 * Fetch messages from a public Telegram channel
 */
export async function fetchChannelMessages(
  channelUsername: string,
  limit: number = 20
): Promise<ChannelData | null> {
  const username = channelUsername.replace('@', '');
  const url = `https://t.me/s/${username}`;

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Accept-Language': 'uk-UA,uk;q=0.9,en;q=0.8',
      },
      next: { revalidate: 60 }, // Cache for 1 minute
    });

    if (!response.ok) {
      console.error(`Failed to fetch ${url}: ${response.status}`);
      return null;
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // Get channel title
    const title = $('.tgme_channel_info_header_title').text().trim() || username;

    // Parse messages
    const messages: TelegramMessage[] = [];

    $('.tgme_widget_message').each((_, element) => {
      const $msg = $(element);
      
      // Get message ID from data attribute
      const dataPost = $msg.attr('data-post') || '';
      const messageId = dataPost.split('/').pop() || '';
      
      if (!messageId) return;

      // Get message text
      const $textDiv = $msg.find('.tgme_widget_message_text');
      const text = $textDiv.text().trim();

      // Check if has photo
      const hasPhoto = $msg.find('.tgme_widget_message_photo').length > 0;

      // Get date
      const $time = $msg.find('.tgme_widget_message_date time');
      const datetime = $time.attr('datetime');
      const date = datetime ? new Date(datetime) : new Date();

      if (text || hasPhoto) {
        messages.push({
          id: messageId,
          text,
          date,
          hasPhoto,
        });
      }
    });

    // Sort by date descending (newest first) and limit
    messages.sort((a, b) => b.date.getTime() - a.date.getTime());
    const limitedMessages = messages.slice(0, limit);

    return {
      username,
      title,
      messages: limitedMessages,
    };
  } catch (error) {
    console.error(`Error fetching channel ${username}:`, error);
    return null;
  }
}

/**
 * Fetch and parse schedules from multiple channels
 */
export async function fetchSchedules(
  channels: string[],
  subgroup: string,
  messagesPerChannel: number = 20
): Promise<{
  schedules: ParsedSchedule[];
  todaySchedule: ParsedSchedule | null;
  tomorrowSchedule: ParsedSchedule | null;
  channels: { username: string; title: string; status: 'ok' | 'error' }[];
}> {
  const allSchedules: ParsedSchedule[] = [];
  const channelStatuses: { username: string; title: string; status: 'ok' | 'error' }[] = [];
  const seenFingerprints = new Set<string>();

  // Fetch from all channels in parallel
  const channelResults = await Promise.all(
    channels.map(ch => fetchChannelMessages(ch, messagesPerChannel))
  );

  for (let i = 0; i < channels.length; i++) {
    const channelData = channelResults[i];
    const username = channels[i].replace('@', '');

    if (!channelData) {
      channelStatuses.push({ username, title: username, status: 'error' });
      continue;
    }

    channelStatuses.push({
      username: channelData.username,
      title: channelData.title,
      status: 'ok',
    });

    // Parse messages
    for (const message of channelData.messages) {
      const schedule = parseMessage(
        message.text,
        subgroup,
        channelData.username,
        message.id
      );

      if (schedule) {
        // Deduplicate
        const fingerprint = computeFingerprint(
          schedule.dateStr,
          schedule.subgroup,
          schedule.intervals
        );

        if (!seenFingerprints.has(fingerprint)) {
          seenFingerprints.add(fingerprint);
          allSchedules.push(schedule);
        }
      }
    }
  }

  // Sort by date
  allSchedules.sort((a, b) => b.date.getTime() - a.date.getTime());

  // Find today's and tomorrow's schedules
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  let todaySchedule: ParsedSchedule | null = null;
  let tomorrowSchedule: ParsedSchedule | null = null;

  for (const schedule of allSchedules) {
    const scheduleDate = new Date(
      schedule.date.getFullYear(),
      schedule.date.getMonth(),
      schedule.date.getDate()
    );

    if (!todaySchedule && scheduleDate.getTime() === today.getTime()) {
      todaySchedule = schedule;
    }
    if (!tomorrowSchedule && scheduleDate.getTime() === tomorrow.getTime()) {
      tomorrowSchedule = schedule;
    }

    if (todaySchedule && tomorrowSchedule) break;
  }

  return {
    schedules: allSchedules,
    todaySchedule,
    tomorrowSchedule,
    channels: channelStatuses,
  };
}
