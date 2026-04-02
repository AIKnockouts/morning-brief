import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

// Read schedule from .env or use defaults
const hour = parseInt(process.env.SCHEDULE_HOUR || '6');
const minute = parseInt(process.env.SCHEDULE_MINUTE || '30');

const label = 'com.morningbrief.daily';
const plistPath = path.join(process.env.HOME || '~', 'Library', 'LaunchAgents', `${label}.plist`);

const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>${label}</string>
    <key>ProgramArguments</key>
    <array>
        <string>/usr/local/bin/npx</string>
        <string>tsx</string>
        <string>${path.join(projectRoot, 'src', 'index.ts')}</string>
    </array>
    <key>WorkingDirectory</key>
    <string>${projectRoot}</string>
    <key>StartCalendarInterval</key>
    <dict>
        <key>Hour</key>
        <integer>${hour}</integer>
        <key>Minute</key>
        <integer>${minute}</integer>
    </dict>
    <key>StandardOutPath</key>
    <string>${path.join(projectRoot, 'logs', 'brief.log')}</string>
    <key>StandardErrorPath</key>
    <string>${path.join(projectRoot, 'logs', 'brief-error.log')}</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/usr/local/bin:/usr/bin:/bin</string>
    </dict>
    <key>RunAtLoad</key>
    <false/>
</dict>
</plist>`;

// Unload existing if present
try {
  execSync(`launchctl unload ${plistPath} 2>/dev/null`);
} catch {}

// Write plist
fs.mkdirSync(path.dirname(plistPath), { recursive: true });
fs.writeFileSync(plistPath, plist);

// Load it
execSync(`launchctl load ${plistPath}`);

console.log(`✅ Scheduled daily at ${hour}:${String(minute).padStart(2, '0')} AM`);
console.log(`   Plist: ${plistPath}`);
console.log(`   Logs: ${path.join(projectRoot, 'logs/')}`);
console.log(`\n   To unload: launchctl unload ${plistPath}`);
