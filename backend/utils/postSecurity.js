import fs from 'fs';

export const RESERVED_SLUGS = new Set([
  'category',
  'categories',
  'tag',
  'tags',
  'author',
  'authors',
  'preview',
  'sitemap.xml',
  'rss.xml',
  'new',
  'edit',
  'trash',
  'scheduled',
  'revisions',
  'media',
]);

export const slugify = (input = '') =>
  String(input)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 180);

export const isSafeUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const isAllowedIframeSrc = (src) => {
  if (!src || typeof src !== 'string') return false;
  try {
    const parsed = new URL(src.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'www.youtube.com' || host === 'youtube.com' || host === 'www.youtube-nocookie.com') {
      return parsed.pathname.startsWith('/embed/');
    }
    if (host === 'player.vimeo.com') {
      return parsed.pathname.startsWith('/video/');
    }
    return false;
  } catch {
    return false;
  }
};

const ALLOWED_TAGS = new Set([
  'p', 'br', 'hr', 'div', 'span',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark',
  'blockquote', 'pre', 'code',
  'ul', 'ol', 'li',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'a', 'img', 'figure', 'figcaption',
  'video', 'audio', 'source',
  'iframe',
]);

const sanitizeInlineStyle = (rawStyle = '') => {
  if (!rawStyle || /expression|url\s*\(|javascript:|import/i.test(rawStyle)) return '';
  const allowedProps = new Set([
    'text-align', 'color', 'background', 'background-color', 'height', 'display',
    'grid-template-columns', 'gap', 'padding', 'border-radius', 'font-weight', 'text-decoration',
    'width', 'max-width', 'min-width', 'margin', 'margin-left', 'margin-right',
    'align-items', 'justify-content', 'float', 'vertical-align',
  ]);
  return rawStyle
    .split(';')
    .map((part) => part.trim())
    .filter((part) => {
      const idx = part.indexOf(':');
      if (idx === -1) return false;
      const prop = part.slice(0, idx).trim().toLowerCase();
      return allowedProps.has(prop);
    })
    .join('; ');
};

/**
 * Allow-list HTML sanitizer preventing stored XSS while preserving safe editorial markup
 * and YouTube/Vimeo iframe embeds.
 */
export const sanitizeHtmlAllowlist = (rawHtml = '') => {
  if (!rawHtml || typeof rawHtml !== 'string') return '';

  // Remove dangerous tag blocks completely
  let html = rawHtml
    .replace(/<\s*(script|style|object|embed|applet|form|input|button|textarea|select|svg|math|meta|link|base)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|object|embed|applet|form|input|button|textarea|select|svg|math|meta|link|base)[^>]*\/?>/gi, '')
    .replace(/<\s*iframe([^>]*)>[\s\S]*?<\s*\/\s*iframe\s*>/gi, (full, attrs) => {
      const m = attrs.match(/src\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i);
      const src = m ? (m[1] ?? m[2] ?? m[3] ?? '').trim() : '';
      return isAllowedIframeSrc(src) ? full : '';
    });

  // Filter remaining tags against allow-list and sanitize attributes
  html = html.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (full, rawTag, rawAttrs) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (full.startsWith('</')) return `</${tag}>`;

    const attrs = [];
    const attrRegex = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
    let match;
    while ((match = attrRegex.exec(rawAttrs)) !== null) {
      const name = match[1].toLowerCase();
      const val = (match[2] ?? match[3] ?? match[4] ?? '').trim();
      if (name.startsWith('on')) continue;

      if (name === 'class' && /^[a-zA-Z0-9_\-\s]+$/.test(val)) {
        attrs.push(`class="${val}"`);
      } else if (name === 'style') {
        const cleanStyle = sanitizeInlineStyle(val);
        if (cleanStyle) attrs.push(`style="${cleanStyle.replace(/"/g, '&quot;')}"`);
      } else if (tag === 'a') {
        if (name === 'href' && isSafeUrl(val)) {
          attrs.push(`href="${val.replace(/"/g, '&quot;')}"`);
        } else if (name === 'target' && (val === '_blank' || val === '_self')) {
          attrs.push(`target="${val}"`);
          if (val === '_blank') attrs.push('rel="noopener noreferrer"');
        } else if (name === 'download') {
          attrs.push('download="true"');
        }
      } else if (tag === 'img') {
        if (name === 'src' && isSafeUrl(val)) {
          attrs.push(`src="${val.replace(/"/g, '&quot;')}"`);
        } else if (name === 'alt' || name === 'title') {
          attrs.push(`${name}="${val.replace(/"/g, '&quot;')}"`);
        }
      } else if (tag === 'video' || tag === 'audio' || tag === 'source') {
        if (name === 'src' && isSafeUrl(val)) {
          attrs.push(`src="${val.replace(/"/g, '&quot;')}"`);
        } else if (name === 'controls') {
          attrs.push('controls="true"');
        }
      } else if (tag === 'iframe') {
        if (name === 'src' && isAllowedIframeSrc(val)) {
          attrs.push(`src="${val.replace(/"/g, '&quot;')}"`);
        } else if (name === 'title' || name === 'allowfullscreen') {
          attrs.push(`${name}="${val.replace(/"/g, '&quot;')}"`);
        }
      }
    }

    if (tag === 'iframe' && !attrs.some((a) => a.startsWith('src='))) {
      return '';
    }
    if (tag === 'img' && !attrs.some((a) => a.startsWith('src='))) {
      return '';
    }

    const attrStr = attrs.length ? ' ' + Array.from(new Set(attrs)).join(' ') : '';
    const selfClose = tag === 'br' || tag === 'hr' || tag === 'img' || tag === 'source';
    return selfClose ? `<${tag}${attrStr} />` : `<${tag}${attrStr}>`;
  });

  return html.trim();
};

export const calculateReadingTime = (htmlOrText = '') => {
  const plain = String(htmlOrText).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!plain) return 1;
  const words = plain.split(' ').filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

/**
 * Inspects file magic bytes to validate actual MIME type and block executables / SVG.
 */
export const inspectFileMagic = (filePath, declaredMime = '') => {
  const buf = Buffer.alloc(64);
  const fd = fs.openSync(filePath, 'r');
  try {
    const bytesRead = fs.readSync(fd, buf, 0, 64, 0);
    const slice = buf.subarray(0, bytesRead);
    const headStr = slice.toString('utf8').trimStart().toLowerCase();

    // Block executables & SVG
    if (
      (slice[0] === 0x4d && slice[1] === 0x5a) || // MZ (EXE/DLL)
      (slice[0] === 0x7f && slice[1] === 0x45 && slice[2] === 0x4c && slice[3] === 0x46) || // ELF
      headStr.startsWith('#!') ||
      headStr.includes('<svg') ||
      declaredMime.toLowerCase().includes('svg')
    ) {
      return { valid: false, reason: 'Executable files and SVG uploads are blocked.' };
    }

    // Images
    if (slice[0] === 0x89 && slice[1] === 0x50 && slice[2] === 0x4e && slice[3] === 0x47) {
      return { valid: true, mediaType: 'image', mimeType: 'image/png' };
    }
    if (slice[0] === 0xff && slice[1] === 0xd8 && slice[2] === 0xff) {
      return { valid: true, mediaType: 'image', mimeType: 'image/jpeg' };
    }
    if (slice.subarray(0, 4).toString('ascii') === 'GIF8') {
      return { valid: true, mediaType: 'image', mimeType: 'image/gif' };
    }
    if (
      slice.subarray(0, 4).toString('ascii') === 'RIFF' &&
      slice.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { valid: true, mediaType: 'image', mimeType: 'image/webp' };
    }

    // Documents
    if (slice.subarray(0, 4).toString('ascii') === '%PDF') {
      return { valid: true, mediaType: 'document', mimeType: 'application/pdf' };
    }

    // Audio
    if (
      slice.subarray(0, 3).toString('ascii') === 'ID3' ||
      (slice[0] === 0xff && (slice[1] & 0xe0) === 0xe0)
    ) {
      return { valid: true, mediaType: 'audio', mimeType: 'audio/mpeg' };
    }
    if (
      slice.subarray(0, 4).toString('ascii') === 'RIFF' &&
      slice.subarray(8, 12).toString('ascii') === 'WAVE'
    ) {
      return { valid: true, mediaType: 'audio', mimeType: 'audio/wav' };
    }
    if (slice.subarray(0, 4).toString('ascii') === 'OggS') {
      return { valid: true, mediaType: 'audio', mimeType: 'audio/ogg' };
    }

    // Video (MP4 / WebM)
    if (slice.subarray(4, 8).toString('ascii') === 'ftyp') {
      const isAudio = declaredMime.startsWith('audio/');
      return { valid: true, mediaType: isAudio ? 'audio' : 'video', mimeType: isAudio ? 'audio/mp4' : 'video/mp4' };
    }
    if (slice[0] === 0x1a && slice[1] === 0x45 && slice[2] === 0xdf && slice[3] === 0xa3) {
      return { valid: true, mediaType: 'video', mimeType: 'video/webm' };
    }

    return { valid: false, reason: 'Unsupported or unrecognized file signature.' };
  } finally {
    fs.closeSync(fd);
  }
};

export const errorResponse = (res, status, code, message, fields = {}) =>
  res.status(status).json({
    success: false,
    message,
    error: { code, message, fields },
  });

export const createRateLimiter = ({ windowMs = 60_000, max = 120 } = {}) => {
  const hits = new Map();
  return (req, res, next) => {
    const key = `${req.ip || 'unknown'}:${req.baseUrl}`;
    const now = Date.now();
    const record = hits.get(key);
    if (!record || now - record.start > windowMs) {
      hits.set(key, { start: now, count: 1 });
      return next();
    }
    record.count += 1;
    if (record.count > max) {
      return errorResponse(res, 429, 'rate_limited', 'Too many requests. Please slow down.');
    }
    return next();
  };
};
