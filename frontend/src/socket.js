import { io } from "socket.io-client";

const socket = io(import.meta.env.VITE_BASE_URL || "http://localhost:5000", {
  withCredentials: true,
  autoConnect: true,
  transports: ["websocket", "polling"],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
});

export default socket;
