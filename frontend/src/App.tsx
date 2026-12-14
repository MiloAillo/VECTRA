import { Mic } from "lucide-react"
import { useState } from "react"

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

function App() {
  const [pressed, setPressed] = useState(false)
  const onPress = () => {
    setPressed(true)
    setTimeout(() => setPressed(false), 120)
  }

  return (
    <div className="app">
      {/* animated blurred blue/white/black background, moving indefinitely */}
      <div className="blobs" aria-hidden="true">
        <div className="blob b1" />
        <div className="blob b2" />
        <div className="blob b3" />
        <div className="blob b4" />
      </div>

      <div className="badge">
        <Crest />
        <span>v3</span>
      </div>

      <div className="two-col">
        <aside className="char">
          <img src="/model.png" alt="model" className="model" />
        </aside>
        <section className="controls">
          <h1 className="title">Library Assistant</h1>
          <p className="sub">Tanyakan tentang koleksi, jadwal, dan ruang baca di perpustakaan Undip.</p>
          <button className={`btn speak ${pressed ? "active" : ""}`} onClick={onPress}>
            <Mic size={20} strokeWidth={2.2} /> Bicara
          </button>
        </section>
      </div>
    </div>
  )
}

export default App
