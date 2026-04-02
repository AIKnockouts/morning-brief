import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

export const config = {
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  gmailClientId: process.env.GMAIL_CLIENT_ID || '',
  gmailClientSecret: process.env.GMAIL_CLIENT_SECRET || '',
  gmailRefreshToken: process.env.GMAIL_REFRESH_TOKEN || '',
  latitude: parseFloat(process.env.OPEN_METEO_LAT || '37.8719'),
  longitude: parseFloat(process.env.OPEN_METEO_LON || '-122.2585'),
  vaultPath: process.env.OBSIDIAN_VAULT_PATH || '/Users/potthi/Desktop/Main_Vault',
  scheduleHour: parseInt(process.env.SCHEDULE_HOUR || '6'),
  scheduleMinute: parseInt(process.env.SCHEDULE_MINUTE || '30'),
};
