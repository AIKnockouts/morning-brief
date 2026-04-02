import Handlebars from 'handlebars';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { BriefingSections } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function render(sections: BriefingSections): Promise<string> {
  const templatePath = path.resolve(__dirname, '..', 'templates', 'master.hbs');
  const templateSource = await fs.readFile(templatePath, 'utf-8');
  const template = Handlebars.compile(templateSource);

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Format focusRecs as numbered list
  const focusRecsFormatted = sections.focusRecs
    .map((rec, i) => `${i + 1}. ${rec}`)
    .join('\n');

  return template({
    date: dateStr,
    weather: sections.weather,
    focusRecsFormatted,
    calendar: sections.calendar,
    tasks: sections.tasks,
    emailSummary: sections.emailSummary,
    diningMenu: sections.diningMenu,
    quote: sections.quote,
  });
}
