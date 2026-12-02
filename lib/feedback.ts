'use client'

let ctx: AudioContext | null = null

/** Call from a tap handler (iOS only allows audio after a user gesture). */
export function unlockAudio() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* no audio */
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine') {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  const t = ctx.currentTime + start
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.4, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

export type Feedback = 'ok' | 'already' | 'bad'

export function feedback(kind: Feedback) {
  const vib = (p: number[]) => navigator.vibrate?.(p) // Android only; iOS has no web vibration
  if (kind === 'ok') {
    tone(880, 0, 0.12)
    tone(1320, 0.12, 0.18)
    vib([80])
  } else if (kind === 'already') {
    tone(660, 0, 0.15, 'triangle')
    tone(660, 0.22, 0.15, 'triangle')
    vib([80, 80, 80])
  } else {
    tone(220, 0, 0.45, 'square')
    vib([300, 100, 300])
  }
}
