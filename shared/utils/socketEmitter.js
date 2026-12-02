import { getInternalSocketSecret, isProduction } from "../config/env.js";

export const createSocketEmitter = (
  gatewayUrl = process.env.GATEWAY_URL || "http://localhost:8000",
) => {
  const send = (payload) => {
    const secret = getInternalSocketSecret();
    const headers = {
      "Content-Type": "application/json",
    };
    if (secret) {
      headers["x-internal-secret"] = secret;
    }

    fetch(`${gatewayUrl}/internal/socket-emit`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3000),
    }).catch((err) => {
      if (!isProduction()) {
        console.warn(
          `[Socket Emitter] Failed to forward event to Gateway (${gatewayUrl}):`,
          err.message,
        );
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
