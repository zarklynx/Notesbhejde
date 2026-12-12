import { unzipSync } from 'fflate'

const slidePart = /^ppt\/slides\/slide\d+\.xml$/
const MAX_XML_BYTES = 16 * 1024 * 1024
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const MAX_IMAGES = 5
const imageTypes = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
  gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif', tiff: 'image/tiff',
}

function xml(bytes) {
  if (!bytes) throw new Error('The Office document is missing a required part.')
  const document = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml')
  if (document.getElementsByTagNameNS('*', 'parsererror').length) {
    throw new Error('The Office document contains invalid XML.')
  }
  return document
}

function elements(parent, name) {
  return Array.from(parent.getElementsByTagNameNS('*', name))
}

function paragraphs(document) {
  return elements(document, 'p').map(paragraph => {
    const walker = document.createTreeWalker(paragraph, 1, {
      acceptNode(node) {
        if (node.localName === 'p') return 2
        return ['t', 'tab', 'br'].includes(node.localName) ? 1 : 3
      },
    })
    let text = ''
    for (let node; (node = walker.nextNode());) {
      text += node.localName === 't' ? node.textContent : node.localName === 'tab' ? '\t' : '\n'
    }
    return text.trim()
  }).filter(Boolean).join('\n')
}

function presentationText(parts) {
  const relationships = xml(parts['ppt/_rels/presentation.xml.rels'])
  const slidePaths = new Map(elements(relationships, 'Relationship')
    .filter(link => link.getAttribute('Type')?.endsWith('/slide') && link.getAttribute('TargetMode') !== 'External')
    .map(link => {
      const path = new URL(link.getAttribute('Target'), 'https://document.invalid/ppt/presentation.xml').pathname.slice(1)
      return [link.getAttribute('Id'), path]
    }))
  return elements(xml(parts['ppt/presentation.xml']), 'sldId').map((slide, index) => {
    const relationship = Array.from(slide.attributes).find(attribute => attribute.localName === 'id' && attribute.namespaceURI)
    const path = slidePaths.get(relationship?.value)
    if (!path) throw new Error('The PowerPoint slide order could not be read.')
    const text = paragraphs(xml(parts[path]))
    return text ? '[Slide ' + (index + 1) + ']\n' + text : ''
  }).filter(Boolean).join('\n\n')
}

export function readOfficeNote(bytes, kind) {
  const isWord = kind === 'docx'
  let xmlBytes = 0
  const parts = unzipSync(bytes, { filter(part) {
    const required = isWord ? part.name === 'word/document.xml'
      : part.name === 'ppt/presentation.xml' || part.name === 'ppt/_rels/presentation.xml.rels' || slidePart.test(part.name)
    if (!required) return false
    xmlBytes += part.originalSize
    if (xmlBytes > MAX_XML_BYTES) throw new Error('This Office document is too large to read.')
    return true
  } })
  const text = isWord ? paragraphs(xml(parts['word/document.xml'])) : presentationText(parts)
  if (text.replace(/\[Slide \d+\]/g, '').trim().length >= 20) return { text, images: [] }

  const mediaPrefix = isWord ? 'word/media/' : 'ppt/media/'
  let imageBytes = 0
  let count = 0
  const media = unzipSync(bytes, { filter(part) {
    if (!part.name.startsWith(mediaPrefix) || !imageTypes[part.name.split('.').at(-1).toLowerCase()]) return false
    if (part.originalSize > MAX_IMAGE_BYTES - imageBytes || count >= MAX_IMAGES) return false
    imageBytes += part.originalSize
    count += 1
    return true
  } })
  const images = Object.entries(media).map(([name, data]) =>
    new Blob([data], { type: imageTypes[name.split('.').at(-1).toLowerCase()] }))
  return { text, images }
}
