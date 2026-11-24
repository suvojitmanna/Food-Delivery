/**
 * Socket Emitter Utility for Microservices
 * Allows any microservice to seamlessly broadcast real-time events through the Central Socket Gateway (port 8000).
 * Matches the standard io.emit() and io.to().emit() interface so existing controller code requires 0 modifications.
 */
export const createSocketEmitter = (gatewayUrl = process.env.GATEWAY_URL || "http://localhost:8000") => {
  const send = (payload) => {
    fetch(`${gatewayUrl}/internal/socket-emit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch((err) => {
      // Quiet fail if gateway is briefly restarting; log in development
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[Socket Emitter] Failed to forward event to Gateway (${gatewayUrl}):`, err.message);
      }
    });
  };

  return {
    emit: (event, data) => {
      send({ event, data });
    },
    to: (room) => ({
      emit: (event, data) => {
        send({ room, event, data });
      },
    }),
  };
};

export default createSocketEmitter;
