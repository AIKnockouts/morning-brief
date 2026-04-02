export interface CollectorResult<T> {
  name: string;
  success: boolean;
  data?: T;
  error?: string;
}

export interface EmailItem {
  sender: string;
  subject: string;
  snippet: string;
  timestamp: string;
  labels: string[];
}

export interface CalendarEvent {
  title: string;
  startTime: string;
  endTime: string;
  location?: string;
  description?: string;
}

export interface WeatherData {
  temperatureHigh: number;
  temperatureLow: number;
  currentTemp: number;
  condition: string;
  precipitationChance: number;
  hourlyForecast: Array<{
    time: string;
    temp: number;
    condition: string;
    precipChance: number;
  }>;
}

export interface DiningMenu {
  lunch: string[];
  dinner: string[];
  brunch?: string[];
}

export interface BriefingSections {
  weather: string;
  focusRecs: string[];
  calendar: string;
  tasks: string;
  emailSummary: string;
  diningMenu: string;
  quote: string;
}

export interface CollectorOutputs {
  weather: CollectorResult<WeatherData>;
  dining: CollectorResult<DiningMenu>;
  gmail: CollectorResult<EmailItem[]>;
  calendar: CollectorResult<CalendarEvent[]>;
}
