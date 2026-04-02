import { google } from 'googleapis';
import http from 'http';
import { URL } from 'url';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '..', '.env');

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/calendar.readonly',
];

async function main() {
  // Read current .env
  let envContent = fs.readFileSync(envPath, 'utf-8');

  const clientId = process.env.GMAIL_CLIENT_ID || envContent.match(/GMAIL_CLIENT_ID=(.*)/)?.[1]?.trim();
  const clientSecret = process.env.GMAIL_CLIENT_SECRET || envContent.match(/GMAIL_CLIENT_SECRET=(.*)/)?.[1]?.trim();

  if (!clientId || !clientSecret) {
    console.log(`
╔══════════════════════════════════════════════════════════════╗
║  Google OAuth Setup                                          ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  1. Go to https://console.cloud.google.com/apis/credentials ║
║  2. Create an OAuth 2.0 Client ID (Desktop app)             ║
║  3. Enable Gmail API and Google Calendar API                 ║
║  4. Add your client ID and secret to .env:                   ║
║                                                              ║
║     GMAIL_CLIENT_ID=your-client-id                           ║
║     GMAIL_CLIENT_SECRET=your-client-secret                   ║
║                                                              ║
║  5. Run this script again: npm run auth                      ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
    `);
    process.exit(1);
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, 'http://localhost:3456/callback');

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });

  console.log('\n🔐 Opening browser for Google authorization...\n');
  console.log(`If browser doesn't open, visit:\n${authUrl}\n`);

  // Open browser
  const { exec } = await import('child_process');
  exec(`open "${authUrl}"`);

  // Start local server to catch callback
  return new Promise<void>((resolve) => {
    const server = http.createServer(async (req, res) => {
      if (!req.url?.startsWith('/callback')) return;

      const url = new URL(req.url, 'http://localhost:3456');
      const code = url.searchParams.get('code');

      if (!code) {
        res.writeHead(400);
        res.end('No authorization code received');
        return;
      }

      try {
        const { tokens } = await oauth2Client.getToken(code);
        const refreshToken = tokens.refresh_token;

        if (refreshToken) {
          // Update .env file
          envContent = envContent.replace(/GMAIL_REFRESH_TOKEN=.*/, `GMAIL_REFRESH_TOKEN=${refreshToken}`);
          fs.writeFileSync(envPath, envContent);

          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end('<h1>✅ Authorization successful!</h1><p>You can close this tab. Check your terminal.</p>');

          console.log('✅ Refresh token saved to .env');
          console.log('   Gmail and Calendar access configured!\n');
        } else {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end('<h1>⚠ No refresh token received</h1><p>Try revoking access at myaccount.google.com and running again.</p>');
          console.log('⚠ No refresh token in response. Revoke app access and retry.');
        }
      } catch (err) {
        res.writeHead(500);
        res.end('Error exchanging code for tokens');
        console.error('Token exchange error:', err);
      }

      server.close();
      resolve();
    });

    server.listen(3456, () => {
      console.log('Waiting for authorization callback on http://localhost:3456...');
    });
  });
}

main().catch(console.error);
