import { aiFetch } from './masterji/aiClient'

const MAX_FILE_SIZE = 20 * 1024 * 1024
const MAX_NOTE_LENGTH = 28000

const documentTypes = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}
const imageExtensions = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif', svg: 'image/svg+xml',
  heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff',
}

export function normalizeNoteFile(file) {
  if (!file || file.type.startsWith('image/') || Object.values(documentTypes).includes(file.type)) return file
  const extension = file.name.split('.').at(-1).toLowerCase()
  const type = documentTypes[extension] || imageExtensions[extension]
  return type ? new File([file], file.name, { type, lastModified: file.lastModified }) : file
}

async function imageText(image) {
  const url = URL.createObjectURL(image)
  const source = new Image()
  const canvas = document.createElement('canvas')
  try {
    source.src = url
    try {
      await source.decode()
    } catch {
      throw new Error('This image could not be opened. Try a JPEG, PNG, or WebP copy.')
    }
    const scale = Math.min(1, 2400 / Math.max(source.naturalWidth, source.naturalHeight))
    canvas.width = Math.max(1, Math.round(source.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(source.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    const response = await aiFetch('/api/masterji/ocr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: canvas.toDataURL('image/jpeg', 0.85) }),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Could not read the image.')
    const text = typeof result.text === 'string' ? result.text.trim() : ''
    return text && !/^\[(?:no readable text|unreadable)\]$/i.test(text) ? text : ''
  } finally {
    URL.revokeObjectURL(url)
    canvas.width = 0
    canvas.height = 0
  }
}

async function fileText(file) {
  if (file.type === documentTypes.pdf) {
    const url = URL.createObjectURL(file)
    try {
      const { readPdfText } = await import('./masterji/pdfText')
      return await readPdfText(url)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  if (file.type.startsWith('image/')) return imageText(file)
  const kind = Object.keys(documentTypes).find(extension => documentTypes[extension] === file.type)
  if (!kind) throw new Error('Supported files are PDF, DOCX, PPTX, and images.')

  const { readOfficeNote } = await import('./officeNoteText')
  let document
  try {
    document = readOfficeNote(new Uint8Array(await file.arrayBuffer()), kind)
  } catch (error) {
    if (error.message === 'This Office document is too large to read.') throw error
    throw new Error('Could not read this ' + kind.toUpperCase() + ' file. Open it and save an unprotected copy, then try again.')
  }
  const text = [document.text]
  for (const image of document.images) {
    text.push(await imageText(image))
  }
  return text.filter(Boolean).join('\n\n')
}

export async function readNoteFile(file) {
  if (!file) throw new Error('Paste the note text or upload a PDF, DOCX, PPTX, or image.')
  if (file.size > MAX_FILE_SIZE) throw new Error('Please use a file smaller than 20 MB.')
  const text = (await fileText(file)).trim()
  if (!text) throw new Error('No readable text was found. Upload a clearer copy or paste the note text.')
  if (text.length > MAX_NOTE_LENGTH) throw new Error('This file has too much text to validate at once. Please use a shorter file.')
  return text
}
