import { useRef, useState } from "react";
import { floatTo16BitPCM } from "../utils/audio.util";
import { useSocket } from "./useSocket";

export const useVoiceSetup = () => {
  const [isRecording, setIsRecording] = useState(false);
  const audioContextRef = useRef(null);
  const streamRef = useRef(null);
  const workletNodeRef = useRef(null);
  const socket = useSocket();

  const startRecording = async () => {
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      // Force 16kHz so the browser auto-downsamples from hardware rate
      const audioContext = new window.AudioContext({ sampleRate: 16000 });
      audioContextRef.current = audioContext;

      await audioContext.audioWorklet.addModule("/audio-processor.js");

      const source = audioContext.createMediaStreamSource(streamRef.current);
      const workletNode = new AudioWorkletNode(audioContext, "audio-chunker");
      workletNodeRef.current = workletNode;

      workletNode.port.onmessage = (event) => {
        const float32Data = event.data;
        const pcm16Data = floatTo16BitPCM(float32Data);

        socket.emit("audio-stream", pcm16Data);
      };

      source.connect(workletNode);
      // Don't connect to destination — would echo mic back through speakers

      setIsRecording(true);
    } catch (error) {
      console.error("Failed to access microphone:", error);
    }
  };

  const stopRecording = () => {
    if (workletNodeRef.current) workletNodeRef.current.disconnect();
    if (audioContextRef.current) audioContextRef.current.close();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }

    socket.emit("audio-stream-end");
    setIsRecording(false);
  };

  return {
    isRecording,
    startRecording,
    stopRecording,
  };
};
