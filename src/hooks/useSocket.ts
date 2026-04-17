import { useEffect } from "react";
import { getSocket, disconnectSocket } from "../lib/socket";

export function useSocket() {
  const socket = getSocket();

  useEffect(() => {
    if (!socket.connected) socket.connect();
    return () => {
      disconnectSocket();
    };
  }, [socket]);

  return socket;
}
