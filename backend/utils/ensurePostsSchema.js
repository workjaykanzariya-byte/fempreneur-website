import { query } from '../config/db.js';

/**
 * Idempotent schema migration for Fempreneur Club Web Posts module.
 * Uses web_* prefixed tables only so mobile-app tables (e.g. posts) are never touched.
 */
export async function ensurePostsSchema() {
  await query(`
    CREATE TABLE IF NOT EXISTS web_media (
      id SERIAL PRIMARY KEY,
      original_name VARCHAR(255) NOT NULL DEFAULT '',
      file_name VARCHAR(255) NOT NULL DEFAULT '',
      mime_type VARCHAR(120) NOT NULL DEFAULT '',
      media_type VARCHAR(40) NOT NULL DEFAULT 'image',
      file_size BIGINT NOT NULL DEFAULT 0,
      url VARCHAR(600) NOT NULL DEFAULT '',
      thumbnail_url VARCHAR(600) NOT NULL DEFAULT '',
      webp_url VARCHAR(600) NOT NULL DEFAULT '',
      alt_text VARCHAR(300) NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      uploaded_by INTEGER NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS web_categories (
      id SERIAL PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      slug VARCHAR(180) NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      parent_id INTEGER NULL REFERENCES web_categories(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS web_tags (
      id SERIAL PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      slug VARCHAR(180) NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS web_posts (
      id SERIAL PRIMARY KEY,
      title VARCHAR(500) NOT NULL DEFAULT '',
      subtitle VARCHAR(500) NOT NULL DEFAULT '',
      slug VARCHAR(220) NOT NULL UNIQUE,
      excerpt TEXT NOT NULL DEFAULT '',
      content_json JSONB NOT NULL DEFAULT '{"version":1,"blocks":[]}'::jsonb,
      content_html TEXT NOT NULL DEFAULT '',
      status VARCHAR(40) NOT NULL DEFAULT 'draft',
      visibility VARCHAR(40) NOT NULL DEFAULT 'public',
      format VARCHAR(40) NOT NULL DEFAULT 'standard',
      media_url VARCHAR(600) NOT NULL DEFAULT '',
      author_id INTEGER NULL,
      author_name VARCHAR(200) NOT NULL DEFAULT 'Fempreneur Editorial',
      featured_media_id INTEGER NULL REFERENCES web_media(id) ON DELETE SET NULL,
      primary_category_id INTEGER NULL REFERENCES web_categories(id) ON DELETE SET NULL,
      publish_at TIMESTAMPTZ NULL,
      published_at TIMESTAMPTZ NULL,
      reading_time INTEGER NOT NULL DEFAULT 1,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at TIMESTAMPTZ NULL
    );

    CREATE TABLE IF NOT EXISTS web_post_meta (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL UNIQUE REFERENCES web_posts(id) ON DELETE CASCADE,
      focus_keyphrase VARCHAR(200) NOT NULL DEFAULT '',
      seo_title VARCHAR(255) NOT NULL DEFAULT '',
      meta_description TEXT NOT NULL DEFAULT '',
      social_title VARCHAR(255) NOT NULL DEFAULT '',
      social_media_id INTEGER NULL REFERENCES web_media(id) ON DELETE SET NULL,
      social_image_url VARCHAR(600) NOT NULL DEFAULT '',
      quote_text TEXT NOT NULL DEFAULT '',
      source_name VARCHAR(200) NOT NULL DEFAULT '',
      source_url VARCHAR(600) NOT NULL DEFAULT '',
      via_name VARCHAR(200) NOT NULL DEFAULT '',
      via_url VARCHAR(600) NOT NULL DEFAULT '',
      custom_label VARCHAR(160) NOT NULL DEFAULT '',
      label_url VARCHAR(600) NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS web_post_categories (
      post_id INTEGER NOT NULL REFERENCES web_posts(id) ON DELETE CASCADE,
      category_id INTEGER NOT NULL REFERENCES web_categories(id) ON DELETE CASCADE,
      PRIMARY KEY (post_id, category_id)
    );

    CREATE TABLE IF NOT EXISTS web_post_tags (
      post_id INTEGER NOT NULL REFERENCES web_posts(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES web_tags(id) ON DELETE CASCADE,
      PRIMARY KEY (post_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS web_post_gallery (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL REFERENCES web_posts(id) ON DELETE CASCADE,
      media_id INTEGER NOT NULL REFERENCES web_media(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      caption TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS web_post_drafts (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL UNIQUE REFERENCES web_posts(id) ON DELETE CASCADE,
      title VARCHAR(500) NOT NULL DEFAULT '',
      subtitle VARCHAR(500) NOT NULL DEFAULT '',
      slug VARCHAR(220) NOT NULL DEFAULT '',
      excerpt TEXT NOT NULL DEFAULT '',
      content_json JSONB NOT NULL DEFAULT '{"version":1,"blocks":[]}'::jsonb,
      content_html TEXT NOT NULL DEFAULT '',
      meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_by INTEGER NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS web_post_revisions (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL REFERENCES web_posts(id) ON DELETE CASCADE,
      title VARCHAR(500) NOT NULL DEFAULT '',
      subtitle VARCHAR(500) NOT NULL DEFAULT '',
      excerpt TEXT NOT NULL DEFAULT '',
      content_json JSONB NOT NULL DEFAULT '{"version":1,"blocks":[]}'::jsonb,
      content_html TEXT NOT NULL DEFAULT '',
      meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
      revision_type VARCHAR(40) NOT NULL DEFAULT 'manual',
      created_by INTEGER NULL,
      created_by_name VARCHAR(200) NOT NULL DEFAULT 'Admin',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS web_slug_redirects (
      id SERIAL PRIMARY KEY,
      old_slug VARCHAR(220) NOT NULL UNIQUE,
      new_slug VARCHAR(220) NOT NULL,
      post_id INTEGER NOT NULL REFERENCES web_posts(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS web_audit_log (
      id SERIAL PRIMARY KEY,
      entity_type VARCHAR(60) NOT NULL DEFAULT '',
      entity_id INTEGER NULL,
      action VARCHAR(80) NOT NULL DEFAULT '',
      actor_id INTEGER NULL,
      actor_email VARCHAR(200) NOT NULL DEFAULT '',
      actor_role VARCHAR(60) NOT NULL DEFAULT '',
      details JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // Safe additive column checks in case tables were created earlier without newer columns
  await query(`
    ALTER TABLE web_media ADD COLUMN IF NOT EXISTS webp_url VARCHAR(600) NOT NULL DEFAULT '';
    ALTER TABLE web_media ADD COLUMN IF NOT EXISTS thumbnail_url VARCHAR(600) NOT NULL DEFAULT '';
    ALTER TABLE web_media ADD COLUMN IF NOT EXISTS caption TEXT NOT NULL DEFAULT '';
    ALTER TABLE web_posts ADD COLUMN IF NOT EXISTS author_name VARCHAR(200) NOT NULL DEFAULT 'Fempreneur Editorial';
    ALTER TABLE web_posts ADD COLUMN IF NOT EXISTS featured_media_id INTEGER NULL;
    ALTER TABLE web_posts ADD COLUMN IF NOT EXISTS primary_category_id INTEGER NULL;
    ALTER TABLE web_posts ADD COLUMN IF NOT EXISTS reading_time INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE web_posts ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE web_posts ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;
    ALTER TABLE web_posts ADD COLUMN IF NOT EXISTS publish_at TIMESTAMPTZ NULL;
    ALTER TABLE web_posts ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ NULL;
    ALTER TABLE web_post_meta ADD COLUMN IF NOT EXISTS social_media_id INTEGER NULL;
    ALTER TABLE web_post_meta ADD COLUMN IF NOT EXISTS social_image_url VARCHAR(600) NOT NULL DEFAULT '';
    ALTER TABLE web_post_meta ADD COLUMN IF NOT EXISTS quote_text TEXT NOT NULL DEFAULT '';
    ALTER TABLE web_post_meta ADD COLUMN IF NOT EXISTS source_name VARCHAR(200) NOT NULL DEFAULT '';
    ALTER TABLE web_post_meta ADD COLUMN IF NOT EXISTS source_url VARCHAR(600) NOT NULL DEFAULT '';
    ALTER TABLE web_post_meta ADD COLUMN IF NOT EXISTS via_name VARCHAR(200) NOT NULL DEFAULT '';
    ALTER TABLE web_post_meta ADD COLUMN IF NOT EXISTS via_url VARCHAR(600) NOT NULL DEFAULT '';
    ALTER TABLE web_post_meta ADD COLUMN IF NOT EXISTS custom_label VARCHAR(160) NOT NULL DEFAULT '';
    ALTER TABLE web_post_meta ADD COLUMN IF NOT EXISTS label_url VARCHAR(600) NOT NULL DEFAULT '';
  `);
}
