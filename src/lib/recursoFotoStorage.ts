const KEY_PREFIX = 'reserly_recurso_foto'

export function buildRecursoFotoKey(empresaId: string, biciIdOrCodigo: string): string {
  return `${KEY_PREFIX}_${empresaId}_${biciIdOrCodigo}`
}

export function getRecursoFoto(
  empresaId?: string | null,
  biciId?: string | null,
  codigo?: string | null
): string | null {
  if (!empresaId) return null
  try {
    if (biciId) {
      const byId = localStorage.getItem(buildRecursoFotoKey(empresaId, biciId))
      if (byId) return byId
    }
    if (codigo) {
      const byCode = localStorage.getItem(buildRecursoFotoKey(empresaId, codigo))
      if (byCode) return byCode
    }
  } catch {
    // Ignorar errores de acceso a localStorage
  }
  return null
}

export function setRecursoFoto(
  empresaId: string,
  biciId: string,
  fotoUrl: string | null | undefined,
  codigo?: string | null
): void {
  if (!empresaId || !biciId) return
  try {
    const clean = (fotoUrl || '').trim()
    const keyId = buildRecursoFotoKey(empresaId, biciId)
    if (clean) {
      localStorage.setItem(keyId, clean)
      if (codigo) {
        localStorage.setItem(buildRecursoFotoKey(empresaId, codigo), clean)
      }
    } else {
      localStorage.removeItem(keyId)
      if (codigo) {
        localStorage.removeItem(buildRecursoFotoKey(empresaId, codigo))
      }
    }
  } catch {
    // Ignorar cuota excedida o errores de localStorage
  }
}

export function optimizeImageFileToDataUrl(file: File, maxSize = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado'))
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      if (!result) {
        reject(new Error('Archivo vacío'))
        return
      }
      const img = new Image()
      img.onerror = () => resolve(result)
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(result)
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.82))
        } catch {
          resolve(result)
        }
      }
      img.src = result
    }
    reader.readAsDataURL(file)
  })
}
