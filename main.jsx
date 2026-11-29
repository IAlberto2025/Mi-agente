import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const DEFAULT_PROFILE = `Me llamo Alberto y vivo en El Cuervo de Sevilla, España.\nTrabajo como comercial en Grupo Porcelanosa, en Porcelanosa Algeciras.\nMe interesan la inteligencia artificial, la tecnología, el fútbol y el Real Madrid, la informática, los videojuegos, el diseño y el desarrollo personal.\nUso un Mac y un iPhone.\nQuiero aprender IA, desarrollar proyectos digitales y mejorar mi productividad.\nTengo familia y dos hijos; evita dar por hecho detalles que no estén en este perfil.`;

function App() {
  const [profile, setProfile] = useState(() => localStorage.getItem('alberto-ai-profile') || DEFAULT_PROFILE);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [status, setStatus] = useState('Listo para conversar');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [showProfile, setShowProfile] = useState(false);
  const [voiceId, setVoiceId] = useState(() => localStorage.getItem('alberto-ai-voice-id') || '');
  const [voiceEnabled, setVoiceEnabled] = useState(() => localStorage.getItem('alberto-ai-custom-voice') !== 'false');
  const [voiceTest, setVoiceTest] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const speechRef = useRef(null);
  const pcRef = useRef(null);
  const dcRef = useRef(null);
  const audioRef = useRef(null);

  useEffect(() => { localStorage.setItem('alberto-ai-profile', profile); }, [profile]);
  useEffect(() => { localStorage.setItem('alberto-ai-voice-id', voiceId); }, [voiceId]);
  useEffect(() => { localStorage.setItem('alberto-ai-custom-voice', String(voiceEnabled)); }, [voiceEnabled]);
  useEffect(() => () => disconnect(), []);

  function addMessage(role, text) {
    if (!text?.trim()) return;
    setMessages(prev => [...prev, { role, text: text.trim(), id: Date.now() + Math.random() }]);
  }

  async function connect() {
    setConnecting(true); setStatus('Solicitando permiso del micrófono…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tokenResponse = await fetch('/api/session', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile })
      });
      const tokenData = await tokenResponse.json();
      if (!tokenResponse.ok) throw new Error(tokenData.error || 'No se pudo crear la sesión.');
      const pc = new RTCPeerConnection(); pcRef.current = pc;
      const audio = new Audio(); audio.autoplay = true; audioRef.current = audio;
      pc.ontrack = event => { audio.srcObject = event.streams[0]; };
      stream.getTracks().forEach(track => pc.addTrack(track, stream));
      const dc = pc.createDataChannel('oai-events'); dcRef.current = dc;
      dc.onopen = () => {
        setConnected(true); setConnecting(false); setStatus('Conectado · Puedes hablar');
        dc.send(JSON.stringify({ type: 'response.create', response: { instructions: 'Saluda brevemente en español y pregunta en qué puedes ayudar.' } }));
      };
      dc.onmessage = event => {
        let data; try { data = JSON.parse(event.data); } catch { return; }
        if (data.type === 'conversation.item.input_audio_transcription.completed') addMessage('user', data.transcript);
        if (data.type === 'response.output_audio_transcript.done') addMessage('assistant', data.transcript);
        if (data.type === 'response.output_text.done' && data.text) { addMessage('assistant', data.text); if (voiceEnabled) speakText(data.text); }
        if (data.type === 'error') setStatus(data.error?.message || 'Se ha producido un error.');
      };
      const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
      const sdpResponse = await fetch('https://api.openai.com/v1/realtime/calls', {
        method: 'POST', headers: { Authorization: `Bearer ${tokenData.client_secret}`, 'Content-Type': 'application/sdp' }, body: offer.sdp
      });
      if (!sdpResponse.ok) throw new Error('OpenAI no ha aceptado la conexión de voz. Revisa el modelo y la configuración de API.');
      await pc.setRemoteDescription({ type: 'answer', sdp: await sdpResponse.text() });
      setStatus('Conectando audio…');
    } catch (error) {
      disconnect(); setConnecting(false); setStatus(error.message || 'No se pudo conectar.');
    }
  }

  async function speakText(text) {
    if (!voiceId.trim()) {
      if ('speechSynthesis' in window) { window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(text); utterance.lang = 'es-ES'; utterance.rate = 1; window.speechSynthesis.speak(utterance); setStatus('Conversación activa · Voz del dispositivo (añade tu Voice ID para usar tu voz clonada)'); return true; }
      setStatus('Tu navegador no admite voz sintética. Añade un Voice ID de ElevenLabs.'); return false;
    }
    try {
      if (speechRef.current) { speechRef.current.pause(); URL.revokeObjectURL(speechRef.current.src); }
      const response = await fetch('/api/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voiceId }) });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || 'No se pudo generar la voz.'); }
      const url = URL.createObjectURL(await response.blob());
      const player = new Audio(url); speechRef.current = player;
      player.onended = () => URL.revokeObjectURL(url);
      await player.play();
      return true;
    } catch (error) { setStatus(error.message || 'Error generando la voz personalizada'); return false; }
  }

  async function testVoice() {
    setVoiceTest(true); setVoiceNotice('Generando una prueba…');
    try {
      const ok = await speakText('Hola Alberto. Esta es una prueba de tu voz personalizada para Alberto AI.');
      setVoiceNotice(ok ? 'La prueba de voz se ha iniciado.' : 'No se pudo generar la prueba. Revisa el mensaje de estado y tu configuración.');
    } catch (error) { setVoiceNotice(error.message); }
    finally { setVoiceTest(false); }
  }

  function disconnect() {
    try { dcRef.current?.close(); pcRef.current?.getSenders().forEach(s => s.track?.stop()); pcRef.current?.close(); } catch {}
    dcRef.current = null; pcRef.current = null; setConnected(false);
    if (speechRef.current) { speechRef.current.pause(); speechRef.current = null; }
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.srcObject = null; audioRef.current = null; }
  }

  function sendText(e) {
    e.preventDefault(); const text = draft.trim(); if (!text || !dcRef.current || dcRef.current.readyState !== 'open') return;
    addMessage('user', text); setDraft('');
    dcRef.current.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } }));
    dcRef.current.send(JSON.stringify({ type: 'response.create' }));
  }

  return <main className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark">AI</div><div><strong>ALBERTO AI</strong><span>Tu asistente personal</span></div></div><button className="profile-btn" onClick={() => setShowProfile(v => !v)}>⚙ <span>Memoria y voz</span></button></header>
    {showProfile && <section className="profile-panel"><div className="panel-heading"><div><h2>Mi memoria</h2><p>Este perfil se guarda en este navegador y se comparte con el asistente al iniciar una sesión.</p></div><button className="icon-btn" onClick={() => setShowProfile(false)}>✕</button></div><textarea value={profile} onChange={e => setProfile(e.target.value)} aria-label="Perfil personal"/><div className="panel-actions"><button className="secondary" onClick={() => setProfile(DEFAULT_PROFILE)}>Restaurar perfil inicial</button><span>Guardado automáticamente</span></div><div className="voice-settings"><h3>Mi voz personalizada</h3><p>Clona tu voz en ElevenLabs y pega aquí el Voice ID. La clave API va únicamente en el archivo .env del servidor.</p><label className="voice-toggle"><input type="checkbox" checked={voiceEnabled} onChange={e => setVoiceEnabled(e.target.checked)}/> Responder con mi voz clonada</label><label className="voice-label">Voice ID de ElevenLabs<input value={voiceId} onChange={e => setVoiceId(e.target.value)} placeholder="Ej.: abc123..." autoComplete="off"/></label><button className="secondary" disabled={voiceTest || !voiceId.trim()} onClick={testVoice}>{voiceTest ? 'Preparando audio…' : '▶ Probar mi voz'}</button>{voiceNotice && <span className="voice-notice">{voiceNotice}</span>}</div></section>}
    <section className="hero"><div className="eyebrow"><span className={`status-dot ${connected ? 'live' : ''}`}></span>{status}</div><h1>Hola, Alberto<span>.</span></h1><p>¿En qué puedo ayudarte hoy?</p>
      <div className={`orb ${connected ? 'active' : ''} ${connecting ? 'loading' : ''}`}><div className="orb-core"><div className="wave"><i/><i/><i/><i/><i/><i/><i/></div></div></div>
      <div className="voice-actions">{!connected ? <button className="talk-button" onClick={connect} disabled={connecting}><span className="mic">🎙</span>{connecting ? 'Conectando…' : 'Hablar con Alberto AI'}</button> : <button className="talk-button stop" onClick={disconnect}><span className="mic">■</span>Terminar conversación</button>}<small>{connected ? (voiceEnabled && voiceId ? 'Micrófono activo · Las respuestas se reproducen con tu voz clonada.' : 'El micrófono está activo. Habla con naturalidad.') : 'Pulsa para iniciar una conversación por voz.'}</small></div>
    </section>
    <section className="chat-section"><div className="section-title"><div><h2>Conversación</h2><p>Tu historial de esta sesión</p></div><button className="clear-btn" onClick={() => setMessages([])}>Limpiar</button></div>
      {messages.length === 0 ? <div className="empty-chat"><div className="empty-icon">✦</div><strong>Tu conversación aparecerá aquí</strong><span>También puedes escribir si ya estás conectado.</span></div> : <div className="messages">{messages.map(m => <div key={m.id} className={`message ${m.role}`}><label>{m.role === 'user' ? 'TÚ' : 'ALBERTO AI'}</label><p>{m.text}</p></div>)}</div>}
      <form className="text-form" onSubmit={sendText}><input value={draft} onChange={e => setDraft(e.target.value)} placeholder={connected ? 'Escribe un mensaje…' : 'Conéctate por voz para escribir…'} disabled={!connected}/><button type="submit" disabled={!connected || !draft.trim()}>↑</button></form>
    </section>
    <footer><span>ALBERTO AI · Versión inicial</span><span>Tu perfil permanece en tu dispositivo</span></footer>
  </main>;
}

createRoot(document.getElementById('root')).render(<App/>);
