export function formatCompactNumber(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '–';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (value >= 100_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(2).replace(/\.00$/, '')}K`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(value));
}

export function formatBytesRate(bytesPerSec: number | null | undefined): string {
  if (typeof bytesPerSec !== 'number' || !Number.isFinite(bytesPerSec)) return '–';
  if (bytesPerSec >= 1024 * 1024) return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
  if (bytesPerSec >= 1024) return `${Math.round(bytesPerSec / 1024)} kB/s`;
  return `${Math.round(bytesPerSec)} B/s`;
}

export function formatUptime(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return '–';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days >= 10) return `${days}d`;
  if (days > 0) return `${days}d ${String(hours).padStart(2, '0')}h`;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function formatResetEta(resetsAt: string | null | undefined, windowMinutes = 300): string {
  if (!resetsAt) return '';
  const target = Date.parse(resetsAt);
  if (Number.isNaN(target)) return '';
  const diffMs = target - Date.now();
  if (diffMs <= 0) return 'resetting';

  if (windowMinutes <= 360) {
    const totalMins = Math.round(diffMs / 60_000);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return hrs > 0 ? `reset ${hrs}h ${String(mins).padStart(2, '0')}m` : `reset ${mins}m`;
  }

  const d = new Date(target);
  if (diffMs < 4 * 86_400_000) {
    const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `reset ${weekday} ${hh}:${mm}`;
  }
  const day = d.getDate();
  const mon = d.toLocaleDateString('en-US', { month: 'short' });
  return `reset ${day} ${mon}`;
}

export function formatUpdatedTime(iso: string | null | undefined): string {
  if (!iso) return '–';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '–';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function getQuotaBarColor(remainingPercent: number, providerColor: string): string {
  if (remainingPercent < 20) return 'var(--accent-red)';
  if (remainingPercent <= 50) return 'var(--accent-amber)';
  return providerColor;
}

export function deriveCityAndOffset(timezone: string, now: Date): {
  city: string;
  offsetLabel: string;
  period: string;
} {
  let city = timezone;
  if (timezone.includes('/')) {
    city = timezone.split('/').pop()!.replace(/_/g, ' ');
  }

  let offsetLabel = 'GMT+0';
  let hour24 = now.getHours();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'shortOffset',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (tzPart) offsetLabel = tzPart.replace('UTC', 'GMT');
    const hrPart = parts.find((p) => p.type === 'hour')?.value;
    if (hrPart) hour24 = Number(hrPart) % 24;
  } catch {
    // Fallback to browser local
  }

  const period =
    hour24 >= 5 && hour24 < 12
      ? 'Morning'
      : hour24 >= 12 && hour24 < 18
        ? 'Afternoon'
        : hour24 >= 18 && hour24 < 22
          ? 'Evening'
          : 'Night';

  return { city, offsetLabel, period };
}

export function formatBytesGb(gb: number | null | undefined, digits = 0): string {
  if (typeof gb !== 'number' || !Number.isFinite(gb)) return '–';
  return digits > 0 ? gb.toFixed(digits) : String(Math.round(gb));
}
