import "./App.css";
import { useAgora } from "./hooks/useAgora";
import { VideoPlayer } from "./components/VideoPlayer";

function App() {
  const {
    inCall,
    remoteUsers,
    localVideoRef,
    remoteVideoRefs,
    channelName,
    joinChannel,
    leaveChannel,
  } = useAgora();

  return (
    <div style={{ padding: "20px", fontFamily: "sans-serif" }}>
      <div style={{ marginBottom: "20px" }}>
        {!inCall ? (
          <div>
            <p>
              Ready to join the channel: <strong>{channelName}</strong>?
            </p>
            <button
              onClick={joinChannel}
              style={{
                padding: "12px 24px",
                fontSize: "18px",
                background: "#1890ff",
                color: "#fff",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Join Room
            </button>
          </div>
        ) : (
          <button
            onClick={leaveChannel}
            style={{
              padding: "10px 20px",
              background: "#ff4d4f",
              color: "white",
              border: "none",
              borderRadius: "5px",
              cursor: "pointer",
            }}
          >
            Leave Call
          </button>
        )}
      </div>

      {inCall && (
        <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
          <VideoPlayer label="You" videoRef={localVideoRef} />

          {remoteUsers.map((user) => (
            <VideoPlayer
              key={user.uid}
              label={`User: ${user.uid}`}
              backgroundColor="#333"
              videoRef={(el) => {
                if (el) {
                  remoteVideoRefs.current.set(user.uid, el);
                }
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
