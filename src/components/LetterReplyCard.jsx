import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Download,
  FastForward,
  Inbox,
  Sparkles,
  Square,
  Stamp,
  Volume2,
} from 'lucide-react';
import { setMusicDuck } from '../utils/audioPlayer';

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function downloadPostcardPng({ carta, mensajeOriginal, destino, sede, fechaLabel, guardianName, esLegendaria }) {
  const width = 1200;
  const height = 820;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm holiday parchment background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#fdf6e7');
  bg.addColorStop(0.55, '#f6ebd2');
  bg.addColorStop(1, '#ede0c0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle corner postal stripes
  ctx.strokeStyle = '#9b1c2c';
  ctx.lineWidth = 10;
  ctx.strokeRect(26, 26, width - 52, height - 52);

  ctx.strokeStyle = '#c89b3c';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Top header ribbon
  ctx.fillStyle = '#0f3832';
  ctx.fillRect(64, 62, width - 128, 86);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText(
    esLegendaria ? 'CARTA LEGENDARIA DEL TALLER' : 'RESPUESTA OFICIAL DE SANTA',
    92,
    106
  );
  ctx.fillStyle = '#d9f2ec';
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText(`${destino} · ${sede}`, 92, 134);

  // Circular postal stamp (top right)
  const sx = width - 150;
  const sy = 248;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.18);
  ctx.strokeStyle = '#9b1c2c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#9b1c2c';
  ctx.textAlign = 'center';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('CORREO POLAR', 0, -24);
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(carta.codigoPostal || 'NP-2026', 0, 4);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(fechaLabel || '25 dic 2026', 0, 28);
  ctx.restore();

  // Letter body
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2d1e12';
  ctx.font = 'italic 700 28px Georgia, serif';
  ctx.fillText(carta.saludo || '', 84, 232);

  ctx.font = '400 24px Georgia, serif';
  let y = 288;
  const bodyLines = wrapCanvasText(ctx, carta.cuerpo || '', width - 290);
  for (const line of bodyLines.slice(0, 10)) {
    ctx.fillText(line, 84, y);
    y += 37;
  }

  y = Math.max(y + 22, 540);
  ctx.font = 'italic 500 22px Georgia, serif';
  ctx.fillStyle = '#4a321e';
  const byeLines = wrapCanvasText(ctx, carta.despedida || '', width - 170);
  for (const line of byeLines.slice(0, 3)) {
    ctx.fillText(line, 84, y);
    y += 32;
  }

  ctx.fillStyle = '#9b1c2c';
  ctx.font = '700 27px Georgia, serif';
  ctx.fillText(`— ${carta.firma || guardianName || 'Papá Noel'}`, 84, Math.min(y + 28, 675));

  // Small sender quote footer
  ctx.strokeStyle = 'rgba(155, 28, 44, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(84, 704);
  ctx.lineTo(width - 84, 704);
  ctx.stroke();

  ctx.fillStyle = '#5c4632';
  ctx.font = '500 17px system-ui, sans-serif';
  const shortMsg = String(mensajeOriginal || '').slice(0, 118);
  ctx.fillText(`Tu carta: «${shortMsg}${String(mensajeOriginal || '').length > 118 ? '...' : ''}»`, 84, 738);

  const link = document.createElement('a');
  const slug = String(sede || destino || 'navidad')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  link.download = `carta-de-santa-${slug || 'postal'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

/**
 * Theatrical parchment postcard showing Santa's reply letter typed character by character
 * (18 ms/char with soft pauses on punctuation), PNG download, Web Speech warm reading
 * (ducking background music to 0.08), and shortcut to the live Mailbox.
 */
export default function LetterReplyCard({
  carta,
  mensajeOriginal,
  destino,
  sede,
  fechaLabel,
  guardianName,
  puntaje,
  esLegendaria,
  stampCount,
  onOpenMailbox,
  onClose,
}) {
  const fullText = useMemo(() => {
    if (!carta) return '';
    return [carta.saludo, carta.cuerpo, carta.despedida].filter(Boolean).join('\n\n');
  }, [carta]);

  const [typedLen, setTypedLen] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    setTypedLen(0);
    if (!fullText) return undefined;

    let idx = 0;
    const step = () => {
      idx += 1;
      setTypedLen(idx);
      if (idx >= fullText.length) return;
      const ch = fullText[idx - 1];
      let delay = 18;
      if (ch === '.' || ch === '!' || ch === '?') delay = 190;
      else if (ch === ',' || ch === ';' || ch === ':') delay = 95;
      else if (ch === '\n') delay = 140;
      timerRef.current = setTimeout(step, delay);
    };

    timerRef.current = setTimeout(step, 18);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [fullText]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      setMusicDuck(false);
    };
  }, []);

  const isDone = typedLen >= fullText.length;

  const handleRevealAll = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setTypedLen(fullText.length);
  };

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      setMusicDuck(false);
      return;
    }

    window.speechSynthesis.cancel();
    const spokenText = `${carta.saludo}. ${carta.cuerpo}. ${carta.despedida}. Con cariño, ${carta.firma || 'Papá Noel'}.`;
    const utter = new SpeechSynthesisUtterance(spokenText);
    utter.lang = 'es-ES';
    utter.rate = 0.96;
    utter.pitch = 0.9;

    const voices = window.speechSynthesis.getVoices?.() || [];
    const spanishVoice =
      voices.find((v) => /^es-(PE|MX|ES|AR|US)/i.test(v.lang)) ||
      voices.find((v) => /^es/i.test(v.lang));
    if (spanishVoice) utter.voice = spanishVoice;

    setMusicDuck(true);
    setSpeaking(true);

    utter.onend = () => {
      setSpeaking(false);
      setMusicDuck(false);
    };
    utter.onerror = () => {
      setSpeaking(false);
      setMusicDuck(false);
    };

    window.speechSynthesis.speak(utter);
  };

  const handleSavePng = () => {
    downloadPostcardPng({
      carta,
      mensajeOriginal,
      destino,
      sede,
      fechaLabel,
      guardianName,
      esLegendaria,
    });
  };

  const visibleSlice = fullText.slice(0, typedLen);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#0f3832] border border-[#c89b3c]/60 px-3 py-1 text-xs font-semibold text-[#fbbf24]">
          {esLegendaria ? (
            <Crown className="w-3.5 h-3.5" strokeWidth={1.75} />
          ) : (
            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
          )}
          <span>
            {esLegendaria ? 'Carta Legendaria' : 'Bengala enviada'} · {puntaje}/100 pts
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9b1c2c]/12 border border-[#9b1c2c]/35 px-2.5 py-1 text-[11px] font-bold text-[#8b1e2d]">
          <Stamp className="w-3.5 h-3.5" strokeWidth={1.75} />
          Mis Estampillas: {Math.min(5, stampCount || 1)}/5
        </span>
      </div>

      {/* Parchment Postcard */}
      <div className="relative rounded-2xl border-2 border-[#c89b3c] bg-gradient-to-br from-[#fffaf0] via-[#f7ecd2] to-[#efe1bf] p-4 sm:p-5 text-[#2d1e12] shadow-inner">
        {/* Circular destination postal stamp */}
        <div
          aria-hidden="true"
          className="hidden sm:flex flex-col items-center justify-center w-20 h-20 rounded-full border-2 border-[#9b1c2c]/70 text-[#9b1c2c] rotate-[-12deg] absolute top-3 right-3 text-center leading-tight pointer-events-none select-none"
        >
          <span className="text-[9px] font-bold tracking-wide uppercase">Postal</span>
          <span className="font-editorial text-xs font-bold">{carta?.codigoPostal || 'NP-2026'}</span>
          <span className="text-[9px] font-semibold">{fechaLabel || '25 dic'}</span>
        </div>

        <div className="sm:pr-24 min-h-[140px]">
          <p className="font-editorial text-sm sm:text-base leading-relaxed whitespace-pre-line text-[#2d1e12]">
            {visibleSlice}
            {!isDone && (
              <span className="inline-block w-1.5 h-4 bg-[#9b1c2c] ml-0.5 align-middle animate-pulse" />
            )}
          </p>
        </div>

        {isDone && (
          <p className="mt-3 pt-2 border-t border-[#9b1c2c]/20 font-editorial font-bold text-sm text-[#8b1e2d]">
            — {carta?.firma || guardianName || 'Papá Noel'}
          </p>
        )}

        {!isDone && (
          <button
            type="button"
            onClick={handleRevealAll}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#8b1e2d] hover:underline cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            Mostrar completo
          </button>
        )}
      </div>

      {/* Action buttons once letter is ready */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleSavePng}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0f3832] hover:bg-[#144a42] text-[#fffbeb] border border-[#c89b3c]/55 px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors"
        >
          <Download className="w-4 h-4 text-[#fbbf24]" strokeWidth={1.75} />
          <span>Guardar carta en PNG</span>
        </button>

        <button
          type="button"
          onClick={handleToggleSpeech}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold cursor-pointer border transition-colors ${
            speaking
              ? 'bg-[#9b1c2c] text-[#fffbeb] border-[#9b1c2c]'
              : 'bg-[#fdf6e7] hover:bg-[#f2e4c4] text-[#2d1e12] border-[#c89b3c]'
          }`}
        >
          {speaking ? (
            <>
              <Square className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Detener voz</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-[#9b1c2c]" strokeWidth={1.75} />
              <span>Escuchar voz de Santa</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            onClose?.();
            onOpenMailbox?.();
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#9b1c2c] hover:bg-[#821625] text-[#fffbeb] px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors"
        >
          <Inbox className="w-4 h-4" strokeWidth={1.75} />
          <span>Ver Buzón / Saludos</span>
        </button>
      </div>
    </div>
  );
}
