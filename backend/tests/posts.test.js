import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  RESERVED_SLUGS,
  slugify,
  isSafeUrl,
  isAllowedIframeSrc,
  sanitizeHtmlAllowlist,
  calculateReadingTime,
  inspectFileMagic,
} from '../utils/postSecurity.js';

test('sanitizeHtmlAllowlist strips XSS scripts, event handlers, and unsafe protocols', () => {
  const dirty =
    '<p onclick="alert(1)">Hello <script>alert("xss")</script><a href="javascript:alert(2)" target="_blank">Click</a>' +
    '<a href="https://fempreneur.club/posts" target="_blank">Safe</a>' +
    '<img src="https://fempreneur.club/a.png" onerror="evil()" alt="Pic" /></p>';
  const clean = sanitizeHtmlAllowlist(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(clean.includes('onerror'), false);
  assert.equal(clean.includes('javascript:'), false);
  assert.equal(clean.includes('href="https://fempreneur.club/posts"'), true);
  assert.equal(clean.includes('rel="noopener noreferrer"'), true);
  assert.equal(clean.includes('src="https://fempreneur.club/a.png"'), true);
});

test('sanitizeHtmlAllowlist allows only YouTube and Vimeo HTTPS embeds', () => {
  const yt = '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="YT"></iframe>';
  const vimeo = '<iframe src="https://player.vimeo.com/video/123456"></iframe>';
  const bad = '<iframe src="https://evil.example.com/embed/1"></iframe>';
  assert.equal(sanitizeHtmlAllowlist(yt).includes('youtube.com/embed/'), true);
  assert.equal(sanitizeHtmlAllowlist(vimeo).includes('player.vimeo.com/video/'), true);
  assert.equal(sanitizeHtmlAllowlist(bad), '');
  assert.equal(isAllowedIframeSrc('http://www.youtube.com/embed/abc'), false);
});

test('isSafeUrl rejects javascript:, data:, and protocol-relative URLs', () => {
  assert.equal(isSafeUrl('https://fempreneur.club/posts'), true);
  assert.equal(isSafeUrl('/posts/hello'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>'), false);
  assert.equal(isSafeUrl('//evil.com/x'), false);
});

test('calculateReadingTime computes server-side reading time', () => {
  assert.equal(calculateReadingTime(''), 1);
  const words450 = Array.from({ length: 450 }, () => 'word').join(' ');
  assert.equal(calculateReadingTime(`<p>${words450}</p>`), 3);
});

test('slugify and RESERVED_SLUGS enforce clean SEO slugs', () => {
  assert.equal(slugify('Hello, Fempreneur 2027!'), 'hello-fempreneur-2027');
  assert.equal(RESERVED_SLUGS.has('category'), true);
  assert.equal(RESERVED_SLUGS.has('preview'), true);
  assert.equal(RESERVED_SLUGS.has('sitemap.xml'), true);
});

test('inspectFileMagic blocks executables and SVG while accepting PNG and PDF', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fem-magic-'));
  try {
    const pngPath = path.join(tmpDir, 'ok.png');
    fs.writeFileSync(pngPath, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]));
    assert.deepEqual(inspectFileMagic(pngPath, 'image/png'), { valid: true, mediaType: 'image', mimeType: 'image/png' });

    const pdfPath = path.join(tmpDir, 'ok.pdf');
    fs.writeFileSync(pdfPath, Buffer.from('%PDF-1.7\n'));
    assert.deepEqual(inspectFileMagic(pdfPath, 'application/pdf'), { valid: true, mediaType: 'document', mimeType: 'application/pdf' });

    const exePath = path.join(tmpDir, 'bad.exe');
    fs.writeFileSync(exePath, Buffer.from([0x4d, 0x5a, 0x90, 0x00]));
    assert.equal(inspectFileMagic(exePath, 'application/octet-stream').valid, false);

    const svgPath = path.join(tmpDir, 'bad.svg');
    fs.writeFileSync(svgPath, '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    assert.equal(inspectFileMagic(svgPath, 'image/svg+xml').valid, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
