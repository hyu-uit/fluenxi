// 16kHz, 100ms chunks -> 1600 samples per chunk
class AudioChunker extends AudioWorkletProcessor {
    constructor() {
      super();
      this.chunkSize = 1600;
      this.buffer = new Float32Array(this.chunkSize);
      this.bytesWritten = 0;
    }
  
    process(inputs, outputs, parameters) {
      const input = inputs[0];
      
      if (input.length > 0) {
        const channelData = input[0]; // mono
        
        for (let i = 0; i < channelData.length; i++) {
          this.buffer[this.bytesWritten++] = channelData[i];
          
          if (this.bytesWritten >= this.chunkSize) {
            // Send a copy to avoid overwrite
            this.port.postMessage(new Float32Array(this.buffer));
            this.bytesWritten = 0;
          }
        }
      }
      return true; // keep processor alive
    }
  }
  
  registerProcessor('audio-chunker', AudioChunker);