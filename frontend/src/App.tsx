import { useMicVAD, utils } from "@ricky0123/vad-react"
import axios from "axios"
import { Mic, Square, Loader2, Send, Play } from "lucide-react"
import { useEffect, useRef, useState } from "react"

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000"

type Phase = "idle" | "listening" | "transcribing" | "transcribed" | "thinking" | "answer"

const VALID_PHASES: Phase[] = ["idle", "listening", "transcribing", "transcribed", "thinking", "answer"]

const DEFAULT_TITLE = "VECTRA"
const DEFAULT_SUB = "Asisten perpustakaan Undip"

const PHASE_LABEL: Record<Phase, string> = {
  idle: "Siaga",
  listening: "Mendengarkan",
  transcribing: "Mentranskripsi bicara",
  transcribed: "Siap dikirim",
  thinking: "Memikirkan jawaban",
  answer: "Jawaban tiba",
}

// ---------------- Logo Undip ----------------
const LogoUndip = () => (
  <div className="flex items-center gap-2 bg-white/5 border border-blue-500/40 rounded-lg px-3 py-1.5 backdrop-blur-sm">
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" className="text-blue-400">
      <path d="M3 12l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m-2-2L3 6m6 6l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m-2-2L9 6" />
      <path d="M12 18H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2z" />
    </svg>
    <span className="text-xs font-bold tracking-widest text-blue-300 uppercase">Undip</span>
  </div>
)

// ---------------- Character / model placeholder ----------------
// PONYTAIL: inline SVG mascot standing in for the real Undip character model.
// Replace <Character> with the actual 3D/model asset when it lands.
const Character = ({ speaking }: { speaking?: boolean }) => (
  <div className={`relative flex items-center justify-center animate-float ${speaking ? "animate-pulse" : ""}`}>
    <svg width="260" height="340" viewBox="0 0 260 340" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="70" y="130" width="120" height="150" rx="24" fill="#1f2937" stroke="#374151" strokeWidth="2" />
      <rect x="76" y="50" width="108" height="100" rx="20" fill="#111827" stroke="#374151" strokeWidth="2" />
      <rect x="94" y="74" width="20" height="14" rx="4" fill="#22d3ee" />
      <rect x="146" y="74" width="20" height="14" rx="4" fill="#22d3ee" />
      <path d="M112 108 Q130 116 148 108" stroke="#374151" strokeWidth="3" strokeLinecap="round" />
      <rect x="128" y="18" width="4" height="34" fill="#4b5563" />
      <circle cx="130" cy="20" r="6" fill="#22d3ee" />
      <rect x="80" y="220" width="100" height="56" rx="10" fill="#3b82f6" />
      <path d="M80 220 Q130 200 180 220 M80 276 Q130 296 180 276" stroke="#111827" strokeWidth="2" />
    </svg>
    {speaking && (
      <div className="absolute -top-4 right-0 w-8 h-8 bg-blue-500 rounded-full shadow-[0_0_14px_rgba(59,130,246,0.9)] animate-pulse" />
    )}
  </div>
)

// ---------------- Waveform visualiser ----------------
const Waveform = ({ analyser }: { analyser: AnalyserNode | null }) => {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")!
    const dpr = window.devicePixelRatio || 1
    const parent = canvas.parentElement!
    const resize = () => {
      const w = parent.clientWidth
      const h = parent.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.scale(dpr, dpr)
    }
    resize()
    window.addEventListener("resize", resize)

    const grad = ctx.createLinearGradient(0, 0, 0, parent.clientHeight)
    grad.addColorStop(0, "#22d3ee")
    grad.addColorStop(1, "#3b82f6")

    const barCount = Math.max(6, Math.floor(parent.clientWidth / 10))
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null
    let anim = 0

    const draw = () => {
      const w = parent.clientWidth
      const h = parent.clientHeight
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = grad

      const values: number[] = []
      if (analyser && data) {
        analyser.getByteFrequencyData(data)
        const step = Math.max(1, Math.floor(data.length / barCount))
        for (let i = 0; i < barCount; i++) values.push(data[i * step] / 255)
      } else {
        anim += 0.16
        for (let i = 0; i < barCount; i++)
          values.push(0.25 + 0.55 * Math.abs(Math.sin(anim + i * 0.9)))
      }

      const gap = 3
      const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount)
      values.forEach((v, i) => {
        const barH = Math.max(4, h * v)
        const x = i * (barW + gap)
        const y = h - barH
        ctx.beginPath()
        ctx.roundRect(x, y, barW, barH, 2)
        ctx.fill()
      })

      requestAnimationFrame(draw)
    }
    const id = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener("resize", resize)
    }
  }, [analyser])

  return (
    <canvas ref={ref} className="w-full h-16 bg-white/5 border border-white/10 rounded-lg" />
  )
}

function App() {
  const textRef = useRef<HTMLTextAreaElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const proc = useRef(false)
  const anRef = useRef<AnalyserNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  const fbRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [phase, setPhase] = useState<Phase>("idle")
  const [editable, setEditable] = useState("")
  const [answer, setAnswer] = useState<{ text_answer: string; audio_base64?: string } | null>(null)
  const [err, setErr] = useState("")
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [manualPlay, setManualPlay] = useState(false)

  // DEV-only preview: ?phase=idle|listening|transcribing|transcribed|thinking|answer
  useEffect(() => {
    if (import.meta.env.DEV) {
      const p = new URLSearchParams(location.search).get("phase")
      if (p && VALID_PHASES.includes(p as Phase)) {
        setPhase(p as Phase);
        if (p === "answer") {
          setAnswer({ text_answer: "Contoh jawaban dari asisten perpustakaan Undip.", audio_base64: "" });
        }
      }
    }
  }, [])

  const startAnalyser = async () => {
    if (anRef.current) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctx()
      ctxRef.current = ctx
      const src = ctx.createMediaStreamSource(stream)
      const a = ctx.createAnalyser()
      a.fftSize = 2048
      src.connect(a)
      anRef.current = a
      setAnalyser(a)
    } catch {
      setAnalyser(null)
    }
  }

  const stopAnalyser = () => {
    anRef.current?.disconnect?.()
    anRef.current = null
    setAnalyser(null)
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    ctxRef.current?.close()
    ctxRef.current = null
  }

  const vad = useMicVAD({
    submitUserSpeechOnPause: true,
    startOnLoad: false,
    onSpeechStart: () => {},
    onVADMisfire: () => {
      if (fbRef.current) clearTimeout(fbRef.current)
      stopAnalyser()
      setPhase("idle")
      setErr("")
    },
    onSpeechEnd: async audio => {
      if (proc.current) return
      proc.current = true
      stopAnalyser()
      setPhase("transcribing")
      try {
        const wav = utils.encodeWAV(audio)
        const form = new FormData()
        form.append("audio", new Blob([wav], { type: "audio/wav" }), "speech.wav")
        const res = await axios.post(`${API_BASE}/api/stt`, form)
        const text = (res.data.text || "").trim()
        setEditable(text)
        setPhase("transcribed")
      } catch {
        setErr("Gagal mentranskripsi suara. Coba lagi.")
        setPhase("idle")
      } finally {
        proc.current = false
      }
    },
  })

  const speak = async () => {
    setErr("")
    await startAnalyser()
    vad.start()
    setPhase("listening")
  }

  const stop = () => {
    vad.pause()
    fbRef.current = setTimeout(() => {
      if (anRef.current) stopAnalyser()
      setPhase(p => (p === "listening" ? "idle" : p))
    }, 700)
  }

  const sendAnswer = async () => {
    const q = editable.trim()
    if (!q) return
    setErr("")
    setPhase("thinking")
    setAnswer(null)
    try {
      const res = await axios.post(`${API_BASE}/api/answer`, { question: q })
      setAnswer(res.data)
      setPhase("answer")
    } catch {
      setErr("Gagal mendapatkan jawaban. Coba lagi.")
      setPhase("transcribed")
    }
  }

  const reset = () => {
    setPhase("idle")
    setErr("")
    setAnswer(null)
    setEditable("")
    setManualPlay(false)
    stopAnalyser()
  }

  useEffect(() => {
    if (phase === "answer" && answer?.audio_base64 && audioRef.current) {
      audioRef.current.src = `data:audio/wav;base64,${answer.audio_base64}`
      audioRef.current.load()
      audioRef.current.play().catch(() => setManualPlay(true))
    }
  }, [phase, answer])

  return (
    <div className="app min-h-screen w-full relative">
      <div className="absolute top-4 left-4 z-40">
        <LogoUndip />
      </div>

      <div className="absolute bottom-4 left-4 z-40 flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-lg text-xs text-blue-200 backdrop-blur-sm">
        <span
          className={`w-2 h-2 rounded-full ${
            phase === "listening" ? "bg-blue-500 animate-pulse" : "bg-white/20"
          }`}
        />
        <span>{PHASE_LABEL[phase]}</span>
      </div>

      <audio ref={audioRef} preload="auto" />

      {phase === "thinking" || phase === "answer" ? (
        <div className="min-h-screen w-full flex items-center justify-center px-6 gap-6 py-12">
          <Character speaking={phase === "thinking"} />
          <div className="bubble text-left">
            {phase === "thinking" ? (
              <div className="flex items-center gap-2">
                <div className="think"><span /></div>
                <div className="think"><span /></div>
                <div className="think"><span /></div>
                <span className="italic text-blue-300">memikirkan jawaban…</span>
              </div>
            ) : (
              <>
                <p className="whitespace-pre-wrap break-words text-white">
                  {answer?.text_answer ?? "…"}
                </p>
                {answer?.audio_base64 ? (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      onClick={() => {
                        audioRef.current?.play()
                        setManualPlay(false)
                      }}
                      className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 transition"
                    >
                      <Play size={14} /> {manualPlay ? "Mainkan ulang" : "Diputar otomatis"}
                    </button>
                  </div>
                ) : null}
                <button
                  onClick={reset}
                  className="mt-4 text-xs text-blue-400 underline underline-offset-4 hover:text-blue-300 transition"
                >
                  Tanya kembali
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <main className="mx-auto max-w-6xl w-full px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div className="self-center">
              <Character speaking={phase === "listening"} />
            </div>
            <div className="self-center space-y-6">
              {phase === "idle" && (
                <>
                  <h2 className="text-3xl font-bold text-white tracking-tight">{DEFAULT_TITLE}</h2>
                  <p className="text-blue-300">{DEFAULT_SUB}</p>
                  <button
                    onClick={speak}
                    className="mt-6 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-full font-semibold shadow-[0_0_20px_rgba(59,130,246,0.35)] transition"
                  >
                    <Mic size={20} /> Bicara
                  </button>
                </>
              )}
              {phase === "listening" && (
                <>
                  <p className="text-xl text-white">{PHASE_LABEL.listening}</p>
                  <div className="flex items-center justify-between gap-4">
                    <Waveform analyser={analyser} />
                    <button
                      onClick={stop}
                      className="w-12 h-12 bg-red-600 hover:bg-red-500 rounded-full flex items-center justify-center text-white shadow-lg transition"
                    >
                      <Square size={22} />
                    </button>
                  </div>
                </>
              )}
              {phase === "transcribing" && (
                <>
                  <p className="text-xl text-white">{PHASE_LABEL.transcribing}</p>
                  <div className="flex items-center gap-3 text-blue-400">
                    <Loader2 className="animate-spin" size={20} />
                    <span>Menunggu hasil STT…</span>
                  </div>
                </>
              )}
              {phase === "transcribed" && (
                <>
                  <p className="text-xl text-white">{PHASE_LABEL.transcribed}</p>
                  <textarea
                    ref={textRef}
                    value={editable}
                    onChange={e => setEditable(e.target.value)}
                    className="w-full min-h-[140px] bg-white/5 border border-white/10 rounded-lg p-4 text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none resize-y"
                    placeholder="Edit teks jika perlu sebelum dikirim…"
                  />
                  {err && <p className="text-red-400 text-sm">{err}</p>}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={sendAnswer}
                      disabled={!editable.trim()}
                      className="flex-1 bg-blue-600 disabled:bg-gray-700 disabled:text-gray-500 hover:bg-blue-500 text-white px-6 py-2.5 rounded-lg font-semibold disabled:cursor-not-allowed transition"
                    >
                      <Send size={18} /> Kirim
                    </button>
                    <button
                      onClick={reset}
                      className="px-4 py-2.5 rounded-lg bg-white/10 text-white hover:bg-white/20 transition"
                    >
                      Batal
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </main>
      )}
    </div>
  )
}

export default App
