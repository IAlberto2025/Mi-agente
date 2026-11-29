import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const port = process.env.PORT || 3001;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(cors({ origin: process.env.APP_ORIGIN || true }));
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true, app: 'Alberto AI' }));

app.post('/api/speech', async (req, res) => {
  if (!process.env.ELEVENLABS_API_KEY) return res.status(503).json({ error: 'Falta configurar ELEVENLABS_API_KEY en el archivo .env.' });
  const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 1200) : '';
  const voiceId = typeof req.body?.voiceId === 'string' ? req.body.voiceId.trim().slice(0, 100) : process.env.ELEVENLABS_VOICE_ID;
  if (!text) return res.status(400).json({ error: 'Escribe un texto para generar la voz.' });
  if (!voiceId) return res.status(400).json({ error: 'Añade el Voice ID de tu voz clonada en el panel Memoria y voz.' });
  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', language_code: 'es', voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true } })
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error('ElevenLabs TTS error:', response.status, detail.slice(0, 500));
      return res.status(response.status === 401 ? 401 : 502).json({ error: 'ElevenLabs no pudo generar el audio. Comprueba tu API key, Voice ID y cuota.' });
    }
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error('Speech request error:', error?.message);
    res.status(502).json({ error: 'No se pudo conectar con el servicio de voz.' });
  }
});

app.post('/api/session', async (req, res) => {
  if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: 'Falta configurar OPENAI_API_KEY en el archivo .env del servidor.' });
  const profile = typeof req.body?.profile === 'string' ? req.body.profile.slice(0, 5000) : '';
  const userInstructions = `Eres Alberto AI, asistente personal de Alberto. Habla en español de España, con tono cercano, práctico y natural. Responde con claridad y normalmente de forma concisa. No inventes datos ni afirmes haber realizado acciones externas. Pide permiso antes de acciones importantes.\n\nContexto personal que Alberto ha decidido guardar:\n${profile || 'Aún no hay datos personales guardados.'}`;
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const secret = await openai.realtime.clientSecrets.create({
      expires_after: { anchor: 'created_at', seconds: 600 },
      session: {
        type: 'realtime',
        model: 'gpt-realtime-2.1',
        instructions: userInstructions,
        output_modalities: ['text'],
        audio: {
          input: { transcription: { model: 'gpt-4o-mini-transcribe' }, noise_reduction: { type: 'near_field' }, turn_detection: { type: 'server_vad' } },
        }
      }
    });
    res.json({ client_secret: secret.value, expires_at: secret.expires_at });
  } catch (error) {
    console.error('Realtime session error:', error?.message);
    res.status(500).json({ error: 'No se pudo iniciar la sesión de voz. Revisa tu API key, saldo y acceso al modelo.' });
  }
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'dist', 'index.html')));
}
app.listen(port, () => console.log(`Alberto AI server: http://localhost:${port}`));
