import { useEffect, useState } from "react";
import { useSocket } from "./useSocket";

export const useTransript = () => {
  const socket = useSocket();

  const [transcript, setTranscript] = useState("");

  useEffect(() => {
    socket.on("transcript", (transcript) => {
      setTranscript(transcript);
    });

    return () => {
      socket.off("transcript");
    };
  }, [socket]);

  return { transcript };
};
