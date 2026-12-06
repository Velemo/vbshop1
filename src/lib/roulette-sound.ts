let audioContext: AudioContext | null = null;

const getContext = () => {
  if (!audioContext) audioContext = new AudioContext();
  if (audioContext.state === "suspended") void audioContext.resume();
  return audioContext;
};

const tone = (frequency: number, offset: number, duration: number, volume: number) => {
  const context = getContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime + offset;
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.01);
};

/** Deve ser chamado diretamente no clique em GIRAR para o navegador autorizar o som. */
export const primeRouletteSound = () => {
  try { getContext(); } catch { /* A roleta continua funcional sem áudio. */ }
};

export const playRouletteTick = (progress = 0) => {
  try { tone(320 + progress * 180, 0, 0.035, 0.025); } catch { /* Sem áudio disponível. */ }
};

export const playRouletteWin = () => {
  try {
    tone(523.25, 0, 0.16, 0.06);
    tone(659.25, 0.13, 0.18, 0.06);
    tone(783.99, 0.27, 0.28, 0.07);
  } catch { /* Sem áudio disponível. */ }
};

export const closeRouletteSound = () => {
  const context = audioContext;
  audioContext = null;
  if (context) void context.close();
};
