import { query } from '../config/db.js';

let schedulerTimer = null;

export const runScheduledPostTick = async () => {
  try {
    // Atomically publish due scheduled posts (never publishes twice)
    const pubRes = await query(
      `UPDATE web_posts
       SET status = 'published',
           published_at = COALESCE(publish_at, NOW()),
           updated_at = NOW(),
           version = version + 1
       WHERE status = 'scheduled'
         AND deleted_at IS NULL
         AND publish_at IS NOT NULL
         AND publish_at <= NOW()
       RETURNING id, title, slug, author_id`
    );

    if (pubRes.rows && pubRes.rows.length > 0) {
      for (const p of pubRes.rows) {
        try {
          await query(
            `INSERT INTO web_audit_log (entity_type, entity_id, action, actor_id, actor_email, actor_role, details)
             VALUES ('post', $1, 'scheduled_publish', $2, 'system@scheduler', 'system', $3::jsonb)`,
            [p.id, p.author_id || null, JSON.stringify({ slug: p.slug, title: p.title })]
          );
        } catch (auditErr) {
          console.warn('Scheduled publish audit log warning:', auditErr.message);
        }
      }
    }

    // Purge trashed posts older than 30 days
    await query(
      `DELETE FROM web_posts
       WHERE status = 'trash'
         AND deleted_at IS NOT NULL
         AND deleted_at < NOW() - INTERVAL '30 days'`
    );
  } catch (err) {
    // Silently ignore if web_posts table isn't created yet
    if (!String(err.message || '').includes('does not exist')) {
      console.warn('Post scheduler tick warning:', err.message);
    }
  }
};

export const startPostScheduler = () => {
  if (schedulerTimer) return;
  runScheduledPostTick();
  schedulerTimer = setInterval(runScheduledPostTick, 30_000);
};

export const stopPostScheduler = () => {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
};
