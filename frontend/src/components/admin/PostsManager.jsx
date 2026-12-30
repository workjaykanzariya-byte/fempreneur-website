import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileText, PlusCircle, Tag, Image as ImageIcon, CalendarClock,
  History, Trash2, Search, RefreshCw, Eye, Edit, Copy,
  CheckCircle, Upload, ArrowUp, ArrowDown, ArrowLeft, Undo2, Redo2,
  ListTree, Sliders, SlidersHorizontal, Pencil, Monitor, Tablet, Smartphone, GripVertical,
  Bold, Italic, Underline, Strikethrough, Link as LinkIcon,
  AlignLeft, AlignCenter, AlignRight, RotateCcw, ExternalLink,
  Loader2, FolderOpen, X, AlertTriangle, ChevronDown, ChevronRight,
  List, ListOrdered, Quote, Palette, Columns2, Table2, MousePointerClick
} from 'lucide-react';
import ImageCropModal from './ImageCropModal';

const BRAND_COLORS = [
  { label: 'Default Dark', value: '#111827' },
  { label: 'Fempreneur Purple', value: '#6A1B9A' },
  { label: 'Fempreneur Pink', value: '#E91E63' },
  { label: 'Slate Gray', value: '#4B5563' },
  { label: 'White', value: '#FFFFFF' },
];

const BLOCK_CATALOG = [
  { group: 'Text', type: 'paragraph', label: 'Paragraph' },
  { group: 'Text', type: 'heading', label: 'Heading (H2-H4)' },
  { group: 'Text', type: 'list', label: 'Bulleted List' },
  { group: 'Text', type: 'ordered_list', label: 'Numbered List' },
  { group: 'Text', type: 'quote', label: 'Quote' },
  { group: 'Text', type: 'pullquote', label: 'Pullquote' },
  { group: 'Text', type: 'code', label: 'Code' },
  { group: 'Text', type: 'table', label: 'Table' },
  { group: 'Media', type: 'image', label: 'Image' },
  { group: 'Media', type: 'image_text', label: 'Image with Text' },
  { group: 'Media', type: 'gallery', label: 'Gallery' },
  { group: 'Media', type: 'video', label: 'Video' },
  { group: 'Media', type: 'audio', label: 'Audio' },
  { group: 'Media', type: 'file', label: 'File' },
  { group: 'Media', type: 'youtube', label: 'YouTube Embed' },
  { group: 'Media', type: 'vimeo', label: 'Vimeo Embed' },
  { group: 'Layout', type: 'button', label: 'Button' },
  { group: 'Layout', type: 'columns2', label: 'Two Columns' },
  { group: 'Layout', type: 'columns3', label: 'Three Columns' },
  { group: 'Layout', type: 'separator', label: 'Separator' },
  { group: 'Layout', type: 'spacer', label: 'Spacer' },
];

const emptyPostForm = () => ({
  id: null,
  version: 1,
  title: '',
  subtitle: '',
  slug: '',
  excerpt: '',
  blocks: [{ id: 'b1', type: 'paragraph', data: { html: '', align: 'left', color: '#111827' } }],
  status: 'draft',
  visibility: 'public',
  format: 'standard',
  media_url: '',
  author_id: '',
  author_name: '',
  featured_media_id: '',
  featured_image_url: '',
  featured_image_alt: '',
  featured_image_caption: '',
  primary_category_id: '',
  category_ids: [],
  tag_ids: [],
  gallery: [],
  publish_date: '',
  publish_time: '',
  meta: {
    focus_keyphrase: '',
    seo_title: '',
    meta_description: '',
    social_title: '',
    social_media_id: '',
    social_image_url: '',
    quote_text: '',
    source_name: '',
    source_url: '',
    via_name: '',
    via_url: '',
    custom_label: '',
    label_url: '',
  },
});

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const formatIST = (iso) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' IST';
  } catch {
    return String(iso);
  }
};

const blocksToHtml = (blocks = []) =>
  blocks
    .map((b) => {
      const d = b.data || {};
      const alignStyle = d.align && d.align !== 'left' ? `text-align:${d.align};` : '';
      const colorStyle = d.color && d.color !== '#111827' ? `color:${d.color};` : '';
      const styleAttr = alignStyle || colorStyle ? ` style="${alignStyle}${colorStyle}"` : '';

      if (b.type === 'paragraph') {
        const inner = d.html !== undefined ? d.html : escapeHtml(d.text || '');
        return inner ? `<p${styleAttr}>${inner}</p>` : '';
      }
      if (b.type === 'heading') {
        const lvl = [2, 3, 4].includes(Number(d.level)) ? Number(d.level) : 2;
        const inner = d.html !== undefined && d.html !== '' ? d.html : escapeHtml(d.text || '');
        return inner ? `<h${lvl}${styleAttr}>${inner}</h${lvl}>` : '';
      }
      if (b.type === 'list' || b.type === 'ordered_list') {
        const tag = b.type === 'ordered_list' || d.style === 'ordered' ? 'ol' : 'ul';
        const items = String(d.itemsText || (Array.isArray(d.items) ? d.items.join('\n') : ''))
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => `<li>${escapeHtml(s)}</li>`)
          .join('');
        return items ? `<${tag}>${items}</${tag}>` : '';
      }
      if (b.type === 'quote') {
        const attr = d.attribution ? ` — <cite>${escapeHtml(d.attribution)}</cite>` : '';
        return d.text ? `<blockquote${styleAttr}><p>${escapeHtml(d.text)}${attr}</p></blockquote>` : '';
      }
      if (b.type === 'pullquote') {
        const attr = d.attribution ? `<footer>— ${escapeHtml(d.attribution)}</footer>` : '';
        return d.text
          ? `<blockquote class="fem-pullquote" style="text-align:center;color:#6A1B9A;"><p><strong>${escapeHtml(d.text)}</strong></p>${attr}</blockquote>`
          : '';
      }
      if (b.type === 'code') {
        return d.code ? `<pre><code>${escapeHtml(d.code)}</code></pre>` : '';
      }
      if (b.type === 'table') {
        const rows = Array.isArray(d.rows) ? d.rows : [['Header 1', 'Header 2'], ['Cell 1', 'Cell 2']];
        const head = rows[0] ? `<thead><tr>${rows[0].map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>` : '';
        const body = rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('');
        return `<table class="fem-table">${head}<tbody>${body}</tbody></table>`;
      }
      if (b.type === 'image' && d.url) {
        const align = ['left', 'center', 'right', 'full'].includes(d.align) ? d.align : 'center';
        const width = [25, 50, 75, 100].includes(Number(d.width)) ? Number(d.width) : 100;
        const imgTag = `<img src="${escapeHtml(d.url)}" alt="${escapeHtml(d.alt || '')}" />`;
        const linkedImg = d.linkUrl
          ? `<a href="${escapeHtml(d.linkUrl)}" target="_blank" rel="noopener noreferrer">${imgTag}</a>`
          : imgTag;
        const cap = d.caption ? `<figcaption>${escapeHtml(d.caption)}</figcaption>` : '';
        return `<figure class="fem-figure fem-img-align-${align} fem-w-${width}">${linkedImg}${cap}</figure>`;
      }
      if (b.type === 'image_text' && (d.imageUrl || d.html || d.text)) {
        const pos = d.imagePosition === 'right' ? 'right' : 'left';
        const valign = ['top', 'center', 'bottom'].includes(d.verticalAlign) ? d.verticalAlign : 'center';
        const imgW = [25, 40, 50, 60, 75].includes(Number(d.imageWidth)) ? Number(d.imageWidth) : 50;
        const imgEl = d.imageUrl
          ? `<img src="${escapeHtml(d.imageUrl)}" alt="${escapeHtml(d.alt || '')}" />`
          : '';
        const linked = d.imageUrl && d.linkUrl
          ? `<a href="${escapeHtml(d.linkUrl)}" target="_blank" rel="noopener noreferrer">${imgEl}</a>`
          : imgEl;
        const cap = d.caption ? `<figcaption>${escapeHtml(d.caption)}</figcaption>` : '';
        const mediaHtml = d.imageUrl ? `<figure class="fem-image-text-media">${linked}${cap}</figure>` : '';
        const bodyInner = d.html !== undefined ? d.html : escapeHtml(d.text || '');
        const hasBlockTag = /^\s*<(?:p|div|h[1-6]|ul|ol|blockquote)\b/i.test(bodyInner);
        const textHtml = `<div class="fem-image-text-body">${bodyInner ? (hasBlockTag ? bodyInner : `<p>${bodyInner}</p>`) : ''}</div>`;
        return `<div class="fem-image-text fem-image-text-${pos} fem-valign-${valign} fem-img-w-${imgW}">${pos === 'right' ? `${textHtml}${mediaHtml}` : `${mediaHtml}${textHtml}`}</div>`;
      }
      if (b.type === 'gallery' && Array.isArray(d.images) && d.images.length) {
        const imgs = d.images.map((im) => `<figure><img src="${escapeHtml(im.url)}" alt="${escapeHtml(im.alt || '')}" /></figure>`).join('');
        return `<div class="fem-block-gallery">${imgs}</div>`;
      }
      if (b.type === 'video' && d.url) {
        return `<video controls src="${escapeHtml(d.url)}"></video>`;
      }
      if (b.type === 'audio' && d.url) {
        return `<audio controls src="${escapeHtml(d.url)}"></audio>`;
      }
      if (b.type === 'file' && d.url) {
        return `<p><a href="${escapeHtml(d.url)}" download="true" target="_blank" rel="noopener noreferrer">${escapeHtml(d.label || 'Download File')}</a></p>`;
      }
      if ((b.type === 'youtube' || b.type === 'vimeo' || b.type === 'embed') && d.url) {
        return `<iframe src="${escapeHtml(d.url)}" title="Embedded video" allowfullscreen="true"></iframe>`;
      }
      if (b.type === 'button' && d.text) {
        const bg = d.color || '#6A1B9A';
        return `<p style="text-align:${d.align || 'left'};"><a class="fem-block-btn" href="${escapeHtml(d.url || '#')}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 22px;border-radius:999px;background-color:${escapeHtml(bg)};color:#FFFFFF;font-weight:700;text-decoration:none;">${escapeHtml(d.text)}</a></p>`;
      }
      if (b.type === 'columns2' || b.type === 'columns3') {
        const cols = Array.isArray(d.cols) ? d.cols : ['', ''];
        const count = b.type === 'columns3' ? 3 : 2;
        const innerCols = cols.slice(0, count).map((c) => `<div class="fem-column-cell"><p>${escapeHtml(c || '')}</p></div>`).join('');
        return `<div class="fem-columns fem-columns-${count}">${innerCols}</div>`;
      }
      if (b.type === 'separator') {
        return '<hr />';
      }
      if (b.type === 'spacer') {
        return `<div style="height:${Number(d.height || 32)}px;"></div>`;
      }
      return '';
    })
    .filter(Boolean)
    .join('\n');

const computeWordStats = (blocks = []) => {
  const html = blocksToHtml(blocks);
  const plain = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const words = plain ? plain.split(' ').filter(Boolean).length : 0;
  return { words, readingTime: Math.max(1, Math.ceil(words / 200)) };
};

function ContentEditableField({ id, html, syncKey, placeholder, style, onBlurHtml, onInputHtml, onKeyUp, onKeyDown, onPaste, onFocus, onMouseUp }) {
  const elRef = useRef(null);
  const lastSyncRef = useRef('');

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    if (lastSyncRef.current !== syncKey) {
      el.innerHTML = html || '';
      lastSyncRef.current = syncKey;
    }
  }, [syncKey, html]);

  return (
    <div
      ref={elRef}
      id={id}
      contentEditable
      suppressContentEditableWarning
      data-placeholder={placeholder}
      onFocus={onFocus}
      onInput={(e) => onInputHtml && onInputHtml(e.currentTarget.innerHTML)}
      onBlur={(e) => onBlurHtml && onBlurHtml(e.currentTarget.innerHTML)}
      onKeyUp={onKeyUp}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      onMouseUp={onMouseUp}
      style={{ maxWidth: '100%', overflowWrap: 'anywhere', wordBreak: 'break-word', ...style }}
    />
  );
}

export default function PostsManager({ apiPrefix, getToken, resolvePhotoUrl, initialSection = 'all', onSectionChange, onBack }) {
  const [section, setSection] = useState(initialSection);
  const [posts, setPosts] = useState([]);
  const [counts, setCounts] = useState({ all: 0, published: 0, draft: 0, scheduled: 0, pending_review: 0, trash: 0 });
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // List filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [authorFilter, setAuthorFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkAction, setBulkAction] = useState('trash');
  const [quickEditPost, setQuickEditPost] = useState(null);

  // Taxonomies & Media
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [mediaList, setMediaList] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [catSearch, setCatSearch] = useState('');
  const [quickNewCat, setQuickNewCat] = useState('');

  // Editor & History (Undo / Redo)
  const [form, setForm] = useState(emptyPostForm());
  const formRef = useRef(form);
  formRef.current = form;
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [isDirty, setIsDirty] = useState(false);
  const [saveIndicator, setSaveIndicator] = useState('Saved'); // Saved | Saving... | Not Saved
  const [saving, setSaving] = useState(false);
  const [titleError, setTitleError] = useState('');
  const [slugInfo, setSlugInfo] = useState(null);

  // Editor UI Drawers & Modals
  const [showSidebarDrawer, setShowSidebarDrawer] = useState(typeof window !== 'undefined' ? window.innerWidth >= 1120 : true);
  const [isCompactViewport, setIsCompactViewport] = useState(typeof window !== 'undefined' ? window.innerWidth < 1120 : false);
  const [sidebarTab, setSidebarTab] = useState('post'); // post | block | seo
  const [openPanels, setOpenPanels] = useState({ featured: true, excerpt: false, status: true, visibility: true, authorFormat: false, taxonomy: false, seo: false, extra: false });
  const togglePanel = (key) => setOpenPanels((p) => ({ ...p, [key]: !p[key] }));
  const [selectedBlockIdx, setSelectedBlockIdx] = useState(0);
  const [showOutline, setShowOutline] = useState(false);
  const [showInserter, setShowInserter] = useState(false);
  const [showColorPopover, setShowColorPopover] = useState(false);
  const [slashMenuIdx, setSlashMenuIdx] = useState(null);
  const [slashQuery, setSlashQuery] = useState('');
  const [previewMode, setPreviewMode] = useState(null); // null | 'desktop' | 'tablet' | 'mobile'
  const [showPublishChecklist, setShowPublishChecklist] = useState(false);
  const [mediaPickerTarget, setMediaPickerTarget] = useState(null);
  const [cropQueue, setCropQueue] = useState(null); // { files, idx, uploaded, target }
  const [selectedMediaPreview, setSelectedMediaPreview] = useState(null);
  const [mediaPasteUrl, setMediaPasteUrl] = useState('');
  const [imageToolbarOpenIdx, setImageToolbarOpenIdx] = useState(null);
  const [selectionToolbar, setSelectionToolbar] = useState(null); // { idx, top, left }
  const [externalSyncNonce, setExternalSyncNonce] = useState(0);
  const dragIdxRef = useRef(null);
  const lastCursorBlockRef = useRef(0);
  const blockRefs = useRef({});
  const titleTextareaRef = useRef(null);

  // Taxonomy & Media Manager Forms
  const [newCat, setNewCat] = useState({ name: '', slug: '', description: '' });
  const [newTag, setNewTag] = useState({ name: '', slug: '' });
  const [mediaTypeFilter, setMediaTypeFilter] = useState('all');
  const [mediaSearch, setMediaSearch] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [editingMedia, setEditingMedia] = useState(null);

  // Revisions
  const [revPostId, setRevPostId] = useState('');
  const [revisions, setRevisions] = useState([]);
  const [selectedRevision, setSelectedRevision] = useState(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const changeSection = (next) => {
    setSection(next);
    if (onSectionChange) onSectionChange(next);
  };

  const authHeaders = useCallback(
    (isJson = true) => {
      const token = getToken();
      const h = {};
      if (token) h.Authorization = `Bearer ${token}`;
      if (isJson) h['Content-Type'] = 'application/json';
      return h;
    },
    [getToken]
  );

  const showSuccess = (msg) => { setErrorMsg(''); setNotice(msg); };
  const showError = (msg) => { setNotice(''); setErrorMsg(msg); };

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!errorMsg) return undefined;
    const t = setTimeout(() => setErrorMsg(''), 6000);
    return () => clearTimeout(t);
  }, [errorMsg]);

  const updateFormWithHistory = useCallback((updater) => {
    setForm((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      setUndoStack((u) => [...u.slice(-29), prev]);
      setRedoStack([]);
      setIsDirty(true);
      setSaveIndicator('Not Saved');
      try {
        localStorage.setItem(`fem_post_autosave_${next.id || 'new'}`, JSON.stringify({ ...next, savedAt: Date.now() }));
      } catch { }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (!u.length) return u;
      const prev = u[u.length - 1];
      setForm((curr) => {
        setRedoStack((r) => [...r, curr]);
        return prev;
      });
      setExternalSyncNonce((n) => n + 1);
      setIsDirty(true);
      setSaveIndicator('Not Saved');
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (!r.length) return r;
      const next = r[r.length - 1];
      setForm((curr) => {
        setUndoStack((u) => [...u, curr]);
        return next;
      });
      setExternalSyncNonce((n) => n + 1);
      setIsDirty(true);
      setSaveIndicator('Not Saved');
      return r.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    const onResize = () => {
      const compact = window.innerWidth < 1120;
      setIsCompactViewport(compact);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const el = titleTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [form.title, section]);

  // Recover unsaved new-post autosave on mount
  useEffect(() => {
    if (section === 'editor' && !form.id && !form.title) {
      try {
        const raw = localStorage.getItem('fem_post_autosave_new');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && (parsed.title || (parsed.blocks && parsed.blocks.length > 1))) {
            setForm(parsed);
            setSaveIndicator('Not Saved (Recovered)');
          }
        }
      } catch { }
    }
  }, [section, form.id, form.title]);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (section === 'editor' && isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [section, isDirty]);

  const fetchSupporting = useCallback(async () => {
    try {
      const [cRes, tRes, mRes, aRes] = await Promise.all([
        fetch(`${apiPrefix}/api/admin/categories`, { headers: authHeaders(false) }),
        fetch(`${apiPrefix}/api/admin/tags`, { headers: authHeaders(false) }),
        fetch(`${apiPrefix}/api/admin/media`, { headers: authHeaders(false) }),
        fetch(`${apiPrefix}/api/admin/authors`, { headers: authHeaders(false) }),
      ]);
      const [cJson, tJson, mJson, aJson] = await Promise.all([cRes.json(), tRes.json(), mRes.json(), aRes.json()]);
      if (cJson.success) setCategories(cJson.data || []);
      if (tJson.success) setTags(tJson.data || []);
      if (mJson.success) setMediaList(mJson.data || []);
      if (aJson.success) setAuthors(aJson.data || []);
    } catch { }
  }, [apiPrefix, authHeaders]);

  const fetchCounts = useCallback(async () => {
    try {
      const r = await fetch(`${apiPrefix}/api/admin/posts/counts`, { headers: authHeaders(false) });
      const j = await r.json();
      if (j.success && j.data) {
        setCounts(j.data);
        return;
      }
      if (r.status === 401 || r.status === 403) {
        const pubRes = await fetch(`${apiPrefix}/api/posts?per_page=1`);
        const pubJson = await pubRes.json();
        if (pubJson.success) {
          const total = Number(pubJson.pagination?.total || (pubJson.data || []).length || 0);
          setCounts({ all: total, published: total, draft: 0, scheduled: 0, pending_review: 0, trash: 0 });
        }
      }
    } catch { }
  }, [apiPrefix, authHeaders]);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const effectiveStatus = section === 'scheduled' ? 'scheduled' : section === 'trash' ? 'trash' : statusFilter;
      const qs = new URLSearchParams({
        page: String(page),
        limit: '20',
        status: effectiveStatus,
        category: categoryFilter,
        author: authorFilter,
        month: monthFilter,
        search,
        sort,
      });
      const r = await fetch(`${apiPrefix}/api/admin/posts?${qs.toString()}`, { headers: authHeaders(false) });
      const j = await r.json();
      if (j.success) {
        setPosts(j.data || []);
        if (j.pagination) setPagination(j.pagination);
      } else if ((r.status === 401 || r.status === 403) && ['all', 'published'].includes(effectiveStatus)) {
        const pubQs = new URLSearchParams({
          page: String(page),
          per_page: '20',
          category: categoryFilter,
          author: authorFilter,
          search,
        });
        const pubRes = await fetch(`${apiPrefix}/api/posts?${pubQs.toString()}`);
        const pubJson = await pubRes.json();
        if (pubJson.success) {
          const rows = (pubJson.data || []).map((p) => ({
            ...p,
            status: p.status || 'published',
          }));
          setPosts(rows);
          if (pubJson.pagination) setPagination(pubJson.pagination);
        }
      }
    } catch {
      showError('Failed to load posts.');
    } finally {
      setLoading(false);
    }
  }, [apiPrefix, authHeaders, section, statusFilter, categoryFilter, authorFilter, monthFilter, search, sort, page]);

  useEffect(() => {
    fetchSupporting();
    fetchCounts();
  }, [fetchSupporting, fetchCounts]);

  useEffect(() => {
    if (['all', 'scheduled', 'trash', 'revisions'].includes(section)) {
      fetchPosts();
    }
  }, [section, fetchPosts]);

  // Autosave every 30 seconds (both localStorage & backend)
  useEffect(() => {
    if (section !== 'editor') return undefined;
    const timer = setInterval(async () => {
      try {
        localStorage.setItem(`fem_post_autosave_${form.id || 'new'}`, JSON.stringify({ ...form, savedAt: Date.now() }));
      } catch { }
      if (!form.id) return;
      setSaveIndicator('Saving...');
      try {
        const res = await fetch(`${apiPrefix}/api/admin/posts/${form.id}/autosave`, {
          method: 'POST',
          headers: authHeaders(true),
          body: JSON.stringify({
            title: form.title,
            subtitle: form.subtitle,
            slug: form.slug,
            excerpt: form.excerpt,
            content_json: { version: 1, blocks: form.blocks },
            content_html: blocksToHtml(form.blocks),
            meta: form.meta,
          }),
        });
        const j = await res.json();
        if (j.success) {
          setSaveIndicator('Saved');
          setIsDirty(false);
        }
      } catch {
        setSaveIndicator('Not Saved');
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [section, form, apiPrefix, authHeaders]);

  const handleSavePost = useCallback(async (mode = 'draft') => {
    const isPublishing = mode === 'publish' || mode === 'scheduled' || mode === 'update_published';
    if (isPublishing && !form.title.trim()) {
      setTitleError('Post Title is required.');
      showError('Post Title is required before publishing.');
      titleTextareaRef.current?.focus();
      return;
    }
    setTitleError('');
    setSaving(true);
    setSaveIndicator('Saving...');
    try {
      const contentHtml = blocksToHtml(form.blocks);
      const publishAt = form.publish_date ? new Date(`${form.publish_date}T${form.publish_time || '09:00'}:00+05:30`).toISOString() : null;
      const payload = {
        version: form.version,
        title: form.title,
        subtitle: form.subtitle,
        slug: form.slug,
        excerpt: form.excerpt,
        content_json: { version: 1, blocks: form.blocks },
        content_html: contentHtml,
        status: mode === 'pending_review' ? 'pending_review' : mode === 'scheduled' ? 'scheduled' : form.status === 'published' && mode === 'update_published' ? 'published' : mode === 'publish' ? 'published' : 'draft',
        explicit_publish: mode === 'update_published' || mode === 'publish',
        visibility: form.visibility,
        format: form.format,
        media_url: form.media_url,
        author_id: form.author_id || undefined,
        author_name: authors.find((a) => String(a.id) === String(form.author_id))?.name || form.author_name || undefined,
        featured_media_id: form.featured_media_id || null,
        primary_category_id: form.primary_category_id || null,
        category_ids: form.category_ids,
        tag_ids: form.tag_ids,
        gallery: form.gallery,
        publish_at: publishAt,
        meta: form.meta,
      };

      let savedId = form.id;
      if (!form.id) {
        const res = await fetch(`${apiPrefix}/api/admin/posts`, {
          method: 'POST',
          headers: authHeaders(true),
          body: JSON.stringify(payload),
        });
        const j = await res.json();
        if (!j.success) {
          setSaveIndicator('Not Saved');
          return showError(j.message || j.error?.message || 'Failed to save post.');
        }
        savedId = j.data.id;
        setForm((prev) => ({ ...prev, id: j.data.id, version: j.data.version, slug: j.data.slug, status: j.data.status }));
      } else {
        const res = await fetch(`${apiPrefix}/api/admin/posts/${form.id}`, {
          method: 'PATCH',
          headers: authHeaders(true),
          body: JSON.stringify(payload),
        });
        const j = await res.json();
        if (!j.success) {
          setSaveIndicator('Not Saved');
          return showError(j.message || j.error?.message || 'Failed to update post.');
        }
        setForm((prev) => ({ ...prev, version: j.data.version, slug: j.data.slug, status: j.data.status }));
      }

      if ((mode === 'publish' || mode === 'scheduled' || mode === 'update_published') && savedId) {
        const pubRes = await fetch(`${apiPrefix}/api/admin/posts/${savedId}/publish`, {
          method: 'POST',
          headers: authHeaders(true),
          body: JSON.stringify({
            title: form.title,
            subtitle: form.subtitle,
            slug: form.slug,
            excerpt: form.excerpt,
            content_json: { version: 1, blocks: form.blocks },
            content_html: contentHtml,
            publish_at: mode === 'scheduled' ? publishAt : null,
            meta: form.meta,
          }),
        });
        const pubJson = await pubRes.json();
        if (!pubJson.success) {
          setSaveIndicator('Not Saved');
          return showError(pubJson.message || pubJson.error?.message || 'Publish failed.');
        }
        setForm((prev) => ({ ...prev, version: pubJson.data.version, status: pubJson.data.status, slug: pubJson.data.slug }));
        showSuccess(pubJson.message);
      } else {
        showSuccess(mode === 'pending_review' ? 'Submitted for review!' : 'Draft saved!');
      }

      localStorage.removeItem(`fem_post_autosave_${savedId || 'new'}`);
      localStorage.removeItem('fem_post_autosave_new');
      setIsDirty(false);
      setSaveIndicator('Saved');
      setShowPublishChecklist(false);
      fetchCounts();
    } catch {
      setSaveIndicator('Not Saved');
      showError('Network error saving post.');
    } finally {
      setSaving(false);
    }
  }, [form, authors, apiPrefix, authHeaders, fetchCounts]);

  // Keyboard shortcuts: Ctrl+S (save), Ctrl+Z (undo), Ctrl+Y (redo)
  useEffect(() => {
    if (section !== 'editor') return undefined;
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSavePost(form.status === 'published' ? 'update_published' : 'draft');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        if (document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [section, form.status, handleSavePost, handleUndo, handleRedo]);

  const openEditorForPost = async (postId) => {
    setLoading(true);
    try {
      const r = await fetch(`${apiPrefix}/api/admin/posts/${postId}`, { headers: authHeaders(false) });
      const j = await r.json();
      if (!j.success) return showError(j.message || 'Could not load post');
      const p = j.data;
      const src = p.draft || p;
      const blocks = Array.isArray(src.content_json?.blocks) && src.content_json.blocks.length
        ? src.content_json.blocks
        : [{ id: 'b1', type: 'paragraph', data: { html: src.content_html || '', align: 'left', color: '#111827' } }];

      let pubDate = '';
      let pubTime = '';
      if (p.publish_at) {
        const d = new Date(p.publish_at);
        pubDate = d.toISOString().slice(0, 10);
        pubTime = d.toISOString().slice(11, 16);
      }

      setForm({
        id: p.id,
        version: p.version || 1,
        title: src.title || p.title || '',
        subtitle: src.subtitle || p.subtitle || '',
        slug: src.slug || p.slug || '',
        excerpt: src.excerpt || p.excerpt || '',
        blocks,
        status: p.status || 'draft',
        visibility: p.visibility || 'public',
        format: p.format || 'standard',
        media_url: p.media_url || '',
        author_id: p.author_id || '',
        author_name: p.author_name || '',
        featured_media_id: p.featured_media_id || '',
        featured_image_url: p.featured_image_url || '',
        featured_image_alt: p.featured_image_alt || '',
        featured_image_caption: '',
        primary_category_id: p.primary_category_id || '',
        category_ids: (p.categories || []).map((c) => c.id),
        tag_ids: (p.tags || []).map((t) => t.id),
        gallery: p.gallery || [],
        publish_date: pubDate,
        publish_time: pubTime,
        meta: { ...emptyPostForm().meta, ...(p.meta || {}) },
      });
      setUndoStack([]);
      setRedoStack([]);
      lastCursorBlockRef.current = 0;
      setSelectedBlockIdx(0);
      setImageToolbarOpenIdx(null);
      setExternalSyncNonce((n) => n + 1);
      setIsDirty(false);
      setSaveIndicator('Saved');
      changeSection('editor');
    } catch {
      showError('Failed to load post into editor.');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadMedia = async (file) => {
    if (!file) return null;
    setUploadingMedia(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch(`${apiPrefix}/api/admin/media`, {
        method: 'POST',
        headers: authHeaders(false),
        body: fd,
      });
      const j = await r.json();
      if (j.success) {
        showSuccess('Media uploaded!');
        fetchSupporting();
        return j.data;
      }
      showError(j.message || j.error?.message || 'Upload failed');
      return null;
    } catch {
      showError('Upload failed');
      return null;
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleUploadMultipleMedia = async (fileList) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return [];
    if (files.length === 1) {
      const single = await handleUploadMedia(files[0]);
      return single ? [single] : [];
    }
    setUploadingMedia(true);
    const uploaded = [];
    let failed = 0;
    try {
      for (const file of files) {
        try {
          const fd = new FormData();
          fd.append('file', file);
          const r = await fetch(`${apiPrefix}/api/admin/media`, {
            method: 'POST',
            headers: authHeaders(false),
            body: fd,
          });
          const j = await r.json();
          if (j.success && j.data) {
            uploaded.push(j.data);
          } else {
            failed += 1;
          }
        } catch {
          failed += 1;
        }
      }
      if (uploaded.length) {
        fetchSupporting();
        if (failed > 0) {
          showError(`${uploaded.length} image(s) uploaded, ${failed} failed.`);
        } else {
          showSuccess(`${uploaded.length} images uploaded!`);
        }
      } else if (failed > 0) {
        showError('Upload failed');
      }
      return uploaded;
    } finally {
      setUploadingMedia(false);
    }
  };

  const scrollAndSelectBlock = useCallback((blockId, blockIdx, isMediaBlock = false) => {
    setSelectedBlockIdx(blockIdx);
    lastCursorBlockRef.current = blockIdx;
    if (isMediaBlock) {
      setImageToolbarOpenIdx(blockIdx);
    }
    setTimeout(() => {
      const el = blockRefs.current[blockId];
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
  }, []);

  const addBlock = (type, replaceIdx = null, customData = null) => {
    const id = `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const defaults = {
      paragraph: { html: '', align: 'left', color: '#111827' },
      heading: { level: 2, text: '', html: '', align: 'left', color: '#111827' },
      list: { style: 'unordered', itemsText: '' },
      ordered_list: { style: 'ordered', itemsText: '' },
      quote: { text: '', attribution: '', align: 'left', color: '#111827' },
      pullquote: { text: '', attribution: '' },
      code: { code: '' },
      table: { rows: [['Column 1', 'Column 2'], ['Value 1', 'Value 2']] },
      image: { mediaId: '', url: '', alt: '', caption: '', linkUrl: '', align: 'center', width: 100 },
      image_text: {
        mediaId: '',
        imageUrl: '',
        alt: '',
        caption: '',
        linkUrl: '',
        html: '',
        imagePosition: 'left',
        imageWidth: 50,
        verticalAlign: 'center',
      },
      gallery: { images: [] },
      video: { url: '' },
      audio: { url: '' },
      file: { url: '', label: 'Download Attachment' },
      youtube: { url: '' },
      vimeo: { url: '' },
      button: { text: 'Learn More', url: 'https://fempreneur.club', color: '#6A1B9A', align: 'left' },
      columns2: { cols: ['Left column text...', 'Right column text...'] },
      columns3: { cols: ['Column 1...', 'Column 2...', 'Column 3...'] },
      separator: {},
      spacer: { height: 32 },
    };
    const blockData = { ...(defaults[type] || {}), ...(customData || {}) };

    const currentBlocks = formRef.current?.blocks || [];
    let targetIdx = 0;
    if (replaceIdx !== null && replaceIdx >= 0 && replaceIdx < currentBlocks.length) {
      targetIdx = replaceIdx;
    } else if (currentBlocks.length > 0) {
      const cursorIdx = Math.min(Math.max(0, lastCursorBlockRef.current), currentBlocks.length - 1);
      const curBlock = currentBlocks[cursorIdx];
      const liveEl = typeof document !== 'undefined' ? document.getElementById(`fem-block-rt-${cursorIdx}`) : null;
      const curPlain = (liveEl ? liveEl.innerText : (curBlock?.data?.html || '').replace(/<[^>]+>/g, '')).trim();
      if (curBlock?.type === 'paragraph' && (!curPlain || curPlain === '/')) {
        targetIdx = cursorIdx;
      } else {
        targetIdx = cursorIdx + 1;
      }
    }

    updateFormWithHistory((prev) => {
      const nextBlocks = [...prev.blocks];
      if (replaceIdx !== null && replaceIdx >= 0 && replaceIdx < nextBlocks.length) {
        nextBlocks.splice(replaceIdx, 1, { id, type, data: blockData });
      } else {
        const cursorIdx = Math.min(Math.max(0, lastCursorBlockRef.current), nextBlocks.length - 1);
        const curBlock = nextBlocks[cursorIdx];
        const liveEl = typeof document !== 'undefined' ? document.getElementById(`fem-block-rt-${cursorIdx}`) : null;
        const curPlain = (liveEl ? liveEl.innerText : (curBlock?.data?.html || '').replace(/<[^>]+>/g, '')).trim();
        if (curBlock?.type === 'paragraph' && (!curPlain || curPlain === '/')) {
          nextBlocks.splice(cursorIdx, 1, { id, type, data: blockData });
        } else {
          nextBlocks.splice(cursorIdx + 1, 0, { id, type, data: blockData });
        }
      }
      if (type !== 'paragraph' && nextBlocks[targetIdx + 1]?.type !== 'paragraph') {
        nextBlocks.splice(targetIdx + 1, 0, {
          id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-p`,
          type: 'paragraph',
          data: { html: '', align: 'left', color: '#111827' },
        });
      }
      return { ...prev, blocks: nextBlocks };
    });

    setShowInserter(false);
    setSlashMenuIdx(null);
    setSlashQuery('');
    scrollAndSelectBlock(id, targetIdx, type === 'image' || type === 'image_text');
    if (type === 'image_text') {
      setTimeout(() => {
        document.getElementById(`fem-block-rt-${targetIdx + 1}`)?.focus();
      }, 90);
    }
    if (type === 'image') {
      setMediaPickerTarget({ insertOrReplaceIdx: targetIdx });
    }
  };

  const captureParagraphSplit = (idx) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;
    const targetEl = document.getElementById(`fem-block-rt-${idx}`);
    const sel = window.getSelection();
    if (!targetEl || !sel || sel.rangeCount === 0 || !targetEl.contains(sel.anchorNode)) return null;
    const range = sel.getRangeAt(0);
    const fullText = (targetEl.innerText || '').trim();
    if (!fullText || fullText === '/') return null;

    const beforeRange = range.cloneRange();
    beforeRange.selectNodeContents(targetEl);
    beforeRange.setEnd(range.startContainer, range.startOffset);
    const beforeDiv = document.createElement('div');
    beforeDiv.appendChild(beforeRange.cloneContents());
    const beforeHtml = beforeDiv.innerHTML;
    const beforeText = (beforeDiv.textContent || '').trim();

    const afterRange = range.cloneRange();
    afterRange.selectNodeContents(targetEl);
    afterRange.setStart(range.endContainer, range.endOffset);
    const afterDiv = document.createElement('div');
    afterDiv.appendChild(afterRange.cloneContents());
    const afterHtml = afterDiv.innerHTML;
    const afterText = (afterDiv.textContent || '').trim();

    if (!beforeText) return { position: 'start' };
    if (!afterText) return { position: 'end' };
    return { position: 'middle', beforeHtml, afterHtml };
  };

  const insertOrUpdateImageBlocks = (targetIdx, mediaItems, overrides = {}) => {
    const items = (Array.isArray(mediaItems) ? mediaItems : [mediaItems]).filter(Boolean);
    if (!items.length) return;

    const currentBlocks = formRef.current?.blocks || [];
    const stamp = Date.now();
    const insertType = overrides.blockType === 'image_text' ? 'image_text' : 'image';
    const makeImageBlock = (item, i) => ({
      id: (i === 0 && targetIdx !== null && currentBlocks[targetIdx]?.id) || `b-${stamp}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      type: insertType,
      data: insertType === 'image_text'
        ? {
          mediaId: item.id || '',
          imageUrl: item.url,
          alt: overrides.alt !== undefined ? overrides.alt : (item.alt_text || ''),
          caption: overrides.caption !== undefined ? overrides.caption : (item.caption || ''),
          linkUrl: '',
          html: '',
          imagePosition: 'left',
          imageWidth: 50,
          verticalAlign: 'center',
        }
        : {
          mediaId: item.id || '',
          url: item.url,
          alt: overrides.alt !== undefined ? overrides.alt : (item.alt_text || ''),
          caption: overrides.caption !== undefined ? overrides.caption : (item.caption || ''),
          linkUrl: '',
          align: overrides.align || 'center',
          width: 100,
        },
    });

    const existing = targetIdx !== null ? currentBlocks[targetIdx] : null;
    const rawCursor = overrides.cursorIdx !== undefined ? overrides.cursorIdx : lastCursorBlockRef.current;
    const cursorIdx = currentBlocks.length > 0 ? Math.min(Math.max(0, rawCursor), currentBlocks.length - 1) : 0;
    const curBlock = currentBlocks[cursorIdx];
    const liveEl = typeof document !== 'undefined' ? document.getElementById(`fem-block-rt-${cursorIdx}`) : null;
    const curPlain = (liveEl ? liveEl.innerText : (curBlock?.data?.html || '').replace(/<[^>]+>/g, '')).trim();
    const split = overrides.cursorSplit;

    let resolvedFirstIdx = targetIdx ?? 0;
    let resolvedLastIdx = targetIdx ?? 0;
    let focusBlockId = null;

    if (existing && (existing.type === 'image' || existing.type === 'image_text')) {
      resolvedFirstIdx = targetIdx;
      resolvedLastIdx = targetIdx + items.length - 1;
      focusBlockId = existing.id;
    } else if (curBlock?.type === 'paragraph' && (!curPlain || curPlain === '/')) {
      resolvedFirstIdx = cursorIdx;
      resolvedLastIdx = cursorIdx + items.length - 1;
    } else if (curBlock?.type === 'paragraph' && split?.position === 'middle') {
      resolvedFirstIdx = cursorIdx + 1;
      resolvedLastIdx = cursorIdx + items.length;
    } else if (overrides.insertBefore || (curBlock?.type === 'paragraph' && split?.position === 'start')) {
      resolvedFirstIdx = cursorIdx;
      resolvedLastIdx = cursorIdx + items.length - 1;
    } else {
      resolvedFirstIdx = currentBlocks.length > 0 ? cursorIdx + 1 : 0;
      resolvedLastIdx = resolvedFirstIdx + items.length - 1;
    }

    const newImgBlocks = items.map((item, i) => makeImageBlock(item, i));
    const lastImgId = focusBlockId || newImgBlocks[newImgBlocks.length - 1].id;
    const didSplitMiddle = !existing && curBlock?.type === 'paragraph' && split?.position === 'middle';

    updateFormWithHistory((prev) => {
      const next = [...prev.blocks];
      const prevExisting = targetIdx !== null ? next[targetIdx] : null;
      if (prevExisting && prevExisting.type === 'image') {
        const firstItem = items[0];
        next[targetIdx] = {
          ...prevExisting,
          data: {
            ...prevExisting.data,
            mediaId: firstItem.id,
            url: firstItem.url,
            alt: overrides.alt !== undefined ? overrides.alt : (firstItem.alt_text || prevExisting.data.alt || ''),
            caption: overrides.caption !== undefined ? overrides.caption : (firstItem.caption || prevExisting.data.caption || ''),
            align: overrides.align || prevExisting.data.align || 'center',
          },
        };
        if (newImgBlocks.length > 1) {
          next.splice(targetIdx + 1, 0, ...newImgBlocks.slice(1));
        }
      } else if (prevExisting && prevExisting.type === 'image_text') {
        const firstItem = items[0];
        next[targetIdx] = {
          ...prevExisting,
          data: {
            ...prevExisting.data,
            mediaId: firstItem.id,
            imageUrl: firstItem.url,
            alt: overrides.alt !== undefined ? overrides.alt : (firstItem.alt_text || prevExisting.data.alt || ''),
            caption: overrides.caption !== undefined ? overrides.caption : (firstItem.caption || prevExisting.data.caption || ''),
          },
        };
        if (newImgBlocks.length > 1) {
          next.splice(targetIdx + 1, 0, ...newImgBlocks.slice(1));
        }
      } else if (curBlock?.type === 'paragraph' && (!curPlain || curPlain === '/')) {
        next.splice(cursorIdx, 1, ...newImgBlocks);
      } else if (didSplitMiddle) {
        next[cursorIdx] = {
          ...next[cursorIdx],
          data: { ...next[cursorIdx].data, html: split.beforeHtml },
        };
        const afterPara = {
          id: `b-${stamp}-after-${Math.random().toString(36).slice(2, 6)}`,
          type: 'paragraph',
          data: {
            html: split.afterHtml,
            align: next[cursorIdx]?.data?.align || 'left',
            color: next[cursorIdx]?.data?.color || '#111827',
          },
        };
        next.splice(cursorIdx + 1, 0, ...newImgBlocks, afterPara);
      } else if (overrides.insertBefore || (curBlock?.type === 'paragraph' && split?.position === 'start')) {
        next.splice(cursorIdx, 0, ...newImgBlocks);
      } else {
        const insertAt = next.length > 0 ? Math.min(cursorIdx + 1, next.length) : 0;
        next.splice(insertAt, 0, ...newImgBlocks);
      }

      if (next[resolvedLastIdx + 1]?.type !== 'paragraph') {
        next.splice(resolvedLastIdx + 1, 0, {
          id: `b-${stamp}-${Math.random().toString(36).slice(2, 6)}-p`,
          type: 'paragraph',
          data: { html: '', align: 'left', color: '#111827' },
        });
      }
      return { ...prev, blocks: next };
    });

    if (didSplitMiddle) {
      setExternalSyncNonce((n) => n + 1);
    }
    scrollAndSelectBlock(lastImgId, resolvedLastIdx, true);
    if (targetIdx === null) {
      if (insertType === 'image_text') {
        lastCursorBlockRef.current = resolvedFirstIdx;
        setTimeout(() => {
          const itEl = document.getElementById(`fem-block-it-${resolvedFirstIdx}`);
          if (itEl) {
            itEl.focus();
            lastCursorBlockRef.current = resolvedFirstIdx;
            setSelectedBlockIdx(resolvedFirstIdx);
          }
        }, 100);
      } else {
        const nextParaIdx = resolvedLastIdx + 1;
        lastCursorBlockRef.current = nextParaIdx;
        setTimeout(() => {
          const belowEl = document.getElementById(`fem-block-rt-${nextParaIdx}`);
          if (belowEl) {
            belowEl.focus();
            lastCursorBlockRef.current = nextParaIdx;
            setSelectedBlockIdx(nextParaIdx);
          }
        }, 100);
      }
    }
  };

  const insertOrUpdateImageBlock = (targetIdx, mediaItem, overrides = {}) => {
    insertOrUpdateImageBlocks(targetIdx, [mediaItem], overrides);
  };

  const convertSelectionToHeading = (idx, level) => {
    const sel = window.getSelection();
    const el = document.getElementById(`fem-block-rt-${idx}`);
    if (!el) return;
    const selectedText = sel && sel.rangeCount > 0 && el.contains(sel.anchorNode) ? sel.toString().trim() : '';
    const fullText = (el.innerText || '').trim();

    // Partial selection inside paragraph: split out into a dedicated Heading block
    if (selectedText && selectedText.length < fullText.length) {
      const headingId = `b-${Date.now()}-h`;
      try {
        const range = sel.getRangeAt(0);
        range.deleteContents();
      } catch { }
      const remainingHtml = el.innerHTML.trim();
      updateFormWithHistory((prev) => {
        const next = [...prev.blocks];
        next[idx] = { ...next[idx], data: { ...next[idx].data, html: remainingHtml } };
        next.splice(idx + 1, 0, {
          id: headingId,
          type: 'heading',
          data: { level, text: selectedText, html: escapeHtml(selectedText), align: 'left', color: '#111827' },
        });
        return { ...prev, blocks: next };
      });
      setExternalSyncNonce((n) => n + 1);
      setSelectionToolbar(null);
      scrollAndSelectBlock(headingId, idx + 1, false);
      return;
    }

    // Full block conversion
    updateFormWithHistory((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) =>
        i === idx
          ? {
            ...b,
            type: 'heading',
            data: { level, text: fullText, html: el.innerHTML || escapeHtml(fullText), align: b.data?.align || 'left', color: b.data?.color || '#111827' },
          }
          : b
      ),
    }));
    setExternalSyncNonce((n) => n + 1);
    setSelectionToolbar(null);
  };

  const updateBlock = (idx, patch) => {
    updateFormWithHistory((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) => (i === idx ? { ...b, data: { ...b.data, ...patch } } : b)),
    }));
  };

  const moveBlock = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= form.blocks.length) return;
    updateFormWithHistory((prev) => {
      const copy = [...prev.blocks];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return { ...prev, blocks: copy };
    });
    setSelectedBlockIdx(target);
    lastCursorBlockRef.current = target;
  };

  const duplicateBlock = (idx) => {
    updateFormWithHistory((prev) => {
      const b = prev.blocks[idx];
      const copy = { ...b, id: `b-${Date.now()}`, data: { ...b.data } };
      const next = [...prev.blocks];
      next.splice(idx + 1, 0, copy);
      return { ...prev, blocks: next };
    });
  };

  const removeBlock = (idx) => {
    updateFormWithHistory((prev) => ({
      ...prev,
      blocks: prev.blocks.length > 1 ? prev.blocks.filter((_, i) => i !== idx) : [{ id: 'b1', type: 'paragraph', data: { html: '', align: 'left', color: '#111827' } }],
    }));
  };

  // Smart paste handler: uploads pasted images as image blocks & preserves clean Word/Docs formatting
  const handleSmartPaste = async (idx, e) => {
    const clipboard = e.clipboardData;
    if (!clipboard) return;

    // 1. Check for pasted image file(s) (e.g. screenshot, Copy Image, local files)
    const files = Array.from(clipboard.files || []).filter((f) => f.type?.startsWith('image/'));
    const itemFiles = Array.from(clipboard.items || [])
      .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
      .map((it) => it.getAsFile())
      .filter(Boolean);
    const imageFiles = files.length ? files : itemFiles;

    if (imageFiles.length > 0) {
      e.preventDefault();
      lastCursorBlockRef.current = idx;
      const cursorSplit = captureParagraphSplit(idx);
      const uploadedItems = await handleUploadMultipleMedia(imageFiles);
      if (uploadedItems.length > 0) {
        insertOrUpdateImageBlocks(null, uploadedItems, {
          align: 'center',
          cursorIdx: idx,
          cursorSplit,
          insertBefore: cursorSplit?.position === 'start',
        });
      }
      return;
    }

    // 2. Check HTML paste for copied <img src="https://..."> or rich text
    const html = clipboard.getData('text/html');
    if (!html) return;

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const imgs = Array.from(doc.body.querySelectorAll('img'));
    const textWithoutImgs = (doc.body.textContent || '').trim();

    if (imgs.length >= 1 && !textWithoutImgs) {
      const validImgs = imgs
        .map((img) => ({
          id: '',
          url: img.getAttribute('src') || '',
          alt_text: img.getAttribute('alt') || '',
          caption: '',
        }))
        .filter((im) => /^https?:\/\//i.test(im.url) || im.url.startsWith('/uploads/'));
      if (validImgs.length > 0) {
        e.preventDefault();
        lastCursorBlockRef.current = idx;
        const cursorSplit = captureParagraphSplit(idx);
        insertOrUpdateImageBlocks(null, validImgs, {
          align: 'center',
          cursorIdx: idx,
          cursorSplit,
          insertBefore: cursorSplit?.position === 'start',
        });
        return;
      }
    }

    e.preventDefault();
    const cleanText = doc.body.innerHTML
      .replace(/<(?!\/?(h2|h3|h4|ul|ol|li|strong|b|em|i|u|s|a|p|br)\b)[^>]+>/gi, '')
      .replace(/\s(class|style|id|data-[a-z-]+)="[^"]*"/gi, '');
    const inserted = document.execCommand('insertHTML', false, cleanText);
    const el = document.getElementById(`fem-block-rt-${idx}`);
    if (inserted && el) {
      updateBlock(idx, { html: el.innerHTML });
    } else {
      updateBlock(idx, { html: (form.blocks[idx]?.data?.html || '') + cleanText });
      setExternalSyncNonce((n) => n + 1);
    }
  };

  const execInlineFormat = (idx, cmd, val = null) => {
    document.execCommand(cmd, false, val);
    const el =
      document.getElementById(`fem-block-rt-${idx}`) ||
      document.getElementById(`fem-block-hd-${idx}`) ||
      document.getElementById(`fem-block-it-${idx}`);
    if (el) {
      updateBlock(idx, {
        html: el.innerHTML,
        ...(form.blocks[idx]?.type === 'heading' ? { text: el.innerText } : {}),
      });
    }
  };

  const { words, readingTime } = computeWordStats(form.blocks);
  const headings = form.blocks
    .map((b, i) => ({ ...b, idx: i }))
    .filter((b) => b.type === 'heading' && (b.data?.text || (b.data?.html || '').replace(/<[^>]+>/g, '').trim()));

  // SEO & Readability Checklists
  const kp = (form.meta.focus_keyphrase || '').toLowerCase().trim();
  const seoTitleLen = (form.meta.seo_title || '').length;
  const metaDescLen = (form.meta.meta_description || '').length;
  const seoChecks = [
    { label: 'Focus keyphrase set', ok: Boolean(kp) },
    { label: 'Keyphrase in Post Title', ok: Boolean(kp && form.title.toLowerCase().includes(kp)) },
    { label: 'Keyphrase in URL Slug', ok: Boolean(kp && (form.slug || form.title).toLowerCase().includes(kp.replace(/\s+/g, '-'))) },
    { label: 'SEO Title length (30–60 chars)', ok: seoTitleLen >= 30 && seoTitleLen <= 60 },
    { label: 'Meta Description length (70–160 chars)', ok: metaDescLen >= 70 && metaDescLen <= 160 },
    { label: 'Featured Image set', ok: Boolean(form.featured_image_url) },
  ];
  const readabilityChecks = [
    { label: 'At least 300 words', ok: words >= 300 },
    { label: 'Uses subheadings (H2/H3/H4)', ok: headings.length > 0 },
    { label: 'Excerpt provided', ok: Boolean((form.excerpt || '').trim()) },
    { label: 'Primary Category selected', ok: Boolean(form.primary_category_id) },
  ];

  // ===========================================================================
  // RENDER: WORDPRESS GUTENBERG-STYLE FULL-WIDTH EDITOR
  // ===========================================================================
  if (section === 'editor') {
    const activeBlock = form.blocks[selectedBlockIdx] || form.blocks[0];
    const handleTextSelectionCheck = (idx) => {
      const sel = window.getSelection();
      const el =
        document.getElementById(`fem-block-rt-${idx}`) ||
        document.getElementById(`fem-block-hd-${idx}`) ||
        document.getElementById(`fem-block-it-${idx}`);
      if (!sel || sel.isCollapsed || !el || !el.contains(sel.anchorNode) || !sel.toString().trim()) {
        setSelectionToolbar(null);
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      setSelectionToolbar({
        idx,
        top: Math.max(8, rect.top - 44),
        left: Math.min(window.innerWidth - 290, Math.max(12, rect.left)),
      });
    };

    const sidebarPanel = (
      <div style={{ background: '#FFFFFF', borderRadius: isCompactViewport ? '0' : '14px', border: '1px solid #E5E7EB', overflow: 'hidden', height: isCompactViewport ? '100%' : 'auto', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 14px', borderBottom: '1px solid #F3F4F6' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', flex: 1, background: '#F3F4F6', padding: '4px', borderRadius: '999px' }}>
            {[{ id: 'post', label: 'Post' }, { id: 'block', label: 'Block' }].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setSidebarTab(st.id)}
                style={{
                  padding: '7px 8px',
                  border: 'none',
                  borderRadius: '999px',
                  background: sidebarTab === st.id ? 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)' : 'transparent',
                  color: sidebarTab === st.id ? '#FFFFFF' : '#4B5563',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                }}
              >
                {st.label}
              </button>
            ))}
          </div>
          {isCompactViewport && (
            <button type="button" onClick={() => setShowSidebarDrawer(false)} aria-label="Close Settings" style={{ padding: '6px', border: 'none', background: 'transparent', cursor: 'pointer', color: '#4B5563' }}>
              <X size={18} />
            </button>
          )}
        </div>

        <div style={{ padding: '4px 16px 16px', display: 'grid', gap: '0', maxHeight: isCompactViewport ? 'calc(100vh - 64px)' : '78vh', overflowY: 'auto' }}>
          {sidebarTab === 'post' && (
            <>
              {/* Featured image accordion */}
              <div style={{ borderBottom: '1px solid #E5E7EB', padding: '12px 0' }}>
                <button type="button" onClick={() => togglePanel('featured')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontSize: '0.86rem', fontWeight: 700, color: '#111827' }}>
                  <span>Featured image</span>
                  {openPanels.featured ? <ChevronDown size={15} color="#6B7280" /> : <ChevronRight size={15} color="#6B7280" />}
                </button>
                {openPanels.featured && (
                  <div style={{ marginTop: '10px', display: 'grid', gap: '8px' }}>
                    {form.featured_image_url ? (
                      <>
                        <img src={resolvePhotoUrl(form.featured_image_url)} alt="" style={{ width: '100%', height: '136px', objectFit: 'cover', borderRadius: '10px', border: '1px solid #E5E7EB' }} />
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button type="button" onClick={() => setMediaPickerTarget('featured')} className="fem-btn fem-btn-outline" style={{ flex: 1, fontSize: '0.75rem', borderRadius: '999px' }}>Replace</button>
                          <button type="button" onClick={() => updateFormWithHistory((p) => ({ ...p, featured_media_id: '', featured_image_url: '' }))} className="fem-btn fem-btn-outline" style={{ fontSize: '0.75rem', borderRadius: '999px', color: '#DC2626', borderColor: '#FECACA' }}>Remove</button>
                        </div>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMediaPickerTarget('featured')}
                        style={{
                          width: '100%',
                          padding: '18px 12px',
                          borderRadius: '12px',
                          border: '1.5px dashed #D1D5DB',
                          background: '#F9FAFB',
                          color: '#4B5563',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          cursor: 'pointer',
                        }}
                      >
                        <ImageIcon size={16} color="#6B7280" />
                        <span>Set Featured Image</span>
                      </button>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                      <label style={{ color: '#6A1B9A', fontWeight: 600, cursor: 'pointer' }}>
                        Upload file
                        <input type="file" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const m = await handleUploadMedia(f); if (m) updateFormWithHistory((p) => ({ ...p, featured_media_id: m.id, featured_image_url: m.url })); } }} />
                      </label>
                      <button type="button" onClick={() => setMediaPickerTarget('gallery')} style={{ border: 'none', background: 'transparent', color: '#6A1B9A', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
                        Post Gallery ({form.gallery.length})
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Excerpt accordion */}
              <div style={{ borderBottom: '1px solid #E5E7EB', padding: '12px 0' }}>
                <button type="button" onClick={() => togglePanel('excerpt')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontSize: '0.86rem', fontWeight: 700, color: '#111827' }}>
                  <span>Excerpt</span>
                  {openPanels.excerpt ? <ChevronDown size={15} color="#6B7280" /> : <ChevronRight size={15} color="#6B7280" />}
                </button>
                {openPanels.excerpt && (
                  <div style={{ marginTop: '10px' }}>
                    <textarea rows={3} value={form.excerpt} onChange={(e) => updateFormWithHistory((p) => ({ ...p, excerpt: e.target.value }))} placeholder="Write a short excerpt..." style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                  </div>
                )}
              </div>

              {/* Status & schedule accordion */}
              <div style={{ borderBottom: '1px solid #E5E7EB', padding: '12px 0' }}>
                <button type="button" onClick={() => togglePanel('status')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontSize: '0.86rem', fontWeight: 700, color: '#111827' }}>
                  <span>Status &amp; schedule</span>
                  {openPanels.status ? <ChevronDown size={15} color="#6B7280" /> : <ChevronRight size={15} color="#6B7280" />}
                </button>
                {openPanels.status && (
                  <div style={{ marginTop: '10px', display: 'grid', gap: '8px' }}>
                    <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>Status</label>
                    <select value={form.status} onChange={(e) => updateFormWithHistory((p) => ({ ...p, status: e.target.value }))} style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.84rem', background: '#FFFFFF' }}>
                      <option value="draft">Draft</option>
                      <option value="pending_review">Pending Review</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="published">Published</option>
                    </select>
                    <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>Schedule (IST)</label>
                    <input
                      type="datetime-local"
                      value={form.publish_date ? `${form.publish_date}T${form.publish_time || '09:00'}` : ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!v) return updateFormWithHistory((p) => ({ ...p, publish_date: '', publish_time: '' }));
                        const [dPart, tPart] = v.split('T');
                        updateFormWithHistory((p) => ({ ...p, publish_date: dPart || '', publish_time: (tPart || '09:00').slice(0, 5) }));
                      }}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem', background: '#FFFFFF' }}
                    />
                  </div>
                )}
              </div>

              {/* Visibility & slug accordion */}
              <div style={{ borderBottom: '1px solid #E5E7EB', padding: '12px 0' }}>
                <button type="button" onClick={() => togglePanel('visibility')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontSize: '0.86rem', fontWeight: 700, color: '#111827' }}>
                  <span>Visibility &amp; slug</span>
                  {openPanels.visibility ? <ChevronDown size={15} color="#6B7280" /> : <ChevronRight size={15} color="#6B7280" />}
                </button>
                {openPanels.visibility && (
                  <div style={{ marginTop: '10px', display: 'grid', gap: '8px' }}>
                    <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>Visibility</label>
                    <select value={form.visibility} onChange={(e) => updateFormWithHistory((p) => ({ ...p, visibility: e.target.value }))} style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.84rem', background: '#FFFFFF' }}>
                      <option value="public">Public</option>
                      <option value="members">Members Only</option>
                    </select>
                    <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>URL Slug</label>
                    <input type="text" value={form.slug} onChange={(e) => updateFormWithHistory((p) => ({ ...p, slug: e.target.value }))} placeholder="auto-generated-slug" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                    <div style={{ fontSize: '0.72rem', color: '#6A1B9A', wordBreak: 'break-all' }}>https://fempreneur.club/posts/{form.slug || '...'}</div>
                  </div>
                )}
              </div>

              {/* Categories & tags accordion */}
              <div style={{ borderBottom: '1px solid #E5E7EB', padding: '12px 0' }}>
                <button type="button" onClick={() => togglePanel('taxonomy')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontSize: '0.86rem', fontWeight: 700, color: '#111827' }}>
                  <span>Categories &amp; tags</span>
                  {openPanels.taxonomy ? <ChevronDown size={15} color="#6B7280" /> : <ChevronRight size={15} color="#6B7280" />}
                </button>
                {openPanels.taxonomy && (
                  <div style={{ marginTop: '10px', display: 'grid', gap: '8px' }}>
                    <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>Categories</label>
                    <input value={catSearch} onChange={(e) => setCatSearch(e.target.value)} placeholder="Filter categories..." style={{ padding: '7px 9px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.78rem' }} />
                    <select value={form.primary_category_id} onChange={(e) => updateFormWithHistory((p) => ({ ...p, primary_category_id: e.target.value }))} style={{ padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', background: '#FFFFFF' }}>
                      <option value="">Primary Category</option>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <div style={{ maxHeight: '110px', overflowY: 'auto', display: 'grid', gap: '4px' }}>
                      {categories.filter((c) => !catSearch || c.name.toLowerCase().includes(catSearch.toLowerCase())).map((c) => (
                        <label key={c.id} style={{ display: 'flex', gap: '6px', fontSize: '0.8rem' }}>
                          <input type="checkbox" checked={form.category_ids.includes(c.id)} onChange={() => updateFormWithHistory((p) => ({ ...p, category_ids: p.category_ids.includes(c.id) ? p.category_ids.filter((x) => x !== c.id) : [...p.category_ids, c.id] }))} />
                          <span>{c.name}</span>
                        </label>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input value={quickNewCat} onChange={(e) => setQuickNewCat(e.target.value)} placeholder="Add new category..." style={{ flex: 1, padding: '6px 8px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.78rem' }} />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!quickNewCat.trim()) return;
                          const r = await fetch(`${apiPrefix}/api/admin/categories`, { method: 'POST', headers: authHeaders(true), body: JSON.stringify({ name: quickNewCat.trim() }) });
                          const j = await r.json();
                          if (j.success) { setQuickNewCat(''); fetchSupporting(); }
                        }}
                        className="fem-btn fem-btn-outline"
                        style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                      >
                        Add
                      </button>
                    </div>

                    <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>Tags</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                      {tags.map((t) => {
                        const sel = form.tag_ids.includes(t.id);
                        return (
                          <button key={t.id} type="button" onClick={() => updateFormWithHistory((p) => ({ ...p, tag_ids: sel ? p.tag_ids.filter((x) => x !== t.id) : [...p.tag_ids, t.id] }))} style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '0.74rem', border: sel ? 'none' : '1px solid #D1D5DB', background: sel ? '#6A1B9A' : '#FFFFFF', color: sel ? '#FFFFFF' : '#374151', cursor: 'pointer' }}>
                            #{t.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* SEO (score/100) accordion */}
              {(() => {
                const totalChecks = seoChecks.length + readabilityChecks.length;
                const passedChecks = seoChecks.filter((c) => c.ok).length + readabilityChecks.filter((c) => c.ok).length;
                const liveSeoScore = Math.round((passedChecks / Math.max(1, totalChecks)) * 100);
                return (
                  <div style={{ padding: '12px 0' }}>
                    <button type="button" onClick={() => togglePanel('seo')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontSize: '0.86rem', fontWeight: 700, color: '#111827' }}>
                      <span>SEO ({liveSeoScore}/100)</span>
                      {openPanels.seo ? <ChevronDown size={15} color="#6B7280" /> : <ChevronRight size={15} color="#6B7280" />}
                    </button>
                    {openPanels.seo && (
                      <div style={{ marginTop: '10px', display: 'grid', gap: '8px' }}>
                        <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>Focus Keyphrase</label>
                        <input value={form.meta.focus_keyphrase} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, focus_keyphrase: e.target.value } }))} placeholder="e.g. women founders" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />

                        <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>SEO Title ({seoTitleLen}/60)</label>
                        <input value={form.meta.seo_title} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, seo_title: e.target.value } }))} placeholder="SEO Title" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />

                        <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>Meta Description ({metaDescLen}/160)</label>
                        <textarea rows={3} value={form.meta.meta_description} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, meta_description: e.target.value } }))} placeholder="Meta description..." style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />

                        <div style={{ padding: '10px', borderRadius: '10px', background: '#F9FAFB', border: '1px solid #E5E7EB' }}>
                          <div style={{ fontSize: '0.7rem', color: '#6B7280', marginBottom: '2px' }}>Google Search Preview</div>
                          <div style={{ fontSize: '0.88rem', color: '#1A0DAB', fontWeight: 600 }}>{form.meta.seo_title || form.title || 'Post Title'}</div>
                          <div style={{ fontSize: '0.72rem', color: '#006621', wordBreak: 'break-all' }}>https://fempreneur.club/posts/{form.slug || 'post-slug'}</div>
                          <div style={{ fontSize: '0.74rem', color: '#4B5563', marginTop: '2px' }}>{form.meta.meta_description || form.excerpt || 'Meta description preview...'}</div>
                        </div>

                        <label style={{ fontSize: '0.76rem', fontWeight: 600, color: '#4B5563' }}>Social Share Title</label>
                        <input value={form.meta.social_title} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, social_title: e.target.value } }))} placeholder="Social Share Title" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                        <button type="button" onClick={() => setMediaPickerTarget('social')} className="fem-btn fem-btn-outline" style={{ fontSize: '0.76rem', borderRadius: '999px' }}>Select Social Share Image</button>

                        <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#6A1B9A', marginTop: '4px' }}>SEO Checklist</div>
                        {seoChecks.map((c, i) => (
                          <div key={i} style={{ fontSize: '0.74rem', color: c.ok ? '#059669' : '#D97706' }}>{c.ok ? '✓' : '•'} {c.label}</div>
                        ))}
                        <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#6A1B9A', marginTop: '4px' }}>Readability Checklist</div>
                        {readabilityChecks.map((c, i) => (
                          <div key={i} style={{ fontSize: '0.74rem', color: c.ok ? '#059669' : '#D97706' }}>{c.ok ? '✓' : '•'} {c.label}</div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Extra details accordion */}
              <div style={{ borderTop: '1px solid #E5E7EB', padding: '12px 0' }}>
                <button type="button" onClick={() => togglePanel('extra')} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontSize: '0.86rem', fontWeight: 700, color: '#111827' }}>
                  <span>Extra details</span>
                  {openPanels.extra ? <ChevronDown size={15} color="#6B7280" /> : <ChevronRight size={15} color="#6B7280" />}
                </button>
                {openPanels.extra && (
                  <div style={{ marginTop: '10px', display: 'grid', gap: '8px' }}>
                    <textarea rows={2} value={form.meta.quote_text} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, quote_text: e.target.value } }))} placeholder="Quote Text" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                    <input type="text" value={form.meta.source_name} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, source_name: e.target.value } }))} placeholder="Source Name" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                    <input type="url" value={form.meta.source_url} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, source_url: e.target.value } }))} placeholder="Source URL" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                    <input type="text" value={form.meta.via_name} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, via_name: e.target.value } }))} placeholder="Via Name" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                    <input type="url" value={form.meta.via_url} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, via_url: e.target.value } }))} placeholder="Via URL" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                    <input type="text" value={form.meta.custom_label} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, custom_label: e.target.value } }))} placeholder="Custom Label" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                    <input type="url" value={form.meta.label_url} onChange={(e) => updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, label_url: e.target.value } }))} placeholder="Label URL" style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }} />
                  </div>
                )}
              </div>

              <div style={{ borderTop: '1px solid #E5E7EB', paddingTop: '12px' }}>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(form.id ? 'Move this post to Trash?' : 'Discard this unsaved draft?')) return;
                    if (!form.id) {
                      localStorage.removeItem('fem_post_autosave_new');
                      setForm(emptyPostForm());
                      setIsDirty(false);
                      changeSection('all');
                      return;
                    }
                    const r = await fetch(`${apiPrefix}/api/admin/posts/${form.id}`, { method: 'DELETE', headers: authHeaders(true) });
                    const j = await r.json();
                    if (j.success) { showSuccess('Moved to Trash'); fetchPosts(); fetchCounts(); changeSection('all'); }
                    else showError(j.message || 'Failed to move to trash');
                  }}
                  style={{
                    width: '100%',
                    padding: '9px 14px',
                    borderRadius: '999px',
                    border: '1.5px solid #FCA5A5',
                    background: '#FFFFFF',
                    color: '#DC2626',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                  }}
                >
                  <Trash2 size={14} /> <span>Move to Trash</span>
                </button>
              </div>
            </>
          )}

          {sidebarTab === 'block' && activeBlock && (
            <>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#6A1B9A' }}>Selected Block: {activeBlock.type.toUpperCase()}</div>
              <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Fempreneur Brand Text Color</label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {BRAND_COLORS.map((bc) => (
                  <button
                    key={bc.value}
                    type="button"
                    onClick={() => updateBlock(selectedBlockIdx, { color: bc.value })}
                    title={bc.label}
                    style={{ width: '26px', height: '26px', borderRadius: '50%', background: bc.value, border: activeBlock.data?.color === bc.value ? '2.5px solid #6A1B9A' : '1px solid #D1D5DB', cursor: 'pointer' }}
                  />
                ))}
              </div>
              {(activeBlock.type === 'image' || activeBlock.type === 'image_text') && (
                <>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Image Alt Text</label>
                  <input value={activeBlock.data?.alt || ''} onChange={(e) => updateBlock(selectedBlockIdx, { alt: e.target.value })} placeholder="Describe image for accessibility" style={{ padding: '7px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
                  <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Image Caption</label>
                  <input value={activeBlock.data?.caption || ''} onChange={(e) => updateBlock(selectedBlockIdx, { caption: e.target.value })} placeholder="Optional caption" style={{ padding: '7px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
                  <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Image Link URL</label>
                  <input type="url" value={activeBlock.data?.linkUrl || ''} onChange={(e) => updateBlock(selectedBlockIdx, { linkUrl: e.target.value })} placeholder="https://..." style={{ padding: '7px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
                </>
              )}
            </>
          )}
        </div>
      </div>
    );

    return (
      <div style={{ display: 'grid', gap: '14px' }}>
        <style>{`
          .fem-editor-sticky-bar {
            position: sticky;
            top: 0;
            z-index: 45;
            background: #FFFFFF;
            padding: 10px 14px;
            border-radius: 14px;
            border: 1px solid #E5E7EB;
            box-shadow: 0 4px 16px rgba(17, 24, 39, 0.06);
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
          }
          .fem-editable-box:empty::before {
            content: attr(data-placeholder);
            color: #9CA3AF;
            pointer-events: none;
          }
          .fem-preview-content .fem-columns {
            display: grid;
            gap: 16px;
            margin: 1rem 0;
          }
          .fem-preview-content .fem-columns-2 {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .fem-preview-content .fem-columns-3 {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
          .fem-preview-content .fem-image-text {
            display: flex;
            gap: 20px;
            margin: 1.25rem 0;
          }
          .fem-preview-content .fem-valign-top { align-items: flex-start; }
          .fem-preview-content .fem-valign-center { align-items: center; }
          .fem-preview-content .fem-valign-bottom { align-items: flex-end; }
          .fem-preview-content .fem-image-text-media { flex: 0 0 50%; margin: 0; }
          .fem-preview-content .fem-img-w-25 .fem-image-text-media { flex-basis: 25%; }
          .fem-preview-content .fem-img-w-40 .fem-image-text-media { flex-basis: 40%; }
          .fem-preview-content .fem-img-w-50 .fem-image-text-media { flex-basis: 50%; }
          .fem-preview-content .fem-img-w-60 .fem-image-text-media { flex-basis: 60%; }
          .fem-preview-content .fem-img-w-75 .fem-image-text-media { flex-basis: 75%; }
          .fem-preview-content .fem-image-text-body { flex: 1; min-width: 0; }
          .fem-preview-content .fem-image-text-media img { width: 100%; border-radius: 10px; display: block; }
          .fem-preview-content .fem-figure { margin: 1rem 0; }
          .fem-preview-content .fem-figure img { width: 100%; border-radius: 10px; display: block; }
          .fem-preview-content .fem-w-25 { width: 25%; }
          .fem-preview-content .fem-w-50 { width: 50%; }
          .fem-preview-content .fem-w-75 { width: 75%; }
          .fem-preview-content .fem-w-100 { width: 100%; }
          .fem-preview-content .fem-img-align-center { margin-left: auto; margin-right: auto; }
          .fem-preview-content .fem-img-align-right { margin-left: auto; margin-right: 0; }
          .fem-preview-content .fem-img-align-left { margin-left: 0; margin-right: auto; }
          .fem-preview-content .fem-img-align-full { width: 100%; }
          .fem-preview-mobile .fem-columns-2,
          .fem-preview-mobile .fem-columns-3 {
            grid-template-columns: 1fr !important;
          }
          .fem-preview-mobile .fem-image-text {
            flex-direction: column !important;
          }
          .fem-preview-mobile .fem-image-text-media,
          .fem-preview-mobile .fem-figure {
            width: 100% !important;
            flex-basis: auto !important;
          }
          @media (max-width: 767px) {
            .fem-columns-edit-grid { grid-template-columns: 1fr !important; }
            .fem-image-text-edit-grid { grid-template-columns: 1fr !important; }
          }
        `}</style>

        {/* Top Reference-Style Sticky Header Bar */}
        <div className="fem-editor-sticky-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                if (isDirty && !window.confirm('You have unsaved changes. Leave editor anyway?')) return;
                changeSection('all');
              }}
              style={{ padding: '7px 14px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#111827', fontWeight: 600, fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
            >
              <ArrowLeft size={14} /> <span>Back</span>
            </button>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, whiteSpace: 'nowrap', color: saveIndicator === 'Saved' ? '#059669' : saveIndicator === 'Saving...' ? '#6A1B9A' : '#D97706' }}>
              {saveIndicator}
            </span>
            <span style={{ padding: '4px 10px', borderRadius: '999px', background: '#F3E8FF', color: '#6A1B9A', fontSize: '0.74rem', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>
              {words} words • {readingTime} min
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => setPreviewMode('desktop')} style={{ padding: '7px 14px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#111827', fontWeight: 600, fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <Eye size={14} /> <span>Preview</span>
            </button>
            <button type="button" disabled={saving} onClick={() => handleSavePost('draft')} style={{ padding: '7px 14px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#111827', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer' }}>
              Save draft
            </button>
            <button type="button" onClick={() => setShowSidebarDrawer((v) => !v)} style={{ padding: '7px 14px', borderRadius: '999px', border: showSidebarDrawer ? '1.5px solid #6A1B9A' : '1px solid #D1D5DB', background: showSidebarDrawer ? '#FAF5FF' : '#FFFFFF', color: showSidebarDrawer ? '#6A1B9A' : '#111827', fontWeight: 600, fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <Sliders size={14} /> <span>Settings</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                if (!form.title.trim()) {
                  setTitleError('Post Title is required.');
                  showError('Post Title is required before publishing.');
                  titleTextareaRef.current?.focus();
                  return;
                }
                setTitleError('');
                setShowPublishChecklist(true);
              }}
              style={{ padding: '8px 20px', borderRadius: '999px', border: 'none', background: 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)', color: '#FFFFFF', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(106,27,154,0.24)' }}
            >
              {form.status === 'published' ? 'Update' : 'Publish'}
            </button>
          </div>
        </div>

        {/* Floating Text Selection Toolbar */}
        {selectionToolbar && (
          <div
            onMouseDown={(e) => e.preventDefault()}
            style={{
              position: 'fixed',
              top: `${selectionToolbar.top}px`,
              left: `${selectionToolbar.left}px`,
              zIndex: 70,
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '5px 8px',
              borderRadius: '10px',
              background: '#111827',
              color: '#FFFFFF',
              boxShadow: '0 10px 26px rgba(0,0,0,0.24)',
            }}
          >
            <button type="button" onClick={() => execInlineFormat(selectionToolbar.idx, 'bold')} style={{ padding: '4px 7px', border: 'none', borderRadius: '6px', background: 'rgba(255,255,255,0.12)', color: '#FFF', cursor: 'pointer' }} title="Bold"><Bold size={13} /></button>
            <button type="button" onClick={() => execInlineFormat(selectionToolbar.idx, 'italic')} style={{ padding: '4px 7px', border: 'none', borderRadius: '6px', background: 'rgba(255,255,255,0.12)', color: '#FFF', cursor: 'pointer' }} title="Italic"><Italic size={13} /></button>
            <button type="button" onClick={() => execInlineFormat(selectionToolbar.idx, 'underline')} style={{ padding: '4px 7px', border: 'none', borderRadius: '6px', background: 'rgba(255,255,255,0.12)', color: '#FFF', cursor: 'pointer' }} title="Underline"><Underline size={13} /></button>
            <button type="button" onClick={() => execInlineFormat(selectionToolbar.idx, 'strikeThrough')} style={{ padding: '4px 7px', border: 'none', borderRadius: '6px', background: 'rgba(255,255,255,0.12)', color: '#FFF', cursor: 'pointer' }} title="Strike"><Strikethrough size={13} /></button>
            <button type="button" onClick={() => { const u = window.prompt('Enter link URL:'); if (u) execInlineFormat(selectionToolbar.idx, 'createLink', u); }} style={{ padding: '4px 7px', border: 'none', borderRadius: '6px', background: 'rgba(255,255,255,0.12)', color: '#FFF', cursor: 'pointer' }} title="Link"><LinkIcon size={13} /></button>
            <span style={{ width: '1px', height: '16px', background: 'rgba(255,255,255,0.2)', margin: '0 2px' }} />
            {[2, 3, 4].map((lvl) => (
              <button key={lvl} type="button" onClick={() => convertSelectionToHeading(selectionToolbar.idx, lvl)} style={{ padding: '3px 6px', border: 'none', borderRadius: '6px', background: 'rgba(255,255,255,0.16)', color: '#FFF', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }} title={`Convert selection to H${lvl}`}>
                H{lvl}
              </button>
            ))}
          </div>
        )}

        {notice && <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#065F46', fontSize: '0.84rem', fontWeight: 600 }}>{notice}</div>}
        {errorMsg && <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '0.84rem', fontWeight: 600 }}>{errorMsg}</div>}

        <div style={{ display: 'grid', gridTemplateColumns: !isCompactViewport && showSidebarDrawer ? 'minmax(0, 1fr) 340px' : '1fr', gap: '16px', alignItems: 'start' }}>
          {/* Main Canvas */}
          <div style={{ display: 'grid', gap: '14px', minWidth: 0 }}>
            {showOutline && (
              <div style={{ background: '#FFFFFF', padding: '14px 18px', borderRadius: '12px', border: '1px solid #DDD6FE' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#6A1B9A', marginBottom: '6px' }}>
                  Document Outline — {words} words • {readingTime} min read
                </div>
                {headings.length === 0 ? (
                  <div style={{ fontSize: '0.8rem', color: '#6B7280' }}>No headings yet. Add H2/H3/H4 blocks to structure your article.</div>
                ) : (
                  headings.map((h) => (
                    <div key={h.id} style={{ paddingLeft: `${((h.data.level || 2) - 2) * 14}px`, fontSize: '0.82rem', color: '#374151', marginBottom: '3px' }}>
                      H{h.data.level || 2}: {h.data.text || (h.data.html || '').replace(/<[^>]+>/g, '')}
                    </div>
                  ))
                )}
              </div>
            )}

            <div style={{ background: '#FFFFFF', padding: '24px 24px', borderRadius: '14px', border: '1px solid #E5E7EB', display: 'grid', gap: '14px', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' }}>
              <div>
                <textarea
                  ref={titleTextareaRef}
                  rows={1}
                  required
                  value={form.title}
                  onChange={(e) => {
                    if (titleError && e.target.value.trim()) setTitleError('');
                    updateFormWithHistory((p) => ({ ...p, title: e.target.value }));
                  }}
                  placeholder="Add post title"
                  style={{ width: '100%', border: 'none', borderBottom: titleError ? '1.5px solid #DC2626' : '1px solid #F3F4F6', padding: '8px 0', fontSize: 'clamp(1.35rem, 2.6vw, 1.85rem)', lineHeight: 1.28, fontWeight: 800, color: '#111827', outline: 'none', resize: 'none', overflow: 'hidden', background: 'transparent' }}
                />
                {titleError && <div style={{ color: '#DC2626', fontSize: '0.8rem', fontWeight: 700, marginTop: '4px' }}>{titleError}</div>}
              </div>
              <input
                id="fem-post-subtitle-input"
                type="text"
                value={form.subtitle}
                onChange={(e) => updateFormWithHistory((p) => ({ ...p, subtitle: e.target.value }))}
                placeholder="Add a subtitle"
                style={{ width: '100%', border: 'none', borderBottom: '1px solid #F3F4F6', padding: '4px 0 12px', fontSize: '1.05rem', fontWeight: 500, color: '#6B7280', outline: 'none' }}
              />

              {/* Unified Reference-Style Formatting & Quick-Insert Toolbar */}
              <div style={{ padding: '10px 12px', borderRadius: '14px', border: '1px solid #E5E7EB', background: '#FFFFFF', boxShadow: '0 2px 8px rgba(17,24,39,0.03)', display: 'grid', gap: '8px', position: 'relative', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px' }}>
                  <select
                    value={activeBlock?.type === 'heading' ? `h${activeBlock.data?.level || 2}` : (activeBlock?.type || 'paragraph')}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith('h')) {
                        convertSelectionToHeading(selectedBlockIdx, Number(val.slice(1)));
                      } else if (val === 'tagline') {
                        addBlock('paragraph', null, { html: '<em>Tag line...</em>', color: '#6B7280' });
                      } else {
                        addBlock(val);
                      }
                    }}
                    style={{ padding: '6px 12px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '0.82rem', fontWeight: 600, color: '#111827' }}
                  >
                    <option value="paragraph">Paragraph</option>
                    <option value="h2">Title (H2)</option>
                    <option value="h3">Header (H3)</option>
                    <option value="h4">Sub-header (H4)</option>
                    <option value="tagline">Tag line</option>
                    <option value="quote">Quote</option>
                  </select>
                  <span style={{ width: '1px', height: '20px', background: '#E5E7EB', margin: '0 2px' }} />
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execInlineFormat(selectedBlockIdx, 'bold')} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Bold"><Bold size={14} /></button>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execInlineFormat(selectedBlockIdx, 'italic')} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Italic"><Italic size={14} /></button>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execInlineFormat(selectedBlockIdx, 'underline')} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Underline"><Underline size={14} /></button>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execInlineFormat(selectedBlockIdx, 'strikeThrough')} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Strikethrough"><Strikethrough size={14} /></button>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { const u = window.prompt('Enter link URL:'); if (u) execInlineFormat(selectedBlockIdx, 'createLink', u); }} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Insert Link"><LinkIcon size={14} /></button>
                  <span style={{ width: '1px', height: '20px', background: '#E5E7EB', margin: '0 2px' }} />
                  <button type="button" onClick={() => addBlock('list')} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Bullet List"><List size={14} /></button>
                  <button type="button" onClick={() => addBlock('ordered_list')} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Numbered List"><ListOrdered size={14} /></button>
                  <button type="button" onClick={() => addBlock('quote')} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Blockquote"><Quote size={14} /></button>
                  <span style={{ width: '1px', height: '20px', background: '#E5E7EB', margin: '0 2px' }} />
                  <button type="button" onClick={() => updateBlock(selectedBlockIdx, { align: 'left' })} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Align Left"><AlignLeft size={14} /></button>
                  <button type="button" onClick={() => updateBlock(selectedBlockIdx, { align: 'center' })} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Align Center"><AlignCenter size={14} /></button>
                  <button type="button" onClick={() => updateBlock(selectedBlockIdx, { align: 'right' })} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Align Right"><AlignRight size={14} /></button>
                  <div style={{ position: 'relative' }}>
                    <button type="button" onClick={() => setShowColorPopover((v) => !v)} style={{ padding: '6px 8px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Text Color"><Palette size={14} /></button>
                    {showColorPopover && (
                      <div style={{ position: 'absolute', top: '38px', right: 0, background: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '10px', boxShadow: '0 10px 24px rgba(0,0,0,0.12)', padding: '8px', display: 'flex', gap: '6px', zIndex: 55 }}>
                        {BRAND_COLORS.map((bc) => (
                          <button
                            key={bc.value}
                            type="button"
                            onClick={() => { updateBlock(selectedBlockIdx, { color: bc.value }); setShowColorPopover(false); }}
                            title={bc.label}
                            style={{ width: '22px', height: '22px', borderRadius: '50%', background: bc.value, border: activeBlock?.data?.color === bc.value ? '2px solid #6A1B9A' : '1px solid #D1D5DB', cursor: 'pointer' }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px' }}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setMediaPasteUrl('');
                      setSelectedMediaPreview(null);
                      const cursorIdx = lastCursorBlockRef.current;
                      setMediaPickerTarget({
                        insertAtCursor: true,
                        cursorIdx,
                        cursorSplit: captureParagraphSplit(cursorIdx),
                      });
                    }}
                    style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '0.75rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                  >
                    <ImageIcon size={13} /> <span>Add media</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setMediaPasteUrl('');
                      setSelectedMediaPreview(null);
                      const cursorIdx = lastCursorBlockRef.current;
                      setMediaPickerTarget({
                        insertImageTextAtCursor: true,
                        cursorIdx,
                        cursorSplit: captureParagraphSplit(cursorIdx),
                      });
                    }}
                    style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '0.75rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                  >
                    <Columns2 size={13} /> <span>Image with text</span>
                  </button>
                  <button type="button" onClick={() => addBlock('table')} style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '0.75rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                    <Table2 size={13} /> <span>Table</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const label = window.prompt('Button label:', 'Learn More');
                      if (label === null) return;
                      const url = window.prompt('Button URL:', 'https://fempreneur.club');
                      if (url === null) return;
                      addBlock('button', null, {
                        text: label.trim() || 'Learn More',
                        url: url.trim() || 'https://fempreneur.club',
                      });
                    }}
                    style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '0.75rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                  >
                    <MousePointerClick size={13} /> <span>Button</span>
                  </button>
                  <button type="button" onClick={() => addBlock('separator')} style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>
                    — Separator
                  </button>
                  <div style={{ position: 'relative' }}>
                    <button type="button" onClick={() => setShowInserter((v) => !v)} style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #DDD6FE', background: '#FAF5FF', color: '#6A1B9A', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                      <PlusCircle size={13} /> <span>All blocks</span>
                    </button>
                    {showInserter && (
                      <div style={{ position: 'absolute', top: '36px', left: 0, width: '320px', maxHeight: '380px', overflowY: 'auto', background: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: '12px', boxShadow: '0 16px 36px rgba(0,0,0,0.14)', padding: '12px', zIndex: 55 }}>
                        {['Text', 'Media', 'Layout'].map((grp) => (
                          <div key={grp} style={{ marginBottom: '10px' }}>
                            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#6A1B9A', textTransform: 'uppercase', marginBottom: '6px' }}>{grp} Blocks</div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                              {BLOCK_CATALOG.filter((b) => b.group === grp).map((b) => (
                                <button
                                  key={b.type}
                                  type="button"
                                  onClick={() => addBlock(b.type)}
                                  style={{ textAlign: 'left', padding: '7px 9px', borderRadius: '8px', border: '1px solid #E5E7EB', background: '#FAFAFC', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  {b.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <button type="button" onClick={() => setShowOutline((v) => !v)} style={{ padding: '4px 10px', border: '1px solid #E5E7EB', borderRadius: '999px', background: showOutline ? '#FAF5FF' : '#FFF', color: showOutline ? '#6A1B9A' : '#374151', fontSize: '0.75rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }} title="Document Outline">
                    <ListTree size={13} /> <span>Outline</span>
                  </button>
                  <span style={{ width: '1px', height: '18px', background: '#E5E7EB', margin: '0 1px' }} />
                  <button type="button" disabled={!undoStack.length} onClick={handleUndo} style={{ padding: '5px 7px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Undo (Ctrl+Z)"><Undo2 size={13} /></button>
                  <button type="button" disabled={!redoStack.length} onClick={handleRedo} style={{ padding: '5px 7px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#FFF', cursor: 'pointer' }} title="Redo (Ctrl+Y)"><Redo2 size={13} /></button>
                </div>
              </div>

              {/* Blocks Canvas */}
              <div style={{ display: 'grid', gap: '12px', marginTop: '8px', minWidth: 0, maxWidth: '100%' }}>
                {form.blocks.map((block, idx) => {
                  const isSel = selectedBlockIdx === idx;
                  const slashFiltered = BLOCK_CATALOG.filter((bc) => !slashQuery || bc.label.toLowerCase().includes(slashQuery.toLowerCase()) || bc.type.toLowerCase().includes(slashQuery.toLowerCase()));
                  return (
                    <div
                      key={block.id}
                      ref={(el) => { blockRefs.current[block.id] = el; }}
                      draggable
                      onDragStart={() => { dragIdxRef.current = idx; }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        const from = dragIdxRef.current;
                        if (from === null || from === idx) return;
                        updateFormWithHistory((prev) => {
                          const next = [...prev.blocks];
                          const [moved] = next.splice(from, 1);
                          next.splice(idx, 0, moved);
                          return { ...prev, blocks: next };
                        });
                        dragIdxRef.current = null;
                      }}
                      onClick={() => {
                        setSelectedBlockIdx(idx);
                        lastCursorBlockRef.current = idx;
                        if (block.type === 'image' || block.type === 'image_text') {
                          setImageToolbarOpenIdx(idx);
                        }
                      }}
                      style={{
                        padding: (block.type === 'paragraph' && form.blocks.length === 1) || block.type === 'image' || block.type === 'image_text' ? '4px 0' : '8px 10px',
                        borderRadius: '10px',
                        border: block.type === 'paragraph' || block.type === 'image' || block.type === 'image_text' || !isSel ? '1px solid transparent' : '1.5px solid #6A1B9A',
                        background: block.type !== 'paragraph' && block.type !== 'image' && block.type !== 'image_text' && isSel ? '#FAF5FF' : 'transparent',
                        display: 'grid',
                        gap: '6px',
                        position: 'relative',
                        minWidth: 0,
                        maxWidth: '100%',
                      }}
                    >
                      {(block.type !== 'paragraph' || form.blocks.length > 1) && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', opacity: isSel ? 1 : 0.45 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', color: '#9CA3AF' }}>
                            <GripVertical size={12} style={{ cursor: 'grab' }} />
                            {block.type.replace('_', ' ')}
                          </span>
                          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                            <button type="button" onClick={() => moveBlock(idx, -1)} style={{ padding: '2px 5px', border: '1px solid #E5E7EB', borderRadius: '5px', background: '#FFF' }} title="Move up"><ArrowUp size={11} /></button>
                            <button type="button" onClick={() => moveBlock(idx, 1)} style={{ padding: '2px 5px', border: '1px solid #E5E7EB', borderRadius: '5px', background: '#FFF' }} title="Move down"><ArrowDown size={11} /></button>
                            <button type="button" onClick={() => duplicateBlock(idx)} style={{ padding: '2px 5px', border: '1px solid #E5E7EB', borderRadius: '5px', background: '#FFF' }} title="Duplicate"><Copy size={11} /></button>
                            <button type="button" onClick={() => removeBlock(idx)} style={{ padding: '2px 5px', border: '1px solid #FECACA', borderRadius: '5px', background: '#FEF2F2', color: '#DC2626' }} title="Delete"><Trash2 size={11} /></button>
                          </div>
                        </div>
                      )}

                      {block.type === 'paragraph' && (
                        <div style={{ position: 'relative', minWidth: 0, maxWidth: '100%' }}>
                          <ContentEditableField
                            id={`fem-block-rt-${idx}`}
                            html={block.data.html || ''}
                            syncKey={`${block.id}-${externalSyncNonce}`}
                            placeholder="Write text, or type / to insert a block..."
                            onFocus={() => { lastCursorBlockRef.current = idx; setSelectedBlockIdx(idx); }}
                            onPaste={(e) => handleSmartPaste(idx, e)}
                            onBlurHtml={(htmlVal) => {
                              updateBlock(idx, { html: htmlVal });
                              setTimeout(() => setSlashMenuIdx((curr) => (curr === idx ? null : curr)), 150);
                            }}
                            onMouseUp={() => handleTextSelectionCheck(idx)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setSlashMenuIdx(null);
                                setSlashQuery('');
                              }
                            }}
                            onKeyUp={(e) => {
                              handleTextSelectionCheck(idx);
                              const txt = (e.currentTarget.innerText || '').trim();
                              const match = txt.match(/(?:^|\s)\/([a-z0-9_-]*)$/i);
                              if (txt.startsWith('/') || match) {
                                setSlashMenuIdx(idx);
                                setSlashQuery(txt.startsWith('/') ? txt.slice(1) : (match?.[1] || ''));
                              } else {
                                setSlashMenuIdx(null);
                                setSlashQuery('');
                              }
                            }}
                            style={{ minHeight: form.blocks.length === 1 ? '220px' : '42px', padding: '6px 4px', border: 'none', background: 'transparent', textAlign: block.data.align || 'left', color: block.data.color || '#111827', outline: 'none', lineHeight: 1.7, fontSize: '1rem' }}
                          />
                          {slashMenuIdx === idx && (
                            <div style={{ position: 'absolute', top: '48px', left: 0, width: '270px', maxHeight: '260px', overflowY: 'auto', background: '#FFFFFF', border: '1px solid #DDD6FE', borderRadius: '10px', boxShadow: '0 12px 24px rgba(0,0,0,0.14)', padding: '8px', zIndex: 60 }}>
                              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#6A1B9A', marginBottom: '4px' }}>Insert Block {slashQuery ? `(/${slashQuery})` : '(/)'}:</div>
                              {slashFiltered.length === 0 ? (
                                <div style={{ fontSize: '0.76rem', color: '#6B7280', padding: '4px 8px' }}>No matching blocks</div>
                              ) : slashFiltered.map((bc) => (
                                <button
                                  key={bc.type}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    addBlock(bc.type, idx);
                                  }}
                                  style={{ display: 'flex', justifyContent: 'space-between', width: '100%', textAlign: 'left', padding: '6px 8px', border: 'none', borderRadius: '6px', background: 'transparent', fontSize: '0.8rem', cursor: 'pointer' }}
                                >
                                  <span>{bc.label}</span>
                                  <span style={{ fontSize: '0.68rem', color: '#9CA3AF' }}>{bc.group}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {block.type === 'heading' && (
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <select value={block.data.level || 2} onChange={(e) => updateBlock(idx, { level: Number(e.target.value) })} style={{ padding: '7px', borderRadius: '6px', border: '1px solid #D1D5DB', fontWeight: 700 }}>
                            <option value={2}>H2</option>
                            <option value={3}>H3</option>
                            <option value={4}>H4</option>
                          </select>
                          <ContentEditableField
                            id={`fem-block-hd-${idx}`}
                            html={block.data.html || escapeHtml(block.data.text || '')}
                            syncKey={`${block.id}-${externalSyncNonce}`}
                            placeholder="Heading..."
                            onFocus={() => { lastCursorBlockRef.current = idx; setSelectedBlockIdx(idx); }}
                            onMouseUp={() => handleTextSelectionCheck(idx)}
                            onBlurHtml={(htmlVal) => {
                              const tmp = document.createElement('div');
                              tmp.innerHTML = htmlVal;
                              updateBlock(idx, { html: htmlVal, text: tmp.innerText || '' });
                            }}
                            style={{
                              flex: 1,
                              padding: '8px 10px',
                              borderRadius: '6px',
                              border: '1px solid #D1D5DB',
                              background: '#FFFFFF',
                              fontWeight: 800,
                              fontSize: block.data.level === 4 ? '1.05rem' : block.data.level === 3 ? '1.22rem' : '1.45rem',
                              textAlign: block.data.align || 'left',
                              color: block.data.color || '#111827',
                              outline: 'none',
                            }}
                          />
                        </div>
                      )}

                      {(block.type === 'list' || block.type === 'ordered_list') && (
                        <textarea rows={3} value={block.data.itemsText || ''} onChange={(e) => updateBlock(idx, { itemsText: e.target.value })} placeholder="One list item per line..." style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1D5DB' }} />
                      )}

                      {(block.type === 'quote' || block.type === 'pullquote') && (
                        <div style={{ display: 'grid', gap: '6px' }}>
                          <textarea rows={2} value={block.data.text || ''} onChange={(e) => updateBlock(idx, { text: e.target.value })} placeholder="Quote text..." style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1D5DB' }} />
                          <input type="text" value={block.data.attribution || ''} onChange={(e) => updateBlock(idx, { attribution: e.target.value })} placeholder="Attribution / Author" style={{ width: '100%', padding: '7px', borderRadius: '6px', border: '1px solid #D1D5DB' }} />
                        </div>
                      )}

                      {block.type === 'code' && (
                        <textarea rows={4} value={block.data.code || ''} onChange={(e) => updateBlock(idx, { code: e.target.value })} placeholder="Paste code snippet..." style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1D5DB', fontFamily: 'monospace' }} />
                      )}

                      {block.type === 'table' && (() => {
                        const rows = block.data.rows || [['Column 1', 'Column 2'], ['Value 1', 'Value 2']];
                        const colCount = rows[0]?.length || 2;
                        return (
                          <div style={{ display: 'grid', gap: '6px', overflowX: 'auto' }}>
                            {rows.map((row, rIdx) => (
                              <div key={rIdx} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                {row.map((cell, cIdx) => (
                                  <input
                                    key={cIdx}
                                    value={cell}
                                    onChange={(e) => {
                                      const nextRows = rows.map((r, ri) => ri === rIdx ? r.map((c, ci) => ci === cIdx ? e.target.value : c) : r);
                                      updateBlock(idx, { rows: nextRows });
                                    }}
                                    style={{ flex: 1, minWidth: '90px', padding: '6px', borderRadius: '6px', border: '1px solid #D1D5DB', fontWeight: rIdx === 0 ? 700 : 400 }}
                                  />
                                ))}
                                {rows.length > 1 && (
                                  <button type="button" onClick={() => updateBlock(idx, { rows: rows.filter((_, ri) => ri !== rIdx) })} title="Remove Row" style={{ padding: '4px 7px', border: '1px solid #FECACA', borderRadius: '6px', background: '#FEF2F2', color: '#DC2626', cursor: 'pointer', fontSize: '0.72rem' }}>×</button>
                                )}
                              </div>
                            ))}
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button type="button" onClick={() => updateBlock(idx, { rows: [...rows, new Array(colCount).fill('')] })} className="fem-btn fem-btn-outline" style={{ padding: '4px 10px', fontSize: '0.74rem' }}>+ Row</button>
                              <button type="button" disabled={rows.length <= 1} onClick={() => updateBlock(idx, { rows: rows.slice(0, -1) })} className="fem-btn fem-btn-outline" style={{ padding: '4px 10px', fontSize: '0.74rem' }}>- Row</button>
                              <button type="button" onClick={() => updateBlock(idx, { rows: rows.map((r) => [...r, '']) })} className="fem-btn fem-btn-outline" style={{ padding: '4px 10px', fontSize: '0.74rem' }}>+ Column</button>
                              <button type="button" disabled={colCount <= 1} onClick={() => updateBlock(idx, { rows: rows.map((r) => r.slice(0, -1)) })} className="fem-btn fem-btn-outline" style={{ padding: '4px 10px', fontSize: '0.74rem' }}>- Column</button>
                            </div>
                          </div>
                        );
                      })()}

                      {block.type === 'image' && (
                        <div style={{ display: 'grid', gap: '8px', position: 'relative' }}>
                          {(isSel || imageToolbarOpenIdx === idx) && (
                            <div style={{ display: 'grid', gap: '8px', padding: '10px 12px', borderRadius: '14px', background: '#FFFFFF', border: '1.5px solid #DDD6FE', boxShadow: '0 10px 26px rgba(15,23,42,0.12)', fontSize: '0.76rem' }}>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                                <span style={{ fontWeight: 700, color: '#6A1B9A', marginRight: '2px' }}>Image:</span>
                                {[
                                  {
                                    label: 'Left',
                                    patch: { align: 'left', ...(Number(block.data.width || 100) >= 100 || block.data.align === 'full' ? { width: 50 } : {}) },
                                    active: block.data.align === 'left',
                                  },
                                  {
                                    label: 'Center',
                                    patch: { align: 'center' },
                                    active: !block.data.align || block.data.align === 'center',
                                  },
                                  {
                                    label: 'Right',
                                    patch: { align: 'right', ...(Number(block.data.width || 100) >= 100 || block.data.align === 'full' ? { width: 50 } : {}) },
                                    active: block.data.align === 'right',
                                  },
                                  { label: 'Full width', patch: { align: 'full', width: 100 }, active: block.data.align === 'full' },
                                ].map((opt) => (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => updateBlock(idx, opt.patch)}
                                    style={{
                                      padding: '4px 10px',
                                      borderRadius: '999px',
                                      border: opt.active ? '1px solid #6A1B9A' : '1px solid #E5E7EB',
                                      background: opt.active ? '#6A1B9A' : '#FFFFFF',
                                      color: opt.active ? '#FFFFFF' : '#374151',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                                {[25, 50, 75, 100].map((w) => {
                                  const activeW = Number(block.data.width || 100) === w;
                                  return (
                                    <button
                                      key={w}
                                      type="button"
                                      onClick={() =>
                                        updateBlock(idx, {
                                          width: w,
                                          ...(w < 100 && block.data.align === 'full' ? { align: 'center' } : {}),
                                        })
                                      }
                                      style={{
                                        padding: '4px 10px',
                                        borderRadius: '999px',
                                        border: activeW ? '1px solid #111827' : '1px solid #E5E7EB',
                                        background: activeW ? '#111827' : '#FFFFFF',
                                        color: activeW ? '#FFFFFF' : '#374151',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {w}%
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  onClick={() => setMediaPickerTarget({ blockIdx: idx })}
                                  style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #E5E7EB', background: '#FFFFFF', color: '#111827', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  ↻ Replace
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeBlock(idx)}
                                  style={{ padding: '4px 10px', borderRadius: '999px', border: '1px solid #FCA5A5', background: '#FFFFFF', color: '#DC2626', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  🗑 Remove
                                </button>
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '6px' }}>
                                <input type="text" value={block.data.alt || ''} onChange={(e) => updateBlock(idx, { alt: e.target.value })} placeholder="Alt text..." style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #E5E7EB', fontSize: '0.78rem' }} />
                                <input type="text" value={block.data.caption || ''} onChange={(e) => updateBlock(idx, { caption: e.target.value })} placeholder="Caption..." style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #E5E7EB', fontSize: '0.78rem' }} />
                                <input type="url" value={block.data.linkUrl || ''} onChange={(e) => updateBlock(idx, { linkUrl: e.target.value })} placeholder="Link URL (https://...)" style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #E5E7EB', fontSize: '0.78rem' }} />
                              </div>
                            </div>
                          )}
                          {block.data.url ? (
                            <figure
                              style={{
                                margin: 0,
                                width: `${block.data.align === 'full' ? 100 : (block.data.width || 100)}%`,
                                marginLeft: block.data.align === 'right' ? 'auto' : block.data.align === 'left' || block.data.align === 'full' ? 0 : 'auto',
                                marginRight: block.data.align === 'left' ? 'auto' : block.data.align === 'right' || block.data.align === 'full' ? 0 : 'auto',
                                textAlign: 'center',
                              }}
                            >
                              <img
                                src={resolvePhotoUrl(block.data.url)}
                                alt={block.data.alt || ''}
                                onClick={() => { setSelectedBlockIdx(idx); setImageToolbarOpenIdx(idx); }}
                                style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '10px', cursor: 'pointer' }}
                              />
                              {block.data.caption && (
                                <figcaption style={{ fontSize: '0.78rem', color: '#6B7280', marginTop: '6px' }}>{block.data.caption}</figcaption>
                              )}
                            </figure>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setMediaPickerTarget({ blockIdx: idx })}
                              style={{ padding: '24px', borderRadius: '10px', border: '1.5px dashed #CBD5E1', background: '#F8FAFC', color: '#6B7280', fontWeight: 600, cursor: 'pointer' }}
                            >
                              Click to Upload / Select Image
                            </button>
                          )}
                        </div>
                      )}

                      {block.type === 'image_text' && (
                        <div style={{ display: 'grid', gap: '8px' }}>
                          {(isSel || imageToolbarOpenIdx === idx) && (
                            <div style={{ display: 'grid', gap: '8px', padding: '10px 12px', borderRadius: '14px', background: '#FFFFFF', border: '1.5px solid #DDD6FE', boxShadow: '0 10px 26px rgba(15,23,42,0.12)', fontSize: '0.73rem' }}>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' }}>
                                <span style={{ fontWeight: 700, color: '#6A1B9A', marginRight: '2px' }}>Image + Text:</span>
                                {[
                                  { label: 'Img Left', val: 'left' },
                                  { label: 'Img Right', val: 'right' },
                                ].map((pos) => {
                                  const active = (block.data.imagePosition || 'left') === pos.val;
                                  return (
                                    <button
                                      key={pos.val}
                                      type="button"
                                      onClick={() => updateBlock(idx, { imagePosition: pos.val })}
                                      style={{ padding: '3px 8px', borderRadius: '999px', border: active ? '1px solid #6A1B9A' : '1px solid #E5E7EB', background: active ? '#6A1B9A' : '#FFFFFF', color: active ? '#FFFFFF' : '#374151', fontWeight: 600, cursor: 'pointer' }}
                                    >
                                      {pos.label}
                                    </button>
                                  );
                                })}
                                {[25, 40, 50, 60, 75].map((w) => {
                                  const activeW = Number(block.data.imageWidth || 50) === w;
                                  return (
                                    <button
                                      key={w}
                                      type="button"
                                      onClick={() => updateBlock(idx, { imageWidth: w })}
                                      style={{ padding: '3px 8px', borderRadius: '999px', border: activeW ? '1px solid #111827' : '1px solid #E5E7EB', background: activeW ? '#111827' : '#FFFFFF', color: activeW ? '#FFFFFF' : '#374151', fontWeight: 600, cursor: 'pointer' }}
                                    >
                                      {w}%
                                    </button>
                                  );
                                })}
                                {['top', 'center', 'bottom'].map((va) => {
                                  const activeVa = (block.data.verticalAlign || 'center') === va;
                                  return (
                                    <button
                                      key={va}
                                      type="button"
                                      onClick={() => updateBlock(idx, { verticalAlign: va })}
                                      style={{ padding: '3px 8px', borderRadius: '999px', border: activeVa ? '1px solid #6A1B9A' : '1px solid #E5E7EB', background: activeVa ? '#6A1B9A' : '#FFFFFF', color: activeVa ? '#FFFFFF' : '#374151', fontWeight: 600, textTransform: 'capitalize', cursor: 'pointer' }}
                                    >
                                      {va}
                                    </button>
                                  );
                                })}
                                <button type="button" onClick={() => setMediaPickerTarget({ blockIdx: idx })} style={{ padding: '3px 8px', borderRadius: '999px', border: '1px solid #E5E7EB', background: '#FFFFFF', color: '#111827', fontWeight: 600, cursor: 'pointer' }}>↻ Replace</button>
                                <button type="button" onClick={() => removeBlock(idx)} style={{ padding: '3px 8px', borderRadius: '999px', border: '1px solid #FCA5A5', background: '#FFFFFF', color: '#DC2626', fontWeight: 600, cursor: 'pointer' }}>🗑 Remove</button>
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '6px' }}>
                                <input type="text" value={block.data.alt || ''} onChange={(e) => updateBlock(idx, { alt: e.target.value })} placeholder="Alt text..." style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #E5E7EB', fontSize: '0.78rem' }} />
                                <input type="text" value={block.data.caption || ''} onChange={(e) => updateBlock(idx, { caption: e.target.value })} placeholder="Caption..." style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #E5E7EB', fontSize: '0.78rem' }} />
                                <input type="url" value={block.data.linkUrl || ''} onChange={(e) => updateBlock(idx, { linkUrl: e.target.value })} placeholder="Link URL (https://...)" style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #E5E7EB', fontSize: '0.78rem' }} />
                              </div>
                            </div>
                          )}
                          <div className="fem-image-text-edit-grid" style={{ display: 'grid', gridTemplateColumns: block.data.imagePosition === 'right' ? `1fr ${block.data.imageWidth || 50}%` : `${block.data.imageWidth || 50}% 1fr`, gap: '12px', alignItems: block.data.verticalAlign === 'top' ? 'start' : block.data.verticalAlign === 'bottom' ? 'end' : 'center' }}>
                            <div style={{ order: block.data.imagePosition === 'right' ? 2 : 1, display: 'grid', gap: '6px' }}>
                              {block.data.imageUrl ? (
                                <div style={{ textAlign: 'center' }}>
                                  <img
                                    src={resolvePhotoUrl(block.data.imageUrl)}
                                    alt={block.data.alt || ''}
                                    onClick={() => { setSelectedBlockIdx(idx); setImageToolbarOpenIdx(idx); }}
                                    style={{ width: '100%', height: 'auto', display: 'block', borderRadius: '10px', cursor: 'pointer' }}
                                  />
                                  {block.data.caption && (
                                    <div style={{ fontSize: '0.78rem', color: '#6B7280', marginTop: '4px' }}>{block.data.caption}</div>
                                  )}
                                </div>
                              ) : (
                                <button type="button" onClick={() => setMediaPickerTarget({ blockIdx: idx })} className="fem-btn fem-btn-outline" style={{ padding: '24px 12px', fontSize: '0.8rem' }}>+ Select Image</button>
                              )}
                            </div>
                            <div style={{ order: block.data.imagePosition === 'right' ? 1 : 2 }}>
                              <ContentEditableField
                                id={`fem-block-it-${idx}`}
                                html={block.data.html || ''}
                                syncKey={`${block.id}-${externalSyncNonce}`}
                                placeholder="Write accompanying text..."
                                onFocus={() => { lastCursorBlockRef.current = idx; setSelectedBlockIdx(idx); }}
                                onMouseUp={() => handleTextSelectionCheck(idx)}
                                onBlurHtml={(htmlVal) => updateBlock(idx, { html: htmlVal })}
                                style={{ minHeight: '110px', padding: '8px 10px', borderRadius: '8px', border: '1px solid #E5E7EB', background: '#FFFFFF', outline: 'none', lineHeight: 1.65 }}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {block.type === 'gallery' && (
                        <div style={{ display: 'grid', gap: '8px' }}>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {(block.data.images || []).map((im, gi) => (
                              <img key={gi} src={resolvePhotoUrl(im.url)} alt="" style={{ width: '72px', height: '72px', objectFit: 'cover', borderRadius: '8px' }} />
                            ))}
                          </div>
                          <button type="button" onClick={() => setMediaPickerTarget({ blockGalleryIdx: idx })} className="fem-btn fem-btn-outline" style={{ width: 'fit-content', padding: '6px 12px', fontSize: '0.78rem' }}>+ Add Gallery Image</button>
                        </div>
                      )}

                      {['video', 'audio', 'file', 'youtube', 'vimeo', 'embed'].includes(block.type) && (
                        <div style={{ display: 'grid', gap: '6px' }}>
                          <input type="url" value={block.data.url || ''} onChange={(e) => updateBlock(idx, { url: e.target.value })} placeholder={`Enter ${block.type} URL...`} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #D1D5DB' }} />
                          {block.type === 'file' && (
                            <input type="text" value={block.data.label || ''} onChange={(e) => updateBlock(idx, { label: e.target.value })} placeholder="Button label (e.g. Download PDF)" style={{ width: '100%', padding: '7px', borderRadius: '6px', border: '1px solid #D1D5DB' }} />
                          )}
                        </div>
                      )}

                      {block.type === 'button' && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                          <input type="text" value={block.data.text || ''} onChange={(e) => updateBlock(idx, { text: e.target.value })} placeholder="Button Text" style={{ padding: '7px', borderRadius: '6px', border: '1px solid #D1D5DB' }} />
                          <input type="url" value={block.data.url || ''} onChange={(e) => updateBlock(idx, { url: e.target.value })} placeholder="Button URL" style={{ padding: '7px', borderRadius: '6px', border: '1px solid #D1D5DB' }} />
                        </div>
                      )}

                      {(block.type === 'columns2' || block.type === 'columns3') && (
                        <div className="fem-columns-edit-grid" style={{ display: 'grid', gridTemplateColumns: `repeat(${block.type === 'columns3' ? 3 : 2}, minmax(0, 1fr))`, gap: '8px' }}>
                          {(block.data.cols || []).slice(0, block.type === 'columns3' ? 3 : 2).map((colVal, ci) => (
                            <textarea
                              key={ci}
                              rows={3}
                              value={colVal}
                              onChange={(e) => {
                                const next = [...(block.data.cols || [])];
                                next[ci] = e.target.value;
                                updateBlock(idx, { cols: next });
                              }}
                              placeholder={`Column ${ci + 1}`}
                              style={{ padding: '7px', borderRadius: '6px', border: '1px solid #D1D5DB' }}
                            />
                          ))}
                        </div>
                      )}

                      {block.type === 'separator' && <hr style={{ margin: '6px 0', borderColor: '#D1D5DB' }} />}
                      {block.type === 'spacer' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '0.8rem' }}>Height (px):</span>
                          <input type="number" min={8} max={200} value={block.data.height || 32} onChange={(e) => updateBlock(idx, { height: Number(e.target.value) })} style={{ width: '90px', padding: '6px', borderRadius: '6px', border: '1px solid #D1D5DB' }} />
                        </div>
                      )}
                    </div>
                  );
                })}
                <div
                  onClick={() => {
                    const lastIdx = form.blocks.length - 1;
                    if (lastIdx >= 0 && form.blocks[lastIdx]?.type === 'paragraph') {
                      lastCursorBlockRef.current = lastIdx;
                      setSelectedBlockIdx(lastIdx);
                      setImageToolbarOpenIdx(null);
                      document.getElementById(`fem-block-rt-${lastIdx}`)?.focus();
                    } else {
                      const pId = `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-p`;
                      const newIdx = form.blocks.length;
                      updateFormWithHistory((prev) => ({
                        ...prev,
                        blocks: [...prev.blocks, { id: pId, type: 'paragraph', data: { html: '', align: 'left', color: '#111827' } }],
                      }));
                      setTimeout(() => {
                        lastCursorBlockRef.current = newIdx;
                        setSelectedBlockIdx(newIdx);
                        setImageToolbarOpenIdx(null);
                        document.getElementById(`fem-block-rt-${newIdx}`)?.focus();
                      }, 40);
                    }
                  }}
                  style={{ minHeight: '90px', cursor: 'text' }}
                />
              </div>
            </div>
          </div>

          {/* Right Settings Sidebar (Side-by-side on wide desktop, clean slide-over drawer on compact screens) */}
          {showSidebarDrawer && !isCompactViewport && sidebarPanel}
          {showSidebarDrawer && isCompactViewport && (
            <div onClick={() => setShowSidebarDrawer(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(17,24,39,0.45)', zIndex: 90, display: 'flex', justifyContent: 'flex-end' }}>
              <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(360px, 92vw)', height: '100%', background: '#FFFFFF', boxShadow: '-8px 0 28px rgba(0,0,0,0.18)' }}>
                {sidebarPanel}
              </div>
            </div>
          )}
        </div>

        {/* Responsive Preview Modal (Desktop / Tablet / Mobile) */}
        {previewMode && (
          <div className="fem-modal-backdrop" onClick={() => setPreviewMode(null)}>
            <div className="fem-modal-box" style={{ maxWidth: '1000px', width: '95%', padding: '18px' }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => setPreviewMode('desktop')} className={previewMode === 'desktop' ? 'fem-btn fem-btn-gold' : 'fem-btn fem-btn-outline'} style={{ padding: '5px 10px' }}><Monitor size={14} /></button>
                  <button type="button" onClick={() => setPreviewMode('tablet')} className={previewMode === 'tablet' ? 'fem-btn fem-btn-gold' : 'fem-btn fem-btn-outline'} style={{ padding: '5px 10px' }}><Tablet size={14} /></button>
                  <button type="button" onClick={() => setPreviewMode('mobile')} className={previewMode === 'mobile' ? 'fem-btn fem-btn-gold' : 'fem-btn fem-btn-outline'} style={{ padding: '5px 10px' }}><Smartphone size={14} /></button>
                </div>
                <button type="button" onClick={() => setPreviewMode(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
              </div>
              <div
                className={`fem-preview-content ${previewMode === 'mobile' ? 'fem-preview-mobile' : ''}`}
                style={{ margin: '0 auto', width: previewMode === 'mobile' ? '375px' : previewMode === 'tablet' ? '768px' : '100%', maxHeight: '72vh', overflowY: 'auto', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '24px', background: '#FFFFFF' }}
              >
                <h1 style={{ overflowWrap: 'break-word' }}>{form.title || '(Untitled Post)'}</h1>
                {form.subtitle && <p style={{ color: '#6A1B9A', fontWeight: 600 }}>{form.subtitle}</p>}
                {form.featured_image_url && <img src={resolvePhotoUrl(form.featured_image_url)} alt="" style={{ width: '100%', maxHeight: '320px', objectFit: 'cover', borderRadius: '10px', marginBottom: '16px' }} />}
                <div dangerouslySetInnerHTML={{ __html: blocksToHtml(form.blocks) }} />
              </div>
            </div>
          </div>
        )}

        {/* Publish Checklist Modal */}
        {showPublishChecklist && (
          <div className="fem-modal-backdrop" onClick={() => setShowPublishChecklist(false)}>
            <div className="fem-modal-box" style={{ maxWidth: '460px', padding: '20px' }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: '0 0 10px' }}>Publish Checklist</h3>
              <div style={{ display: 'grid', gap: '6px', marginBottom: '14px' }}>
                {!form.title.trim() && <div style={{ color: '#DC2626', fontSize: '0.84rem', fontWeight: 700 }}><AlertTriangle size={14} /> Title is required before publishing.</div>}
                {words === 0 && <div style={{ color: '#DC2626', fontSize: '0.84rem', fontWeight: 700 }}><AlertTriangle size={14} /> Content is required before publishing.</div>}
                {seoChecks.filter((c) => !c.ok).map((c, i) => (
                  <div key={i} style={{ color: '#D97706', fontSize: '0.8rem' }}>Warning: {c.label}</div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" onClick={() => setShowPublishChecklist(false)} className="fem-btn fem-btn-outline">Cancel</button>
                {form.publish_date && (
                  <button type="button" disabled={!form.title.trim() || words === 0} onClick={() => handleSavePost('scheduled')} className="fem-btn fem-btn-outline">Schedule</button>
                )}
                <button type="button" disabled={!form.title.trim() || words === 0} onClick={() => handleSavePost(form.status === 'published' ? 'update_published' : 'publish')} className="fem-btn fem-btn-gold">
                  {form.status === 'published' ? 'Confirm Update' : 'Confirm Publish'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Media Picker Modal — Immediate Insert with Floating Image Toolbar */}
        {mediaPickerTarget !== null && (() => {
          const applySelectedMediaList = (mediaItems) => {
            const items = (Array.isArray(mediaItems) ? mediaItems : [mediaItems]).filter(Boolean);
            if (!items.length) return;
            const first = items[0];
            const alt = first.alt_text || '';
            const caption = first.caption || '';
            if (mediaPickerTarget === 'featured') {
              updateFormWithHistory((p) => ({ ...p, featured_media_id: first.id, featured_image_url: first.url, featured_image_alt: alt }));
            } else if (mediaPickerTarget === 'social') {
              updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, social_media_id: first.id, social_image_url: first.url } }));
            } else if (mediaPickerTarget === 'gallery') {
              updateFormWithHistory((p) => ({
                ...p,
                gallery: [...p.gallery, ...items.map((m) => ({ media_id: m.id, url: m.url, caption: m.caption || '' }))],
              }));
            } else if (typeof mediaPickerTarget === 'object' && mediaPickerTarget.insertAtCursor) {
              insertOrUpdateImageBlocks(null, items, {
                align: 'center',
                cursorIdx: mediaPickerTarget.cursorIdx,
                cursorSplit: mediaPickerTarget.cursorSplit,
                insertBefore: mediaPickerTarget.cursorSplit?.position === 'start',
              });
            } else if (typeof mediaPickerTarget === 'object' && mediaPickerTarget.insertImageTextAtCursor) {
              insertOrUpdateImageBlocks(null, items, {
                blockType: 'image_text',
                cursorIdx: mediaPickerTarget.cursorIdx,
                cursorSplit: mediaPickerTarget.cursorSplit,
                insertBefore: mediaPickerTarget.cursorSplit?.position === 'start',
              });
            } else if (typeof mediaPickerTarget === 'object' && (mediaPickerTarget.blockIdx !== undefined || mediaPickerTarget.insertOrReplaceIdx !== undefined)) {
              const idxToUse = mediaPickerTarget.blockIdx ?? mediaPickerTarget.insertOrReplaceIdx;
              insertOrUpdateImageBlocks(idxToUse, items, { align: 'center' });
            } else if (typeof mediaPickerTarget === 'object' && mediaPickerTarget.blockGalleryIdx !== undefined) {
              const gi = mediaPickerTarget.blockGalleryIdx;
              const curr = form.blocks[gi]?.data?.images || [];
              updateBlock(gi, { images: [...curr, ...items.map((m) => ({ mediaId: m.id, url: m.url, alt: m.alt_text || '' }))] });
            }
            setSelectedMediaPreview(null);
            setMediaPickerTarget(null);
          };
          const applySelectedMedia = (m) => applySelectedMediaList([m]);
          const imageMedia = mediaList.filter((m) => m.media_type === 'image');
          return (
            <div className="fem-modal-backdrop" onClick={() => { setMediaPickerTarget(null); setSelectedMediaPreview(null); }}>
              <div className="fem-modal-box" style={{ maxWidth: '760px', width: '94%', padding: '22px' }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ margin: 0, fontWeight: 800 }}>Upload / Select Media</h3>
                  <button type="button" onClick={() => { setMediaPickerTarget(null); setSelectedMediaPreview(null); }} className="fem-btn fem-btn-outline" style={{ padding: '6px 14px', borderRadius: '999px', fontSize: '0.8rem' }}>Close</button>
                </div>

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const files = Array.from(e.dataTransfer?.files || []).filter((f) => f.type?.startsWith('image/'));
                    if (!files.length) return;
                    setCropQueue({ files, idx: 0, uploaded: [], target: mediaPickerTarget });
                  }}
                  style={{ border: '1.5px dashed #CBD5E1', borderRadius: '14px', background: '#F8FAFC', padding: '16px', marginBottom: '14px', textAlign: 'center' }}
                >
                  <div style={{ fontSize: '0.82rem', color: '#475569', marginBottom: '12px' }}>
                    Drag &amp; drop one or multiple images here, or use the buttons below
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <label className="fem-btn fem-btn-gold" style={{ cursor: uploadingMedia ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: uploadingMedia ? 0.7 : 1, borderRadius: '999px' }}>
                      {uploadingMedia ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                      <span>{uploadingMedia ? 'Uploading image(s)...' : 'Upload Media'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={uploadingMedia}
                        hidden
                        onChange={(e) => {
                          const files = Array.from(e.target.files || []).filter((f) => f.type?.startsWith('image/'));
                          e.target.value = '';
                          if (!files.length) return;
                          setCropQueue({ files, idx: 0, uploaded: [], target: mediaPickerTarget });
                        }}
                      />
                    </label>
                    <input
                      type="url"
                      value={mediaPasteUrl}
                      onChange={(e) => setMediaPasteUrl(e.target.value)}
                      placeholder="Or paste image URL (https://...)"
                      style={{ flex: 1, minWidth: '220px', padding: '8px 12px', borderRadius: '999px', border: '1px solid #CBD5E1', fontSize: '0.82rem', background: '#FFFFFF' }}
                    />
                    <button
                      type="button"
                      disabled={!mediaPasteUrl.trim()}
                      onClick={() => {
                        const url = mediaPasteUrl.trim();
                        if (!url) return;
                        applySelectedMedia({ id: '', url, alt_text: '', caption: '' });
                      }}
                      className="fem-btn fem-btn-outline"
                      style={{ borderRadius: '999px', fontSize: '0.8rem', padding: '8px 14px', opacity: mediaPasteUrl.trim() ? 1 : 0.6 }}
                    >
                      Use URL
                    </button>
                  </div>
                </div>

                <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
                  MEDIA LIBRARY ({imageMedia.length})
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '10px', maxHeight: '280px', overflowY: 'auto' }}>
                  {imageMedia.map((m) => (
                    <div
                      key={m.id}
                      onClick={() => applySelectedMedia(m)}
                      style={{
                        cursor: 'pointer',
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        overflow: 'hidden',
                      }}
                    >
                      <img src={resolvePhotoUrl(m.thumbnail_url || m.url)} alt={m.alt_text || ''} style={{ width: '100%', height: '90px', objectFit: 'cover', display: 'block' }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })()}

        {cropQueue && cropQueue.files[cropQueue.idx] && (() => {
          const processCroppedFile = async (fileToUpload) => {
            const m = await handleUploadMedia(fileToUpload);
            const nextUploaded = m ? [...cropQueue.uploaded, m] : cropQueue.uploaded;
            const nextIdx = cropQueue.idx + 1;
            if (nextIdx < cropQueue.files.length) {
              setCropQueue({ ...cropQueue, idx: nextIdx, uploaded: nextUploaded });
              return;
            }
            const target = cropQueue.target;
            setCropQueue(null);
            if (!nextUploaded.length) return;

            const first = nextUploaded[0];
            const alt = first.alt_text || '';
            const caption = first.caption || '';
            if (target === 'featured') {
              updateFormWithHistory((p) => ({ ...p, featured_media_id: first.id, featured_image_url: first.url, featured_image_alt: alt }));
            } else if (target === 'social') {
              updateFormWithHistory((p) => ({ ...p, meta: { ...p.meta, social_media_id: first.id, social_image_url: first.url } }));
            } else if (target === 'gallery') {
              updateFormWithHistory((p) => ({
                ...p,
                gallery: [...p.gallery, ...nextUploaded.map((im) => ({ media_id: im.id, url: im.url, caption: im.caption || '' }))],
              }));
            } else if (typeof target === 'object' && target.insertAtCursor) {
              insertOrUpdateImageBlocks(null, nextUploaded, {
                align: 'center',
                cursorIdx: target.cursorIdx,
                cursorSplit: target.cursorSplit,
                insertBefore: target.cursorSplit?.position === 'start',
              });
            } else if (typeof target === 'object' && target.insertImageTextAtCursor) {
              insertOrUpdateImageBlocks(null, nextUploaded, {
                blockType: 'image_text',
                cursorIdx: target.cursorIdx,
                cursorSplit: target.cursorSplit,
                insertBefore: target.cursorSplit?.position === 'start',
              });
            } else if (typeof target === 'object' && (target.blockIdx !== undefined || target.insertOrReplaceIdx !== undefined)) {
              const idxToUse = target.blockIdx ?? target.insertOrReplaceIdx;
              insertOrUpdateImageBlocks(idxToUse, nextUploaded, { align: 'center' });
            } else if (typeof target === 'object' && target.blockGalleryIdx !== undefined) {
              const gi = target.blockGalleryIdx;
              const curr = form.blocks[gi]?.data?.images || [];
              updateBlock(gi, { images: [...curr, ...nextUploaded.map((im) => ({ mediaId: im.id, url: im.url, alt: im.alt_text || '' }))] });
            }
            setSelectedMediaPreview(null);
            setMediaPickerTarget(null);
          };

          return (
            <ImageCropModal
              file={cropQueue.files[cropQueue.idx]}
              queueLabel={cropQueue.files.length > 1 ? `(${cropQueue.idx + 1} of ${cropQueue.files.length})` : ''}
              uploading={uploadingMedia}
              onConfirm={processCroppedFile}
              onUseOriginal={processCroppedFile}
              onCancel={() => setCropQueue(null)}
            />
          );
        })()}
      </div>
    );
  }

  // ===========================================================================
  // RENDER: ALL POSTS / SCHEDULED / TRASH / CATEGORIES / TAGS / MEDIA / REVISIONS
  // ===========================================================================
  const filteredMedia = mediaList.filter((m) => {
    if (mediaTypeFilter !== 'all' && m.media_type !== mediaTypeFilter) return false;
    if (mediaSearch.trim()) {
      const q = mediaSearch.toLowerCase();
      return (m.original_name || '').toLowerCase().includes(q) || (m.alt_text || '').toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      {/* Top Pill Navigation Card matching Reference Layout */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', background: '#FFFFFF', padding: '12px 16px', borderRadius: '16px', border: '1px solid #E5E7EB', boxShadow: '0 2px 8px rgba(17,24,39,0.03)', alignItems: 'center' }}>
        <button
          type="button"
          onClick={() => {
            if (section !== 'all') {
              setStatusFilter('all');
              changeSection('all');
            } else if (onBack) {
              onBack();
            }
          }}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#111827', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer' }}
        >
          <ArrowLeft size={14} /> <span>Back</span>
        </button>
        {[
          { id: 'all', label: 'All Posts', icon: <FileText size={14} /> },
          { id: 'editor', label: 'Add New', icon: <PlusCircle size={14} /> },
          { id: 'categories', label: 'Categories', icon: <FolderOpen size={14} /> },
          { id: 'tags', label: 'Tags', icon: <Tag size={14} /> },
          { id: 'media', label: 'Media', icon: <ImageIcon size={14} /> },
        ].map((t) => {
          const isActive = section === t.id || (t.id === 'all' && (section === 'scheduled' || section === 'trash'));
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (t.id === 'editor') setForm(emptyPostForm());
                if (t.id === 'all') setStatusFilter('all');
                changeSection(t.id);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                borderRadius: '999px',
                border: isActive ? 'none' : '1px solid #E5E7EB',
                background: isActive ? 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)' : '#FFFFFF',
                color: isActive ? '#FFFFFF' : '#374151',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
        <a href="/posts" target="_blank" rel="noopener noreferrer" className="fem-btn fem-btn-outline" style={{ marginLeft: 'auto', padding: '7px 14px', fontSize: '0.8rem', borderRadius: '999px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span>Public /posts</span> <ExternalLink size={13} />
        </a>
      </div>

      {/* Page Title & Action Row */}
      {['all', 'scheduled', 'trash'].includes(section) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', paddingTop: '4px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: '#111827' }}>
              {section === 'scheduled' ? 'Scheduled Posts' : section === 'trash' ? 'Trash' : 'All Posts'}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.86rem', color: '#6B7280' }}>
              Write, schedule, and publish blog articles to fempreneur.club
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={() => { fetchPosts(); fetchCounts(); }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 16px', borderRadius: '999px', border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#111827', fontWeight: 600, fontSize: '0.84rem', cursor: 'pointer' }}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => { setForm(emptyPostForm()); changeSection('editor'); }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 18px', borderRadius: '999px', border: 'none', background: 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)', color: '#FFFFFF', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(106,27,154,0.22)' }}
            >
              <PlusCircle size={15} /> <span>Add New Post</span>
            </button>
          </div>
        </div>
      )}

      {/* Status Filter Pills */}
      {['all', 'scheduled', 'trash'].includes(section) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {[
            { label: 'All', val: counts.all, st: 'all' },
            { label: 'Published', val: counts.published, st: 'published' },
            { label: 'Draft', val: counts.draft, st: 'draft' },
            { label: 'Pending review', val: counts.pending_review, st: 'pending_review' },
            { label: 'Scheduled', val: counts.scheduled, st: 'scheduled' },
            { label: 'Trash', val: counts.trash, st: 'trash' },
          ].map((c) => {
            const isSelStatus = (section === 'trash' && c.st === 'trash') || (section === 'scheduled' && c.st === 'scheduled') || (section === 'all' && statusFilter === c.st);
            return (
              <button
                key={c.st}
                type="button"
                onClick={() => {
                  if (c.st === 'trash') changeSection('trash');
                  else if (c.st === 'scheduled') changeSection('scheduled');
                  else { setStatusFilter(c.st); changeSection('all'); setPage(1); }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  border: isSelStatus ? '1.5px solid #6A1B9A' : '1px solid #E5E7EB',
                  background: isSelStatus ? '#FAF5FF' : '#FFFFFF',
                  color: isSelStatus ? '#6A1B9A' : '#374151',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span>{c.label}</span>
                <span style={{ padding: '1px 7px', borderRadius: '999px', background: isSelStatus ? '#6A1B9A' : '#F3F4F6', color: isSelStatus ? '#FFFFFF' : '#4B5563', fontSize: '0.74rem', fontWeight: 700 }}>
                  {c.val}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {notice && <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#065F46', fontSize: '0.84rem', fontWeight: 600 }}>{notice}</div>}
      {errorMsg && <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '0.84rem', fontWeight: 600 }}>{errorMsg}</div>}

      {/* ALL POSTS / SCHEDULED / TRASH */}
      {['all', 'scheduled', 'trash'].includes(section) && (
        <div style={{ display: 'grid', gap: '12px' }}>
          <div style={{ background: '#FFFFFF', padding: '12px 14px', borderRadius: '14px', border: '1px solid #E5E7EB', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <div style={{ flex: '1 1 240px', position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={15} color="#9CA3AF" style={{ position: 'absolute', left: '12px', pointerEvents: 'none' }} />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search posts by title, slug, or keyword..."
                style={{ width: '100%', padding: '8px 12px 8px 34px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.84rem' }}
              />
            </div>
            <select value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }} style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.84rem', background: '#FFFFFF' }}>
              <option value="all">All Categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={authorFilter} onChange={(e) => { setAuthorFilter(e.target.value); setPage(1); }} style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.84rem', background: '#FFFFFF' }}>
              <option value="all">All Authors</option>
              {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <input type="month" value={monthFilter} onChange={(e) => { setMonthFilter(e.target.value); setPage(1); }} style={{ padding: '7px 12px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.84rem', background: '#FFFFFF' }} />
            <select value={sort} onChange={(e) => setSort(e.target.value)} style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.84rem', background: '#FFFFFF' }}>
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="updated">Recently Updated</option>
              <option value="title">Title (A-Z)</option>
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', background: '#FAF5FF', padding: '10px 14px', borderRadius: '10px', border: '1px solid #DDD6FE' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#6A1B9A' }}>{selectedIds.length} selected</span>
              <select value={bulkAction} onChange={(e) => setBulkAction(e.target.value)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '0.82rem' }}>
                <option value="trash">Move to Trash</option>
                <option value="restore">Restore to Draft</option>
                <option value="publish">Publish</option>
                <option value="draft">Move to Draft</option>
                <option value="delete">Delete Permanently</option>
              </select>
              <button
                type="button"
                onClick={async () => {
                  const r = await fetch(`${apiPrefix}/api/admin/posts/bulk`, { method: 'POST', headers: authHeaders(true), body: JSON.stringify({ action: bulkAction, ids: selectedIds }) });
                  const j = await r.json();
                  if (j.success) { showSuccess(j.message); setSelectedIds([]); fetchPosts(); fetchCounts(); }
                }}
                className="fem-btn fem-btn-gold"
                style={{ padding: '6px 14px', fontSize: '0.8rem' }}
              >
                Apply
              </button>
            </div>
          )}

          <div className="fem-table-container" style={{ overflowX: 'auto', background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E5E7EB' }}>
            <table className="fem-clean-table" style={{ width: '100%' }}>
              <thead>
                <tr style={{ background: '#F8FAFC' }}>
                  <th style={{ width: '36px' }}><input type="checkbox" checked={selectedIds.length === posts.length && posts.length > 0} onChange={(e) => setSelectedIds(e.target.checked ? posts.map((p) => p.id) : [])} /></th>
                  <th>THUMBNAIL</th>
                  <th>TITLE</th>
                  <th>AUTHOR</th>
                  <th>CATEGORIES</th>
                  <th>TAGS</th>
                  <th>STATUS</th>
                  <th>DATE</th>
                  <th>SEO</th>
                  <th style={{ textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={10} style={{ padding: '54px 16px', textAlign: 'center', color: '#6B7280' }}>
                      <Loader2 className="animate-spin" size={28} style={{ margin: '0 auto 10px', color: '#6A1B9A' }} />
                      <div style={{ fontWeight: 600 }}>Loading Posts...</div>
                    </td>
                  </tr>
                ) : posts.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ padding: '60px 16px', textAlign: 'center', color: '#6B7280' }}>
                      <FileText size={32} style={{ margin: '0 auto 10px', color: '#6B7280' }} />
                      <div style={{ fontWeight: 700, fontSize: '0.98rem', color: '#111827', marginBottom: '4px' }}>No posts found</div>
                      <div style={{ fontSize: '0.84rem', color: '#6B7280' }}>Create your first WordPress-style blog post for fempreneur.club.</div>
                    </td>
                  </tr>
                ) : posts.map((p) => (
                  <tr key={p.id}>
                    <td><input type="checkbox" checked={selectedIds.includes(p.id)} onChange={() => setSelectedIds((prev) => prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id])} /></td>
                    <td style={{ width: '64px' }}>
                      {(p.featured_thumbnail_url || p.featured_image_url) ? (
                        <img src={resolvePhotoUrl(p.featured_thumbnail_url || p.featured_image_url)} alt="" style={{ width: '48px', height: '38px', objectFit: 'cover', borderRadius: '8px', display: 'block' }} />
                      ) : (
                        <div style={{ width: '48px', height: '38px', borderRadius: '8px', background: '#F3E8FF', color: '#6A1B9A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>P</div>
                      )}
                    </td>
                    <td style={{ minWidth: '260px', maxWidth: '360px' }}>
                      <div
                        className="nominee-title"
                        style={{
                          cursor: 'pointer',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          lineHeight: 1.35,
                        }}
                        title={p.title || '(Untitled Draft)'}
                        onClick={() => openEditorForPost(p.id)}
                      >
                        {p.title || '(Untitled Draft)'}
                      </div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          color: '#6B7280',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: '340px',
                          marginTop: '2px',
                        }}
                        title={`/${p.slug}`}
                      >
                        /{p.slug}
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{p.author_name || 'Editorial'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}><span className="badge-track-honorary">{p.primary_category_name || (Array.isArray(p.category_names) && p.category_names[0]) || 'Uncategorized'}</span></td>
                    <td style={{ fontSize: '0.74rem', color: '#4B5563', maxWidth: '140px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{Array.isArray(p.tag_names) && p.tag_names.length ? p.tag_names.map((t) => `#${t}`).join(', ') : '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}><span style={{ padding: '3px 10px', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 700, background: p.status === 'published' ? '#ECFDF5' : '#F3F4F6', color: p.status === 'published' ? '#059669' : '#374151' }}>{p.status}</span></td>
                    <td style={{ fontSize: '0.74rem', color: '#6B7280', whiteSpace: 'nowrap' }}>{formatIST(p.publish_at || p.published_at || p.created_at)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: (p.seo_score || 0) >= 80 ? '#ECFDF5' : (p.seo_score || 0) >= 40 ? '#FEF3C7' : '#FEF2F2', color: (p.seo_score || 0) >= 80 ? '#059669' : (p.seo_score || 0) >= 40 ? '#92400E' : '#DC2626' }}>
                        {p.seo_score ?? 0}%
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {(() => {
                        const iconBtn = {
                          width: '34px',
                          height: '32px',
                          padding: 0,
                          borderRadius: '10px',
                          border: '1px solid #CBD5E1',
                          background: '#FFFFFF',
                          color: '#0F172A',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                        };
                        return (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <button type="button" onClick={() => openEditorForPost(p.id)} style={iconBtn} title="Edit" aria-label="Edit">
                              <Pencil size={15} strokeWidth={2} />
                            </button>
                            <button type="button" onClick={() => setQuickEditPost({ id: p.id, version: p.version, title: p.title, slug: p.slug, status: p.status, visibility: p.visibility, primary_category_id: p.primary_category_id || '' })} style={iconBtn} title="Quick Edit" aria-label="Quick Edit">
                              <SlidersHorizontal size={15} strokeWidth={2} />
                            </button>
                            <button type="button" onClick={async () => { const r = await fetch(`${apiPrefix}/api/admin/posts/${p.id}/preview`, { method: 'POST', headers: authHeaders(true) }); const j = await r.json(); if (j.previewUrl) window.open(j.previewUrl, '_blank'); }} style={iconBtn} title="Preview" aria-label="Preview">
                              <Eye size={15} strokeWidth={2} />
                            </button>
                            <button type="button" onClick={async () => { await fetch(`${apiPrefix}/api/admin/posts/${p.id}/duplicate`, { method: 'POST', headers: authHeaders(true) }); fetchPosts(); fetchCounts(); }} style={iconBtn} title="Duplicate" aria-label="Duplicate">
                              <Copy size={15} strokeWidth={2} />
                            </button>
                            {section === 'trash' ? (
                              <>
                                <button type="button" onClick={async () => { await fetch(`${apiPrefix}/api/admin/posts/${p.id}/restore`, { method: 'POST', headers: authHeaders(true) }); fetchPosts(); fetchCounts(); }} style={{ ...iconBtn, color: '#B45309', borderColor: '#FDE68A' }} title="Restore" aria-label="Restore">
                                  <RotateCcw size={15} strokeWidth={2} />
                                </button>
                                <button type="button" onClick={async () => { await fetch(`${apiPrefix}/api/admin/posts/${p.id}?permanent=true`, { method: 'DELETE', headers: authHeaders(true) }); fetchPosts(); fetchCounts(); }} style={{ ...iconBtn, color: '#E11D48', borderColor: '#CBD5E1' }} title="Delete Permanently" aria-label="Delete Permanently">
                                  <Trash2 size={15} strokeWidth={2} />
                                </button>
                              </>
                            ) : (
                              <button type="button" onClick={async () => { await fetch(`${apiPrefix}/api/admin/posts/${p.id}`, { method: 'DELETE', headers: authHeaders(true) }); fetchPosts(); fetchCounts(); }} style={{ ...iconBtn, color: '#E11D48', borderColor: '#CBD5E1' }} title="Trash" aria-label="Trash">
                                <Trash2 size={15} strokeWidth={2} />
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* QUICK EDIT MODAL */}
      {quickEditPost && (
        <div className="fem-modal-backdrop" onClick={() => setQuickEditPost(null)}>
          <div className="fem-modal-box" style={{ maxWidth: '460px', padding: '20px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 12px' }}>Quick Edit Post</h3>
            <div style={{ display: 'grid', gap: '10px' }}>
              <input value={quickEditPost.title} onChange={(e) => setQuickEditPost({ ...quickEditPost, title: e.target.value })} placeholder="Title" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              <input value={quickEditPost.slug} onChange={(e) => setQuickEditPost({ ...quickEditPost, slug: e.target.value })} placeholder="Slug" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              <select value={quickEditPost.status} onChange={(e) => setQuickEditPost({ ...quickEditPost, status: e.target.value })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB' }}>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="published">Published</option>
              </select>
              <select value={quickEditPost.visibility} onChange={(e) => setQuickEditPost({ ...quickEditPost, visibility: e.target.value })} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB' }}>
                <option value="public">Public</option>
                <option value="members">Members Only</option>
              </select>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" onClick={() => setQuickEditPost(null)} className="fem-btn fem-btn-outline">Cancel</button>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch(`${apiPrefix}/api/admin/posts/${quickEditPost.id}`, {
                      method: 'PATCH',
                      headers: authHeaders(true),
                      body: JSON.stringify({ ...quickEditPost, explicit_publish: quickEditPost.status === 'published' }),
                    });
                    const j = await r.json();
                    if (j.success) { setQuickEditPost(null); showSuccess('Post updated!'); fetchPosts(); fetchCounts(); }
                    else showError(j.message || 'Quick edit failed');
                  }}
                  className="fem-btn fem-btn-gold"
                >
                  Save Quick Edit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CATEGORIES */}
      {section === 'categories' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '16px' }}>
          <form onSubmit={async (e) => { e.preventDefault(); const r = await fetch(`${apiPrefix}/api/admin/categories`, { method: 'POST', headers: authHeaders(true), body: JSON.stringify(newCat) }); const j = await r.json(); if (j.success) { setNewCat({ name: '', slug: '', description: '' }); showSuccess('Category created'); fetchSupporting(); } else showError(j.message); }} style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E5E7EB', display: 'grid', gap: '10px', alignSelf: 'start' }}>
            <h4 style={{ margin: 0 }}>Add Category</h4>
            <input required value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} placeholder="Name *" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
            <input value={newCat.slug} onChange={(e) => setNewCat({ ...newCat, slug: e.target.value })} placeholder="Slug (optional)" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
            <textarea rows={2} value={newCat.description} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} placeholder="Description" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
            <button type="submit" className="fem-btn fem-btn-gold">Create Category</button>
          </form>
          <div className="fem-table-container">
            <table className="fem-clean-table">
              <thead><tr><th>NAME</th><th>SLUG</th><th>POSTS</th><th style={{ textAlign: 'right' }}>ACTION</th></tr></thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td><td>{c.slug}</td><td>{c.post_count || 0}</td>
                    <td style={{ textAlign: 'right' }}><button type="button" onClick={async () => { await fetch(`${apiPrefix}/api/admin/categories/${c.id}`, { method: 'DELETE', headers: authHeaders(false) }); fetchSupporting(); }} className="fem-btn fem-btn-danger" style={{ padding: '5px 8px', background: '#EF4444' }}><Trash2 size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAGS */}
      {section === 'tags' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 360px) 1fr', gap: '20px', alignItems: 'start' }}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch(`${apiPrefix}/api/admin/tags`, { method: 'POST', headers: authHeaders(true), body: JSON.stringify(newTag) });
              const j = await r.json();
              if (j.success) {
                setNewTag({ name: '', slug: '' });
                showSuccess('Tag created');
                fetchSupporting();
              } else {
                showError(j.message || 'Failed to create tag');
              }
            }}
            style={{ background: '#FFFFFF', padding: '22px', borderRadius: '16px', border: '1px solid #E5E7EB', display: 'grid', gap: '12px', alignSelf: 'start' }}
          >
            <h3 style={{ margin: '0 0 2px', fontSize: '1.08rem', fontWeight: 800, color: '#111827' }}>Add New Tag</h3>

            <div style={{ display: 'grid', gap: '5px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#374151' }}>Name</label>
              <input required value={newTag.name} onChange={(e) => setNewTag({ ...newTag, name: e.target.value })} placeholder="e.g. Networking" style={{ padding: '9px 12px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.86rem' }} />
            </div>

            <div style={{ display: 'grid', gap: '5px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#374151' }}>Slug (optional)</label>
              <input value={newTag.slug} onChange={(e) => setNewTag({ ...newTag, slug: e.target.value })} placeholder="e.g. networking" style={{ padding: '9px 12px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '0.86rem' }} />
            </div>

            <button
              type="submit"
              style={{
                marginTop: '4px',
                padding: '10px 18px',
                borderRadius: '999px',
                border: 'none',
                background: 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(106,27,154,0.22)',
              }}
            >
              <PlusCircle size={15} /> <span>Add Tag</span>
            </button>
          </form>

          <div className="fem-table-container" style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E5E7EB', overflowX: 'auto', alignSelf: 'start' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Tag size={17} color="#6A1B9A" />
              <span style={{ fontWeight: 800, fontSize: '1.02rem', color: '#111827' }}>Tags ({tags.length})</span>
            </div>
            <table className="fem-clean-table" style={{ width: '100%' }}>
              <thead>
                <tr style={{ background: '#F8FAFC' }}>
                  <th>NAME</th>
                  <th>SLUG</th>
                  <th>POSTS</th>
                  <th style={{ textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {tags.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ padding: '36px 16px', textAlign: 'center', color: '#6B7280', fontSize: '0.88rem' }}>
                      No tags yet.
                    </td>
                  </tr>
                ) : tags.map((t) => (
                  <tr key={t.id}>
                    <td><strong>#{t.name}</strong></td>
                    <td style={{ color: '#6B7280' }}>{t.slug}</td>
                    <td>{t.post_count || 0}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" onClick={async () => { await fetch(`${apiPrefix}/api/admin/tags/${t.id}`, { method: 'DELETE', headers: authHeaders(false) }); fetchSupporting(); }} className="fem-btn fem-btn-danger" style={{ padding: '5px 8px', background: '#EF4444' }}>
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MEDIA LIBRARY */}
      {section === 'media' && (
        <div style={{ display: 'grid', gap: '14px' }}>
          <div style={{ background: '#FFFFFF', padding: '14px 16px', borderRadius: '14px', border: '1px solid #E5E7EB', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <label className="fem-btn fem-btn-gold" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Upload size={14} /> <span>{uploadingMedia ? 'Uploading...' : 'Upload Media'}</span>
              <input type="file" hidden onChange={(e) => e.target.files?.[0] && handleUploadMedia(e.target.files[0])} />
            </label>
            <input value={mediaSearch} onChange={(e) => setMediaSearch(e.target.value)} placeholder="Search media..." style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #D1D5DB', flex: '1 1 200px' }} />
            <select value={mediaTypeFilter} onChange={(e) => setMediaTypeFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #D1D5DB' }}>
              <option value="all">All Types</option><option value="image">Images</option><option value="document">Documents</option><option value="audio">Audio</option><option value="video">Videos</option>
            </select>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '12px' }}>
            {filteredMedia.map((m) => (
              <div key={m.id} style={{ background: '#FFFFFF', borderRadius: '12px', border: '1px solid #E5E7EB', overflow: 'hidden', display: 'grid' }}>
                {m.media_type === 'image' ? <img src={resolvePhotoUrl(m.thumbnail_url || m.url)} alt={m.alt_text || m.original_name} style={{ width: '100%', height: '130px', objectFit: 'cover' }} /> : <div style={{ height: '130px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F3E8FF', color: '#6A1B9A', fontWeight: 700 }}>{m.media_type.toUpperCase()}</div>}
                <div style={{ padding: '10px', display: 'grid', gap: '6px' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.original_name}</div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" onClick={() => setEditingMedia(m)} className="fem-btn fem-btn-outline" style={{ flex: 1, padding: '4px 8px', fontSize: '0.72rem' }}>Edit Alt</button>
                    <button type="button" onClick={async () => { const r = await fetch(`${apiPrefix}/api/admin/media/${m.id}`, { method: 'DELETE', headers: authHeaders(false) }); const j = await r.json(); if (j.success) { showSuccess('Media deleted'); fetchSupporting(); } else showError(j.message); }} className="fem-btn fem-btn-danger" style={{ padding: '4px 8px', background: '#EF4444' }}><Trash2 size={12} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* REVISIONS */}
      {section === 'revisions' && (
        <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E5E7EB', display: 'grid', gap: '12px' }}>
          <select value={revPostId} onChange={async (e) => { const pid = e.target.value; setRevPostId(pid); setSelectedRevision(null); if (!pid) return; const r = await fetch(`${apiPrefix}/api/admin/posts/${pid}/revisions`, { headers: authHeaders(false) }); const j = await r.json(); if (j.success) setRevisions(j.data || []); }} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #D1D5DB', maxWidth: '340px' }}>
            <option value="">Select a Post to View Revisions</option>
            {posts.map((p) => <option key={p.id} value={p.id}>{p.title || `Post #${p.id}`}</option>)}
          </select>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              {revisions.map((rev) => (
                <div key={rev.id} style={{ padding: '10px', borderBottom: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{rev.title || '(Untitled)'}</div>
                    <div style={{ fontSize: '0.74rem', color: '#6B7280' }}>{rev.revision_type} • {rev.created_by_name} • {formatIST(rev.created_at)}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" onClick={async () => { const r = await fetch(`${apiPrefix}/api/admin/posts/${rev.post_id}/revisions/${rev.id}`, { headers: authHeaders(false) }); const j = await r.json(); if (j.success) setSelectedRevision(j.data); }} className="fem-btn fem-btn-outline" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>Compare</button>
                    <button type="button" onClick={async () => { const r = await fetch(`${apiPrefix}/api/admin/posts/${rev.post_id}/revisions/${rev.id}/restore`, { method: 'POST', headers: authHeaders(true) }); const j = await r.json(); if (j.success) showSuccess('Revision restored!'); }} className="fem-btn fem-btn-gold" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>Restore</button>
                  </div>
                </div>
              ))}
            </div>
            {selectedRevision && (
              <div style={{ padding: '14px', borderRadius: '10px', background: '#F9FAFB', border: '1px solid #E5E7EB' }}>
                <h4 style={{ margin: '0 0 6px' }}>{selectedRevision.title}</h4>
                <div style={{ fontSize: '0.82rem', color: '#4B5563', maxHeight: '300px', overflowY: 'auto' }} dangerouslySetInnerHTML={{ __html: selectedRevision.content_html }} />
              </div>
            )}
          </div>
        </div>
      )}

      {editingMedia && (
        <div className="fem-modal-backdrop" onClick={() => setEditingMedia(null)}>
          <div className="fem-modal-box" style={{ maxWidth: '420px', padding: '20px' }} onClick={(e) => e.stopPropagation()}>
            <h4 style={{ margin: '0 0 10px' }}>Edit Media Details</h4>
            <div style={{ display: 'grid', gap: '10px' }}>
              <input value={editingMedia.alt_text || ''} onChange={(e) => setEditingMedia({ ...editingMedia, alt_text: e.target.value })} placeholder="Alt Text" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              <textarea rows={2} value={editingMedia.caption || ''} onChange={(e) => setEditingMedia({ ...editingMedia, caption: e.target.value })} placeholder="Caption" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB' }} />
              <button type="button" onClick={async () => { const r = await fetch(`${apiPrefix}/api/admin/media/${editingMedia.id}`, { method: 'PATCH', headers: authHeaders(true), body: JSON.stringify({ alt_text: editingMedia.alt_text, caption: editingMedia.caption }) }); const j = await r.json(); if (j.success) { setEditingMedia(null); showSuccess('Media updated'); fetchSupporting(); } }} className="fem-btn fem-btn-gold">Save Media</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
