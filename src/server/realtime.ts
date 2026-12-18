import type { WebSocket } from 'ws';

const userSockets = new Map<number, Set<WebSocket>>();

export function registerUserSocket(userId: number, ws: WebSocket): void {
  let set = userSockets.get(userId);
  if (!set) {
    set = new Set<WebSocket>();
    userSockets.set(userId, set);
  }
  set.add(ws);
}

export function unregisterUserSocket(userId: number, ws: WebSocket): void {
  const set = userSockets.get(userId);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) {
    userSockets.delete(userId);
  }
}

export function pushSocketEvent(userId: number | null | undefined, payload: Record<string, unknown>): void {
  if (!userId) return;
  const set = userSockets.get(userId);
  if (!set || set.size === 0) return;
  const raw = JSON.stringify(payload);
  for (const sock of set) {
    if (sock.readyState === 1) {
      try {
        sock.send(raw);
      } catch {
        // ignore transient send errors
      }
    }
  }
}

export function getConnectedUserCount(): number {
  return userSockets.size;
}

const socketFrameWindows = new WeakMap<WebSocket, { count: number; resetAt: number }>();

export function checkSocketRateLimit(ws: WebSocket, maxFrames = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = socketFrameWindows.get(ws);
  if (!entry || now > entry.resetAt) {
    socketFrameWindows.set(ws, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxFrames) {
    return false;
  }
  entry.count += 1;
  return true;
}

