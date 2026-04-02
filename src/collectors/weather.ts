import { config } from '../config.js';
import type { CollectorResult, WeatherData } from '../types.js';

function wmoCodeToCondition(code: number): string {
  if (code === 0) return 'Clear';
  if (code >= 1 && code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code >= 45 && code <= 48) return 'Fog';
  if (code >= 51 && code <= 55) return 'Drizzle';
  if (code >= 61 && code <= 65) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code >= 95 && code <= 99) return 'Thunderstorm';
  return 'Unknown';
}

export async function collectWeather(): Promise<CollectorResult<WeatherData>> {
  try {
    const params = new URLSearchParams({
      latitude: config.latitude.toString(),
      longitude: config.longitude.toString(),
      current: 'temperature_2m,weather_code',
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      hourly: 'temperature_2m,weather_code,precipitation_probability',
      temperature_unit: 'fahrenheit',
      timezone: 'America/Los_Angeles',
      forecast_days: '1',
    });

    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`
    );

    if (!response.ok) {
      return {
        name: 'weather',
        success: false,
        error: `Open-Meteo API returned ${response.status}: ${response.statusText}`,
      };
    }

    const json = await response.json() as {
      current: {
        temperature_2m: number;
        weather_code: number;
      };
      daily: {
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max: number[];
      };
      hourly: {
        time: string[];
        temperature_2m: number[];
        weather_code: number[];
        precipitation_probability: number[];
      };
    };

    const hourlyForecast = json.hourly.time.map((time, i) => ({
      time,
      temp: json.hourly.temperature_2m[i],
      condition: wmoCodeToCondition(json.hourly.weather_code[i]),
      precipChance: json.hourly.precipitation_probability[i],
    }));

    const data: WeatherData = {
      currentTemp: json.current.temperature_2m,
      condition: wmoCodeToCondition(json.current.weather_code),
      temperatureHigh: json.daily.temperature_2m_max[0],
      temperatureLow: json.daily.temperature_2m_min[0],
      precipitationChance: json.daily.precipitation_probability_max[0],
      hourlyForecast,
    };

    return { name: 'weather', success: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { name: 'weather', success: false, error: message };
  }
}
