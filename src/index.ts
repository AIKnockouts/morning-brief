import { collectWeather } from './collectors/weather.js';
import { collectDining } from './collectors/dining.js';
import { collectGmail } from './collectors/gmail.js';
import { collectCalendar } from './collectors/calendar.js';
import { synthesize } from './synthesizer.js';
import { render } from './renderer.js';
import { writeBrief } from './writer.js';
import { CollectorOutputs } from './types.js';

async function main() {
  console.log('🌅 Morning Brief — starting...\n');
  const startTime = Date.now();

  // Run all collectors in parallel
  console.log('Collecting data...');
  const [weather, dining, gmail, calendar] = await Promise.allSettled([
    collectWeather(),
    collectDining(),
    collectGmail(),
    collectCalendar(),
  ]);

  const outputs: CollectorOutputs = {
    weather: weather.status === 'fulfilled' ? weather.value : { name: 'weather', success: false, error: 'Collector crashed' },
    dining: dining.status === 'fulfilled' ? dining.value : { name: 'dining', success: false, error: 'Collector crashed' },
    gmail: gmail.status === 'fulfilled' ? gmail.value : { name: 'gmail', success: false, error: 'Collector crashed' },
    calendar: calendar.status === 'fulfilled' ? calendar.value : { name: 'calendar', success: false, error: 'Collector crashed' },
  };

  // Log collector status
  for (const [key, result] of Object.entries(outputs)) {
    const status = result.success ? '✓' : '⚠';
    const detail = result.success ? 'OK' : result.error;
    console.log(`  ${status} ${key}: ${detail}`);
  }

  // Synthesize with Claude
  console.log('\nSynthesizing with Claude...');
  const sections = await synthesize(outputs);

  // Render template
  console.log('Rendering...');
  const markdown = await render(sections);

  // Write to Obsidian vault
  await writeBrief(markdown);

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n✅ Done in ${elapsed}s`);
}

main().catch((err) => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
