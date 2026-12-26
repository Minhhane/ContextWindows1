import type { ServerResponse } from 'node:http';
import type { SseEvent } from '@pd/shared';

export class SseHub {
  private readonly clients = new Set<ServerResponse>();
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private readonly onClientCountChange?: (count: number) => void;

  constructor(onClientCountChange?: (count: number) => void) {
    this.onClientCountChange = onClientCountChange;
    this.heartbeatTimer = setInterval(() => {
      this.broadcast({ type: 'heartbeat', serverTime: new Date().toISOString() });
    }, 25_000);
    this.heartbeatTimer.unref?.();
  }

  get clientCount(): number {
    return this.clients.size;
  }

  add(res: ServerResponse, initEvent: SseEvent): void {
    this.clients.add(res);
    this.send(res, initEvent);
    this.onClientCountChange?.(this.clients.size);

    const cleanup = () => {
      if (this.clients.delete(res)) {
        this.onClientCountChange?.(this.clients.size);
      }
    };
    res.on('close', cleanup);
    res.on('error', cleanup);
  }

  broadcast(event: SseEvent): void {
    if (this.clients.size === 0) return;
    const payload = `data: ${JSON.stringify(event)}\n\n`;
    for (const client of [...this.clients]) {
      if (client.writableEnded || client.destroyed) {
        this.clients.delete(client);
        this.onClientCountChange?.(this.clients.size);
        continue;
      }
      try {
        client.write(payload);
      } catch {
        this.clients.delete(client);
        this.onClientCountChange?.(this.clients.size);
      }
    }
  }

  private send(res: ServerResponse, event: SseEvent): void {
    if (!res.writableEnded && !res.destroyed) {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    }
  }

  closeAll(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const client of [...this.clients]) {
      try {
        client.end();
      } catch {
        // Ignore close errors during shutdown
      }
    }
    this.clients.clear();
  }
}
