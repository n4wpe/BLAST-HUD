import { io, type Socket } from 'socket.io-client';
import type {
  WebVetoActionPayload,
  WebVetoPresenceState,
  WebVetoRole,
  WebVetoRoomState,
} from '../types/stagex';
import {
  applyWebVetoAction,
  createEmptyPresenceState,
  isValidWebVetoRoomId,
  resolveWebVetoRole,
  sanitizeIncomingWebVetoRoom,
} from '../utils/webVetoEngine';

export type VetoSyncTransportMode = 'LOCAL_FALLBACK';

export function getVetoSyncTransportMode(): VetoSyncTransportMode {
  return 'LOCAL_FALLBACK';
}

export function resolvePublicVetoBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

const LOCAL_ROOM_STORAGE_PREFIX = 'stagex_web_veto_room_v1:';

function saveRoomLocalCache(room: WebVetoRoomState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${LOCAL_ROOM_STORAGE_PREFIX}${room.roomId}`, JSON.stringify(room));
  } catch {
    // Ignore storage quota errors
  }
}

function loadRoomLocalCache(roomId: string): WebVetoRoomState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_ROOM_STORAGE_PREFIX}${roomId}`);
    if (!raw) return null;
    return sanitizeIncomingWebVetoRoom(JSON.parse(raw));
  } catch {
    return null;
  }
}

function resolveLocalApiOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'http://127.0.0.1:3000';
}

export interface VetoRoomSubscriptionCallbacks {
  onState: (room: WebVetoRoomState) => void;
  onPresence: (presence: WebVetoPresenceState) => void;
  onStatus?: (status: 'CONNECTING' | 'CONNECTED' | 'ERROR') => void;
}

export interface VetoRoomSubscriptionHandle {
  mode: VetoSyncTransportMode;
  disconnect: () => void;
  broadcastState: (room: WebVetoRoomState) => Promise<void>;
}

class VetoSyncService {
  getMode(): VetoSyncTransportMode {
    return 'LOCAL_FALLBACK';
  }

  /**
   * Publishes or updates a veto room via the local StageX relay + BroadcastChannel.
   */
  async publishRoom(room: WebVetoRoomState): Promise<{ ok: boolean; mode: VetoSyncTransportMode; error?: string }> {
    if (!isValidWebVetoRoomId(room.roomId)) {
      return { ok: false, mode: 'LOCAL_FALLBACK', error: 'Invalid room ID.' };
    }

    saveRoomLocalCache(room);

    try {
      await fetch(`${resolveLocalApiOrigin()}/api/veto-rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room }),
      });
    } catch {
      // Local backend unreachable
    }

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel(`tacam-veto-${room.roomId}`);
        ch.postMessage({ type: 'VETO_STATE', room });
        ch.close();
      } catch {
        // Ignore BroadcastChannel error
      }
    }

    return { ok: true, mode: 'LOCAL_FALLBACK' };
  }

  /**
   * Fetches the latest room JSON state for late-joining captains/spectators.
   */
  async fetchRoom(roomId: string): Promise<{
    room: WebVetoRoomState | null;
    presence?: WebVetoPresenceState;
    mode: VetoSyncTransportMode;
    error?: string;
  }> {
    if (!isValidWebVetoRoomId(roomId)) {
      return { room: null, mode: 'LOCAL_FALLBACK', error: 'Invalid room ID.' };
    }

    try {
      const res = await fetch(`${resolveLocalApiOrigin()}/api/veto-rooms/${encodeURIComponent(roomId)}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          room?: unknown;
          presence?: WebVetoPresenceState;
        };
        const sanitized = sanitizeIncomingWebVetoRoom(json.room);
        if (sanitized) {
          saveRoomLocalCache(sanitized);
          return {
            room: sanitized,
            presence: json.presence,
            mode: 'LOCAL_FALLBACK',
          };
        }
      }
    } catch {
      // Backend unreachable; fall back to localStorage cache
    }

    const cached = loadRoomLocalCache(roomId);
    return {
      room: cached,
      mode: 'LOCAL_FALLBACK',
      ...(cached ? {} : { error: 'Veto room not found. Ask the tournament admin to publish the match first.' }),
    };
  }

  /**
   * Submits a turn-validated veto action (`START_COIN_TOSS`, `DECIDE_VETO_ORDER`, `SELECT_MAP`, `SELECT_SIDE`, `RESET_VETO`)
   * and broadcasts the resulting room state over the local relay.
   */
  async dispatchAction(params: {
    room: WebVetoRoomState;
    action: WebVetoActionPayload;
    token?: string | null;
    overrideRole?: WebVetoRole;
    subscription?: VetoRoomSubscriptionHandle | null;
  }): Promise<{ ok: boolean; room: WebVetoRoomState; error?: string }> {
    const { room, action, token, overrideRole, subscription } = params;

    try {
      const res = await fetch(
        `${resolveLocalApiOrigin()}/api/veto-rooms/${encodeURIComponent(room.roomId)}/action`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            token: token ?? '',
          }),
        },
      );
      const json = (await res.json()) as { ok?: boolean; room?: unknown; error?: string };
      if (res.ok && json.ok && json.room) {
        const updated = sanitizeIncomingWebVetoRoom(json.room);
        if (updated) {
          saveRoomLocalCache(updated);
          if (subscription) {
            await subscription.broadcastState(updated);
          }
          return { ok: true, room: updated };
        }
      } else if (!res.ok && json.error) {
        return { ok: false, room, error: json.error };
      }
    } catch {
      // Fall through to local deterministic state transition + BroadcastChannel
    }

    const callerRole = overrideRole ?? resolveWebVetoRole(room, token);
    const result = applyWebVetoAction(room, action, callerRole, Date.now());
    if (!result.ok) {
      return result;
    }

    saveRoomLocalCache(result.room);

    if (subscription) {
      await subscription.broadcastState(result.room);
    }

    return { ok: true, room: result.room };
  }

  /**
   * Joins local Socket.io + BroadcastChannel relay with live captain presence tracking.
   */
  subscribeToRoom(
    roomId: string,
    role: WebVetoRole,
    callbacks: VetoRoomSubscriptionCallbacks,
  ): VetoRoomSubscriptionHandle {
    const channelName = `tacam-veto-${roomId}`;
    const clientId = `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    callbacks.onStatus?.('CONNECTING');

    let bc: BroadcastChannel | null = null;
    let socket: Socket | null = null;
    const localPeers = new Map<string, { role: WebVetoRole; seenAtMs: number }>();
    localPeers.set(clientId, { role, seenAtMs: Date.now() });

    const emitLocalPresenceFallback = () => {
      const now = Date.now();
      for (const [peerId, info] of localPeers.entries()) {
        if (peerId !== clientId && now - info.seenAtMs > 8000) {
          localPeers.delete(peerId);
        }
      }
      const next = createEmptyPresenceState(now);
      for (const info of localPeers.values()) {
        if (info.role === 'TEAM_A') next.teamAOnline = true;
        else if (info.role === 'TEAM_B') next.teamBOnline = true;
        else if (info.role === 'OPERATOR') next.operatorOnline = true;
        else next.spectatorCount += 1;
      }
      callbacks.onPresence(next);
    };

    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(channelName);
      bc.onmessage = (ev: MessageEvent<{ type?: string; room?: unknown; clientId?: string; role?: WebVetoRole }>) => {
        const data = ev.data;
        if (!data) return;
        if (data.type === 'VETO_STATE') {
          const incoming = sanitizeIncomingWebVetoRoom(data.room);
          if (incoming) {
            saveRoomLocalCache(incoming);
            callbacks.onState(incoming);
          }
        } else if (data.type === 'PRESENCE_PING' && data.clientId && data.role) {
          localPeers.set(data.clientId, { role: data.role, seenAtMs: Date.now() });
          bc?.postMessage({ type: 'PRESENCE_PONG', clientId, role });
          emitLocalPresenceFallback();
        } else if (data.type === 'PRESENCE_PONG' && data.clientId && data.role) {
          localPeers.set(data.clientId, { role: data.role, seenAtMs: Date.now() });
          emitLocalPresenceFallback();
        } else if (data.type === 'PRESENCE_LEAVE' && data.clientId) {
          localPeers.delete(data.clientId);
          emitLocalPresenceFallback();
        }
      };
      bc.postMessage({ type: 'PRESENCE_PING', clientId, role });
    }

    const heartbeatId =
      typeof window !== 'undefined'
        ? window.setInterval(() => {
            localPeers.set(clientId, { role, seenAtMs: Date.now() });
            bc?.postMessage({ type: 'PRESENCE_PING', clientId, role });
            if (!socket?.connected) {
              emitLocalPresenceFallback();
            }
          }, 2500)
        : null;

    if (typeof window !== 'undefined') {
      try {
        socket = io(resolveLocalApiOrigin(), {
          transports: ['websocket', 'polling'],
          auth: { role: 'veto', vetoRole: role, vetoRoomId: roomId },
        });
        socket.on('connect', () => {
          callbacks.onStatus?.('CONNECTED');
          socket?.emit('stagex:veto_join', { roomId, role, clientId });
        });
        socket.on('connect_error', () => {
          callbacks.onStatus?.('CONNECTED');
        });
        socket.on('stagex:veto_room_sync', (payload: { roomId?: string; room?: unknown }) => {
          if (payload?.roomId && payload.roomId !== roomId) return;
          const incoming = sanitizeIncomingWebVetoRoom(payload?.room);
          if (incoming) {
            saveRoomLocalCache(incoming);
            callbacks.onState(incoming);
          }
        });
        socket.on('stagex:veto_presence', (payload: { roomId?: string; presence?: WebVetoPresenceState }) => {
          if (payload?.roomId && payload.roomId !== roomId) return;
          if (payload?.presence) {
            callbacks.onPresence(payload.presence);
          }
        });
      } catch {
        callbacks.onStatus?.('CONNECTED');
      }
    }

    emitLocalPresenceFallback();
    callbacks.onStatus?.('CONNECTED');

    return {
      mode: 'LOCAL_FALLBACK',
      broadcastState: async (room: WebVetoRoomState) => {
        bc?.postMessage({ type: 'VETO_STATE', room });
      },
      disconnect: () => {
        if (heartbeatId !== null && typeof window !== 'undefined') {
          window.clearInterval(heartbeatId);
        }
        if (bc) {
          try {
            bc.postMessage({ type: 'PRESENCE_LEAVE', clientId });
          } catch {
            // ignore
          }
          bc.close();
          bc = null;
        }
        if (socket) {
          socket.emit('stagex:veto_leave', { roomId, clientId });
          socket.disconnect();
          socket = null;
        }
      },
    };
  }
}

export const vetoSyncService = new VetoSyncService();
