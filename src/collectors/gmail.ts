import { google } from 'googleapis';
import { config } from '../config.js';
import { CollectorResult, EmailItem } from '../types.js';

export async function collectGmail(): Promise<CollectorResult<EmailItem[]>> {
  if (!config.gmailClientId || !config.gmailClientSecret || !config.gmailRefreshToken) {
    return { name: 'gmail', success: false, error: 'Gmail not configured — run npm run auth' };
  }

  try {
    const oauth2 = new google.auth.OAuth2(config.gmailClientId, config.gmailClientSecret);
    oauth2.setCredentials({ refresh_token: config.gmailRefreshToken });

    const gmail = google.gmail({ version: 'v1', auth: oauth2 });

    const listRes = await gmail.users.messages.list({
      userId: 'me',
      q: 'is:unread -category:promotions -category:social -category:spam newer_than:12h',
      maxResults: 20,
    });

    const messageIds = listRes.data.messages ?? [];

    const emails: EmailItem[] = [];

    for (const msg of messageIds) {
      const detail = await gmail.users.messages.get({
        userId: 'me',
        id: msg.id!,
        format: 'metadata',
        metadataHeaders: ['From', 'Subject', 'Date'],
      });

      const headers = detail.data.payload?.headers ?? [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? '';

      emails.push({
        sender: getHeader('From'),
        subject: getHeader('Subject'),
        snippet: detail.data.snippet ?? '',
        timestamp: getHeader('Date'),
        labels: detail.data.labelIds ?? [],
      });
    }

    return { name: 'gmail', success: true, data: emails };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { name: 'gmail', success: false, error: `Gmail fetch failed: ${message}` };
  }
}
