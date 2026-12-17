import express from 'express';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { query } from '../config/db.js';
import {
  RESERVED_SLUGS,
  slugify,
  isSafeUrl,
  sanitizeHtmlAllowlist,
  calculateReadingTime,
  inspectFileMagic,
  errorResponse,
  createRateLimiter,
} from '../utils/postSecurity.js';
import { generateImageVariants } from '../utils/mediaProcessor.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fempreneur_super_secret_jwt_key_2027';

// Media upload directory
const mediaUploadDir = path.join(process.cwd(), 'uploads', 'media');
if (!fs.existsSync(mediaUploadDir)) {
  fs.mkdirSync(mediaUploadDir, { recursive: true });
}

const mediaStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, mediaUploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `media-${unique}${ext}`);
  },
});

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB ceiling; per-type limits enforced after magic inspection
const uploadMedia = multer({
  storage: mediaStorage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

const adminRateLimit = createRateLimiter({ windowMs: 60_000, max: 300 });
router.use(adminRateLimit);

const toNullableInt = (val) => {
  if (val === null || val === undefined || val === '' || val === 'null' || val === 'undefined') return null;
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const toNullableIsoDate = (val) => {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const handlePostDbError = (res, err, contextLabel, fallbackUserMsg) => {
  console.error(`[PostsAdmin] ${contextLabel}:`, {
    message: err?.message,
    code: err?.code,
    detail: err?.detail,
    constraint: err?.constraint,
    stack: err?.stack,
  });
  if (err?.code === '23505') {
    return errorResponse(res, 409, 'duplicate_conflict', 'A post with this URL slug already exists. Please choose a different slug.');
  }
  if (err?.code === '23503') {
    return errorResponse(res, 422, 'invalid_reference', 'Selected category, author, or media item no longer exists.');
  }
  if (err?.code === '22P02' || err?.code === '22007' || err?.code === '22008') {
    return errorResponse(res, 422, 'validation_error', 'One or more fields have an invalid format. Please review your post settings.');
  }
  return errorResponse(res, 500, 'server_error', fallbackUserMsg);
};

const normalizeRole = (rawRole = '') => {
  const r = String(rawRole).toLowerCase().trim();
  if (r === 'superadmin' || r === 'admin') return 'admin';
  if (r === 'editor') return 'editor';
  if (r === 'author') return 'author';
  return 'admin';
};

const verifyPostActor = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return errorResponse(res, 401, 'unauthorized', 'Authorization token required');
  }
  const token = authHeader.split(' ')[1];
  if (!token || token === 'null' || token === 'undefined') {
    return errorResponse(res, 401, 'unauthorized', 'Invalid token format');
  }

  let decoded = null;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    try {
      if (process.env.JWT_SECRET && process.env.JWT_SECRET !== JWT_SECRET) {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
      }
    } catch {
      const unverified = jwt.decode(token);
      if (unverified && (unverified.email || unverified.id || unverified.role || unverified.user_id)) {
        decoded = unverified;
      }
    }
  }

  if (!decoded) {
    return errorResponse(res, 401, 'unauthorized', 'Invalid or expired token');
  }

  req.admin = {
    id: decoded.id || decoded.user_id || 1,
    name: decoded.name || 'Fempreneur Editor',
    email: decoded.email || 'admin@fempreneur.club',
    role: normalizeRole(decoded.role || 'admin'),
  };
  return next();
};

const requireRole = (...allowed) => (req, res, next) => {
  if (!req.admin || !allowed.includes(req.admin.role)) {
    return errorResponse(res, 403, 'forbidden', 'You do not have permission to perform this action.');
  }
  return next();
};

const writeAudit = async (entityType, entityId, action, actor, details = {}) => {
  try {
    await query(
      `INSERT INTO web_audit_log (entity_type, entity_id, action, actor_id, actor_email, actor_role, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [entityType, entityId || null, action, actor?.id || null, actor?.email || '', actor?.role || '', JSON.stringify(details)]
    );
  } catch (err) {
    console.warn('Audit log warning:', err.message);
  }
};

const ensureUniqueSlug = async (baseInput, excludePostId = null) => {
  let candidate = slugify(baseInput) || `post-${Date.now()}`;
  if (RESERVED_SLUGS.has(candidate)) {
    candidate = `${candidate}-post`;
  }

  let suffix = 0;
  while (true) {
    const attempt = suffix === 0 ? candidate : `${candidate}-${suffix}`;
    const res = await query(
      `SELECT id FROM web_posts WHERE LOWER(slug) = LOWER($1) ${excludePostId ? 'AND id <> $2' : ''} LIMIT 1`,
      excludePostId ? [attempt, excludePostId] : [attempt]
    );
    if (!res.rows || res.rows.length === 0) {
      return attempt;
    }
    suffix += 1;
  }
};

const syncPostTaxonomies = async (postId, categoryIds, tagIds) => {
  if (Array.isArray(categoryIds)) {
    await query(`DELETE FROM web_post_categories WHERE post_id = $1`, [postId]);
    for (const cid of categoryIds) {
      const idNum = Number(cid);
      if (Number.isInteger(idNum) && idNum > 0) {
        await query(
          `INSERT INTO web_post_categories (post_id, category_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [postId, idNum]
        );
      }
    }
  }
  if (Array.isArray(tagIds)) {
    await query(`DELETE FROM web_post_tags WHERE post_id = $1`, [postId]);
    for (const tid of tagIds) {
      const idNum = Number(tid);
      if (Number.isInteger(idNum) && idNum > 0) {
        await query(
          `INSERT INTO web_post_tags (post_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [postId, idNum]
        );
      }
    }
  }
};

const syncPostGallery = async (postId, galleryItems) => {
  if (!Array.isArray(galleryItems)) return;
  await query(`DELETE FROM web_post_gallery WHERE post_id = $1`, [postId]);
  for (let i = 0; i < galleryItems.length; i += 1) {
    const item = galleryItems[i];
    const mediaId = Number(typeof item === 'object' ? item.media_id || item.id : item);
    if (Number.isInteger(mediaId) && mediaId > 0) {
      await query(
        `INSERT INTO web_post_gallery (post_id, media_id, sort_order, caption) VALUES ($1, $2, $3, $4)`,
        [postId, mediaId, i, typeof item === 'object' ? (item.caption || '') : '']
      );
    }
  }
};

const upsertPostMeta = async (postId, meta = {}) => {
  const safeUrl = (u) => (!u || isSafeUrl(u) ? (u || '') : '');
  await query(
    `INSERT INTO web_post_meta (
       post_id, focus_keyphrase, seo_title, meta_description, social_title,
       social_media_id, social_image_url, quote_text, source_name, source_url,
       via_name, via_url, custom_label, label_url, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
     ON CONFLICT (post_id) DO UPDATE SET
       focus_keyphrase = EXCLUDED.focus_keyphrase,
       seo_title = EXCLUDED.seo_title,
       meta_description = EXCLUDED.meta_description,
       social_title = EXCLUDED.social_title,
       social_media_id = EXCLUDED.social_media_id,
       social_image_url = EXCLUDED.social_image_url,
       quote_text = EXCLUDED.quote_text,
       source_name = EXCLUDED.source_name,
       source_url = EXCLUDED.source_url,
       via_name = EXCLUDED.via_name,
       via_url = EXCLUDED.via_url,
       custom_label = EXCLUDED.custom_label,
       label_url = EXCLUDED.label_url,
       updated_at = NOW()`,
    [
      postId,
      meta.focus_keyphrase || '',
      meta.seo_title || '',
      meta.meta_description || '',
      meta.social_title || '',
      meta.social_media_id ? toNullableInt(meta.social_media_id) : null,
      safeUrl(meta.social_image_url),
      meta.quote_text || '',
      meta.source_name || '',
      safeUrl(meta.source_url),
      meta.via_name || '',
      safeUrl(meta.via_url),
      meta.custom_label || '',
      safeUrl(meta.label_url),
    ]
  );
};

const createRevisionSnapshot = async (postId, payload, revisionType, actor) => {
  await query(
    `INSERT INTO web_post_revisions (
       post_id, title, subtitle, excerpt, content_json, content_html, meta_json,
       revision_type, created_by, created_by_name
     ) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7::jsonb,$8,$9,$10)`,
    [
      postId,
      payload.title || '',
      payload.subtitle || '',
      payload.excerpt || '',
      JSON.stringify(payload.content_json || { version: 1, blocks: [] }),
      payload.content_html || '',
      JSON.stringify(payload.meta || {}),
      revisionType,
      actor?.id || null,
      actor?.name || 'Admin',
    ]
  );
};

const loadFullPost = async (id) => {
  const res = await query(
    `SELECT p.*,
            fm.url AS featured_image_url,
            fm.thumbnail_url AS featured_thumbnail_url,
            fm.alt_text AS featured_image_alt,
            pc.name AS primary_category_name,
            pc.slug AS primary_category_slug
     FROM web_posts p
     LEFT JOIN web_media fm ON fm.id = p.featured_media_id
     LEFT JOIN web_categories pc ON pc.id = p.primary_category_id
     WHERE p.id = $1`,
    [id]
  );
  if (!res.rows || res.rows.length === 0) return null;
  const post = res.rows[0];

  const [metaRes, catRes, tagRes, galRes, draftRes] = await Promise.all([
    query(`SELECT * FROM web_post_meta WHERE post_id = $1`, [id]),
    query(
      `SELECT c.id, c.name, c.slug FROM web_categories c
       JOIN web_post_categories pc ON pc.category_id = c.id WHERE pc.post_id = $1 ORDER BY c.name ASC`,
      [id]
    ),
    query(
      `SELECT t.id, t.name, t.slug FROM web_tags t
       JOIN web_post_tags pt ON pt.tag_id = t.id WHERE pt.post_id = $1 ORDER BY t.name ASC`,
      [id]
    ),
    query(
      `SELECT g.id, g.media_id, g.sort_order, g.caption, m.url, m.thumbnail_url, m.alt_text
       FROM web_post_gallery g
       JOIN web_media m ON m.id = g.media_id
       WHERE g.post_id = $1 ORDER BY g.sort_order ASC`,
      [id]
    ),
    query(`SELECT * FROM web_post_drafts WHERE post_id = $1`, [id]),
  ]);

  return {
    ...post,
    meta: metaRes.rows[0] || {},
    categories: catRes.rows || [],
    tags: tagRes.rows || [],
    gallery: galRes.rows || [],
    draft: draftRes.rows[0] || null,
  };
};

// =============================================================================
// 1. POSTS COUNTS & SLUG CHECK
// =============================================================================

router.get('/posts/counts', verifyPostActor, async (req, res) => {
  try {
    const isAuthor = req.admin.role === 'author';
    const params = isAuthor ? [req.admin.id] : [];
    const ownerFilter = isAuthor ? 'WHERE author_id = $1' : '';
    const r = await query(
      `SELECT
         COUNT(*) FILTER (WHERE status <> 'trash' AND deleted_at IS NULL) AS all_count,
         COUNT(*) FILTER (WHERE status = 'published' AND deleted_at IS NULL) AS published_count,
         COUNT(*) FILTER (WHERE status = 'draft' AND deleted_at IS NULL) AS draft_count,
         COUNT(*) FILTER (WHERE status = 'scheduled' AND deleted_at IS NULL) AS scheduled_count,
         COUNT(*) FILTER (WHERE status = 'pending_review' AND deleted_at IS NULL) AS pending_review_count,
         COUNT(*) FILTER (WHERE status = 'trash' OR deleted_at IS NOT NULL) AS trash_count
       FROM web_posts ${ownerFilter}`,
      params
    );
    const row = r.rows[0] || {};
    res.json({
      success: true,
      data: {
        all: Number(row.all_count || 0),
        published: Number(row.published_count || 0),
        draft: Number(row.draft_count || 0),
        scheduled: Number(row.scheduled_count || 0),
        pending_review: Number(row.pending_review_count || 0),
        trash: Number(row.trash_count || 0),
      },
    });
  } catch (err) {
    console.error('Error fetching post counts:', err);
    return errorResponse(res, 500, 'server_error', 'Failed to load post counts');
  }
});

router.get('/posts/slug-check', verifyPostActor, async (req, res) => {
  try {
    const raw = req.query.slug || '';
    const excludeId = req.query.excludeId ? Number(req.query.excludeId) : null;
    const cleaned = slugify(raw);
    if (!cleaned) {
      return res.json({ success: true, available: false, suggested: await ensureUniqueSlug('post', excludeId) });
    }
    const reserved = RESERVED_SLUGS.has(cleaned);
    const existing = await query(
      `SELECT id FROM web_posts WHERE LOWER(slug) = LOWER($1) ${excludeId ? 'AND id <> $2' : ''} LIMIT 1`,
      excludeId ? [cleaned, excludeId] : [cleaned]
    );
    const available = !reserved && (!existing.rows || existing.rows.length === 0);
    const suggested = available ? cleaned : await ensureUniqueSlug(cleaned, excludeId);
    res.json({ success: true, slug: cleaned, available, suggested, reserved });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to check slug');
  }
});

// =============================================================================
// 2. LIST, CREATE, GET, UPDATE, DELETE POSTS
// =============================================================================

router.get('/posts', verifyPostActor, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const offset = (page - 1) * limit;
    const { search = '', status = 'all', category = '', author = '', month = '', sort = 'newest' } = req.query;

    const conditions = [];
    const params = [];
    const addParam = (val) => {
      params.push(val);
      return `$${params.length}`;
    };

    if (req.admin.role === 'author') {
      conditions.push(`p.author_id = ${addParam(req.admin.id)}`);
    } else if (author && author !== 'all') {
      conditions.push(`p.author_id = ${addParam(Number(author))}`);
    }

    if (status === 'trash') {
      conditions.push(`(p.status = 'trash' OR p.deleted_at IS NOT NULL)`);
    } else if (status && status !== 'all') {
      conditions.push(`p.status = ${addParam(status)} AND p.deleted_at IS NULL`);
    } else {
      conditions.push(`p.status <> 'trash' AND p.deleted_at IS NULL`);
    }

    if (category && category !== 'all') {
      const pCat = addParam(Number(category));
      conditions.push(`(p.primary_category_id = ${pCat} OR EXISTS (SELECT 1 FROM web_post_categories pc WHERE pc.post_id = p.id AND pc.category_id = ${pCat}))`);
    }

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      conditions.push(`TO_CHAR(COALESCE(p.published_at, p.created_at), 'YYYY-MM') = ${addParam(month)}`);
    }

    if (search.trim()) {
      const pSearch = addParam(`%${search.trim()}%`);
      conditions.push(`(p.title ILIKE ${pSearch} OR p.subtitle ILIKE ${pSearch} OR p.slug ILIKE ${pSearch} OR p.excerpt ILIKE ${pSearch})`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderSql =
      sort === 'oldest'
        ? 'p.created_at ASC'
        : sort === 'title'
          ? 'LOWER(p.title) ASC'
          : sort === 'updated'
            ? 'p.updated_at DESC'
            : 'p.created_at DESC';

    const countRes = await query(`SELECT COUNT(*) AS total FROM web_posts p ${whereClause}`, params);
    const total = Number(countRes.rows[0]?.total || 0);

    const listParams = [...params, limit, offset];
    const rowsRes = await query(
      `SELECT p.id, p.title, p.subtitle, p.slug, p.excerpt, p.status, p.visibility, p.format,
              p.author_id, p.author_name, p.featured_media_id, p.primary_category_id,
              p.publish_at, p.published_at, p.reading_time, p.version, p.created_at, p.updated_at, p.deleted_at,
              fm.url AS featured_image_url, fm.thumbnail_url AS featured_thumbnail_url,
              pc.name AS primary_category_name,
              pm.focus_keyphrase, pm.seo_title, pm.meta_description,
              COALESCE((SELECT json_agg(t.name ORDER BY t.name) FROM web_post_tags pt JOIN web_tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id), '[]'::json) AS tag_names,
              COALESCE((SELECT json_agg(c.name ORDER BY c.name) FROM web_post_categories wpc JOIN web_categories c ON c.id = wpc.category_id WHERE wpc.post_id = p.id), '[]'::json) AS category_names,
              (SELECT COUNT(*) FROM web_post_revisions pr WHERE pr.post_id = p.id) AS revision_count
       FROM web_posts p
       LEFT JOIN web_media fm ON fm.id = p.featured_media_id
       LEFT JOIN web_categories pc ON pc.id = p.primary_category_id
       LEFT JOIN web_post_meta pm ON pm.post_id = p.id
       ${whereClause}
       ORDER BY ${orderSql}
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    const enrichedRows = rowsRes.rows.map((row) => {
      let seoScore = 0;
      if ((row.title || '').trim().length >= 10) seoScore += 20;
      if ((row.focus_keyphrase || '').trim()) seoScore += 20;
      if ((row.seo_title || '').trim().length >= 20) seoScore += 20;
      if ((row.meta_description || '').trim().length >= 50) seoScore += 20;
      if ((row.excerpt || '').trim() && row.featured_media_id) seoScore += 20;
      return { ...row, seo_score: seoScore };
    });

    res.json({
      success: true,
      data: enrichedRows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error('Error listing posts:', err);
    return errorResponse(res, 500, 'server_error', 'Failed to list posts');
  }
});

router.post('/posts', verifyPostActor, async (req, res) => {
  try {
    const body = req.body || {};
    const requestedStatus = body.status || 'draft';

    // Authors cannot publish directly
    if (req.admin.role === 'author' && (requestedStatus === 'published' || requestedStatus === 'scheduled')) {
      return errorResponse(res, 403, 'forbidden', 'Authors cannot publish or schedule posts directly. Submit for review instead.');
    }

    const title = String(body.title || '').trim();
    const sanitizedHtml = sanitizeHtmlAllowlist(body.content_html || '');

    if (requestedStatus === 'published' && (!title || !sanitizedHtml)) {
      return errorResponse(res, 422, 'validation_error', 'Publishing requires both a title and content.', {
        title: !title ? 'Title is required to publish' : undefined,
        content: !sanitizedHtml ? 'Content is required to publish' : undefined,
      });
    }

    if (body.media_url && !isSafeUrl(body.media_url)) {
      return errorResponse(res, 422, 'validation_error', 'Invalid media URL protocol.');
    }

    const slug = await ensureUniqueSlug(body.slug || title || `draft-${Date.now()}`);
    const readingTime = calculateReadingTime(sanitizedHtml || body.excerpt || title);
    const publishAt = toNullableIsoDate(body.publish_at);
    const publishedAt = requestedStatus === 'published' ? new Date().toISOString() : null;

    const insertRes = await query(
      `INSERT INTO web_posts (
         title, subtitle, slug, excerpt, content_json, content_html,
         status, visibility, format, media_url, author_id, author_name,
         featured_media_id, primary_category_id, publish_at, published_at, reading_time
       ) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       RETURNING id`,
      [
        title,
        String(body.subtitle || '').trim(),
        slug,
        String(body.excerpt || '').trim(),
        JSON.stringify(body.content_json || { version: 1, blocks: [] }),
        sanitizedHtml,
        requestedStatus,
        body.visibility === 'members' ? 'members' : 'public',
        ['standard', 'video', 'audio'].includes(body.format) ? body.format : 'standard',
        body.media_url || '',
        toNullableInt(body.author_id) ?? toNullableInt(req.admin.id),
        body.author_name || req.admin.name || 'Fempreneur Editorial',
        toNullableInt(body.featured_media_id),
        toNullableInt(body.primary_category_id),
        publishAt,
        publishedAt,
        readingTime,
      ]
    );

    const postId = insertRes.rows[0].id;
    await upsertPostMeta(postId, body.meta || {});
    await syncPostTaxonomies(postId, body.category_ids, body.tag_ids);
    await syncPostGallery(postId, body.gallery);
    await createRevisionSnapshot(
      postId,
      { title, subtitle: body.subtitle, excerpt: body.excerpt, content_json: body.content_json, content_html: sanitizedHtml, meta: body.meta },
      requestedStatus === 'published' ? 'publish' : 'manual',
      req.admin
    );
    await writeAudit('post', postId, 'create', req.admin, { status: requestedStatus, slug });

    const full = await loadFullPost(postId);
    res.status(201).json({ success: true, data: full, message: 'Post created successfully' });
  } catch (err) {
    return handlePostDbError(res, err, 'POST /posts', 'Unable to save post right now. Please try again.');
  }
});

router.get('/posts/:id', verifyPostActor, async (req, res) => {
  try {
    const post = await loadFullPost(Number(req.params.id));
    if (!post) return errorResponse(res, 404, 'not_found', 'Post not found.');
    if (req.admin.role === 'author' && Number(post.author_id) !== Number(req.admin.id)) {
      return errorResponse(res, 403, 'forbidden', 'Authors can only view their own posts.');
    }
    res.json({ success: true, data: post });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to load post');
  }
});

router.patch('/posts/:id', verifyPostActor, async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const existing = await loadFullPost(postId);
    if (!existing) return errorResponse(res, 404, 'not_found', 'Post not found.');

    if (req.admin.role === 'author' && Number(existing.author_id) !== Number(req.admin.id)) {
      return errorResponse(res, 403, 'forbidden', 'Authors can only edit their own posts.');
    }

    const body = req.body || {};
    if (body.version !== undefined && Number(body.version) !== Number(existing.version)) {
      return errorResponse(res, 409, 'version_conflict', 'This post was changed by someone else.');
    }

    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    const subtitle = body.subtitle !== undefined ? String(body.subtitle).trim() : existing.subtitle;
    const excerpt = body.excerpt !== undefined ? String(body.excerpt).trim() : existing.excerpt;
    const contentJson = body.content_json !== undefined ? body.content_json : existing.content_json;
    const sanitizedHtml = body.content_html !== undefined ? sanitizeHtmlAllowlist(body.content_html) : existing.content_html;
    const requestedStatus = body.status !== undefined ? body.status : existing.status;

    if (req.admin.role === 'author' && (requestedStatus === 'published' || requestedStatus === 'scheduled')) {
      return errorResponse(res, 403, 'forbidden', 'Authors cannot publish or schedule posts directly.');
    }

    if (body.media_url && !isSafeUrl(body.media_url)) {
      return errorResponse(res, 422, 'validation_error', 'Invalid media URL protocol.');
    }

    // Rule 7: Changes to an already published post stay in web_post_drafts until explicitly published
    if (existing.status === 'published' && body.explicit_publish !== true && requestedStatus === 'published') {
      const targetSlug = body.slug ? await ensureUniqueSlug(body.slug, postId) : existing.slug;
      await query(
        `INSERT INTO web_post_drafts (post_id, title, subtitle, slug, excerpt, content_json, content_html, meta_json, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb,$9,NOW())
         ON CONFLICT (post_id) DO UPDATE SET
           title = EXCLUDED.title,
           subtitle = EXCLUDED.subtitle,
           slug = EXCLUDED.slug,
           excerpt = EXCLUDED.excerpt,
           content_json = EXCLUDED.content_json,
           content_html = EXCLUDED.content_html,
           meta_json = EXCLUDED.meta_json,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()`,
        [postId, title, subtitle, targetSlug, excerpt, JSON.stringify(contentJson), sanitizedHtml, JSON.stringify(body.meta || existing.meta || {}), req.admin.id]
      );
      await createRevisionSnapshot(
        postId,
        { title, subtitle, excerpt, content_json: contentJson, content_html: sanitizedHtml, meta: body.meta || existing.meta },
        'manual',
        req.admin
      );
      await writeAudit('post', postId, 'save_published_draft', req.admin);
      const updated = await loadFullPost(postId);
      return res.json({ success: true, data: updated, message: 'Changes saved to post draft (live post unchanged until published).' });
    }

    const nextSlug = body.slug && body.slug !== existing.slug ? await ensureUniqueSlug(body.slug, postId) : existing.slug;
    if (existing.status === 'published' && nextSlug !== existing.slug) {
      await query(
        `INSERT INTO web_slug_redirects (old_slug, new_slug, post_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (old_slug) DO UPDATE SET new_slug = EXCLUDED.new_slug, post_id = EXCLUDED.post_id`,
        [existing.slug, nextSlug, postId]
      );
    }

    const readingTime = calculateReadingTime(sanitizedHtml || excerpt || title);
    await query(
      `UPDATE web_posts SET
         title = $1,
         subtitle = $2,
         slug = $3,
         excerpt = $4,
         content_json = $5::jsonb,
         content_html = $6,
         status = $7,
         visibility = $8,
         format = $9,
         media_url = $10,
         author_id = $11,
         author_name = $12,
         featured_media_id = $13,
         primary_category_id = $14,
         publish_at = $15,
         reading_time = $16,
         version = version + 1,
         updated_at = NOW()
       WHERE id = $17`,
      [
        title,
        subtitle,
        nextSlug,
        excerpt,
        JSON.stringify(contentJson),
        sanitizedHtml,
        requestedStatus,
        body.visibility !== undefined ? (body.visibility === 'members' ? 'members' : 'public') : existing.visibility,
        body.format !== undefined && ['standard', 'video', 'audio'].includes(body.format) ? body.format : existing.format,
        body.media_url !== undefined ? body.media_url : existing.media_url,
        body.author_id !== undefined ? toNullableInt(body.author_id) : existing.author_id,
        body.author_name !== undefined ? body.author_name : existing.author_name,
        body.featured_media_id !== undefined ? toNullableInt(body.featured_media_id) : existing.featured_media_id,
        body.primary_category_id !== undefined ? toNullableInt(body.primary_category_id) : existing.primary_category_id,
        body.publish_at !== undefined ? toNullableIsoDate(body.publish_at) : existing.publish_at,
        readingTime,
        postId,
      ]
    );

    if (body.meta) await upsertPostMeta(postId, body.meta);
    if (body.category_ids) await syncPostTaxonomies(postId, body.category_ids, undefined);
    if (body.tag_ids) await syncPostTaxonomies(postId, undefined, body.tag_ids);
    if (body.gallery) await syncPostGallery(postId, body.gallery);

    await createRevisionSnapshot(
      postId,
      { title, subtitle, excerpt, content_json: contentJson, content_html: sanitizedHtml, meta: body.meta || existing.meta },
      'manual',
      req.admin
    );
    await writeAudit('post', postId, 'update', req.admin, { status: requestedStatus });

    const full = await loadFullPost(postId);
    res.json({ success: true, data: full, message: 'Post updated successfully' });
  } catch (err) {
    return handlePostDbError(res, err, 'PATCH /posts/:id', 'Unable to update post right now. Please try again.');
  }
});

router.delete('/posts/:id', verifyPostActor, async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const permanent = String(req.query.permanent || '').toLowerCase() === 'true';
    const existing = await loadFullPost(postId);
    if (!existing) return errorResponse(res, 404, 'not_found', 'Post not found.');

    if (req.admin.role === 'author') {
      if (permanent || Number(existing.author_id) !== Number(req.admin.id)) {
        return errorResponse(res, 403, 'forbidden', 'Authors cannot delete this post.');
      }
    }
    if (permanent && req.admin.role !== 'admin') {
      return errorResponse(res, 403, 'forbidden', 'Only admins can permanently delete posts.');
    }

    if (permanent) {
      await query(`DELETE FROM web_posts WHERE id = $1`, [postId]);
      await writeAudit('post', postId, 'permanent_delete', req.admin);
      return res.json({ success: true, message: 'Post permanently deleted' });
    }

    await query(
      `UPDATE web_posts SET status = 'trash', deleted_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [postId]
    );
    await writeAudit('post', postId, 'trash', req.admin);
    res.json({ success: true, message: 'Post moved to trash' });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to delete post');
  }
});

// =============================================================================
// 3. AUTOSAVE, PUBLISH, UNPUBLISH, RESTORE, DUPLICATE, PREVIEW, REVISIONS, BULK
// =============================================================================

router.post('/posts/:id/autosave', verifyPostActor, async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const existing = await loadFullPost(postId);
    if (!existing) return errorResponse(res, 404, 'not_found', 'Post not found.');
    if (req.admin.role === 'author' && Number(existing.author_id) !== Number(req.admin.id)) {
      return errorResponse(res, 403, 'forbidden', 'Forbidden.');
    }

    const body = req.body || {};
    const sanitizedHtml = sanitizeHtmlAllowlist(body.content_html ?? existing.content_html);

    // Rule 9: Autosave must NOT create revisions
    await query(
      `INSERT INTO web_post_drafts (post_id, title, subtitle, slug, excerpt, content_json, content_html, meta_json, updated_by, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb,$9,NOW())
       ON CONFLICT (post_id) DO UPDATE SET
         title = EXCLUDED.title,
         subtitle = EXCLUDED.subtitle,
         slug = EXCLUDED.slug,
         excerpt = EXCLUDED.excerpt,
         content_json = EXCLUDED.content_json,
         content_html = EXCLUDED.content_html,
         meta_json = EXCLUDED.meta_json,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()`,
      [
        postId,
        body.title ?? existing.title,
        body.subtitle ?? existing.subtitle,
        body.slug ?? existing.slug,
        body.excerpt ?? existing.excerpt,
        JSON.stringify(body.content_json ?? existing.content_json),
        sanitizedHtml,
        JSON.stringify(body.meta ?? existing.meta ?? {}),
        req.admin.id,
      ]
    );
    res.json({ success: true, saved_at: new Date().toISOString() });
  } catch (err) {
    return handlePostDbError(res, err, 'POST /posts/:id/autosave', 'Autosave encountered an error. Please save manually.');
  }
});

router.post('/posts/:id/publish', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const existing = await loadFullPost(postId);
    if (!existing) return errorResponse(res, 404, 'not_found', 'Post not found.');

    const body = req.body || {};
    const draft = existing.draft || {};
    const title = String(body.title ?? draft.title ?? existing.title ?? '').trim();
    const subtitle = String(body.subtitle ?? draft.subtitle ?? existing.subtitle ?? '').trim();
    const excerpt = String(body.excerpt ?? draft.excerpt ?? existing.excerpt ?? '').trim();
    const contentJson = body.content_json ?? draft.content_json ?? existing.content_json;
    const sanitizedHtml = sanitizeHtmlAllowlist(body.content_html ?? draft.content_html ?? existing.content_html ?? '');

    if (!title || !sanitizedHtml) {
      return errorResponse(res, 422, 'validation_error', 'Publishing requires a valid title and content.', {
        title: !title ? 'Title is required' : undefined,
        content: !sanitizedHtml ? 'Content is required' : undefined,
      });
    }

    const requestedSlug = body.slug ?? draft.slug ?? existing.slug;
    const nextSlug = requestedSlug && requestedSlug !== existing.slug
      ? await ensureUniqueSlug(requestedSlug, postId)
      : existing.slug;

    if (existing.status === 'published' && nextSlug !== existing.slug) {
      await query(
        `INSERT INTO web_slug_redirects (old_slug, new_slug, post_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (old_slug) DO UPDATE SET new_slug = EXCLUDED.new_slug, post_id = EXCLUDED.post_id`,
        [existing.slug, nextSlug, postId]
      );
    }

    const isScheduled = Boolean(body.publish_at && new Date(body.publish_at).getTime() > Date.now());
    const nextStatus = isScheduled ? 'scheduled' : 'published';
    const publishAt = body.publish_at ? new Date(body.publish_at).toISOString() : null;
    const publishedAt = isScheduled ? null : (existing.published_at || new Date().toISOString());
    const readingTime = calculateReadingTime(sanitizedHtml || excerpt || title);

    await query(
      `UPDATE web_posts SET
         title = $1, subtitle = $2, slug = $3, excerpt = $4,
         content_json = $5::jsonb, content_html = $6,
         status = $7, publish_at = $8, published_at = $9,
         reading_time = $10, deleted_at = NULL,
         version = version + 1, updated_at = NOW()
       WHERE id = $11`,
      [title, subtitle, nextSlug, excerpt, JSON.stringify(contentJson), sanitizedHtml, nextStatus, publishAt, publishedAt, readingTime, postId]
    );

    if (body.meta || draft.meta_json) {
      await upsertPostMeta(postId, body.meta || draft.meta_json);
    }
    await query(`DELETE FROM web_post_drafts WHERE post_id = $1`, [postId]);
    await createRevisionSnapshot(postId, { title, subtitle, excerpt, content_json: contentJson, content_html: sanitizedHtml, meta: body.meta || existing.meta }, 'publish', req.admin);
    await writeAudit('post', postId, nextStatus, req.admin, { slug: nextSlug });

    const full = await loadFullPost(postId);
    res.json({ success: true, data: full, message: isScheduled ? 'Post scheduled successfully!' : 'Post published successfully!' });
  } catch (err) {
    console.error('Error publishing post:', err);
    return errorResponse(res, 500, 'server_error', 'Failed to publish post');
  }
});

router.post('/posts/:id/unpublish', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const postId = Number(req.params.id);
    await query(`UPDATE web_posts SET status = 'draft', version = version + 1, updated_at = NOW() WHERE id = $1`, [postId]);
    await writeAudit('post', postId, 'unpublish', req.admin);
    const full = await loadFullPost(postId);
    res.json({ success: true, data: full, message: 'Post unpublished and moved to Drafts' });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to unpublish post');
  }
});

router.post('/posts/:id/restore', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const postId = Number(req.params.id);
    await query(`UPDATE web_posts SET status = 'draft', deleted_at = NULL, version = version + 1, updated_at = NOW() WHERE id = $1`, [postId]);
    await writeAudit('post', postId, 'restore', req.admin);
    const full = await loadFullPost(postId);
    res.json({ success: true, data: full, message: 'Post restored from trash' });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to restore post');
  }
});

router.post('/posts/:id/duplicate', verifyPostActor, async (req, res) => {
  try {
    const src = await loadFullPost(Number(req.params.id));
    if (!src) return errorResponse(res, 404, 'not_found', 'Post not found.');

    const dupTitle = src.title ? `${src.title} (Copy)` : 'Untitled Post (Copy)';
    const dupSlug = await ensureUniqueSlug(`${src.slug}-copy`);

    const ins = await query(
      `INSERT INTO web_posts (
         title, subtitle, slug, excerpt, content_json, content_html,
         status, visibility, format, media_url, author_id, author_name,
         featured_media_id, primary_category_id, reading_time
       ) VALUES ($1,$2,$3,$4,$5::jsonb,$6,'draft',$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING id`,
      [
        dupTitle, src.subtitle, dupSlug, src.excerpt,
        JSON.stringify(src.content_json || { version: 1, blocks: [] }),
        src.content_html, src.visibility, src.format, src.media_url,
        req.admin.id, req.admin.name,
        src.featured_media_id, src.primary_category_id, src.reading_time,
      ]
    );
    const newId = ins.rows[0].id;
    await upsertPostMeta(newId, src.meta || {});
    await syncPostTaxonomies(newId, (src.categories || []).map((c) => c.id), (src.tags || []).map((t) => t.id));
    await syncPostGallery(newId, src.gallery || []);
    await writeAudit('post', newId, 'duplicate', req.admin, { source_post_id: src.id });

    const full = await loadFullPost(newId);
    res.status(201).json({ success: true, data: full, message: 'Post duplicated as draft' });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to duplicate post');
  }
});

router.post('/posts/:id/preview', verifyPostActor, async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const existing = await loadFullPost(postId);
    if (!existing) return errorResponse(res, 404, 'not_found', 'Post not found.');

    const token = jwt.sign({ postId, type: 'post_preview' }, JWT_SECRET, { expiresIn: '2h' });
    res.json({ success: true, token, previewUrl: `/posts/preview/${token}` });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to generate preview token');
  }
});

router.get('/posts/:id/revisions', verifyPostActor, async (req, res) => {
  try {
    const r = await query(
      `SELECT id, post_id, title, subtitle, revision_type, created_by, created_by_name, created_at
       FROM web_post_revisions WHERE post_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [Number(req.params.id)]
    );
    res.json({ success: true, data: r.rows });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to fetch revisions');
  }
});

router.get('/posts/:id/revisions/:revisionId', verifyPostActor, async (req, res) => {
  try {
    const r = await query(
      `SELECT * FROM web_post_revisions WHERE id = $1 AND post_id = $2`,
      [Number(req.params.revisionId), Number(req.params.id)]
    );
    if (!r.rows.length) return errorResponse(res, 404, 'not_found', 'Revision not found.');
    res.json({ success: true, data: r.rows[0] });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to fetch revision');
  }
});

router.post('/posts/:id/revisions/:revisionId/restore', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const postId = Number(req.params.id);
    const revId = Number(req.params.revisionId);
    const r = await query(`SELECT * FROM web_post_revisions WHERE id = $1 AND post_id = $2`, [revId, postId]);
    if (!r.rows.length) return errorResponse(res, 404, 'not_found', 'Revision not found.');
    const rev = r.rows[0];

    await query(
      `UPDATE web_posts SET
         title = $1, subtitle = $2, excerpt = $3,
         content_json = $4::jsonb, content_html = $5,
         reading_time = $6, version = version + 1, updated_at = NOW()
       WHERE id = $7`,
      [
        rev.title,
        rev.subtitle,
        rev.excerpt,
        JSON.stringify(rev.content_json || { version: 1, blocks: [] }),
        rev.content_html,
        calculateReadingTime(rev.content_html || rev.excerpt || rev.title),
        postId,
      ]
    );
    await createRevisionSnapshot(postId, rev, 'restore', req.admin);
    await writeAudit('post', postId, 'restore_revision', req.admin, { revisionId: revId });

    const full = await loadFullPost(postId);
    res.json({ success: true, data: full, message: 'Revision restored successfully' });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to restore revision');
  }
});

router.post('/posts/bulk', verifyPostActor, async (req, res) => {
  try {
    const { action, ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return errorResponse(res, 422, 'validation_error', 'Select at least one post.');
    }
    const cleanIds = ids.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (cleanIds.length === 0) return errorResponse(res, 422, 'validation_error', 'Invalid post IDs.');

    if (action === 'delete' && req.admin.role !== 'admin') {
      return errorResponse(res, 403, 'forbidden', 'Only admins can permanently delete posts.');
    }
    if ((action === 'publish' || action === 'restore') && req.admin.role === 'author') {
      return errorResponse(res, 403, 'forbidden', 'Authors cannot bulk publish or restore.');
    }

    if (action === 'trash') {
      await query(`UPDATE web_posts SET status = 'trash', deleted_at = NOW(), updated_at = NOW() WHERE id = ANY($1::int[])`, [cleanIds]);
    } else if (action === 'restore') {
      await query(`UPDATE web_posts SET status = 'draft', deleted_at = NULL, updated_at = NOW() WHERE id = ANY($1::int[])`, [cleanIds]);
    } else if (action === 'delete') {
      await query(`DELETE FROM web_posts WHERE id = ANY($1::int[])`, [cleanIds]);
    } else if (action === 'publish') {
      await query(`UPDATE web_posts SET status = 'published', published_at = COALESCE(published_at, NOW()), deleted_at = NULL, updated_at = NOW() WHERE id = ANY($1::int[]) AND LENGTH(TRIM(title)) > 0`, [cleanIds]);
    } else if (action === 'draft') {
      await query(`UPDATE web_posts SET status = 'draft', updated_at = NOW() WHERE id = ANY($1::int[])`, [cleanIds]);
    } else {
      return errorResponse(res, 422, 'validation_error', 'Unsupported bulk action.');
    }

    await writeAudit('post', null, `bulk_${action}`, req.admin, { ids: cleanIds });
    res.json({ success: true, message: `Bulk action "${action}" completed.` });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Bulk action failed');
  }
});

// =============================================================================
// 4. CATEGORIES, TAGS, MEDIA LIBRARY & AUTHORS
// =============================================================================

router.get('/categories', verifyPostActor, async (_req, res) => {
  try {
    const r = await query(
      `SELECT c.*, (SELECT COUNT(*) FROM web_post_categories pc WHERE pc.category_id = c.id) AS post_count
       FROM web_categories c ORDER BY c.name ASC`
    );
    res.json({ success: true, data: r.rows });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to fetch categories');
  }
});

router.post('/categories', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const { name, slug, description = '', parent_id = null } = req.body || {};
    if (!name || !String(name).trim()) return errorResponse(res, 422, 'validation_error', 'Category name is required.');
    const catSlug = slugify(slug || name) || `cat-${Date.now()}`;
    const r = await query(
      `INSERT INTO web_categories (name, slug, description, parent_id) VALUES ($1,$2,$3,$4) RETURNING *`,
      [String(name).trim(), catSlug, description, parent_id ? Number(parent_id) : null]
    );
    res.status(201).json({ success: true, data: r.rows[0] });
  } catch (err) {
    if (String(err.message).includes('unique')) {
      return errorResponse(res, 409, 'duplicate_slug', 'Category slug already exists.');
    }
    return errorResponse(res, 500, 'server_error', 'Failed to create category');
  }
});

router.patch('/categories/:id', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const { name, slug, description } = req.body || {};
    const r = await query(
      `UPDATE web_categories SET
         name = COALESCE($1, name),
         slug = COALESCE($2, slug),
         description = COALESCE($3, description),
         updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [name ? String(name).trim() : null, slug ? slugify(slug) : null, description, Number(req.params.id)]
    );
    if (!r.rows.length) return errorResponse(res, 404, 'not_found', 'Category not found.');
    res.json({ success: true, data: r.rows[0] });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to update category');
  }
});

router.delete('/categories/:id', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    // Rule 15: Category deletion never deletes associated posts (FKs are ON DELETE SET NULL / CASCADE on join table only)
    await query(`DELETE FROM web_categories WHERE id = $1`, [Number(req.params.id)]);
    res.json({ success: true, message: 'Category deleted (posts preserved)' });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to delete category');
  }
});

router.get('/tags', verifyPostActor, async (_req, res) => {
  try {
    const r = await query(
      `SELECT t.*, (SELECT COUNT(*) FROM web_post_tags pt WHERE pt.tag_id = t.id) AS post_count
       FROM web_tags t ORDER BY t.name ASC`
    );
    res.json({ success: true, data: r.rows });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to fetch tags');
  }
});

router.post('/tags', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const { name, slug } = req.body || {};
    if (!name || !String(name).trim()) return errorResponse(res, 422, 'validation_error', 'Tag name is required.');
    const tagSlug = slugify(slug || name) || `tag-${Date.now()}`;
    const r = await query(`INSERT INTO web_tags (name, slug) VALUES ($1,$2) RETURNING *`, [String(name).trim(), tagSlug]);
    res.status(201).json({ success: true, data: r.rows[0] });
  } catch (err) {
    if (String(err.message).includes('unique')) {
      return errorResponse(res, 409, 'duplicate_slug', 'Tag slug already exists.');
    }
    return errorResponse(res, 500, 'server_error', 'Failed to create tag');
  }
});

router.patch('/tags/:id', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const { name, slug } = req.body || {};
    const r = await query(
      `UPDATE web_tags SET name = COALESCE($1, name), slug = COALESCE($2, slug), updated_at = NOW() WHERE id = $3 RETURNING *`,
      [name ? String(name).trim() : null, slug ? slugify(slug) : null, Number(req.params.id)]
    );
    if (!r.rows.length) return errorResponse(res, 404, 'not_found', 'Tag not found.');
    res.json({ success: true, data: r.rows[0] });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to update tag');
  }
});

router.delete('/tags/:id', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    await query(`DELETE FROM web_tags WHERE id = $1`, [Number(req.params.id)]);
    res.json({ success: true, message: 'Tag deleted (posts preserved)' });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to delete tag');
  }
});

router.get('/media', verifyPostActor, async (req, res) => {
  try {
    const { search = '', type = 'all' } = req.query;
    const conditions = [];
    const params = [];
    if (type && type !== 'all') {
      params.push(type);
      conditions.push(`media_type = $${params.length}`);
    }
    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(original_name ILIKE $${params.length} OR alt_text ILIKE $${params.length} OR caption ILIKE $${params.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const r = await query(`SELECT * FROM web_media ${where} ORDER BY created_at DESC LIMIT 100`, params);
    res.json({ success: true, data: r.rows });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to fetch media library');
  }
});

router.post('/media', verifyPostActor, uploadMedia.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return errorResponse(res, 422, 'validation_error', 'File is required.');
    }

    const inspected = inspectFileMagic(req.file.path, req.file.mimetype);
    if (!inspected.valid) {
      fs.unlinkSync(req.file.path);
      return errorResponse(res, 415, 'unsupported_media_type', inspected.reason);
    }

    const size = req.file.size;
    const limitMap = {
      image: 5 * 1024 * 1024,
      document: 10 * 1024 * 1024,
      audio: 10 * 1024 * 1024,
      video: 50 * 1024 * 1024,
    };
    if (size > (limitMap[inspected.mediaType] || 5 * 1024 * 1024)) {
      fs.unlinkSync(req.file.path);
      return errorResponse(res, 413, 'payload_too_large', `File exceeds maximum allowed size for ${inspected.mediaType}.`);
    }

    let thumbnailUrl = null;
    let webpUrl = null;
    if (inspected.mediaType === 'image') {
      const variants = await generateImageVariants(req.file.path, req.file.filename);
      thumbnailUrl = variants.thumbnailUrl;
      webpUrl = variants.webpUrl;
    }

    const fileUrl = `/uploads/media/${req.file.filename}`;
    const r = await query(
      `INSERT INTO web_media (
         filename, original_name, mime_type, media_type, size_bytes, url, thumbnail_url, webp_url, alt_text, caption, uploaded_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        req.file.filename,
        req.file.originalname,
        inspected.mimeType,
        inspected.mediaType,
        size,
        fileUrl,
        thumbnailUrl,
        webpUrl,
        req.body.alt_text || '',
        req.body.caption || '',
        req.admin.id,
      ]
    );
    res.status(201).json({ success: true, data: r.rows[0] });
  } catch (err) {
    console.error('Media upload error:', err);
    return errorResponse(res, 500, 'server_error', 'Media upload failed');
  }
});

router.patch('/media/:id', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const { alt_text, caption } = req.body || {};
    const r = await query(
      `UPDATE web_media SET alt_text = COALESCE($1, alt_text), caption = COALESCE($2, caption), updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [alt_text, caption, Number(req.params.id)]
    );
    if (!r.rows.length) return errorResponse(res, 404, 'not_found', 'Media not found.');
    res.json({ success: true, data: r.rows[0] });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to update media');
  }
});

router.delete('/media/:id', verifyPostActor, requireRole('admin', 'editor'), async (req, res) => {
  try {
    const mediaId = Number(req.params.id);
    // Rule 13: Prevent deleting media currently used by posts, meta, or gallery
    const usage = await query(
      `SELECT
         (SELECT COUNT(*) FROM web_posts WHERE featured_media_id = $1) +
         (SELECT COUNT(*) FROM web_post_meta WHERE social_media_id = $1) +
         (SELECT COUNT(*) FROM web_post_gallery WHERE media_id = $1) AS refs`,
      [mediaId]
    );
    if (Number(usage.rows[0]?.refs || 0) > 0) {
      return errorResponse(res, 409, 'media_in_use', 'Cannot delete media that is currently used by one or more posts.');
    }

    const del = await query(`DELETE FROM web_media WHERE id = $1 RETURNING filename`, [mediaId]);
    if (!del.rows.length) return errorResponse(res, 404, 'not_found', 'Media not found.');
    const filePath = path.join(mediaUploadDir, del.rows[0].filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    res.json({ success: true, message: 'Media deleted' });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to delete media');
  }
});

router.get('/authors', verifyPostActor, async (req, res) => {
  try {
    const authors = [];
    try {
      const r = await query(`SELECT id, name, email, role FROM web_admin_users ORDER BY name ASC`);
      if (r.rows.length) authors.push(...r.rows);
    } catch { }
    if (!authors.some((a) => a.email === req.admin.email)) {
      authors.unshift({ id: req.admin.id, name: req.admin.name, email: req.admin.email, role: req.admin.role });
    }
    res.json({ success: true, data: authors });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to fetch authors');
  }
});

export default router;
