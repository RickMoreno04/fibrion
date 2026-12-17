import sharp from 'sharp'

const OUT = 'public/art'

/**
 * Pure, razor-sharp 16-bit pixel-art AWS Server Room renderer for `canopy` (Singapore starting hall).
 * Drawn natively on an integer pixel grid (520x260 wide -> 4x = 2080x1040; 225x375 mobile -> 4x = 900x1500)
 * using 3D->2D 1-point perspective projection so every server rack, 1U blade, blinking LED, overhead
 * cable tray, raised floor tile, and circular launch pad is 100% crisp with zero blur.
 */
function renderNormalServerRoom(pw, ph, portrait) {
  const buf = Buffer.alloc(pw * ph * 3)

  // Fast pixel & primitive helpers
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
  const blendPx = (x, y, r, g, b, a = 1) => {
    const ix = x | 0
    const iy = y | 0
    if (ix < 0 || ix >= pw || iy < 0 || iy >= ph) return
    const i = (iy * pw + ix) * 3
    if (a >= 0.999) {
      buf[i] = clamp(Math.round(r), 0, 255)
      buf[i + 1] = clamp(Math.round(g), 0, 255)
      buf[i + 2] = clamp(Math.round(b), 0, 255)
    } else {
      const ia = 1 - a
      buf[i] = clamp(Math.round(buf[i] * ia + r * a), 0, 255)
      buf[i + 1] = clamp(Math.round(buf[i + 1] * ia + g * a), 0, 255)
      buf[i + 2] = clamp(Math.round(buf[i + 2] * ia + b * a), 0, 255)
    }
  }
  const addPx = (x, y, r, g, b, a = 1) => {
    const ix = x | 0
    const iy = y | 0
    if (ix < 0 || ix >= pw || iy < 0 || iy >= ph) return
    const i = (iy * pw + ix) * 3
    buf[i] = clamp(Math.round(buf[i] + r * a), 0, 255)
    buf[i + 1] = clamp(Math.round(buf[i + 1] + g * a), 0, 255)
    buf[i + 2] = clamp(Math.round(buf[i + 2] + b * a), 0, 255)
  }

  // Ordered 4x4 Bayer matrix for clean 16-bit pixel dithering
  const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ]
  const dither = (x, y, t) => t + (BAYER[y & 3][x & 3] / 16 - 0.5) * 0.08

  // 3D Camera & Perspective Projection
  // World coordinates: X right, Y height above floor (0 = floor, H = ceiling), Z depth into room
  const camY = 1.55
  const aisleHalfW = portrait ? 1.55 : 1.75
  const ceilH = portrait ? 4.35 : 3.95
  const roomDepth = 22.0
  // Focal length calibrated so launch pad at (0, 0, padZ) projects to exact 64.5% down from top!
  const focal = portrait ? ph * 0.88 : ph * 1.04
  const cx = pw * 0.5
  const horizonY = ph * (portrait ? 0.445 : 0.435)

  // Solve padZ so (0, 0.08, padZ) projects to exact 64.5% from top
  const targetPadY = ph * 0.645
  const padZ = ((camY - 0.08) * focal) / (targetPadY - horizonY)

  const proj = (wx, wy, wz) => {
    const z = Math.max(0.2, wz)
    return {
      x: cx + (wx * focal) / z,
      y: horizonY + ((camY - wy) * focal) / z,
      s: focal / z,
    }
  }

  // Deterministic PRNG for server rack LED patterns
  let seed = 202604
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }

  // Helper: fill convex quad in screen space with crisp pixel edges
  function fillQuad(pts, colorFn) {
    let minX = pw,
      maxX = 0,
      minY = ph,
      maxY = 0
    for (const p of pts) {
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y
      if (p.y > maxY) maxY = p.y
    }
    const x0 = Math.max(0, Math.floor(minX))
    const x1 = Math.min(pw - 1, Math.ceil(maxX))
    const y0 = Math.max(0, Math.floor(minY))
    const y1 = Math.min(ph - 1, Math.ceil(maxY))
    const cross = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax)
    const sign = cross(pts[0].x, pts[0].y, pts[1].x, pts[1].y, pts[2].x, pts[2].y) >= 0 ? 1 : -1

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5
        const py = y + 0.5
        let inside = true
        for (let k = 0; k < 4; k++) {
          const a = pts[k]
          const b = pts[(k + 1) & 3]
          if (cross(a.x, a.y, b.x, b.y, px, py) * sign < -0.001) {
            inside = false
            break
          }
        }
        if (inside) {
          const c = colorFn(x, y)
          if (c) blendPx(x, y, c[0], c[1], c[2], c[3] ?? 1)
        }
      }
    }
  }

  function drawLine(x0, y0, x1, y1, r, g, b, a = 1, thick = 1) {
    const dx = x1 - x0
    const dy = y1 - y0
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))))
    for (let s = 0; s <= steps; s++) {
      const x = Math.round(x0 + (dx * s) / steps)
      const y = Math.round(y0 + (dy * s) / steps)
      if (thick <= 1) {
        blendPx(x, y, r, g, b, a)
      } else {
        for (let oy = 0; oy < thick; oy++) {
          for (let ox = 0; ox < thick; ox++) {
            blendPx(x + ox, y + oy, r, g, b, a)
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 1. BASE BACKDROP + CEILING + RAISED SERVER-ROOM FLOOR (pixel raycast!)
  // -------------------------------------------------------------------------
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      if (y > horizonY) {
        // Raycast onto floor plane wy = 0
        const dy = Math.max(0.5, y - horizonY)
        const wz = (camY * focal) / dy
        const wx = ((x + 0.5 - cx) * wz) / focal
        if (wz > roomDepth) {
          blendPx(x, y, 10, 14, 21)
          continue
        }
        const fog = clamp(1 - wz / (roomDepth * 1.15), 0.18, 1)

        // Raised perforated data-center floor tiles (0.65m square grid)
        const tileSize = 0.68
        const tx = Math.floor((wx + 50) / tileSize)
        const tz = Math.floor(wz / tileSize)
        const fx = ((wx + 50) % tileSize) / tileSize
        const fz = (wz % tileSize) / tileSize
        const isGrout = fx < 0.045 || fz < 0.045

        // Subtle checkerboard slate tone + crisp tile grout
        const checker = (tx + tz) & 1
        let r = (checker ? 21 : 17) * fog
        let g = (checker ? 28 : 23) * fog
        let b = (checker ? 38 : 32) * fog

        // Perforated cold-aisle floor vent dots down the middle tiles
        if (Math.abs(wx) < aisleHalfW * 0.72 && fx > 0.18 && fx < 0.82 && fz > 0.18 && fz < 0.82) {
          const dotX = Math.floor(fx * 8)
          const dotZ = Math.floor(fz * 8)
          if (((dotX + dotZ) & 1) === 0 && wz < 12) {
            r *= 0.86
            g *= 0.86
            b *= 0.88
          }
        }

        if (isGrout) {
          r = 9 * fog
          g = 13 * fog
          b = 18 * fog
        }

        // Subtle dithered floor reflection of central cyan/teal ceiling lights
        const centerGlow = Math.exp(-(wx * wx) / 0.85) * 0.22 * fog
        r += centerGlow * 28
        g += centerGlow * 86
        b += centerGlow * 105

        // Glowing recessed AWS orange + cyan fiber conduit rails lining the aisle edges!
        const distFromWall = aisleHalfW - Math.abs(wx)
        if (distFromWall >= 0.06 && distFromWall <= 0.15) {
          // Crisp cyan inner edge rail
          r = 46 * fog + 10
          g = 212 * fog + 20
          b = 225 * fog + 20
        } else if (distFromWall >= 0.22 && distFromWall <= 0.30) {
          // Crisp warm AWS-orange floor fiber strip
          r = 250 * fog + 10
          g = 122 * fog + 8
          b = 34 * fog
        } else if (distFromWall > 0.0 && distFromWall < 0.55) {
          // Soft dithered floor reflection of the orange & cyan floor rails
          const oGlow = Math.exp(-Math.pow((distFromWall - 0.26) / 0.14, 2)) * 0.38 * fog
          const cGlow = Math.exp(-Math.pow((distFromWall - 0.10) / 0.12, 2)) * 0.32 * fog
          if (dither(x, y, oGlow) > 0.08) {
            r += oGlow * 160
            g += oGlow * 66
            b += oGlow * 16
          }
          if (dither(x, y, cGlow) > 0.08) {
            r += cGlow * 25
            g += cGlow * 145
            b += cGlow * 160
          }
        }

        // Launch pad ambient glow pool on the reflective raised floor around padZ
        const dxPad = wx
        const dzPad = (wz - padZ) * 0.92
        const rPad = Math.hypot(dxPad, dzPad)
        if (rPad < 1.95) {
          const padHalo = Math.exp(-(rPad * rPad) / 1.15) * 0.52
          if (dither(x, y, padHalo) > 0.05) {
            r += padHalo * 34
            g += padHalo * 155
            b += padHalo * 175
          }
          // Subtle warm orange under-rim bounce right outside pad edge
          const rimRing = Math.exp(-Math.pow((rPad - 0.88) / 0.26, 2)) * 0.42
          r += rimRing * 185
          g += rimRing * 74
          b += rimRing * 18
        }

        // Quantize gently to keep crisp 16-bit palette feel
        blendPx(x, y, Math.round(r / 4) * 4, Math.round(g / 4) * 4, Math.round(b / 4) * 4)
      } else {
        // Raycast onto dark industrial data-center ceiling (wy = ceilH)
        const dy = Math.max(0.5, horizonY - y)
        const wz = ((ceilH - camY) * focal) / dy
        const wx = ((x + 0.5 - cx) * wz) / focal
        if (wz > roomDepth) {
          blendPx(x, y, 8, 11, 17)
          continue
        }
        const fog = clamp(1 - wz / (roomDepth * 1.1), 0.22, 1)
        let r = 11 * fog
        let g = 15 * fog
        let b = 22 * fog

        // Overhead dark steel cable-ladder trays running lengthwise along left & right ceiling
        const absX = Math.abs(wx)
        if (absX > aisleHalfW * 0.35 && absX < aisleHalfW * 0.82) {
          const rung = (wz * 2.4) % 1
          const rail = absX < aisleHalfW * 0.42 || absX > aisleHalfW * 0.75
          if (rail || rung < 0.16) {
            r = 25 * fog
            g = 34 * fog
            b = 46 * fog
          } else {
            // Subtle bundled fiber cables inside tray
            r = 16 * fog
            g = 24 * fog
            b = 34 * fog
          }
        }

        // Clean recessed cold-aisle ceiling light bars spaced along depth (dimmed in upper-center HUD zone!)
        const bayMod = wz % 2.8
        if (absX < aisleHalfW * 0.24 && bayMod > 0.85 && bayMod < 1.32 && wz > 3.6) {
          const dim = wz < 7.0 ? 0.65 : 1.0
          r = 58 * fog * dim
          g = 186 * fog * dim
          b = 205 * fog * dim
        }

        // Cross ceiling steel joists every 2.8m
        if (bayMod < 0.22) {
          r = 20 * fog
          g = 27 * fog
          b = 38 * fog
        }

        blendPx(x, y, Math.round(r / 4) * 4, Math.round(g / 4) * 4, Math.round(b / 4) * 4)
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. FAR BACK WALL & CLEAN SERVER-CORE SECURITY DOORWAY (at z = roomDepth)
  // -------------------------------------------------------------------------
  {
    const z = roomDepth
    const pTL = proj(-aisleHalfW, ceilH, z)
    const pTR = proj(aisleHalfW, ceilH, z)
    const pBR = proj(aisleHalfW, 0, z)
    const pBL = proj(-aisleHalfW, 0, z)
    fillQuad([pTL, pTR, pBR, pBL], (x, y) => {
      const panel = ((x + y) & 1) === 0 ? 1 : 0
      return [12 + panel, 17 + panel, 25 + panel]
    })

    // Framed data-center security double-door at the end of the aisle
    const dw = aisleHalfW * 0.48
    const dh = 2.45
    const dTL = proj(-dw, dh, z - 0.05)
    const dTR = proj(dw, dh, z - 0.05)
    const dBR = proj(dw, 0, z - 0.05)
    const dBL = proj(-dw, 0, z - 0.05)
    fillQuad([dTL, dTR, dBR, dBL], () => [20, 27, 38])
    // Tall security vision-glass slits on both double doors with faint warm back-hallway glow
    for (const ds of [-1, 1]) {
      const gX0 = ds * dw * 0.22
      const gX1 = ds * dw * 0.68
      const minX = Math.min(gX0, gX1)
      const maxX = Math.max(gX0, gX1)
      fillQuad(
        [proj(minX, dh * 0.86, z - 0.06), proj(maxX, dh * 0.86, z - 0.06), proj(maxX, dh * 0.42, z - 0.06), proj(minX, dh * 0.42, z - 0.06)],
        () => [34, 48, 64]
      )
    }
    // Security door center split & soft cyan doorway trim
    const dMidT = proj(0, dh, z - 0.06)
    const dMidB = proj(0, 0, z - 0.06)
    drawLine(dMidT.x, dMidT.y, dMidB.x, dMidB.y, 9, 12, 18)
    drawLine(dTL.x, dTL.y, dTR.x, dTR.y, 48, 200, 214)
    drawLine(dTL.x, dTL.y, dBL.x, dBL.y, 40, 152, 168)
    drawLine(dTR.x, dTR.y, dBR.x, dBR.y, 40, 152, 168)
    // Status beacon above far core doorway
    const bL = proj(-0.24, dh + 0.16, z - 0.06)
    const bR = proj(0.24, dh + 0.16, z - 0.06)
    drawLine(bL.x, bL.y, bR.x, bR.y, 252, 132, 38, 1, 2)
  }

  // -------------------------------------------------------------------------
  // 3. TOWERING 42U AWS SERVER RACK CABINETS (Left & Right Aisle Walls)
  //    Drawn back-to-front so foreground cabinets cleanly occlude deeper ones!
  // -------------------------------------------------------------------------
  const rackCount = 11
  const rackPitch = 1.85
  const rackGap = 0.14
  const rackH = ceilH - 0.18

  for (let idx = rackCount - 1; idx >= 0; idx--) {
    const zNear = 1.15 + idx * rackPitch
    const zFar = zNear + rackPitch - rackGap
    if (zNear > roomDepth - 0.4) continue

    const fog = clamp(1 - zNear / (roomDepth * 1.12), 0.25, 1)

    for (const side of [-1, 1]) {
      const wxFront = side * aisleHalfW
      const wxRecess = side * (aisleHalfW + 0.18)

      // 3a. Dark steel cabinet side-return pillar (gives genuine 3D depth between racks!)
      const sTL = proj(wxFront, rackH, zNear)
      const sTR = proj(wxRecess, rackH, zNear)
      const sBR = proj(wxRecess, 0, zNear)
      const sBL = proj(wxFront, 0, zNear)
      fillQuad([sTL, sTR, sBR, sBL], () => [
        Math.round(30 * fog),
        Math.round(39 * fog),
        Math.round(51 * fog),
      ])

      // 3b. Main 42U server cabinet front face
      const pNF_T = proj(wxFront, rackH, zNear)
      const pFF_T = proj(wxFront, rackH, zFar)
      const pFF_B = proj(wxFront, 0, zFar)
      const pNF_B = proj(wxFront, 0, zNear)

      // Outer cabinet steel frame
      fillQuad([pNF_T, pFF_T, pFF_B, pNF_B], () => [
        Math.round(24 * fog),
        Math.round(32 * fog),
        Math.round(43 * fog),
      ])

      // Recessed inner dark server bay (where individual 1U/2U server blades live)
      const zIn0 = zNear + 0.10
      const zIn1 = zFar - 0.10
      const bNT = proj(wxFront, rackH - 0.12, zIn0)
      const bFT = proj(wxFront, rackH - 0.12, zIn1)
      const bFB = proj(wxFront, 0.18, zIn1)
      const bNB = proj(wxFront, 0.18, zIn0)
      fillQuad([bNT, bFT, bFB, bNB], () => [
        Math.round(10 * fog),
        Math.round(14 * fog),
        Math.round(20 * fog),
      ])

      // Individual crisp 1U / 2U server blades stacked vertically inside every cabinet!
      const uSlots = 16
      const yBottom = 0.24
      const yTop = rackH - 0.18
      const slotH = (yTop - yBottom) / uSlots

      for (let u = 0; u < uSlots; u++) {
        const y0 = yBottom + u * slotH + 0.025
        const y1 = yBottom + (u + 1) * slotH - 0.025
        const uNT = proj(wxFront, y1, zIn0 + 0.04)
        const uFT = proj(wxFront, y1, zIn1 - 0.04)
        const uFB = proj(wxFront, y0, zIn1 - 0.04)
        const uNB = proj(wxFront, y0, zIn0 + 0.04)

        // Alternate rich server chassis types: NVMe drive arrays, network switches, & compute blades!
        const bladeType = (u + idx * 3) % 5
        const baseShade = bladeType === 0 ? 25 : bladeType === 2 ? 21 : 18
        fillQuad([uNT, uFT, uFB, uNB], (x, y) => {
          // Crisp pixel drive-bay vent texture on foreground cabinets
          const vent = idx < 4 && (x % 3 === 0 || ((x + y) & 1) === 0) ? -4 : 0
          return [
            Math.round((baseShade + vent) * fog),
            Math.round((baseShade + 7 + vent) * fog),
            Math.round((baseShade + 15 + vent) * fog),
          ]
        })

        // Crisp 1px top bezel highlight & dark bottom seam on closer blades
        if (idx < 6) {
          drawLine(uNT.x, uNT.y, uFT.x, uFT.y, 46 * fog, 62 * fog, 80 * fog, 0.9)
          drawLine(uNB.x, uNB.y, uFB.x, uFB.y, 8, 11, 16, 0.95)
        }

        // Foreground rack drive-bay vertical dividers (idx < 3)
        if (idx < 3) {
          const slots = bladeType === 0 ? 8 : 6
          for (let d = 1; d < slots; d++) {
            const dz = zIn0 + 0.05 + ((zIn1 - zIn0 - 0.10) * d) / slots
            const dpT = proj(wxFront, y1 - 0.015, dz)
            const dpB = proj(wxFront, y0 + 0.015, dz)
            drawLine(dpT.x, dpT.y, dpB.x, dpB.y, 11, 15, 22, 0.85)
          }
        }

        // Crisp blinking pixel LEDs (dense realistic switch/storage activity clusters!)
        const ledCount = idx < 2 ? 11 : idx < 4 ? 7 : idx < 7 ? 4 : 2
        for (let l = 0; l < ledCount; l++) {
          const rVal = rand()
          if (rVal > 0.68) continue
          const tZ = 0.08 + (l / Math.max(1, ledCount)) * 0.82
          const lz = zIn0 + 0.06 + (zIn1 - zIn0 - 0.12) * tZ
          const ly = (y0 + y1) * 0.5 + (l % 2 === 0 ? 0.01 : -0.01)
          const lp = proj(wxFront, ly, lz)
          let cr = 255,
            cg = 138,
            cb = 36
          if (rVal < 0.28) {
            cr = 62
            cg = 232
            cb = 245
          } else if (rVal < 0.42) {
            cr = 66
            cg = 228
            cb = 138
          } else if (rVal < 0.52) {
            cr = 255
            cg = 204
            cb = 82
          }
          const lx = Math.round(lp.x)
          const lyPx = Math.round(lp.y)
          blendPx(lx, lyPx, cr * fog + 20, cg * fog + 10, cb * fog + 8)
          if (idx < 2 && rVal > 0.48 && rVal < 0.58) {
            blendPx(lx + (side < 0 ? 1 : -1), lyPx, cr * fog, cg * fog, cb * fog)
          }
        }
      }

      // 3c. Crisp cabinet outer outline & vertical structural frame trim
      drawLine(pNF_T.x, pNF_T.y, pNF_B.x, pNF_B.y, 12, 16, 23)
      drawLine(pFF_T.x, pFF_T.y, pFF_B.x, pFF_B.y, 9, 13, 19)
      drawLine(pNF_T.x, pNF_T.y, pFF_T.x, pFF_T.y, 38 * fog, 50 * fog, 64 * fog)

      // Sleek vertical cyan & orange rack-status accent light strips on every 2nd bay frame!
      if (idx % 2 === 0 && idx < 8) {
        const stripZ = zNear + 0.03
        const isOrange = idx % 4 === 2
        const stTop = proj(wxFront - side * 0.03, 1.38, stripZ)
        const stBot = proj(wxFront - side * 0.03, 0.24, stripZ)
        const sr = isOrange ? 255 : 54
        const sg = isOrange ? 124 : 226
        const sb = isOrange ? 34 : 232
        drawLine(stTop.x, stTop.y, stBot.x, stBot.y, sr * fog, sg * fog, sb * fog, 1, idx < 2 ? 2 : 1)
        // Subtle 1px bloom beside the light strip
        drawLine(stTop.x - side, stTop.y, stBot.x - side, stBot.y, sr * fog, sg * fog, sb * fog, 0.35)
      }
    }

    // 3d. Clean structural cold-aisle steel gantry arches framing every 2nd server bay!
    if (idx % 2 === 1 && idx < 9) {
      const gz = zNear - 0.06
      const gL_B = proj(-aisleHalfW + 0.04, 0, gz)
      const gL_T = proj(-aisleHalfW + 0.04, ceilH - 0.14, gz)
      const gL_C = proj(-aisleHalfW * 0.62, ceilH - 0.02, gz)
      const gR_C = proj(aisleHalfW * 0.62, ceilH - 0.02, gz)
      const gR_T = proj(aisleHalfW - 0.04, ceilH - 0.14, gz)
      const gR_B = proj(aisleHalfW - 0.04, 0, gz)

      const thick = idx <= 2 ? 2 : 1
      // Dark brushed-steel gantry beam
      const br = 36 * fog
      const bg = 48 * fog
      const bb = 62 * fog
      drawLine(gL_B.x, gL_B.y, gL_T.x, gL_T.y, br, bg, bb, 1, thick)
      drawLine(gL_T.x, gL_T.y, gL_C.x, gL_C.y, br + 10, bg + 14, bb + 18, 1, thick)
      drawLine(gL_C.x, gL_C.y, gR_C.x, gR_C.y, br + 6, bg + 10, bb + 14, 1, thick)
      drawLine(gR_C.x, gR_C.y, gR_T.x, gR_T.y, br + 10, bg + 14, bb + 18, 1, thick)
      drawLine(gR_T.x, gR_T.y, gR_B.x, gR_B.y, br, bg, bb, 1, thick)

      // Subtle glowing teal edge trace along the inner gantry chamfer (clean modern DC look!)
      const tr = 42 * fog
      const tg = 204 * fog
      const tb = 216 * fog
      drawLine(gL_T.x + 1, gL_T.y + 1, gL_C.x, gL_C.y + 1, tr, tg, tb, 0.72)
      drawLine(gR_T.x - 1, gR_T.y + 1, gR_C.x, gR_C.y + 1, tr, tg, tb, 0.72)
    }
  }

  // -------------------------------------------------------------------------
  // 3.5 FLOOR FIBER-OPTIC FEEDER CONDUITS CONNECTING RACKS TO LAUNCH PAD
  // -------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    // Cyan fiber line feeding from side rail straight into launch pad
    const f0 = proj(side * (aisleHalfW - 0.11), 0.01, padZ + 0.12)
    const f1 = proj(side * 1.12, 0.01, padZ + 0.12)
    const f2 = proj(side * 0.92, 0.02, padZ)
    drawLine(f0.x, f0.y, f1.x, f1.y, 56, 224, 238, 0.95, 1)
    drawLine(f1.x, f1.y, f2.x, f2.y, 56, 224, 238, 0.95, 1)

    // Warm AWS-orange power conduit feeding parallel from side rail to launch pad
    const p0 = proj(side * (aisleHalfW - 0.26), 0.01, padZ - 0.16)
    const p1 = proj(side * 1.06, 0.01, padZ - 0.16)
    const p2 = proj(side * 0.88, 0.02, padZ - 0.04)
    drawLine(p0.x, p0.y, p1.x, p1.y, 250, 126, 36, 0.95, 1)
    drawLine(p1.x, p1.y, p2.x, p2.y, 250, 126, 36, 0.95, 1)
  }

  // -------------------------------------------------------------------------
  // 4. CRISP 16-BIT PIXEL-ART CIRCULAR LAUNCH PAD (Exact 64.5% down from top!)
  // -------------------------------------------------------------------------
  {
    const padCenter = proj(0, 0.08, padZ)
    const padFloor = proj(0, 0.0, padZ)
    const rx = (0.94 * focal) / padZ
    const ry = rx * 0.255
    const padH = Math.max(4, Math.round(padFloor.y - padCenter.y))
    const px0 = Math.round(padCenter.x)
    const pyTop = Math.round(padCenter.y)

    // 4a. Ground contact shadow directly underneath the launch pad
    for (let dy = -Math.ceil(ry * 1.25); dy <= Math.ceil(ry * 1.35); dy++) {
      for (let dx = -Math.ceil(rx * 1.15); dx <= Math.ceil(rx * 1.15); dx++) {
        const n = (dx * dx) / (rx * rx * 1.18) + (dy * dy) / (ry * ry * 1.22)
        if (n < 1) {
          blendPx(px0 + dx, pyTop + padH + dy, 4, 7, 11, (1 - n) * 0.75)
        }
      }
    }

    // 4b. Cylindrical dark-steel bevel skirt + segmented glowing AWS-orange rim lights!
    for (let step = padH; step >= 0; step--) {
      const y = pyTop + step
      const frac = step / Math.max(1, padH)
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        const nx = dx / rx
        if (Math.abs(nx) > 1) continue
        const edgeY = Math.round(Math.sqrt(Math.max(0, 1 - nx * nx)) * ry)
        const sy = y + edgeY
        // Metallic cylindrical shading across X
        const lit = 0.55 + 0.45 * Math.cos(nx * 1.35)
        let r = 24 * lit
        let g = 32 * lit
        let b = 44 * lit
        // Glowing orange under-lip band near the middle of the skirt
        if (frac > 0.36 && frac < 0.68 && Math.abs(Math.sin(nx * 9.5)) > 0.22) {
          r = 255
          g = 128
          b = 34
        }
        // Crisp 1px dark outline at outer silhouette
        if (step === padH || Math.abs(nx) > 0.96) {
          r = 9
          g = 13
          b = 19
        }
        blendPx(px0 + dx, sy, r, g, b)
      }
    }

    // 4c. Flat glowing pixel-art top deck surface with concentric cyan & orange telemetry rings!
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        const rNorm = Math.hypot(dx / rx, dy / ry)
        if (rNorm > 1.0) continue

        let r, g, b
        if (rNorm > 0.94) {
          // Crisp 1px dark outer bevel border
          r = 12
          g = 18
          b = 26
        } else if (rNorm > 0.85) {
          // Brushed titanium bevel rim
          r = 46
          g = 64
          b = 82
        } else if (rNorm > 0.77) {
          // Bright electric cyan glowing outer telemetry ring!
          r = 68
          g = 236
          b = 244
        } else if (rNorm > 0.68) {
          // Dark recessed channel
          r = 18
          g = 40
          b = 52
        } else if (rNorm > 0.61) {
          // Crisp warm-orange accent ring!
          r = 252
          g = 148
          b = 56
        } else {
          // Glowing dithered cyan-teal center pad surface
          const glow = 1 - (rNorm / 0.61) * 0.48
          const d = dither(px0 + dx, pyTop + dy, glow)
          if (d > 0.82) {
            r = 176
            g = 250
            b = 252
          } else if (d > 0.65) {
            r = 86
            g = 230
            b = 238
          } else if (d > 0.48) {
            r = 44
            g = 184
            b = 198
          } else {
            r = 26
            g = 132
            b = 148
          }
        }
        blendPx(px0 + dx, pyTop + dy, r, g, b)
      }
    }

    // 4d. Soft upward cyan holographic sheen right above the pad rim (matches bridge.webp!)
    for (let dy = 1; dy <= 10; dy++) {
      const a = (1 - dy / 11) * 0.14
      const wSpan = Math.round(rx * (0.78 - dy * 0.01))
      for (let dx = -wSpan; dx <= wSpan; dx++) {
        if (((px0 + dx + pyTop - dy) & 1) === 0) {
          addPx(px0 + dx, pyTop - dy, 72, 232, 245, a)
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 5. SUBTLE EDGE VIGNETTE SO CENTER TITLE & PIP POP CLEANLY
  // -------------------------------------------------------------------------
  for (let y = 0; y < ph; y++) {
    const yf = y / ph
    // Gentle top ceiling darkening so white FIBRION title pops with crisp contrast
    const topDim = yf < 0.28 ? 0.82 + 0.18 * (yf / 0.28) : 1.0
    for (let x = 0; x < pw; x++) {
      const xf = Math.abs(x / pw - 0.5) * 2
      const sideDim = xf > 0.72 ? 1 - (xf - 0.72) * 0.55 : 1.0
      const m = topDim * sideDim
      if (m < 0.999) {
        const i = (y * pw + x) * 3
        buf[i] = Math.round(buf[i] * m)
        buf[i + 1] = Math.round(buf[i + 1] * m)
        buf[i + 2] = Math.round(buf[i + 2] * m)
      }
    }
  }

  return buf
}

async function main() {
  // Exact 4x integer pixel upscaling: 520x260 -> 2080x1040, 225x375 -> 900x1500
  const jobs = [
    { name: 'canopy.webp', pw: 520, ph: 260, outW: 2080, outH: 1040, portrait: false },
    { name: 'canopy-mobile.webp', pw: 225, ph: 375, outW: 900, outH: 1500, portrait: true },
  ]
  for (const job of jobs) {
    const raw = renderNormalServerRoom(job.pw, job.ph, job.portrait)
    const outPath = `${OUT}/${job.name}`
    const info = await sharp(raw, { raw: { width: job.pw, height: job.ph, channels: 3 } })
      .resize(job.outW, job.outH, { kernel: 'nearest' })
      .webp({ lossless: false, quality: 94, nearLossless: true, effort: 5 })
      .toFile(outPath)
    console.log(`${outPath}: ${(info.size / 1024).toFixed(1)} KB (${info.width}x${info.height}) [${job.pw}x${job.ph} -> 4x crisp]`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
