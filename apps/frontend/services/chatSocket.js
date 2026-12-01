import { api, WS_CHAT_URL } from './api';

const HEARTBEAT_MS = 25000;
const FALLBACK_POLL_MS = 4000;

/**
 * Hybrid chat transport:
 * - Attempts native WebSocket (/ws/chat?token=JWT) per BE-LostNFound spec
 * - Automatically falls back to HTTP polling + POST when WS is unavailable
 *   (e.g., Vercel Serverless deployments where persistent WS is unsupported)
 */
export function createRoomChatClient({
  roomId,
  token,
  onMessage,
  onSyncMessages,
  onModeChange,
}) {
  let ws = null;
  let closed = false;
  let heartbeatTimer = null;
  let pollTimer = null;
  let mode = 'connecting'; // 'websocket' | 'http_fallback' | 'connecting'

  const setMode = (nextMode) => {
    if (mode !== nextMode) {
      mode = nextMode;
      onModeChange?.(nextMode);
    }
  };

  const stopHeartbeat = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  const stopPolling = () => {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const startHttpFallback = () => {
    if (closed) return;
    setMode('http_fallback');
    stopHeartbeat();
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
      ws = null;
    }
    if (pollTimer) return;

    pollTimer = setInterval(async () => {
      if (closed) return;
      try {
        const res = await api.getRoomMessages(roomId, token);
        if (res?.messages) {
          onSyncMessages?.(res.messages, res.room);
        }
      } catch {
        // silent poll retry
      }
    }, FALLBACK_POLL_MS);
  };

  const connect = () => {
    if (closed || !roomId || !token) return;

    try {
      const url = `${WS_CHAT_URL}?token=${encodeURIComponent(token)}`;
      ws = new WebSocket(url);
    } catch {
      startHttpFallback();
      return;
    }

    const handshakeTimeout = setTimeout(() => {
      if (mode !== 'websocket' && !closed) {
        startHttpFallback();
      }
    }, 4500);

    ws.onopen = () => {
      if (closed) return;
      try {
        ws.send(JSON.stringify({ type: 'join', roomId }));
      } catch {
        clearTimeout(handshakeTimeout);
        startHttpFallback();
      }
    };

    ws.onmessage = (event) => {
      if (closed) return;
      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }

      if (payload.type === 'connected') {
        try {
          ws.send(JSON.stringify({ type: 'join', roomId }));
        } catch {
          // ignore
        }
      } else if (payload.type === 'joined') {
        clearTimeout(handshakeTimeout);
        stopPolling();
        setMode('websocket');
        stopHeartbeat();
        heartbeatTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: 'ping' }));
            } catch {
              // ignore
            }
          }
        }, HEARTBEAT_MS);
      } else if (payload.type === 'new_message' && payload.data) {
        onMessage?.(payload.data);
      }
    };

    ws.onerror = () => {
      clearTimeout(handshakeTimeout);
      startHttpFallback();
    };

    ws.onclose = () => {
      clearTimeout(handshakeTimeout);
      if (!closed) {
        startHttpFallback();
      }
    };
  };

  const sendMessage = async (text) => {
    if (mode === 'websocket' && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'message', roomId, message: text }));
      return { via: 'websocket', data: null };
    }
    const sent = await api.sendMessageHttp(roomId, text, token);
    return { via: 'http', data: sent };
  };

  const disconnect = () => {
    closed = true;
    stopHeartbeat();
    stopPolling();
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
      ws = null;
    }
  };

  connect();

  return {
    sendMessage,
    disconnect,
    getMode: () => mode,
  };
}
