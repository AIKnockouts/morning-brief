import fs from 'fs/promises';
import path from 'path';
import { config } from './config.js';

const BRIEF_START_MARKER = '<!-- MORNING-BRIEF-START -->';
const BRIEF_END_MARKER = '<!-- MORNING-BRIEF-END -->';

export async function writeBrief(briefContent: string): Promise<void> {
  const masterPath = path.join(config.vaultPath, 'Master.md');

  // Read existing content
  let existing = '';
  try {
    existing = await fs.readFile(masterPath, 'utf-8');
  } catch {
    // File doesn't exist, that's fine
  }

  // Separate frontmatter from content
  let frontmatter = '';
  let body = existing;

  if (existing.startsWith('---')) {
    const endIndex = existing.indexOf('---', 3);
    if (endIndex !== -1) {
      frontmatter = existing.slice(0, endIndex + 3);
      body = existing.slice(endIndex + 3);
    }
  }

  // Remove any previous brief (between markers)
  const startIdx = body.indexOf(BRIEF_START_MARKER);
  const endIdx = body.indexOf(BRIEF_END_MARKER);
  if (startIdx !== -1 && endIdx !== -1) {
    body = body.slice(0, startIdx) + body.slice(endIdx + BRIEF_END_MARKER.length);
  }

  // Clean up leading whitespace from body but keep one newline
  body = '\n' + body.trimStart();

  // Wrap brief in markers
  const wrappedBrief = `\n${BRIEF_START_MARKER}\n${briefContent}\n${BRIEF_END_MARKER}\n`;

  // Assemble: frontmatter + brief + original body
  const final = frontmatter + wrappedBrief + body;

  await fs.writeFile(masterPath, final, 'utf-8');

  // Archive
  const archiveDir = path.join(config.vaultPath, 'archive');
  await fs.mkdir(archiveDir, { recursive: true });
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const archivePath = path.join(archiveDir, `${today}.md`);
  await fs.writeFile(archivePath, briefContent, 'utf-8');

  console.log(`✓ Brief written to ${masterPath}`);
  console.log(`✓ Archived to ${archivePath}`);
}
