import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import si from 'systeminformation';
import { normalizePercent, type ComputerData, type DriveUsage, type Snapshot } from '@pd/shared';

const execFileAsync = promisify(execFile);

interface WindowsGpuProbe {
  percent: number | null;
  memUsedGb: number | null;
  memTotalGb: number | null;
  memType: 'dedicated' | 'shared' | 'unknown';
  name: string | null;
  tempC: number | null;
}

export class ComputerCollector {
  private cachedDrives: DriveUsage[] = [];
  private lastDrivesAt = 0;
  private cachedCpuModel: string | null = null;
  private cachedOsLabel: string | null = null;
  private cachedGpuName: string | null = null;
  private lastGpuProbe: WindowsGpuProbe = {
    percent: null,
    memUsedGb: null,
    memTotalGb: null,
    memType: 'unknown',
    name: null,
    tempC: null,
  };
  private lastGpuProbeAt = 0;
  private gpuProbeRunning = false;

  async collect(): Promise<Snapshot<ComputerData>> {
    try {
      const now = Date.now();
      const [load, speed, mem, netStats] = await Promise.all([
        si.currentLoad(),
        si.cpuCurrentSpeed(),
        si.mem(),
        si.networkStats(),
      ]);

      if (!this.cachedCpuModel || !this.cachedOsLabel) {
        const [cpuInfo, osInfo] = await Promise.all([si.cpu(), si.osInfo()]);
        this.cachedCpuModel = `${cpuInfo.manufacturer} ${cpuInfo.brand}`.trim() || null;
        this.cachedOsLabel =
          osInfo.distro.replace(/^Microsoft\s+/i, '').trim() || `${os.type()} ${os.release()}`;
      }

      if (now - this.lastDrivesAt > 60_000 || this.cachedDrives.length === 0) {
        const fsSizes = await si.fsSize();
        this.cachedDrives = fsSizes
          .filter((d) => d.size > 0)
          .slice(0, 6)
          .map((d) => ({
            mount: d.mount,
            label: d.fs || d.mount,
            usedGb: Math.round((d.used / 1024 ** 3) * 10) / 10,
            totalGb: Math.round((d.size / 1024 ** 3) * 10) / 10,
            usedPercent: Math.round(d.use * 10) / 10,
          }));
        this.lastDrivesAt = now;
      }

      // Kick off non-blocking GPU + optional LibreHardwareMonitor temp probe every ~6s
      if (process.platform === 'win32' && !this.gpuProbeRunning && now - this.lastGpuProbeAt > 6000) {
        this.gpuProbeRunning = true;
        this.lastGpuProbeAt = now;
        void this.probeWindowsGpuAndTemp()
          .then((probe) => {
            this.lastGpuProbe = probe;
            if (probe.name) this.cachedGpuName = probe.name;
          })
          .catch(() => {
            // Keep prior reading or nulls
          })
          .finally(() => {
            this.gpuProbeRunning = false;
          });
      }

      // Active memory closely matching Task Manager (total - available)
      const ramUsedBytes = mem.total > 0 ? Math.max(0, mem.total - mem.available) : 0;
      const ramPercent =
        mem.total > 0 ? normalizePercent((ramUsedBytes / mem.total) * 100) : null;

      let rxTotal = 0;
      let txTotal = 0;
      let hasNet = false;
      for (const n of netStats) {
        if (typeof n.rx_sec === 'number' && n.rx_sec >= 0) {
          rxTotal += n.rx_sec;
          hasNet = true;
        }
        if (typeof n.tx_sec === 'number' && n.tx_sec >= 0) {
          txTotal += n.tx_sec;
          hasNet = true;
        }
      }

      const data: ComputerData = {
        hostname: os.hostname(),
        osLabel: this.cachedOsLabel ?? 'Windows',
        online: true,
        cpuPercent: normalizePercent(load.currentLoad),
        cpuSpeedGhz: typeof speed.avg === 'number' && speed.avg > 0 ? Math.round(speed.avg * 100) / 100 : null,
        cpuModel: this.cachedCpuModel,
        ramPercent,
        ramUsedGb: Math.round((ramUsedBytes / 1024 ** 3) * 10) / 10,
        ramTotalGb: Math.round((mem.total / 1024 ** 3) * 10) / 10,
        gpuPercent: this.lastGpuProbe.percent,
        gpuName: this.cachedGpuName,
        gpuMemUsedGb: this.lastGpuProbe.memUsedGb,
        gpuMemTotalGb: this.lastGpuProbe.memTotalGb,
        gpuMemType: this.lastGpuProbe.memType,
        // Never report static \_tz.tz00 ACPI thermal zone as CPU package temperature
        tempC: this.lastGpuProbe.tempC,
        tempSource: this.lastGpuProbe.tempC !== null ? 'LibreHardwareMonitor/nvidia-smi' : null,
        drives: this.cachedDrives,
        netDownBytesPerSec: hasNet ? rxTotal : null,
        netUpBytesPerSec: hasNet ? txTotal : null,
        uptimeSeconds: Math.floor(os.uptime()),
      };

      return {
        status: 'ok',
        source: 'systeminformation+win-pdh',
        updatedAt: new Date().toISOString(),
        data,
      };
    } catch (err) {
      return {
        status: 'error',
        source: 'systeminformation',
        updatedAt: null,
        data: null,
        message: err instanceof Error ? err.message : 'System metrics read failed',
      };
    }
  }

  private async probeWindowsGpuAndTemp(): Promise<WindowsGpuProbe> {
    const result: WindowsGpuProbe = {
      percent: null,
      memUsedGb: null,
      memTotalGb: null,
      memType: 'unknown',
      name: this.cachedGpuName,
      tempC: null,
    };

    // 1. Optional NVIDIA GPU fast path
    try {
      const { stdout } = await execFileAsync(
        'nvidia-smi',
        ['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu', '--format=csv,noheader,nounits'],
        { timeout: 2500, windowsHide: true },
      );
      const line = stdout.trim().split(/\r?\n/)[0];
      if (line) {
        const [name, util, usedMb, totalMb, temp] = line.split(',').map((s) => s.trim());
        result.name = name || result.name;
        result.percent = normalizePercent(Number(util));
        result.memUsedGb = Number.isFinite(Number(usedMb)) ? Math.round((Number(usedMb) / 1024) * 10) / 10 : null;
        result.memTotalGb = Number.isFinite(Number(totalMb)) ? Math.round((Number(totalMb) / 1024) * 10) / 10 : null;
        result.memType = 'dedicated';
        result.tempC = Number.isFinite(Number(temp)) ? Number(temp) : null;
        return result;
      }
    } catch {
      // No nvidia-smi installed — use Windows PDH counters for Intel/AMD GPUs
    }

    // 2. Non-admin Windows PDH GPU Engine & Adapter Memory (works on Intel UHD 730)
    try {
      const psScript =
        "$u=(Get-Counter '\\GPU Engine(*engtype_3D)\\Utilization Percentage' -ErrorAction SilentlyContinue).CounterSamples | Measure-Object -Property CookedValue -Sum;" +
        "$d=(Get-Counter '\\GPU Adapter Memory(*)\\Dedicated Usage' -ErrorAction SilentlyContinue).CounterSamples | Measure-Object -Property CookedValue -Maximum;" +
        "$s=(Get-Counter '\\GPU Adapter Memory(*)\\Shared Usage' -ErrorAction SilentlyContinue).CounterSamples | Measure-Object -Property CookedValue -Maximum;" +
        "$n=(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch 'Virtual|Basic' } | Select-Object -First 1 -ExpandProperty Name);" +
        "@{u=[math]::Round([double]($u.Sum),1);d=[double]($d.Maximum);s=[double]($s.Maximum);n=[string]$n} | ConvertTo-Json -Compress";
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', psScript],
        { timeout: 8000, windowsHide: true },
      );
      const parsed = JSON.parse(stdout.trim()) as { u?: number; d?: number; s?: number; n?: string };
      if (typeof parsed.u === 'number') result.percent = normalizePercent(parsed.u);
      if (parsed.n) result.name = parsed.n;
      const dedBytes = typeof parsed.d === 'number' ? parsed.d : 0;
      const sharedBytes = typeof parsed.s === 'number' ? parsed.s : 0;
      if (dedBytes > 0) {
        result.memUsedGb = Math.round((dedBytes / 1024 ** 3) * 10) / 10;
        result.memType = 'dedicated';
      } else if (sharedBytes > 0) {
        result.memUsedGb = Math.round((sharedBytes / 1024 ** 3) * 10) / 10;
        result.memTotalGb = Math.round(((os.totalmem() / 2) / 1024 ** 3) * 10) / 10; // Windows default shared GPU ceiling ≈ 50% RAM
        result.memType = 'shared';
      }
    } catch {
      // PDH unavailable
    }

    // 3. Optional LibreHardwareMonitor HTTP JSON on 127.0.0.1:8085 for real CPU temp
    try {
      const res = await fetch('http://127.0.0.1:8085/data.json', { signal: AbortSignal.timeout(800) });
      if (res.ok) {
        const tree = (await res.json()) as unknown;
        const found = findLhmCpuTemp(tree);
        if (found !== null) result.tempC = found;
      }
    } catch {
      // LibreHardwareMonitor not running — keep tempC null (honest unsupported state)
    }

    return result;
  }
}

function findLhmCpuTemp(node: unknown): number | null {
  if (!node || typeof node !== 'object') return null;
  const obj = node as { Text?: string; Value?: string; Children?: unknown[] };
  if (
    typeof obj.Text === 'string' &&
    /CPU Package|Core \(Tctl\/Tdie\)|CPU \(Tctl/i.test(obj.Text) &&
    typeof obj.Value === 'string'
  ) {
    const m = obj.Value.match(/(\d+(?:[.,]\d+)?)\s*°?C/i);
    if (m?.[1]) {
      const num = Number(m[1].replace(',', '.'));
      if (Number.isFinite(num) && num > 0 && num < 130) return Math.round(num);
    }
  }
  if (Array.isArray(obj.Children)) {
    for (const child of obj.Children) {
      const res = findLhmCpuTemp(child);
      if (res !== null) return res;
    }
  }
  return null;
}
