import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';
import { CollectorOutputs, BriefingSections } from './types.js';

function buildFallback(data: CollectorOutputs): BriefingSections {
  // Weather
  let weather = 'Weather data unavailable.';
  if (data.weather.success && data.weather.data) {
    const w = data.weather.data;
    weather = `${w.condition}, ${w.temperatureLow}°F–${w.temperatureHigh}°F (currently ${w.currentTemp}°F), ${w.precipitationChance}% chance of rain.`;
  }

  // Calendar
  let calendar = 'No events today.';
  if (data.calendar.success && data.calendar.data && data.calendar.data.length > 0) {
    const rows = data.calendar.data.map(
      (e) => `| ${e.startTime}–${e.endTime} | ${e.title}${e.location ? ` (${e.location})` : ''} |`
    );
    calendar = `| Time | Event |\n| --- | --- |\n${rows.join('\n')}`;
  }

  // Email summary
  let emailSummary = 'No emails to summarize.';
  if (data.gmail.success && data.gmail.data && data.gmail.data.length > 0) {
    const lines = data.gmail.data.map(
      (e) => `- **${e.sender}**: ${e.subject} — ${e.snippet}`
    );
    emailSummary = `${data.gmail.data.length} email(s):\n${lines.join('\n')}`;
  }

  // Tasks
  let tasks = '- [ ] No tasks identified.';
  if (data.gmail.success && data.gmail.data && data.gmail.data.length > 0) {
    const taskLines = data.gmail.data
      .slice(0, 5)
      .map((e, i) => `- [ ] (P${Math.min(i, 3)}) Review: ${e.subject}`);
    tasks = taskLines.join('\n');
  }

  // Dining menu
  let diningMenu = 'Dining menu unavailable.';
  if (data.dining.success && data.dining.data) {
    const d = data.dining.data;
    const formatMeal = (items: string[]) =>
      items.slice(0, 12).map((item) => `- ${item}`).join('\n') +
      (items.length > 12 ? `\n- *...and ${items.length - 12} more*` : '');
    const sections: string[] = [];
    if (d.brunch && d.brunch.length > 0) {
      sections.push(`**Brunch**\n${formatMeal(d.brunch)}`);
    }
    if (d.lunch.length > 0) {
      sections.push(`**Lunch**\n${formatMeal(d.lunch)}`);
    }
    if (d.dinner.length > 0) {
      sections.push(`**Dinner**\n${formatMeal(d.dinner)}`);
    }
    diningMenu = sections.join('\n\n');
  }

  // Focus recs
  const focusRecs = ['Review your calendar and prioritize today\'s events.'];
  if (data.calendar.success && data.calendar.data && data.calendar.data.length > 0) {
    focusRecs.push(`You have ${data.calendar.data.length} event(s) today — block focus time between them.`);
  }
  if (data.gmail.success && data.gmail.data && data.gmail.data.length > 3) {
    focusRecs.push(`${data.gmail.data.length} emails waiting — batch-process during a dedicated window.`);
  }

  return {
    weather,
    focusRecs,
    calendar,
    tasks,
    emailSummary,
    diningMenu,
    quote: '"The secret of getting ahead is getting started." — Mark Twain',
  };
}

function extractJSON(text: string): string {
  // Strip markdown code fences if present
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '');
  cleaned = cleaned.trim();

  // Try to find JSON object boundaries
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  return cleaned;
}

export async function synthesize(data: CollectorOutputs): Promise<BriefingSections> {
  if (!config.anthropicApiKey) {
    return buildFallback(data);
  }

  const client = new Anthropic({ apiKey: config.anthropicApiKey });

  const systemPrompt = `You are a personal morning briefing assistant for a UC Berkeley student. Analyze the provided data and produce a JSON response matching this exact shape:

{
  "weather": "string — concise 1-line summary with temp range and conditions",
  "focusRecs": ["string array — 2-3 specific, actionable focus recommendations based on the day's events, emails, and deadlines"],
  "calendar": "string — markdown table with Time and Event columns",
  "tasks": "string — prioritized markdown checklist using P0-P3 labels, derived from emails and calendar",
  "emailSummary": "string — summary of important emails, count of skipped/low-priority ones, flag any action items",
  "diningMenu": "string — Crossroads dining menu formatted by meal period",
  "quote": "string — a contextually relevant motivational quote for the day (not generic)"
}

Rules:
- For weather: write exactly one line with temp range (low–high) and conditions.
- For focusRecs: generate 2-3 specific, actionable recommendations. Reference actual events or emails when possible.
- For calendar: use a markdown table with | Time | Event | columns. If no events, say so.
- For tasks: create a prioritized markdown checklist with P0 (critical) through P3 (low). Derive from emails and calendar events.
- For emailSummary: summarize important emails, note how many were skipped, and flag action items.
- For diningMenu: format the Crossroads menu by meal period (Brunch/Lunch/Dinner).
- For quote: pick or generate a motivational quote relevant to the student's day, NOT a generic one.
- Return ONLY valid JSON. No markdown code fences, no extra text.`;

  const userMessage = JSON.stringify(data, null, 2);

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: 'user', content: userMessage }],
  });

  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock || textBlock.type !== 'text') {
    return buildFallback(data);
  }

  const raw = textBlock.text;

  try {
    return JSON.parse(raw) as BriefingSections;
  } catch {
    // Try to extract JSON from the response
    try {
      const cleaned = extractJSON(raw);
      return JSON.parse(cleaned) as BriefingSections;
    } catch {
      return buildFallback(data);
    }
  }
}
