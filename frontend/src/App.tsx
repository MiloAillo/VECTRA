import { Mic, Send, Play, Square, Loader2 } from "lucide-react"
import { useMicVAD, utils } from "@ricky0123/vad-react"
import axios from "axios"
import { useEffect, useRef, useState } from "react"

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000"

type Phase = "idle" | "listening" | "transcribing" | "transcribed" | "thinking" | "answer"

const DEFAULT_TITLE = "VECTRA"
const DEFAULT_SUB = "Asisten perpustakaan Undip"

// ---------------- Flat Undip crest ----------------
const Crest = () => (
  <svg className="crest" viewBox="0 0 44 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M22 2 C16.5 2 12 6.5 10 11.5 L10 36 C10 44 18 46 22 46 C26 46 34 44 34 36 L34 11.5 C32 6.5 27.5 2 22 2 Z"
      fill="#0b1120"
      stroke="#d4a373"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M22 14 C19 14 16.5 16.5 16.5 19.5 C16.5 22.5 19 25 22 25 C25 25 27.5 22.5 27.5 19.5 C27.5 16.5 25 14 22 14 Z"
      fill="#fbbf24"
    />
    <path d="M22 17 L22 29 M19 20 L25 20 M19 23 L25 23" stroke="#0b1120" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
)

// ---------------- Flat female avatar (no glow, no shadow) ----------------
const Character = ({ speaking }: { speaking?: boolean }) => (
  <svg width="400" height="540" viewBox="0 0 400 560" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* hair (back) */}
    <path
      d="M112 14 C176 14 232 14 272 56 C288 100 288 176 264 228 C248 272 200 284 136 268 C96 252 72 188 80 136 C92 96 112 14 112 14 Z"
      fill="#0b1120"
    />
    {/* blue streaks */}
    <path d="M130 70 Q150 120 128 180" stroke="#3b82f6" strokeWidth="10" strokeLinecap="round" fill="none" />
    <path d="M100 112 Q128 152 110 212" stroke="#3b82f6" strokeWidth="8" strokeLinecap="round" fill="none" />
    {/* face */}
    <ellipse cx="200" cy="152" rx="44" ry="50" fill="#e2e8f0" />
    <path d="M176 140 Q192 144 200 140 Q208 144 224 140" stroke="#0b1120" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    <rect x="181" y="139" width="5" height="3" fill="#0b1120" rx="1" />
    <rect x="214" y="139" width="5" height="3" fill="#0b1120" rx="1" />
    {/* neck */}
    <rect x="186" y="192" width="28" height="22" fill="#e2e8f0" />
    {/* corset bodice */}
    <path d="M164 210 Q200 214 236 210 L244 246 Q200 250 156 246 Z" fill="#000000" />
    <path d="M184 218 Q200 220 216 218" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" fill="none" />
    {/* dress torso */}
    <path d="M140 246 L156 246 Q200 250 244 246 L260 290 Q200 330 140 290 Z" fill="#ffffff" />
    {/* skirt to thighs */}
    <path d="M140 290 Q200 400 260 290 L252 380 Q200 470 148 380 Z" fill="#ffffff" />
    {/* left arm + wing pauldron (viewer right) */}
    <path d="M256 250 Q280 252 296 280 Q300 310 276 320 Q260 310 250 290 Z" fill="#e2e8f0" />
    <path
      d="M264 256 Q300 250 326 272 Q340 300 314 322 Q284 310 270 296 Z"
      fill="#f8fafc"
      stroke="#cbd5e1"
      strokeWidth="1"
    />
    {/* right arm (viewer left) */}
    <path d="M144 250 Q120 252 104 280 Q100 310 124 320 Q140 310 150 290 Z" fill="#e2e8f0" />
    {speaking && <circle cx="200" cy="200" r="6" fill="#3b82f6" />}
  </svg>
)

// ---------------- Waveform ----------------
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
    const barCount = Math.max(6, Math.floor(parent.clientWidth / 10))
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null
    let anim = 0
    const draw = () => {
      const w = parent.clientWidth
      const h = parent.clientHeight
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = "#1e3a8a"
      const vv: number[] = []
      if (analyser && data) {
        analyser.getByteFrequencyData(data)
        const step = Math.max(1, Math.floor(data.length / barCount))
        for (let i = 0; i < barCount; i++) vv.push(data[i * step] / 255)
      } else {
        anim += 0.16
        for (let i = 0; i < barCount; i++) vv.push(0.3 + 0.6 * Math.abs(Math.sin(anim + i)))
      }
      const gap = 4
      const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount)
      vv.forEach((v, i) => {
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
  return <canvas ref={ref} className="wave" />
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

  // DEV-only preview: ?phase=idle|listening|transcribing|transcribed|thinking|answer
  useEffect(() => {
    if (import.meta.env.DEV) {
      const p = new URLSearchParams(location.search).get("phase")
      if (p && ["idle", "listening", "transcribing", "transcribed", "thinking", "answer"].includes(p)) {
        setPhase(p as Phase)
        if (p === "answer") setAnswer({ text_answer: "Contoh jawaban dari asisten perpustakaan Undip.", audio_base64: "" })
        if (p === "transcribed") setEditable("Contoh teks hasil transkripsi suara pengguna.")
      }
    }
  }, [])

  const startAnalyser = async () => {
    if (anRef.current) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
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
    streamRef.current?.getTracks().forEach((track) => track.stop())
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
    onSpeechEnd: async (audio) => {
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
      setPhase((p) => (p === "listening" || p === "transcribing" ? "idle" : p))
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
      const text = res.data.text_answer || ""
      const audio = res.data.audio_base64 || ""
      setAnswer({ text_answer: text, audio_base64: audio })
      setPhase("answer")
      if (audio && audioRef.current) {
        audioRef.current.src = `data:audio/wav;base64,${audio}`
        audioRef.current.play().catch(() => {})
      }
    } catch {
      setErr("Gagal mendapatkan jawaban. Coba lagi.")
      setPhase("transcribed")
    }
  }

  const replay = () => {
    if (answer?.audio_base64 && audioRef.current) {
      audioRef.current.src = `data:audio/wav;base64,${answer.audio_base64}`
      audioRef.current.play().catch(() => {})
    }
  }

  const reset = () => {
    setErr("")
    setEditable("")
    setAnswer(null)
    setPhase("idle")
  }

  const twoCol = (
    <div className="two-col">
      <aside className="char">
        <Character speaking={phase === "listening"} />
      </aside>
      <section className="controls">
        <div className="version">v3</div>
        <Crest />
        <h1>{DEFAULT_TITLE}</h1>
        <p className="sub">{DEFAULT_SUB}</p>

        {phase === "idle" && (
          <>
            <p className="phase-instr">Klik Bicara untuk memulai</p>
            <button className="btn" onClick={speak}>
              <Mic size={16} strokeWidth={2.2} /> Bicara
            </button>
          </>
        )}

        {phase === "listening" && (
          <>
            <p className="phase-instr">Mendengarkan… bicara sekarang</p>
            <div className="wave-box">
              <Waveform analyser={analyser} />
            </div>
            <div className="actions">
              <button className="btn stop" onClick={stop}>
                <Square size={14} strokeWidth={2.2} /> Hentikan
              </button>
            </div>
          </>
        )}

        {phase === "transcribing" && (
          <>
            <p className="phase-instr">
              <Loader2 size={16} strokeWidth={2.2} className="mr-2 inline-block animate-spin" />
              Mentranskripsi…
            </p>
            <div className="actions">
              <button className="btn out sm" onClick={stop}>
                Batal
              </button>
            </div>
          </>
        )}

        {phase === "transcribed" && (
          <>
            <p className="phase-instr">Ubah teks jika perlu</p>
            <textarea
              ref={textRef}
              className="textarea"
              value={editable}
              onChange={(e) => setEditable(e.target.value)}
              placeholder="Edit teks jika perlu sebelum dikirim…"
            />
            {err && <p className="err">{err}</p>}
            <div className="actions">
              <button className="btn" onClick={sendAnswer} disabled={!editable.trim()}>
                <Send size={16} strokeWidth={2.2} /> Kirim
              </button>
              <button className="btn out" onClick={reset}>
                Batal
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  )

  const bubbleText =
    phase === "thinking" ? (
      <span className="think">
        …<span />
        <span />
        <span />
      </span>
    ) : (
      answer?.text_answer || "…"
    )

  const centered = (
    <div className="centered">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div className="model-wrap">
          <Character speaking={false} />
          <div className="bubble">{bubbleText}</div>
        </div>
        {phase === "answer" && (
          <div style={{ marginTop: 26, display: "flex", alignItems: "center", gap: 16 }}>
            {answer?.audio_base64 ? (
              <button className="btn sm" onClick={replay}>
                <Play size={15} strokeWidth={2.2} /> Mainkan kembali
              </button>
            ) : null}
            <button className="link" onClick={reset} style={{ background: "none", border: "none", cursor: "pointer" }}>
              Tanya kembali
            </button>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="app">
      <audio ref={audioRef} preload="auto" />
      {["idle", "listening", "transcribing", "transcribed"].includes(phase) ? twoCol : centered}
    </div>
  )
}

export default App
