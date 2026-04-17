import type { RefCallback } from "react";

interface VideoPlayerProps {
  label: string;
  videoRef?:
    | React.RefObject<HTMLDivElement | null>
    | RefCallback<HTMLDivElement>;
  backgroundColor?: string;
}

export function VideoPlayer({
  label,
  videoRef,
  backgroundColor = "#222",
}: VideoPlayerProps) {
  return (
    <div
      style={{
        width: "400px",
        height: "300px",
        backgroundColor,
        position: "relative",
        borderRadius: "10px",
        overflow: "hidden",
      }}
    >
      <span
        style={{
          position: "absolute",
          bottom: "10px",
          left: "10px",
          color: "white",
          zIndex: 1,
          background: "rgba(0,0,0,0.5)",
          padding: "2px 8px",
          borderRadius: "4px",
        }}
      >
        {label}
      </span>
      <div ref={videoRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
