import { useEffect, useRef, useState, useCallback } from "react";
import AgoraRTC from "agora-rtc-sdk-ng";
import type {
  IAgoraRTCClient,
  ICameraVideoTrack,
  IMicrophoneAudioTrack,
  IAgoraRTCRemoteUser,
} from "agora-rtc-sdk-ng";
import { APP_ID, CHANNEL_NAME, TOKEN } from "../config/agora";

export function useAgora() {
  const [inCall, setInCall] = useState(false);
  const [remoteUsers, setRemoteUsers] = useState<IAgoraRTCRemoteUser[]>([]);

  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const localAudioTrackRef = useRef<IMicrophoneAudioTrack | null>(null);
  const localVideoTrackRef = useRef<ICameraVideoTrack | null>(null);
  const localVideoRef = useRef<HTMLDivElement>(null);
  const remoteVideoRefs = useRef<Map<string | number, HTMLDivElement>>(
    new Map(),
  );

  if (!clientRef.current) {
    clientRef.current = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
  }
  const client = clientRef.current;

  const playRemoteVideo = useCallback((user: IAgoraRTCRemoteUser) => {
    const el = remoteVideoRefs.current.get(user.uid);
    if (el && user.videoTrack) {
      user.videoTrack.play(el);
    }
  }, []);

  useEffect(() => {
    const onUserPublished = async (
      user: IAgoraRTCRemoteUser,
      mediaType: "audio" | "video",
    ) => {
      await client.subscribe(user, mediaType);
      if (mediaType === "video") {
        setRemoteUsers((prev) => {
          if (prev.find((u) => u.uid === user.uid)) {
            return prev.map((u) => (u.uid === user.uid ? user : u));
          }
          return [...prev, user];
        });
        requestAnimationFrame(() => playRemoteVideo(user));
      }
      if (mediaType === "audio") {
        user.audioTrack?.play();
      }
    };

    const onUserUnpublished = (
      user: IAgoraRTCRemoteUser,
      mediaType: "audio" | "video",
    ) => {
      if (mediaType === "video") {
        setRemoteUsers((prev) => prev.filter((u) => u.uid !== user.uid));
        remoteVideoRefs.current.delete(user.uid);
      }
    };

    const onUserLeft = (user: IAgoraRTCRemoteUser) => {
      setRemoteUsers((prev) => prev.filter((u) => u.uid !== user.uid));
      remoteVideoRefs.current.delete(user.uid);
    };

    client.on("user-published", onUserPublished);
    client.on("user-unpublished", onUserUnpublished);
    client.on("user-left", onUserLeft);

    return () => {
      client.off("user-published", onUserPublished);
      client.off("user-unpublished", onUserUnpublished);
      client.off("user-left", onUserLeft);
    };
  }, [client, playRemoteVideo]);

  useEffect(() => {
    for (const user of remoteUsers) {
      playRemoteVideo(user);
    }
  }, [remoteUsers, playRemoteVideo]);

  useEffect(() => {
    if (localVideoRef.current && localVideoTrackRef.current) {
      localVideoTrackRef.current.play(localVideoRef.current);
    }
  }, [inCall]);

  const joinChannel = async () => {
    await client.join(APP_ID, CHANNEL_NAME, TOKEN);

    const audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
    const videoTrack = await AgoraRTC.createCameraVideoTrack();

    localAudioTrackRef.current = audioTrack;
    localVideoTrackRef.current = videoTrack;

    await client.publish([audioTrack, videoTrack]);

    for (const user of client.remoteUsers) {
      if (user.hasVideo) {
        await client.subscribe(user, "video");
      }
      if (user.hasAudio) {
        await client.subscribe(user, "audio");
        user.audioTrack?.play();
      }
    }
    const existingUsers = client.remoteUsers.filter((u) => u.hasVideo);
    if (existingUsers.length > 0) {
      setRemoteUsers(existingUsers);
    }

    setInCall(true);

    requestAnimationFrame(() => {
      if (localVideoRef.current) {
        videoTrack.play(localVideoRef.current);
      }
      for (const user of existingUsers) {
        playRemoteVideo(user);
      }
    });
  };

  const leaveChannel = async () => {
    localAudioTrackRef.current?.close();
    localVideoTrackRef.current?.close();
    localAudioTrackRef.current = null;
    localVideoTrackRef.current = null;

    await client.leave();

    setRemoteUsers([]);
    remoteVideoRefs.current.clear();
    setInCall(false);
  };

  return {
    inCall,
    remoteUsers,
    localVideoRef,
    remoteVideoRefs,
    channelName: CHANNEL_NAME,
    joinChannel,
    leaveChannel,
  };
}
