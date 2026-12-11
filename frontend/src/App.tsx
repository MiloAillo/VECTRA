import { useMicVAD, utils } from "@ricky0123/vad-react"
import axios from "axios"
import { LoaderCircle, Mic, Square } from "lucide-react"
import { useEffect, useRef, useState } from "react"

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000"

function App() {
  const inputRef = useRef<HTMLInputElement>(null)

  const [STTState, SetSTTState] = useState<"idle" | "listening" | "sending">("idle")
  const [STTResult, SetSTTResult] = useState<{ language: string; text: string } | null>(null)
  const [TTSResult, SetTTSResult] = useState<{
    confidence: string
    duration: number
    text_answer: string
    audio_base64: string
  } | null>(null)
  const [SendButton, SetSendButton] = useState(false)
  const [processingTTS, setProcessingTTS] = useState(false)

  useEffect(() => {
    if (STTResult?.text && inputRef.current) {
      inputRef.current.value = STTResult.text
    }

    changeSendButton()
  }, [STTResult])

  const changeSendButton = () => {
    if (inputRef.current && inputRef.current.value && inputRef.current.value !== "") SetSendButton(true)
    else SetSendButton(false)
  }

  const send = async (audio: Float32Array<ArrayBufferLike>) => {
    // 1. Convert Float32Array (16kHz) to WAV ArrayBuffer
    const wavBuffer = utils.encodeWAV(audio)

    // 2. Wrap in a Blob with audio/wav MIME type
    const audioBlob = new Blob([wavBuffer], { type: "audio/wav" })

    // 3. Append as a file with a .wav filename
    const formData = new FormData()
    formData.append("audio", audioBlob, "speech.wav")

    try {
      const res = await axios.post(`${API_BASE}/api/stt`, formData)

      SetSTTResult({
        language: res.data.language,
        text: res.data.text,
      })
    } catch (err) {
      console.error("STT error:", err)
    }
  }

  const sendText = async () => {
    if (!(inputRef.current && inputRef.current.value && inputRef.current.value !== "")) return

    setProcessingTTS(true)

    try {
      const res = await axios.post(`${API_BASE}/api/answer`, {
        question: inputRef.current.value,
      })

      SetTTSResult(res.data)
    } catch (err) {
      console.error("Answer error:", err)
    }

    setProcessingTTS(false)
  }

  const vad = useMicVAD({
    // Model (.onnx) and worklet files live in /public, so load them from root.
    baseAssetPath: "/",
    // onnxruntime-web wasm files are copied to /public/ort by vite.config.ts.
    onnxWASMBasePath: "/ort/",
    submitUserSpeechOnPause: true,
    startOnLoad: false,
    onSpeechEnd: async (audio) => {
      vad.pause()

      SetSTTState("sending")
      await send(audio)
      SetSTTState("idle")
    },
  })

  return (
    <div className="w-full max-w-2xl p-8">
      <h1 className="text-3xl font-bold mb-8 text-center">VECTRA - Library Assistant</h1>

      <div className="bg-gray-800 rounded-lg p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Voice Input</h2>
        <div className="w-full h-fit flex gap-3 items-center">
          {STTState === "idle" && (
            <div
              className="w-12 h-12 bg-white rounded-full flex justify-center items-center cursor-pointer hover:bg-gray-200 transition-colors"
              onClick={() => {
                vad.start()
                SetSTTState("listening")
              }}
            >
              <Mic className="text-black" />
            </div>
          )}
          {STTState === "listening" && (
            <div
              className="w-12 h-12 bg-red-500 rounded-full flex justify-center items-center cursor-pointer hover:bg-red-600 transition-colors animate-pulse"
              onClick={() => {
                vad.pause()
              }}
            >
              <Square className="text-white" />
            </div>
          )}
          {STTState === "sending" && (
            <div className="w-12 h-12 bg-gray-600 rounded-full flex justify-center items-center">
              <LoaderCircle className="text-white animate-spin" />
            </div>
          )}
          <div className="text-gray-400">
            {STTState === "idle" && "Click to speak"}
            {STTState === "listening" && "Listening... (click to stop)"}
            {STTState === "sending" && "Processing..."}
          </div>
        </div>

        {STTResult && (
          <div className="mt-4 p-3 bg-gray-700 rounded">
            <p className="text-sm text-gray-400">Detected language: {STTResult.language}</p>
            <p className="text-white mt-1">{STTResult.text}</p>
          </div>
        )}
      </div>

      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Ask a Question</h2>
        <div className="flex gap-3">
          <input
            type="text"
            ref={inputRef}
            onChange={() => changeSendButton()}
            placeholder="Type your question..."
            className="flex-1 bg-gray-700 text-white px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {SendButton && !processingTTS && (
            <button
              onClick={sendText}
              className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded-lg transition-colors"
            >
              Send
            </button>
          )}
          {processingTTS && (
            <button disabled className="bg-gray-600 text-white px-6 py-2 rounded-lg">
              Sending...
            </button>
          )}
        </div>

        {TTSResult && (
          <div className="mt-6 p-4 bg-gray-700 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`px-2 py-1 rounded text-sm ${
                  TTSResult.confidence === "confident"
                    ? "bg-green-500/20 text-green-400"
                    : "bg-yellow-500/20 text-yellow-400"
                }`}
              >
                {TTSResult.confidence}
              </span>
              <span className="text-gray-400 text-sm">Duration: {TTSResult.duration.toFixed(2)}s</span>
            </div>
            <p className="text-white mb-4">{TTSResult.text_answer}</p>
            {TTSResult.audio_base64 && (
              <audio
                controls
                autoPlay
                src={`data:audio/mpeg;base64,${TTSResult.audio_base64}`}
                className="w-full"
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default App
