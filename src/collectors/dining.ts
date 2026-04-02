import * as cheerio from 'cheerio';
import type { CollectorResult, DiningMenu } from '../types.js';

const BASE_URL = 'https://dining.berkeley.edu';
const MENUS_URL = `${BASE_URL}/menus/`;
const XML_BASE = `${BASE_URL}/wp-content/uploads/menus-exportimport`;
const USER_AGENT = 'Mozilla/5.0 (compatible; MorningBrief/1.0)';

// Categories to skip (condiments, toppings, salad bar staples that clutter the menu)
const SKIP_CATEGORIES = new Set(['salad bar', 'bagel bar', 'condiments']);

export async function collectDining(): Promise<CollectorResult<DiningMenu>> {
  try {
    // Attempt 1: Fetch the XML menu file directly (most reliable)
    const xmlMenu = await fetchXmlMenu();
    if (xmlMenu && (xmlMenu.lunch.length > 0 || xmlMenu.dinner.length > 0)) {
      return { name: 'dining', success: true, data: xmlMenu };
    }

    // Attempt 2: Scrape the HTML menus page (all data is server-rendered)
    const htmlMenu = await scrapeHtmlMenu();
    if (htmlMenu && (htmlMenu.lunch.length > 0 || htmlMenu.dinner.length > 0)) {
      return { name: 'dining', success: true, data: htmlMenu };
    }

    return { name: 'dining', success: false, error: 'Could not fetch Crossroads dining menu' };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { name: 'dining', success: false, error: `Dining collector failed: ${message}` };
  }
}

/**
 * Attempt 1: Fetch the Crossroads XML file directly.
 *
 * Cal Dining publishes daily XML files at a predictable URL:
 *   /wp-content/uploads/menus-exportimport/Crossroads_YYYYMMDD.xml
 *
 * The XML structure is:
 *   <EatecExchange>
 *     <menu mealperiodname="Spring - Lunch" ...>
 *       <recipes>
 *         <recipe shortName="Pork Chili Verde" category="Center Plate" .../>
 */
async function fetchXmlMenu(): Promise<DiningMenu | null> {
  try {
    const today = new Date();
    const dateStr = formatDate(today);
    const url = `${XML_BASE}/Crossroads_${dateStr}.xml`;

    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) return null;

    const xml = await res.text();
    const $ = cheerio.load(xml, { xml: true });

    const lunch: string[] = [];
    const dinner: string[] = [];
    const brunch: string[] = [];

    $('menu').each(function () {
      const mealPeriod = ($(this).attr('mealperiodname') ?? '').toLowerCase();

      const items: string[] = [];
      $(this).find('recipe').each(function () {
        const name = $(this).attr('shortName') ?? $(this).attr('shortname') ?? '';
        const category = ($(this).attr('category') ?? '').toLowerCase();
        if (name && !SKIP_CATEGORIES.has(category)) {
          items.push(name.trim());
        }
      });

      if (mealPeriod.includes('lunch')) {
        lunch.push(...items);
      } else if (mealPeriod.includes('dinner')) {
        dinner.push(...items);
      } else if (mealPeriod.includes('brunch')) {
        brunch.push(...items);
      }
    });

    const menu: DiningMenu = { lunch: dedup(lunch), dinner: dedup(dinner) };
    if (brunch.length > 0) menu.brunch = dedup(brunch);
    return menu;
  } catch {
    return null;
  }
}

/**
 * Attempt 2: Scrape the dining.berkeley.edu/menus/ HTML page.
 *
 * The page server-renders ALL locations and meal periods. Structure:
 *   <li class="location-name Crossroads YYYYMMDD">
 *     <ul class="meal-period">
 *       <li class="preiod-name Spring - Lunch">    (note: their typo "preiod")
 *         <div class="recipes-main-wrap">
 *           <div class="cat-name">
 *             <span>Center Plate</span>
 *             <ul class="recipe-name">
 *               <li class="recip ..."><span>Pork Chili Verde</span>...</li>
 */
async function scrapeHtmlMenu(): Promise<DiningMenu | null> {
  try {
    const res = await fetch(MENUS_URL, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) return null;

    const html = await res.text();
    const $ = cheerio.load(html);

    // Find the Crossroads location block
    const crossroadsBlock = $('li.location-name').filter(function () {
      return $(this).hasClass('Crossroads');
    }).first();

    if (crossroadsBlock.length === 0) return null;

    const lunch: string[] = [];
    const dinner: string[] = [];
    const brunch: string[] = [];

    // Iterate over meal period sections within Crossroads
    crossroadsBlock.find('li[class*="preiod-name"]').each(function () {
      const periodClass = $(this).attr('class') ?? '';
      const periodText = periodClass.toLowerCase();

      const items: string[] = [];
      $(this).find('ul.recipe-name li.recip').each(function () {
        // The first <span> child contains the item name; subsequent spans are icons
        const nameSpan = $(this).children('span').first();
        const name = nameSpan.text().trim();
        if (name && name.length < 200) {
          items.push(name);
        }
      });

      if (periodText.includes('lunch')) {
        lunch.push(...items);
      } else if (periodText.includes('dinner')) {
        dinner.push(...items);
      } else if (periodText.includes('brunch')) {
        brunch.push(...items);
      }
    });

    const menu: DiningMenu = { lunch: dedup(lunch), dinner: dedup(dinner) };
    if (brunch.length > 0) menu.brunch = dedup(brunch);
    return menu;
  } catch {
    return null;
  }
}

/** Format a Date as YYYYMMDD for the XML file URL. */
function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

/** Remove duplicate items while preserving order. */
function dedup(items: string[]): string[] {
  return [...new Set(items)];
}
