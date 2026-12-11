# VECTRA Frontend

A React + TypeScript frontend for the VECTRA library assistant.

## Features

- Voice activity detection (VAD) for hands-free interaction
- Speech-to-text (STT) with multilingual support
- Question answering with TTS audio response
- Clean, dark-themed UI

## Prerequisites

- Node.js 18+
- VECTRA backend running on `http://localhost:8000`

## Setup

```bash
cd frontend
npm install
```

## Run

```bash
npm run dev
```

The frontend will be available at `http://localhost:5174`.

## Environment Variables

Create a `.env` file in the `frontend` directory:

```env
VITE_API_BASE=http://localhost:8000
```

## Architecture

```
frontend/
├── public/
│   ├── vad.worklet.bundle.min.js  # VAD worklet
│   └── ort/                        # ONNX runtime WASM files
├── src/
│   ├── App.tsx         # Main application component
│   ├── main.tsx        # Entry point
│   └── index.css       # Tailwind CSS
├── index.html
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── tsconfig.json
```

## API Contract

### POST /api/stt

**Request:** `multipart/form-data` with `audio` file (WAV)

**Response:**
```json
{
  "language": "id",
  "text": "Dimana kamar mandi?"
}
```

### POST /api/answer

**Request:**
```json
{
  "question": "Dimana kamar mandi?"
}
```

**Response:**
```json
{
  "confidence": "confident",
  "text_answer": "Kamar mandi berada di lantai 1...",
  "duration": 2.5,
  "audio_base64": "<base64-encoded-audio>"
}
```

## Notes

- VAD model files (`.onnx`) are loaded from `/public`
- ONNX runtime WASM files must be in `/public/ort/`
- Audio is recorded at 16kHz and converted to WAV format
