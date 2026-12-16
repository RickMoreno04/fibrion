export type Mood = 'idle' | 'travel' | 'happy' | 'sad'
type Pen = CanvasRenderingContext2D

// Pip is drawn on a 36px grid. Move the tail, paws, face and aerial independently.
export function pip(ctx: Pen, x: number, y: number, scale: number, t: number, mood: Mood) {
  const ink = '#100f0f',
    shade = '#807b76',
    mid = '#d7d6d4',
    white = '#fffcf0',
    pink = '#ff779a',
    teal = '#ff8727',
    blue = '#b43606',
    gold = '#ffbc42'
  const happy = mood === 'happy',
    sad = mood === 'sad',
    flying = mood === 'travel'
  const beat = Math.sin(t * 5)
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.scale(scale, scale)
  function rect(c: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  function pair(c: string, x: number, y: number, w: number, h: number) {
    rect(c, x, y, w, h)
    rect(c, -x - w, y, w, h)
  }
  // Tail with a bright striped tip
  const curl = Math.round(beat * 2)
  rect(ink, 6, 6, 9, 6)
  rect(ink, 11, 3 + curl, 6, 7 - curl)
  rect(ink, 12, 1 + curl, 5, 4)
  rect(shade, 8, 7, 6, 3)
  rect(mid, 12, 4 + curl, 3, 5 - curl)
  rect(white, 13, 2 + curl, 3, 3)
  rect(teal, 12, 5 + curl, 4, 2)
  // Two little boots, jacket and mittens
  for (const sign of [-1, 1]) {
    ctx.save()
    ctx.scale(sign, 1)
    const foot = !flying ? 0 : Math.round(sign * beat)
    rect(ink, 1, 10 + foot, 6, 5)
    rect(shade, 2, 11 + foot, 4, 3)
    rect(white, 2, 12 + foot, 3, 1)
    const wave = happy && sign === 1 ? Math.round(beat) - 4 : 0
    rect(ink, 6, 6 + wave, 5, 5)
    rect(mid, 7, 7 + wave, 3, 3)
    rect(white, 7, 7 + wave, 3, 2)
    ctx.restore()
  }
  rect(ink, -7, 3, 14, 9)
  rect(mid, -5, 6, 10, 5)
  rect(white, -4, 6, 8, 4)
  rect(blue, -7, 5, 14, 2)
  rect(teal, -7, 5, 14, 1)
  rect(ink, -2, 6, 4, 4)
  rect(gold, -1, 7, 2, 2)
  rect(white, -1, 7, 1, 1)
  // Helmet and ears
  ctx.translate(0, sad ? 1 : 0)
  pair(ink, 7, -13, 4, 7)
  pair(ink, 5, -11, 6, 6)
  pair(ink, 9, -12, 3, 10)
  rect(ink, -9, -10, 18, 15)
  rect(ink, -12, -6, 24, 9)
  rect(ink, -13, -4, 26, 5)
  rect(ink, -10, 0, 20, 4)
  rect(ink, -7, 4, 14, 2)
  pair(white, 8, -12, 2, 5)
  pair(white, 6, -10, 4, 3)
  pair(mid, 10, -11, 1, 7)
  pair(pink, 8, -10, 2, 4)
  pair('#ffb8bc', 7, -9, 1, 2)
  rect(shade, -8, -9, 16, 14)
  rect(mid, -10, -7, 20, 11)
  rect(mid, -11, -6, 22, 8)
  rect(white, -7, -9, 14, 12)
  rect(white, -9, -7, 18, 9)
  rect(white, -10, -6, 20, 6)
  rect(white, -6, 1, 12, 3)
  // Headset
  pair(ink, 10, -5, 4, 7)
  pair(blue, 11, -4, 2, 5)
  pair(teal, 11, -4, 2, 3)
  pair(white, 11, -4, 1, 1)
  // Face
  ctx.translate(flying ? 1 : 0, 0)
  pair(pink, 6, 0, 3, 1)
  pair('#ffb6ba', 6, 1, 2, 1)
  if (happy) {
    pair(ink, 4, -5, 2, 2)
    pair(ink, 3, -4, 1, 2)
    pair(ink, 6, -4, 1, 2)
    rect(ink, -2, 0, 4, 2)
    rect(pink, -1, 1, 2, 1)
  } else if (sad) {
    pair(ink, 3, -3, 4, 1)
    pair(blue, 6, -2, 1, 2)
    rect(ink, -1, 0, 2, 1)
    pair(ink, 1, 1, 1, 1)
  } else {
    if (t > 0 && t % 3.6 < 0.14) pair(ink, 3, -3, 4, 1)
    else {
      pair(ink, 3, -5, 4, 5)
      pair(ink, 4, -6, 2, 1)
      pair(white, 4, -5, 1, 2)
      pair('#c95217', 5, -1, 1, 1)
    }
    rect(ink, -1, 0, 2, 1)
    pair(ink, 1, 1, 2, 1)
    pair(ink, 3, 0, 1, 1)
  }
  ctx.translate(flying ? -1 : 0, 0)
  // Signal beacon
  const tilt = Math.round(Math.sin(t * 4))
  rect(ink, -1, -15, 2, 6)
  rect(ink, -2 + tilt, -17, 4, 4)
  rect(ink, -3 + tilt, -16, 6, 2)
  rect(gold, -1 + tilt, -17, 2, 4)
  rect(gold, -2 + tilt, -16, 4, 2)
  rect(white, tilt - 1, -16, 1, 1)
  ctx.restore()
}
