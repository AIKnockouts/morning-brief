import { google } from 'googleapis';
import { config } from '../config.js';
import { CollectorResult, CalendarEvent } from '../types.js';

export async function collectCalendar(): Promise<CollectorResult<CalendarEvent[]>> {
  if (!config.gmailClientId || !config.gmailClientSecret || !config.gmailRefreshToken) {
    return {
      name: 'calendar',
      success: false,
      error: 'Google Calendar not configured — run npm run auth',
    };
  }

  try {
    const oauth2Client = new google.auth.OAuth2(
      config.gmailClientId,
      config.gmailClientSecret,
    );
    oauth2Client.setCredentials({ refresh_token: config.gmailRefreshToken });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    const now = new Date();
    const startOfDay = new Date(now.toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles' }));
    const endOfDay = new Date(startOfDay);
    endOfDay.setHours(23, 59, 59, 999);

    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startOfDay.toISOString(),
      timeMax: endOfDay.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
      maxResults: 20,
    });

    const events: CalendarEvent[] = (response.data.items ?? []).map((event) => {
      const startRaw = event.start?.dateTime ?? event.start?.date ?? '';
      const endRaw = event.end?.dateTime ?? event.end?.date ?? '';

      return {
        title: event.summary ?? '(No title)',
        startTime: formatTime(startRaw),
        endTime: formatTime(endRaw),
        location: event.location ?? '',
        description: event.description ?? '',
      };
    });

    return {
      name: 'calendar',
      success: true,
      data: events,
    };
  } catch (err) {
    return {
      name: 'calendar',
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function formatTime(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'America/Los_Angeles',
  });
}
