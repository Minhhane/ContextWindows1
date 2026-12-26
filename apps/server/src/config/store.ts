import fs from 'node:fs/promises';
import path from 'node:path';
import {
  createDefaultConfig,
  DashboardConfigSchema,
  stripConfigSecrets,
  type DashboardConfig,
  type PublicDashboardConfig,
} from '@pd/shared';

export class ConfigStore {
  private readonly filePath: string;
  private current: DashboardConfig;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'config.json');
    this.current = createDefaultConfig();
  }

  get configPath(): string {
    return this.filePath;
  }

  async load(): Promise<DashboardConfig> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      const validated = DashboardConfigSchema.safeParse(parsed);
      if (validated.success) {
        this.current = validated.data;
        return this.current;
      }
    } catch {
      // Missing or corrupted config falls back safely to defaults
    }
    this.current = createDefaultConfig();
    await this.persistAtomic(this.current);
    return this.current;
  }

  getConfig(): DashboardConfig {
    return this.current;
  }

  getPublicConfig(): PublicDashboardConfig {
    return stripConfigSecrets(this.current);
  }

  async update(incoming: DashboardConfig): Promise<DashboardConfig> {
    const existingTokens = new Map<string, string>();
    for (const srv of this.current.settings.vps.servers) {
      if (srv.token) {
        existingTokens.set(srv.id, srv.token);
      }
    }

    const mergedServers = incoming.settings.vps.servers.map((srv) => {
      const rawToken = srv.token;
      if (rawToken === '__CLEAR__') {
        return { ...srv, token: undefined, hasToken: false };
      }
      if (typeof rawToken === 'string' && rawToken.length > 0 && rawToken !== '********') {
        return { ...srv, token: rawToken, hasToken: true };
      }
      const preserved = existingTokens.get(srv.id);
      return {
        ...srv,
        token: preserved,
        hasToken: Boolean(preserved),
      };
    });

    const merged: DashboardConfig = {
      ...incoming,
      settings: {
        ...incoming.settings,
        vps: {
          ...incoming.settings.vps,
          servers: mergedServers,
        },
      },
    };

    const validated = DashboardConfigSchema.parse(merged);
    this.current = validated;
    await this.persistAtomic(validated);
    return this.current;
  }

  private async persistAtomic(config: DashboardConfig): Promise<void> {
    const dir = path.dirname(this.filePath);
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    const content = JSON.stringify(config, null, 2);

    this.writeQueue = this.writeQueue.then(async () => {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(tmpPath, content, { encoding: 'utf8', mode: 0o600 });
      await fs.rename(tmpPath, this.filePath);
    });
    await this.writeQueue;
  }
}
