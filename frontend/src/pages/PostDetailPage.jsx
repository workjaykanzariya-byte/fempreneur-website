import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  User,
  Share2,
  Lock,
  ExternalLink,
  Loader2,

  Copy,
  Check,
  ChevronRight,
  List,
  X,
  ChevronLeft,
  FileDown,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { resolveAdminAssetUrl } from '../services/api';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

function slugifyHeading(text, idx) {
  const base = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 48);
  return base ? `${base}-${idx}` : `section-${idx}`;
}

function processArticleHtml(rawHtml) {
  if (!rawHtml || typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return { html: rawHtml || '', headings: [] };
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const headings = [];
    const nodes = doc.body.querySelectorAll('h2, h3, h4');
    nodes.forEach((node, idx) => {
      const text = (node.textContent || '').trim();
      if (!text) return;
      const id = node.id || slugifyHeading(text, idx);
      node.id = id;
      headings.push({
        id,
        text,
        level: node.tagName.toLowerCase(),
      });
    });
    doc.body.querySelectorAll('img[src], video[src], audio[src], source[src]').forEach((mediaEl) => {
      const rawSrc = mediaEl.getAttribute('src');
      if (rawSrc) {
        const resolved = resolveAdminAssetUrl(rawSrc);
        if (resolved) mediaEl.setAttribute('src', resolved);
      }
    });
    doc.body.querySelectorAll('a[href]').forEach((linkEl) => {
      const rawHref = linkEl.getAttribute('href');
      if (rawHref && rawHref.startsWith('/uploads/')) {
        const resolved = resolveAdminAssetUrl(rawHref);
        if (resolved) linkEl.setAttribute('href', resolved);
      }
    });
    return { html: doc.body.innerHTML, headings };
  } catch {
    return { html: rawHtml, headings: [] };
  }
}

function upsertMetaTag(attrName, attrValue, content) {
  if (typeof document === 'undefined' || !content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export default function PostDetailPage({ isPreview = false }) {
  const { slug, token } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(null);

  const fetchPost = useCallback(() => {
    let mounted = true;
    setLoading(true);
    setNotFound(false);
    setErrorMsg('');

    const authTok = localStorage.getItem('fem_token') || localStorage.getItem('adminToken');
    const url = isPreview ? `${API_BASE}/posts/preview/${token}` : `${API_BASE}/posts/${slug}`;

    fetch(url, { headers: authTok ? { Authorization: `Bearer ${authTok}` } : {} })
      .then((r) => {
        if (r.status === 404) {
          return { notFound: true };
        }
        return r.json();
      })
      .then((j) => {
        if (!mounted) return;
        if (j.redirectTo) {
          navigate(j.redirectTo, { replace: true });
          return;
        }
        if (j.notFound) {
          setNotFound(true);
          return;
        }
        if (j.success && j.data) {
          setPost(j.data);
        } else {
          setNotFound(true);
        }
      })
      .catch((err) => {
        if (mounted) setErrorMsg(err?.message || 'Unable to load article right now.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug, token, isPreview, navigate]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    return fetchPost();
  }, [fetchPost]);

  // Reading progress indicator
  useEffect(() => {
    const onScroll = () => {
      const docEl = document.documentElement;
      const scrollTop = window.scrollY || docEl.scrollTop;
      const scrollHeight = docEl.scrollHeight - docEl.clientHeight;
      if (scrollHeight <= 0) {
        setProgress(0);
        return;
      }
      const pct = Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100));
      setProgress(pct);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [post]);

  // SEO Meta, Open Graph, Canonical & JSON-LD Article structured data
  useEffect(() => {
    if (!post) return;
    const seoTitle = post.meta?.seo_title || post.title;
    const seoDesc = post.meta?.meta_description || post.excerpt || post.subtitle || '';
    const ogTitle = post.meta?.social_title || seoTitle;
    const ogImage = resolveAdminAssetUrl(
      post.meta?.social_image_url || post.featured_webp_url || post.featured_image_url || ''
    );
    const canonicalUrl = `${window.location.origin}/posts/${post.slug}`;

    document.title = `${seoTitle} | Fempreneur Club`;
    upsertMetaTag('name', 'description', seoDesc);
    upsertMetaTag('property', 'og:type', 'article');
    upsertMetaTag('property', 'og:title', ogTitle);
    upsertMetaTag('property', 'og:description', seoDesc);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    if (ogImage) upsertMetaTag('property', 'og:image', ogImage);

    let canonicalEl = document.head.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonicalUrl);

    const ldJson = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description: seoDesc,
      image: ogImage ? [ogImage] : undefined,
      datePublished: post.published_at || post.created_at,
      dateModified: post.updated_at || post.published_at || post.created_at,
      author: {
        '@type': 'Person',
        name: post.author_name || 'Fempreneur Editorial',
      },
      publisher: {
        '@type': 'Organization',
        name: 'Fempreneur Club',
      },
      mainEntityOfPage: canonicalUrl,
    };

    let ldEl = document.getElementById('fem-post-jsonld');
    if (!ldEl) {
      ldEl = document.createElement('script');
      ldEl.id = 'fem-post-jsonld';
      ldEl.type = 'application/ld+json';
      document.head.appendChild(ldEl);
    }
    ldEl.textContent = JSON.stringify(ldJson);

    return () => {
      const existingLd = document.getElementById('fem-post-jsonld');
      if (existingLd) existingLd.remove();
    };
  }, [post]);

  // Lightbox keyboard navigation
  const galleryItems = useMemo(
    () => (Array.isArray(post?.gallery) ? post.gallery : []),
    [post]
  );

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i + 1) % galleryItems.length);
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) => (i - 1 + galleryItems.length) % galleryItems.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, galleryItems.length]);

  const { html: processedHtml, headings } = useMemo(
    () => processArticleHtml(post?.content_html || ''),
    [post?.content_html]
  );

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopyLink = () => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    });
  };

  if (loading) {
    return (
      <div style={{ padding: '7rem 1.25rem', textAlign: 'center', color: '#6B7280', background: '#FFFFFF', minHeight: '70vh' }}>
        <Loader2 className="animate-spin" size={34} style={{ margin: '0 auto 12px', color: '#6A1B9A' }} />
        <p style={{ fontWeight: 600 }}>Loading article...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div style={{ padding: '7rem 1.25rem', textAlign: 'center', background: '#FFFFFF', minHeight: '70vh' }}>
        <AlertCircle size={36} color="#DC2626" style={{ margin: '0 auto 12px' }} />
        <h2 style={{ color: '#111827', margin: '0 0 8px' }}>Unable to Load Article</h2>
        <p style={{ color: '#6B7280', marginBottom: '1.5rem' }}>{errorMsg}</p>
        <button
          onClick={fetchPost}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 22px',
            borderRadius: '999px',
            border: 'none',
            background: '#6A1B9A',
            color: '#FFFFFF',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <RefreshCw size={15} /> Try Again
        </button>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div style={{ padding: '7rem 1.25rem', textAlign: 'center', background: '#FFFFFF', minHeight: '70vh' }}>
        <h2 style={{ color: '#111827', fontWeight: 800 }}>Post Not Found</h2>
        <p style={{ color: '#6B7280', marginBottom: '1.5rem' }}>
          This article may have been moved, unpublished, or is no longer available.
        </p>
        <Link
          to="/posts"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '10px 22px',
            borderRadius: '999px',
            background: '#6A1B9A',
            color: '#FFFFFF',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          <ArrowLeft size={16} /> Back to All Posts
        </Link>
      </div>
    );
  }

  const authorSlug =
    post.author_slug ||
    (post.author_name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  return (
    <article style={{ background: '#FFFFFF', minHeight: '100vh', paddingBottom: '4rem' }}>
      {/* Reading Progress Bar */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          height: '3px',
          width: `${progress}%`,
          background: 'linear-gradient(90deg, #6A1B9A 0%, #EC4899 100%)',
          zIndex: 9999,
          transition: 'width 0.1s linear',
        }}
      />

      <style>{`
        .fem-post-content {
          font-size: 1.125rem;
          line-height: 1.82;
          color: #1F2937;
          word-break: break-word;
        }
        .fem-post-content h2 {
          font-size: 1.65rem;
          font-weight: 800;
          color: #111827;
          margin: 2.2rem 0 0.85rem;
          line-height: 1.3;
          scroll-margin-top: 90px;
        }
        .fem-post-content h3 {
          font-size: 1.32rem;
          font-weight: 700;
          color: #111827;
          margin: 1.75rem 0 0.7rem;
          line-height: 1.35;
          scroll-margin-top: 90px;
        }
        .fem-post-content h4 {
          font-size: 1.12rem;
          font-weight: 700;
          color: #4B5563;
          margin: 1.4rem 0 0.55rem;
          scroll-margin-top: 90px;
        }
        .fem-post-content p {
          margin: 0 0 1.35rem;
        }
        .fem-post-content a {
          color: #6A1B9A;
          font-weight: 600;
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .fem-post-content blockquote {
          margin: 1.85rem 0;
          padding: 1.2rem 1.5rem;
          background: #FAF5FF;
          border-left: 4px solid #6A1B9A;
          border-image: linear-gradient(180deg, #6A1B9A 0%, #EC4899 100%) 1;
          border-radius: 0 12px 12px 0;
          font-style: italic;
          font-size: 1.15rem;
          color: #374151;
        }
        .fem-post-content ul, .fem-post-content ol {
          margin: 0 0 1.4rem;
          padding-left: 1.65rem;
        }
        .fem-post-content li {
          margin-bottom: 0.45rem;
        }
        .fem-post-content img {
          max-width: 100%;
          height: auto;
          border-radius: 14px;
          margin: 1.5rem 0;
          display: block;
        }
        .fem-post-content figure {
          margin: 1.75rem 0;
        }
        .fem-post-content figcaption {
          font-size: 0.85rem;
          color: #6B7280;
          text-align: center;
          margin-top: 0.5rem;
        }
        .fem-post-content pre {
          background: #111827;
          color: #F9FAFB;
          padding: 1.1rem 1.35rem;
          border-radius: 12px;
          overflow-x: auto;
          font-size: 0.9rem;
          line-height: 1.6;
          margin: 1.5rem 0;
        }
        .fem-post-content code {
          background: #F3E8FF;
          color: #6A1B9A;
          padding: 2px 6px;
          border-radius: 6px;
          font-size: 0.9em;
        }
        .fem-post-content pre code {
          background: transparent;
          color: inherit;
          padding: 0;
        }
        .fem-post-content table {
          width: 100%;
          border-collapse: collapse;
          margin: 1.75rem 0;
          font-size: 0.95rem;
          display: block;
          overflow-x: auto;
        }
        .fem-post-content th, .fem-post-content td {
          border: 1px solid #E5E7EB;
          padding: 10px 14px;
          text-align: left;
        }
        .fem-post-content th {
          background: #FAF5FF;
          color: #6A1B9A;
          font-weight: 700;
        }
        .fem-post-content iframe {
          width: 100%;
          aspect-ratio: 16 / 9;
          border-radius: 14px;
          border: none;
          margin: 1.5rem 0;
        }
        .fem-post-content hr {
          border: none;
          height: 2px;
          background: linear-gradient(90deg, transparent, #E9D5FF, transparent);
          margin: 2.25rem 0;
        }
        .fem-post-content .wp-block-columns,
        .fem-post-content .fem-columns,
        .fem-post-content .fem-columns-2,
        .fem-post-content .fem-columns-3 {
          display: grid;
          gap: 1.25rem;
          margin: 1.5rem 0;
        }
        .fem-post-content .fem-columns-2 {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .fem-post-content .fem-columns-3 {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .fem-post-content .fem-figure {
          margin: 1.75rem 0;
        }
        .fem-post-content .fem-figure img {
          width: 100%;
          margin: 0;
        }
        .fem-post-content .fem-w-25 { width: 25%; }
        .fem-post-content .fem-w-50 { width: 50%; }
        .fem-post-content .fem-w-75 { width: 75%; }
        .fem-post-content .fem-w-100 { width: 100%; }
        .fem-post-content .fem-img-align-left { margin-left: 0; margin-right: auto; }
        .fem-post-content .fem-img-align-center { margin-left: auto; margin-right: auto; }
        .fem-post-content .fem-img-align-right { margin-left: auto; margin-right: 0; }
        .fem-post-content .fem-img-align-full { width: 100%; }
        .fem-post-content .fem-image-text {
          display: flex;
          gap: 1.5rem;
          margin: 1.75rem 0;
        }
        .fem-post-content .fem-valign-top { align-items: flex-start; }
        .fem-post-content .fem-valign-center { align-items: center; }
        .fem-post-content .fem-valign-bottom { align-items: flex-end; }
        .fem-post-content .fem-image-text-media { flex: 0 0 50%; margin: 0; }
        .fem-post-content .fem-img-w-25 .fem-image-text-media { flex-basis: 25%; }
        .fem-post-content .fem-img-w-40 .fem-image-text-media { flex-basis: 40%; }
        .fem-post-content .fem-img-w-50 .fem-image-text-media { flex-basis: 50%; }
        .fem-post-content .fem-img-w-60 .fem-image-text-media { flex-basis: 60%; }
        .fem-post-content .fem-img-w-75 .fem-image-text-media { flex-basis: 75%; }
        .fem-post-content .fem-image-text-media img { width: 100%; margin: 0; }
        .fem-post-content .fem-image-text-body { flex: 1; min-width: 0; }
        .fem-post-content .fem-block-gallery {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 12px;
          margin: 1.5rem 0;
        }
        .fem-post-content .fem-block-gallery figure { margin: 0; }
        .fem-post-content .fem-block-gallery img { margin: 0; width: 100%; height: 190px; object-fit: cover; }
        .fem-post-content .fem-block-btn,
        .fem-post-content a.wp-block-button__link {
          display: inline-block;
          padding: 11px 24px;
          border-radius: 999px;
          background: linear-gradient(135deg, #6A1B9A 0%, #8E24AA 100%);
          color: #FFFFFF;
          font-weight: 700;
          text-decoration: none;
          margin: 0.75rem 0;
        }
        @media (max-width: 767px) {
          .fem-post-content {
            font-size: 1.04rem;
          }
          .fem-post-content .fem-columns-2,
          .fem-post-content .fem-columns-3 {
            grid-template-columns: 1fr;
          }
          .fem-post-content .fem-image-text {
            flex-direction: column;
          }
          .fem-post-content .fem-image-text-media,
          .fem-post-content .fem-figure {
            width: 100%;
            flex-basis: auto;
          }
        }
      `}</style>

      {/* Header & Wide Featured Media Container */}
      <div style={{ maxWidth: '920px', margin: '0 auto', padding: '2rem 1.25rem 0' }}>
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" style={{ marginBottom: '1.35rem', fontSize: '0.84rem', color: '#6B7280', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <Link to="/" style={{ color: '#6B7280', textDecoration: 'none', fontWeight: 600 }}>Home</Link>
          <ChevronRight size={14} />
          <Link to="/community-hub" style={{ color: '#6B7280', textDecoration: 'none', fontWeight: 600 }}>Community</Link>
          <ChevronRight size={14} />
          <Link to="/posts" style={{ color: '#6A1B9A', textDecoration: 'none', fontWeight: 700 }}>Posts</Link>
          {post.categories?.[0] && (
            <>
              <ChevronRight size={14} />
              <Link to={`/posts/category/${post.categories[0].slug}`} style={{ color: '#6A1B9A', textDecoration: 'none', fontWeight: 600 }}>
                {post.categories[0].name}
              </Link>
            </>
          )}
        </nav>

        {post.is_preview && (
          <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#FEF3C7', color: '#92400E', fontWeight: 700, fontSize: '0.84rem', marginBottom: '1.1rem' }}>
            Preview Mode — Draft / Unpublished Preview
          </div>
        )}

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
          {(post.categories || []).map((c) => (
            <Link
              key={c.id}
              to={`/posts/category/${c.slug}`}
              style={{
                padding: '4px 13px',
                borderRadius: '999px',
                background: '#F3E8FF',
                color: '#6A1B9A',
                fontSize: '0.78rem',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              {c.name}
            </Link>
          ))}
        </div>

        <h1 style={{ fontSize: 'clamp(1.9rem, 4vw, 2.85rem)', fontWeight: 800, color: '#111827', lineHeight: 1.18, margin: '0 0 0.85rem' }}>
          {post.title}
        </h1>
        {post.subtitle && (
          <p style={{ fontSize: '1.2rem', color: '#6A1B9A', fontWeight: 600, lineHeight: 1.45, margin: '0 0 1.25rem' }}>
            {post.subtitle}
          </p>
        )}

        <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap', alignItems: 'center', color: '#6B7280', fontSize: '0.9rem', paddingBottom: '1.25rem', borderBottom: '1px solid #E5E7EB', marginBottom: '2rem' }}>
          <Link
            to={authorSlug ? `/posts/author/${authorSlug}` : '/posts'}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#374151', fontWeight: 700, textDecoration: 'none' }}
          >
            <User size={15} color="#6A1B9A" /> {post.author_name || 'Fempreneur Editorial'}
          </Link>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Calendar size={15} /> {new Date(post.published_at || post.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Clock size={15} /> {post.reading_time || 3} min read
          </span>
        </div>

        {post.featured_image_url && (
          <figure style={{ margin: '0 0 2.25rem' }}>
            <img
              src={resolveAdminAssetUrl(post.featured_webp_url || post.featured_image_url)}
              alt={post.featured_image_alt || post.title}
              style={{
                width: '100%',
                maxHeight: '500px',
                objectFit: 'cover',
                borderRadius: '18px',
                boxShadow: '0 14px 36px rgba(17, 24, 39, 0.08)',
              }}
            />
            {post.featured_image_caption && (
              <figcaption style={{ fontSize: '0.84rem', color: '#6B7280', textAlign: 'center', marginTop: '0.6rem' }}>
                {post.featured_image_caption}
              </figcaption>
            )}
          </figure>
        )}
      </div>

      {/* ~720px Editorial Reading Column */}
      <div style={{ maxWidth: '720px', margin: '0 auto', padding: '0 1.25rem' }}>
        {post.format === 'video' && post.media_url && !post.locked && (
          <div style={{ marginBottom: '2rem' }}>
            <video controls src={resolveAdminAssetUrl(post.media_url)} style={{ width: '100%', borderRadius: '14px' }} />
          </div>
        )}
        {post.format === 'audio' && post.media_url && !post.locked && (
          <div style={{ marginBottom: '2rem', padding: '1rem 1.25rem', borderRadius: '14px', background: '#FAF5FF', border: '1px solid #E9D5FF' }}>
            <audio controls src={resolveAdminAssetUrl(post.media_url)} style={{ width: '100%' }} />
          </div>
        )}

        {/* Table of Contents for longer articles */}
        {!post.locked && headings.length >= 2 && (
          <nav
            aria-label="Table of Contents"
            style={{
              marginBottom: '2rem',
              padding: '1.15rem 1.35rem',
              borderRadius: '14px',
              background: '#FAF5FF',
              border: '1px solid #E9D5FF',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, color: '#6A1B9A', fontSize: '0.9rem', marginBottom: '0.65rem' }}>
              <List size={16} /> In This Article
            </div>
            <ul style={{ margin: 0, paddingLeft: '1.15rem', display: 'grid', gap: '6px' }}>
              {headings.map((h) => (
                <li
                  key={h.id}
                  style={{
                    marginLeft: h.level === 'h3' ? '14px' : h.level === 'h4' ? '26px' : '0',
                    fontSize: '0.92rem',
                  }}
                >
                  <a href={`#${h.id}`} style={{ color: '#4B5563', textDecoration: 'none', fontWeight: 600 }}>
                    {h.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {post.locked ? (
          <div style={{ padding: '2.75rem 2rem', borderRadius: '18px', background: 'linear-gradient(180deg, #FAF5FF 0%, #FFFFFF 100%)', border: '1.5px solid #DDD6FE', textAlign: 'center', margin: '1.5rem 0' }}>
            <Lock size={34} color="#6A1B9A" style={{ marginBottom: '0.85rem' }} />
            <h3 style={{ margin: '0 0 0.5rem', color: '#111827', fontWeight: 800 }}>Members-Only Article</h3>
            {post.excerpt && <p style={{ color: '#4B5563', maxWidth: '520px', margin: '0 auto 1.35rem', lineHeight: 1.65 }}>{post.excerpt}</p>}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <Link to="/login" style={{ display: 'inline-block', padding: '11px 24px', borderRadius: '999px', background: '#6A1B9A', color: '#FFFFFF', fontWeight: 700, textDecoration: 'none' }}>
                Sign In to Read
              </Link>
              <Link to="/membership" style={{ display: 'inline-block', padding: '11px 24px', borderRadius: '999px', border: '1.5px solid #6A1B9A', color: '#6A1B9A', fontWeight: 700, textDecoration: 'none' }}>
                Join Fempreneur
              </Link>
            </div>
          </div>
        ) : (
          <div className="fem-post-content" dangerouslySetInnerHTML={{ __html: processedHtml }} />
        )}

        {/* File Download Attachment if provided */}
        {!post.locked && post.format === 'standard' && post.media_url && (
          <div style={{ marginTop: '2rem', padding: '1rem 1.25rem', borderRadius: '14px', background: '#F9FAFB', border: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, color: '#111827' }}>
              <FileDown size={20} color="#6A1B9A" />
              <span>Attached Resource</span>
            </div>
            <a
              href={resolveAdminAssetUrl(post.media_url)}
              target="_blank"
              rel="noopener noreferrer"
              download
              style={{
                padding: '8px 18px',
                borderRadius: '999px',
                background: '#6A1B9A',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '0.84rem',
                textDecoration: 'none',
              }}
            >
              Download File
            </a>
          </div>
        )}

        {/* Quote & Source Attribution */}
        {!post.locked && (post.meta?.quote_text || post.meta?.source_name || post.meta?.via_name || post.meta?.custom_label) && (
          <div style={{ marginTop: '2.25rem', padding: '1.35rem 1.5rem', borderRadius: '14px', background: '#FAF5FF', borderLeft: '4px solid #6A1B9A', display: 'grid', gap: '10px' }}>
            {post.meta.quote_text && (
              <blockquote style={{ margin: 0, fontStyle: 'italic', color: '#374151', fontSize: '1.05rem', lineHeight: 1.65 }}>
                "{post.meta.quote_text}"
              </blockquote>
            )}
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.85rem', color: '#6B7280' }}>
              {post.meta.source_name && (
                <span>
                  Source:{' '}
                  {post.meta.source_url ? (
                    <a href={post.meta.source_url} target="_blank" rel="noopener noreferrer" style={{ color: '#6A1B9A', fontWeight: 600 }}>
                      {post.meta.source_name}
                    </a>
                  ) : (
                    post.meta.source_name
                  )}
                </span>
              )}
              {post.meta.via_name && (
                <span>
                  Via:{' '}
                  {post.meta.via_url ? (
                    <a href={post.meta.via_url} target="_blank" rel="noopener noreferrer" style={{ color: '#6A1B9A', fontWeight: 600 }}>
                      {post.meta.via_name}
                    </a>
                  ) : (
                    post.meta.via_name
                  )}
                </span>
              )}
              {post.meta.custom_label && (
                <span>
                  {post.meta.label_url ? (
                    <a href={post.meta.label_url} target="_blank" rel="noopener noreferrer" style={{ color: '#6A1B9A', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      {post.meta.custom_label} <ExternalLink size={12} />
                    </a>
                  ) : (
                    post.meta.custom_label
                  )}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Image Gallery with Lightbox */}
        {!post.locked && galleryItems.length > 0 && (
          <div style={{ marginTop: '2.75rem' }}>
            <h3 style={{ margin: '0 0 1rem', fontWeight: 800, color: '#111827' }}>Photo Gallery</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '14px' }}>
              {galleryItems.map((g, idx) => (
                <figure key={g.id || idx} style={{ margin: 0 }}>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    style={{
                      display: 'block',
                      width: '100%',
                      padding: 0,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'zoom-in',
                      borderRadius: '12px',
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={resolveAdminAssetUrl(g.url)}
                      alt={g.alt_text || g.caption || `Gallery image ${idx + 1}`}
                      loading="lazy"
                      style={{ width: '100%', height: '175px', objectFit: 'cover', display: 'block', transition: 'transform 0.3s ease' }}
                    />
                  </button>
                  {g.caption && <figcaption style={{ fontSize: '0.78rem', color: '#6B7280', marginTop: '5px' }}>{g.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </div>
        )}

        {/* Tags & Social Share */}
        <div style={{ marginTop: '2.75rem', paddingTop: '1.35rem', borderTop: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {(post.tags || []).map((t) => (
              <Link
                key={t.id}
                to={`/posts/tag/${t.slug}`}
                style={{
                  padding: '5px 13px',
                  borderRadius: '999px',
                  background: '#F3F4F6',
                  color: '#374151',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                #{t.name}
              </Link>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <Share2 size={15} color="#6A1B9A" />
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${post.title} ${shareUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: '0.82rem', fontWeight: 700, color: '#6A1B9A', textDecoration: 'none' }}
            >
              WhatsApp
            </a>
            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: '0.82rem', fontWeight: 700, color: '#6A1B9A', textDecoration: 'none' }}
            >
              LinkedIn
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: '0.82rem', fontWeight: 700, color: '#6A1B9A', textDecoration: 'none' }}
            >
              X
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: '0.82rem', fontWeight: 700, color: '#6A1B9A', textDecoration: 'none' }}
            >
              Facebook
            </a>
            <button
              type="button"
              onClick={handleCopyLink}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 12px',
                borderRadius: '999px',
                border: '1px solid #DDD6FE',
                background: copied ? '#6A1B9A' : '#FAF5FF',
                color: copied ? '#FFFFFF' : '#6A1B9A',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        </div>

        {/* Author Information Box */}
        <div
          style={{
            marginTop: '2.5rem',
            padding: '1.5rem',
            borderRadius: '16px',
            background: '#FAF5FF',
            border: '1px solid #E9D5FF',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #6A1B9A 0%, #EC4899 100%)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.35rem',
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {(post.author_name || 'F').charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#6A1B9A' }}>
              Written By
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#111827', margin: '2px 0 4px' }}>
              {post.author_name || 'Fempreneur Editorial'}
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#4B5563', lineHeight: 1.55 }}>
              Contributing insights, founder stories, and practical lessons for the Fempreneur Club community.
            </p>
          </div>
          {authorSlug && (
            <Link
              to={`/posts/author/${authorSlug}`}
              style={{
                padding: '8px 16px',
                borderRadius: '999px',
                border: '1.5px solid #6A1B9A',
                color: '#6A1B9A',
                fontWeight: 700,
                fontSize: '0.82rem',
                textDecoration: 'none',
              }}
            >
              More by Author
            </Link>
          )}
        </div>
      </div>

      {/* Related Posts (3 cards) */}
      {Array.isArray(post.related) && post.related.length > 0 && (
        <div style={{ maxWidth: '1080px', margin: '3.5rem auto 0', padding: '0 1.25rem' }}>
          <h3 style={{ margin: '0 0 1.35rem', fontWeight: 800, fontSize: '1.45rem', color: '#111827' }}>
            Related Articles
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
            {post.related.slice(0, 3).map((rel) => (
              <Link
                key={rel.id}
                to={`/posts/${rel.slug}`}
                style={{
                  textDecoration: 'none',
                  border: '1px solid #E5E7EB',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  background: '#FFFFFF',
                  display: 'flex',
                  flexDirection: 'column',
                  boxShadow: '0 4px 16px rgba(17, 24, 39, 0.04)',
                }}
              >
                <div style={{ aspectRatio: '16 / 9', background: '#F3E8FF', overflow: 'hidden' }}>
                  {rel.featured_image_url ? (
                    <img
                      src={resolveAdminAssetUrl(rel.featured_image_url)}
                      alt={rel.title}
                      loading="lazy"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : null}
                </div>
                <div style={{ padding: '1.15rem' }}>
                  <div style={{ fontWeight: 800, color: '#111827', fontSize: '1.02rem', lineHeight: 1.38 }}>
                    {rel.title}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#6B7280', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={13} /> {rel.reading_time || 3} min read
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Existing Fempreneur CTA Section */}
      <section style={{ maxWidth: '1080px', margin: '4rem auto 0', padding: '0 1.25rem' }}>
        <div
          style={{
            borderRadius: '22px',
            background: 'linear-gradient(135deg, #2A0845 0%, #6A1B9A 60%, #9C27B0 100%)',
            color: '#FFFFFF',
            padding: '2.75rem 2rem',
            textAlign: 'center',
          }}
        >
          <h2 style={{ margin: '0 0 0.75rem', fontSize: 'clamp(1.45rem, 3vw, 2rem)', fontWeight: 800, color: '#FFFFFF' }}>
            Ready to Grow with Fempreneur Club?
          </h2>
          <p style={{ margin: '0 auto 1.5rem', maxWidth: '580px', color: 'rgba(255,255,255,0.88)', lineHeight: 1.65 }}>
            Connect with ambitious women founders, attend flagship summits, and unlock visibility for your venture.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <Link
              to="/membership"
              style={{
                padding: '12px 26px',
                borderRadius: '999px',
                background: '#FFFFFF',
                color: '#6A1B9A',
                fontWeight: 800,
                textDecoration: 'none',
              }}
            >
              Explore Membership
            </Link>
            <Link
              to="/posts"
              style={{
                padding: '12px 26px',
                borderRadius: '999px',
                border: '1.5px solid rgba(255,255,255,0.65)',
                color: '#FFFFFF',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Browse All Posts
            </Link>
          </div>
        </div>
      </section>

      {/* Gallery Lightbox Modal */}
      {lightboxIdx !== null && galleryItems[lightboxIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIdx(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(17, 24, 39, 0.92)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
          }}
        >
          <button
            type="button"
            aria-label="Close lightbox"
            onClick={() => setLightboxIdx(null)}
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(255,255,255,0.16)',
              color: '#FFFFFF',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={22} />
          </button>

          {galleryItems.length > 1 && (
            <button
              type="button"
              aria-label="Previous image"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx - 1 + galleryItems.length) % galleryItems.length);
              }}
              style={{
                position: 'absolute',
                left: '16px',
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(255,255,255,0.16)',
                color: '#FFFFFF',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChevronLeft size={24} />
            </button>
          )}

          <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: '90vw', maxHeight: '85vh', textAlign: 'center' }}>
            <img
              src={resolveAdminAssetUrl(galleryItems[lightboxIdx].url)}
              alt={galleryItems[lightboxIdx].alt_text || galleryItems[lightboxIdx].caption || ''}
              style={{ maxWidth: '100%', maxHeight: '78vh', borderRadius: '12px', objectFit: 'contain' }}
            />
            {galleryItems[lightboxIdx].caption && (
              <p style={{ color: '#E5E7EB', marginTop: '10px', fontSize: '0.9rem' }}>
                {galleryItems[lightboxIdx].caption}
              </p>
            )}
          </div>

          {galleryItems.length > 1 && (
            <button
              type="button"
              aria-label="Next image"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx + 1) % galleryItems.length);
              }}
              style={{
                position: 'absolute',
                right: '16px',
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(255,255,255,0.16)',
                color: '#FFFFFF',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ChevronRight size={24} />
            </button>
          )}
        </div>
      )}
    </article>
  );
}
