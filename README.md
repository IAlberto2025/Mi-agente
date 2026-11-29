# Alberto AI — asistente personal por voz

Aplicación web inicial para conversar con Alberto AI desde el navegador. Incluye entrada de voz por WebRTC, respuestas de texto, voz sintética y opción de reproducir respuestas con una voz clonada de ElevenLabs. El perfil personal y el Voice ID se guardan localmente en el navegador.

## Requisitos
- Node.js 20 o superior (recomendado Node 22 LTS).
- Una cuenta de OpenAI API con facturación habilitada y acceso al modelo Realtime. La suscripción ChatGPT no incluye automáticamente crédito de API.
- Una cuenta de ElevenLabs y acceso a su API para usar la voz clonada.

## Ejecutar en tu Mac

1. Descomprime el proyecto y abre la carpeta `alberto-ai` en Terminal o VS Code.
2. Instala dependencias:
   ```bash
   npm install
   ```
3. Crea el archivo `.env` copiando `.env.example` y añade tu clave de API:
   ```bash
   cp .env.example .env
   ```
   Edita `.env` y añade tu clave después de `OPENAI_API_KEY=` y tu clave de ElevenLabs después de `ELEVENLABS_API_KEY=`. No pegues ninguna clave en el frontend ni en GitHub.
4. Arranca la aplicación:
   ```bash
   npm run dev
   ```
5. Abre la dirección de Vite que aparece en la terminal (normalmente `http://localhost:5173`). Vite redirige automáticamente las peticiones `/api` al servidor de voz en `http://localhost:3001`.

El navegador pedirá permiso para utilizar el micrófono. Usa auriculares si hay eco.

## Configurar tu voz clonada

1. Entra en [ElevenLabs](https://elevenlabs.io/) y abre la sección **Voices**.
2. Pulsa el botón para añadir una voz y elige **Instant Voice Clone**.
3. Graba o sube entre 1 y 2 minutos de tu voz: solo tú, en un lugar silencioso, sin música ni eco y hablando de forma natural.
4. Confirma que es tu voz y guarda el clon.
5. En la ficha de tu voz, copia su **Voice ID**.
6. Abre Alberto AI, pulsa **Memoria y voz**, activa “Responder con mi voz clonada” y pega el Voice ID.
7. En ese mismo panel, pulsa **Probar mi voz**.
8. En tu cuenta de ElevenLabs, crea una API key y añádela a `.env` en `ELEVENLABS_API_KEY=`. Reinicia el servidor con `npm run dev`.

Si todavía no has configurado ElevenLabs, Alberto AI responderá con la voz sintética disponible en tu navegador. La clonación y la generación de audio dependen del acceso, límites y consumo de tu cuenta de ElevenLabs.

## Subir a GitHub

Antes de subir, comprueba que `.env` no está incluido. Está ignorado por `.gitignore`; **nunca publiques tu clave API**.

```bash
git init
git add .
git commit -m "Initial Alberto AI voice assistant"
```
Después crea un repositorio vacío en GitHub y sigue las instrucciones de GitHub para añadir el remoto y hacer `git push`.

## Despliegue

Para producción necesitas un servicio que ejecute Node.js y soporte HTTPS (por ejemplo Render, Railway o un VPS). Configura `OPENAI_API_KEY` y `ELEVENLABS_API_KEY` como variables secretas del servicio. Si prefieres, puedes configurar también `ELEVENLABS_VOICE_ID` como variable de entorno. El frontend y backend se sirven desde el mismo servidor cuando `NODE_ENV=production` y hayas ejecutado `npm run build`.

No publiques el servidor sin autenticación o limitación de uso: el endpoint `/api/session` genera credenciales temporales. Esta versión está pensada para desarrollo personal/local; antes de abrirla a internet añade autenticación y rate limiting.

## Memoria y privacidad

El perfil editable se guarda en `localStorage` del navegador. Se envía al backend al iniciar una sesión y se incluye como instrucciones del agente. No hay base de datos ni sincronización entre dispositivos en esta primera versión. No introduzcas contraseñas, datos bancarios ni información sensible.

## Notas

- La voz clonada requiere conexión a internet y puede consumir cuota o créditos de ElevenLabs.
- El agente responde primero en texto; después el texto se convierte en audio. Puede haber más latencia que con la voz nativa de Realtime.
- La clave de API permanece en el servidor, nunca en el código del navegador.
- Si el nombre de modelo o voz no está habilitado para tu cuenta, actualízalo en `server.js` según los modelos disponibles en tu proyecto.
