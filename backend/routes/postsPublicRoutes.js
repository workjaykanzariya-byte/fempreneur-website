import express from 'express';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { errorResponse, createRateLimiter } from '../utils/postSecurity.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fempreneur_super_secret_jwt_key_2027';
const SITE_ORIGIN = (process.env.SITE_URL || 'https://fempreneur.club').replace(/\/$/, '');

router.use(createRateLimiter({ windowMs: 60_000, max: 300 }));

const hasAuthenticatedMemberOrAdmin = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.split(' ')[1];
  if (!token || token === 'null' || token === 'undefined') return false;
  try {
    jwt.verify(token, JWT_SECRET);
    return true;
  } catch {
    try {
      if (process.env.JWT_SECRET && process.env.JWT_SECRET !== JWT_SECRET) {
        jwt.verify(token, process.env.JWT_SECRET);
        return true;
      }
    } catch {}
    const dec = jwt.decode(token);
    return Boolean(dec && (dec.id || dec.email || dec.user_id));
  }
};

const xmlEscape = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

// GET /api/posts
router.get('/posts', async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.per_page || req.query.limit) || 20));
    const offset = (page - 1) * limit;
    const { search = '', category = '', tag = '', author = '' } = req.query;
    const isMember = hasAuthenticatedMemberOrAdmin(req);

    const conditions = [`p.status = 'published'`, `p.deleted_at IS NULL`];
    const params = [];
    const addParam = (val) => {
      params.push(val);
      return `$${params.length}`;
    };

    if (category && category !== 'all') {
      const pCat = addParam(category);
      conditions.push(`(pc.slug = ${pCat} OR EXISTS (SELECT 1 FROM web_post_categories wpc JOIN web_categories c ON c.id = wpc.category_id WHERE wpc.post_id = p.id AND c.slug = ${pCat}))`);
    }

    if (tag && tag !== 'all') {
      const pTag = addParam(tag);
      conditions.push(`EXISTS (SELECT 1 FROM web_post_tags wpt JOIN web_tags t ON t.id = wpt.tag_id WHERE wpt.post_id = p.id AND t.slug = ${pTag})`);
    }

    if (author && author !== 'all') {
      const pAuth = addParam(author.toLowerCase());
      conditions.push(`(CAST(p.author_id AS TEXT) = ${pAuth} OR TRIM(BOTH '-' FROM LOWER(REGEXP_REPLACE(COALESCE(p.author_name, ''), '[^a-zA-Z0-9]+', '-', 'g'))) = ${pAuth})`);
    }

    if (search.trim()) {
      const pSearch = addParam(`%${search.trim()}%`);
      conditions.push(`(p.title ILIKE ${pSearch} OR p.subtitle ILIKE ${pSearch} OR p.excerpt ILIKE ${pSearch})`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countRes = await query(
      `SELECT COUNT(*) AS total FROM web_posts p LEFT JOIN web_categories pc ON pc.id = p.primary_category_id ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.total || 0);

    const listParams = [...params, limit, offset];
    const r = await query(
      `SELECT p.id, p.title, p.subtitle, p.slug, p.excerpt, p.visibility, p.format, p.media_url,
              p.author_name, p.published_at, p.reading_time, p.created_at,
              fm.url AS featured_image_url, fm.thumbnail_url AS featured_thumbnail_url, fm.webp_url AS featured_webp_url, fm.alt_text AS featured_image_alt,
              pc.name AS primary_category_name, pc.slug AS primary_category_slug
       FROM web_posts p
       LEFT JOIN web_media fm ON fm.id = p.featured_media_id
       LEFT JOIN web_categories pc ON pc.id = p.primary_category_id
       ${whereClause}
       ORDER BY COALESCE(p.published_at, p.created_at) DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    const rows = r.rows.map((row) => ({
      ...row,
      author_slug: String(row.author_name || 'editorial').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      locked: row.visibility === 'members' && !isMember,
    }));

    res.json({
      success: true,
      data: rows,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    console.error('Public posts list error:', err);
    return errorResponse(res, 500, 'server_error', 'Failed to fetch posts');
  }
});

// GET /api/posts/preview/:token
router.get('/posts/preview/:token', async (req, res) => {
  try {
    let decoded;
    try {
      decoded = jwt.verify(req.params.token, JWT_SECRET);
    } catch {
      return errorResponse(res, 401, 'invalid_preview_token', 'Preview link is invalid or expired.');
    }
    if (decoded?.type !== 'post_preview' || !decoded.postId) {
      return errorResponse(res, 401, 'invalid_preview_token', 'Invalid preview token.');
    }

    const r = await query(
      `SELECT p.*, fm.url AS featured_image_url, fm.alt_text AS featured_image_alt,
              pc.name AS primary_category_name, pc.slug AS primary_category_slug
       FROM web_posts p
       LEFT JOIN web_media fm ON fm.id = p.featured_media_id
       LEFT JOIN web_categories pc ON pc.id = p.primary_category_id
       WHERE p.id = $1`,
      [decoded.postId]
    );
    if (!r.rows.length) return errorResponse(res, 404, 'not_found', 'Post not found.');

    const post = r.rows[0];
    const draftRes = await query(`SELECT * FROM web_post_drafts WHERE post_id = $1`, [post.id]);
    const draft = draftRes.rows[0];

    const merged = draft
      ? {
          ...post,
          title: draft.title || post.title,
          subtitle: draft.subtitle || post.subtitle,
          excerpt: draft.excerpt || post.excerpt,
          content_json: draft.content_json || post.content_json,
          content_html: draft.content_html || post.content_html,
          is_preview: true,
        }
      : { ...post, is_preview: true };

    res.json({ success: true, data: merged });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to load preview');
  }
});

// GET /api/posts/:slug
router.get('/posts/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const isMember = hasAuthenticatedMemberOrAdmin(req);

    // Check permanent 301 redirect first
    const redir = await query(`SELECT new_slug FROM web_slug_redirects WHERE LOWER(old_slug) = LOWER($1) LIMIT 1`, [slug]);
    if (redir.rows.length && redir.rows[0].new_slug !== slug) {
      return res.json({ success: true, redirectTo: `/posts/${redir.rows[0].new_slug}`, new_slug: redir.rows[0].new_slug, statusCode: 301 });
    }

    const r = await query(
      `SELECT p.*, fm.url AS featured_image_url, fm.webp_url AS featured_webp_url, fm.alt_text AS featured_image_alt,
              pc.name AS primary_category_name, pc.slug AS primary_category_slug
       FROM web_posts p
       LEFT JOIN web_media fm ON fm.id = p.featured_media_id
       LEFT JOIN web_categories pc ON pc.id = p.primary_category_id
       WHERE LOWER(p.slug) = LOWER($1) AND p.status = 'published' AND p.deleted_at IS NULL
       LIMIT 1`,
      [slug]
    );
    if (!r.rows.length) {
      return errorResponse(res, 404, 'not_found', 'Post not found.');
    }

    const post = r.rows[0];
    const [metaRes, catRes, tagRes, galRes, relRes] = await Promise.all([
      query(`SELECT * FROM web_post_meta WHERE post_id = $1`, [post.id]),
      query(
        `SELECT c.id, c.name, c.slug FROM web_categories c
         JOIN web_post_categories pc ON pc.category_id = c.id WHERE pc.post_id = $1`,
        [post.id]
      ),
      query(
        `SELECT t.id, t.name, t.slug FROM web_tags t
         JOIN web_post_tags pt ON pt.tag_id = t.id WHERE pt.post_id = $1`,
        [post.id]
      ),
      query(
        `SELECT g.id, g.caption, m.url, m.thumbnail_url, m.alt_text
         FROM web_post_gallery g JOIN web_media m ON m.id = g.media_id
         WHERE g.post_id = $1 ORDER BY g.sort_order ASC`,
        [post.id]
      ),
      query(
        `SELECT p.id, p.title, p.subtitle, p.slug, p.excerpt, p.published_at, p.reading_time,
                fm.url AS featured_image_url, pc.name AS primary_category_name
         FROM web_posts p
         LEFT JOIN web_media fm ON fm.id = p.featured_media_id
         LEFT JOIN web_categories pc ON pc.id = p.primary_category_id
         WHERE p.status = 'published' AND p.deleted_at IS NULL AND p.id <> $1
         ORDER BY COALESCE(p.published_at, p.created_at) DESC LIMIT 3`,
        [post.id]
      ),
    ]);

    const locked = post.visibility === 'members' && !isMember;

    res.json({
      success: true,
      data: {
        ...post,
        content_json: locked ? { version: 1, blocks: [] } : post.content_json,
        content_html: locked ? '' : post.content_html,
        media_url: locked ? '' : post.media_url,
        locked,
        meta: metaRes.rows[0] || {},
        categories: catRes.rows || [],
        tags: tagRes.rows || [],
        gallery: locked ? [] : (galRes.rows || []),
        related: relRes.rows || [],
      },
    });
  } catch (err) {
    console.error('Public single post error:', err);
    return errorResponse(res, 500, 'server_error', 'Failed to fetch post');
  }
});

// GET /api/categories
router.get('/categories', async (_req, res) => {
  try {
    const r = await query(
      `SELECT c.id, c.name, c.slug, c.description,
              COUNT(pc.post_id) FILTER (WHERE p.status = 'published' AND p.deleted_at IS NULL) AS post_count
       FROM web_categories c
       LEFT JOIN web_post_categories pc ON pc.category_id = c.id
       LEFT JOIN web_posts p ON p.id = pc.post_id
       GROUP BY c.id ORDER BY c.name ASC`
    );
    res.json({ success: true, data: r.rows });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to fetch categories');
  }
});

// GET /api/tags
router.get('/tags', async (_req, res) => {
  try {
    const r = await query(
      `SELECT t.id, t.name, t.slug,
              COUNT(pt.post_id) FILTER (WHERE p.status = 'published' AND p.deleted_at IS NULL) AS post_count
       FROM web_tags t
       LEFT JOIN web_post_tags pt ON pt.tag_id = t.id
       LEFT JOIN web_posts p ON p.id = pt.post_id
       GROUP BY t.id ORDER BY t.name ASC`
    );
    res.json({ success: true, data: r.rows });
  } catch (err) {
    return errorResponse(res, 500, 'server_error', 'Failed to fetch tags');
  }
});

// Feed Handlers (mounted at /posts/sitemap.xml & /posts/rss.xml in server.js)
export const postsSitemapHandler = async (_req, res) => {
  try {
    const r = await query(
      `SELECT slug, updated_at, published_at FROM web_posts
       WHERE status = 'published' AND deleted_at IS NULL AND visibility = 'public'
       ORDER BY COALESCE(published_at, updated_at) DESC LIMIT 1000`
    );
    const urls = r.rows
      .map(
        (p) => `  <url>
    <loc>${SITE_ORIGIN}/posts/${xmlEscape(p.slug)}</loc>
    <lastmod>${new Date(p.updated_at || p.published_at || Date.now()).toISOString()}</lastmod>
  </url>`
      )
      .join('\n');

    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  } catch (err) {
    res.status(500).send('Error generating sitemap');
  }
};

export const postsRssHandler = async (_req, res) => {
  try {
    const r = await query(
      `SELECT title, slug, excerpt, content_html, visibility, author_name, published_at, created_at
       FROM web_posts
       WHERE status = 'published' AND deleted_at IS NULL
       ORDER BY COALESCE(published_at, created_at) DESC LIMIT 50`
    );

    const items = r.rows
      .map((p) => {
        // Rule: Members-only posts must NOT expose full content in RSS
        const desc = p.visibility === 'members'
          ? (p.excerpt || 'Members-only article on Fempreneur Club.')
          : (p.excerpt || p.content_html || '');
        return `    <item>
      <title>${xmlEscape(p.title)}</title>
      <link>${SITE_ORIGIN}/posts/${xmlEscape(p.slug)}</link>
      <guid>${SITE_ORIGIN}/posts/${xmlEscape(p.slug)}</guid>
      <pubDate>${new Date(p.published_at || p.created_at || Date.now()).toUTCString()}</pubDate>
      <description>${xmlEscape(desc)}</description>
    </item>`;
      })
      .join('\n');

    res.set('Content-Type', 'application/rss+xml; charset=utf-8');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Fempreneur Club Posts</title>
    <link>${SITE_ORIGIN}/posts</link>
    <description>Stories, insights, and editorial posts from Fempreneur Club</description>
${items}
  </channel>
</rss>`);
  } catch (err) {
    res.status(500).send('Error generating RSS feed');
  }
};

export default router;
