/**
 * Menyelesaikan sistem persamaan linear Ax = b menggunakan eliminasi Gauss
 * untuk menghitung matriks homography 3x3 (8 parameter).
 */
function solveLinearSystem(A, b) {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]])

  for (let col = 0; col < n; col++) {
    // Cari pivot terbesar untuk stabilitas numerik
    let maxRow = col
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[maxRow][col])) {
        maxRow = row
      }
    }
    ;[M[col], M[maxRow]] = [M[maxRow], M[col]]

    const pivot = M[col][col]
    if (Math.abs(pivot) < 1e-12) {
      throw new Error('Titik sudut saling bertumpuk atau segaris, tidak dapat meluruskan gambar.')
    }

    for (let j = col; j <= n; j++) {
      M[col][j] /= pivot
    }

    for (let row = 0; row < n; row++) {
      if (row !== col) {
        const factor = M[row][col]
        for (let j = col; j <= n; j++) {
          M[row][j] -= factor * M[col][j]
        }
      }
    }
  }

  return M.map((row) => row[n])
}

/**
 * Menghitung matriks homography inverse (dari koordinat tujuan ke koordinat sumber).
 * srcPts: [{x, y}, ...] urutan: kiri-atas, kanan-atas, kanan-bawah, kiri-bawah
 * dstPts: [{x, y}, ...] urutan sama
 */
function computeHomography(fromPts, toPts) {
  const A = []
  const b = []

  for (let i = 0; i < 4; i++) {
    const x = fromPts[i].x
    const y = fromPts[i].y
    const u = toPts[i].x
    const v = toPts[i].y

    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y])
    b.push(u)
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y])
    b.push(v)
  }

  const h = solveLinearSystem(A, b)
  return [...h, 1]
}

/**
 * Meluruskan perspektif gambar dari 4 titik sudut sumber ke ukuran output (px).
 *
 * @param {HTMLImageElement | HTMLCanvasElement} source - Gambar asli
 * @param {Array<{x: number, y: number}>} corners - 4 titik sudut [TL, TR, BR, BL] dalam koordinat piksel asli
 * @param {number} targetWidth - Lebar hasil output (px)
 * @param {number} targetHeight - Tinggi hasil output (px)
 * @returns {string} Data URL gambar PNG hasil koreksi perspektif
 */
export function warpPerspective(source, corners, targetWidth, targetHeight) {
  const outW = Math.max(1, Math.round(targetWidth))
  const outH = Math.max(1, Math.round(targetHeight))

  const srcW = source.naturalWidth || source.width
  const srcH = source.naturalHeight || source.height

  // Ambil piksel gambar sumber
  const srcCanvas = document.createElement('canvas')
  srcCanvas.width = srcW
  srcCanvas.height = srcH
  const srcCtx = srcCanvas.getContext('2d')
  srcCtx.drawImage(source, 0, 0, srcW, srcH)
  const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data

  // Siapkan kanvas tujuan
  const dstCanvas = document.createElement('canvas')
  dstCanvas.width = outW
  dstCanvas.height = outH
  const dstCtx = dstCanvas.getContext('2d')
  const dstImg = dstCtx.createImageData(outW, outH)
  const dstData = dstImg.data

  const dstCorners = [
    { x: 0, y: 0 },
    { x: outW - 1, y: 0 },
    { x: outW - 1, y: outH - 1 },
    { x: 0, y: outH - 1 },
  ]

  // Inverse mapping: dari setiap piksel output, cari posisi asalnya di gambar sumber
  const H = computeHomography(dstCorners, corners)

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const w = H[6] * x + H[7] * y + H[8]
      const srcX = (H[0] * x + H[1] * y + H[2]) / w
      const srcY = (H[3] * x + H[4] * y + H[5]) / w

      const dstIdx = (y * outW + x) * 4

      if (srcX >= 0 && srcX < srcW - 1 && srcY >= 0 && srcY < srcH - 1) {
        const x0 = Math.floor(srcX)
        const y0 = Math.floor(srcY)
        const dx = srcX - x0
        const dy = srcY - y0

        const i00 = (y0 * srcW + x0) * 4
        const i10 = (y0 * srcW + (x0 + 1)) * 4
        const i01 = ((y0 + 1) * srcW + x0) * 4
        const i11 = ((y0 + 1) * srcW + (x0 + 1)) * 4

        const w00 = (1 - dx) * (1 - dy)
        const w10 = dx * (1 - dy)
        const w01 = (1 - dx) * dy
        const w11 = dx * dy

        dstData[dstIdx] =
          srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11
        dstData[dstIdx + 1] =
          srcData[i00 + 1] * w00 +
          srcData[i10 + 1] * w10 +
          srcData[i01 + 1] * w01 +
          srcData[i11 + 1] * w11
        dstData[dstIdx + 2] =
          srcData[i00 + 2] * w00 +
          srcData[i10 + 2] * w10 +
          srcData[i01 + 2] * w01 +
          srcData[i11 + 2] * w11
        dstData[dstIdx + 3] = 255
      } else {
        dstData[dstIdx] = 255
        dstData[dstIdx + 1] = 255
        dstData[dstIdx + 2] = 255
        dstData[dstIdx + 3] = 255
      }
    }
  }

  dstCtx.putImageData(dstImg, 0, 0)
  return dstCanvas.toDataURL('image/png')
}