import type { Snapshot, WeatherData } from '@pd/shared';

const WMO_LABELS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Dense drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  80: 'Rain showers',
  81: 'Heavy showers',
  82: 'Violent showers',
  95: 'Thunderstorm',
  96: 'Storm & hail',
  99: 'Heavy storm',
};

export interface WeatherSettings {
  locationName: string;
  latitude: number | null;
  longitude: number | null;
  unit: 'C' | 'F';
}

export function wmoCodeToLabel(code: number | null): string {
  if (code === null) return 'Unknown';
  return WMO_LABELS[code] ?? 'Cloudy';
}

export async function geocodeCity(
  city: string,
): Promise<{ name: string; latitude: number; longitude: number; country?: string } | null> {
  const trimmed = city.trim();
  if (!trimmed) return null;
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=1&language=en&format=json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`);
  const json = (await res.json()) as {
    results?: Array<{ name: string; latitude: number; longitude: number; country?: string }>;
  };
  const first = json.results?.[0];
  if (!first) return null;
  return {
    name: first.name,
    latitude: first.latitude,
    longitude: first.longitude,
    country: first.country,
  };
}

export async function fetchWeatherSnapshot(
  settings: WeatherSettings,
  previous?: Snapshot<WeatherData>,
): Promise<Snapshot<WeatherData>> {
  const name = settings.locationName.trim();
  if (!name && (settings.latitude === null || settings.longitude === null)) {
    return {
      status: 'not_configured',
      source: 'open-meteo',
      updatedAt: null,
      data: null,
      message: 'Set a city name in Customize → Weather.',
    };
  }

  try {
    let lat = settings.latitude;
    let lon = settings.longitude;
    let resolvedName = name;

    if ((lat === null || lon === null) && name) {
      const geo = await geocodeCity(name);
      if (!geo) {
        return {
          status: 'error',
          source: 'open-meteo',
          updatedAt: previous?.updatedAt ?? null,
          data: previous?.data ?? null,
          message: `Location "${name}" not found on Open-Meteo.`,
        };
      }
      lat = geo.latitude;
      lon = geo.longitude;
      resolvedName = geo.name;
    }

    const tempUnit = settings.unit === 'F' ? 'fahrenheit' : 'celsius';
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m` +
      `&daily=temperature_2m_max,temperature_2m_min,uv_index_max` +
      `&temperature_unit=${tempUnit}&wind_speed_unit=kmh&timezone=auto&forecast_days=1`;

    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);

    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        uv_index_max?: number[];
      };
    };

    const code = typeof json.current?.weather_code === 'number' ? json.current.weather_code : null;
    const data: WeatherData = {
      locationName: resolvedName || `${lat?.toFixed(2)}, ${lon?.toFixed(2)}`,
      unit: settings.unit,
      temperature: typeof json.current?.temperature_2m === 'number' ? json.current.temperature_2m : null,
      high: typeof json.daily?.temperature_2m_max?.[0] === 'number' ? json.daily.temperature_2m_max[0] : null,
      low: typeof json.daily?.temperature_2m_min?.[0] === 'number' ? json.daily.temperature_2m_min[0] : null,
      conditionCode: code,
      conditionLabel: wmoCodeToLabel(code),
      humidityPercent:
        typeof json.current?.relative_humidity_2m === 'number'
          ? json.current.relative_humidity_2m
          : null,
      windKmh: typeof json.current?.wind_speed_10m === 'number' ? json.current.wind_speed_10m : null,
      uvIndex: typeof json.daily?.uv_index_max?.[0] === 'number' ? json.daily.uv_index_max[0] : null,
    };

    return {
      status: 'ok',
      source: 'open-meteo',
      updatedAt: new Date().toISOString(),
      data,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Weather fetch failed';
    if (previous?.data) {
      return {
        status: 'stale',
        source: 'open-meteo',
        updatedAt: previous.updatedAt,
        data: previous.data,
        message: `Offline fallback: ${msg}`,
      };
    }
    return {
      status: 'offline',
      source: 'open-meteo',
      updatedAt: null,
      data: null,
      message: msg,
    };
  }
}
