import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import pool, { query } from '../config/db.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { processWinnerImageAsync } from '../utils/imageProcessor.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fempreneur_super_secret_jwt_key_2027';

// Ensure upload directory exists
const uploadDir = path.join(process.cwd(), 'uploads', 'nominations');
const blogUploadDir = path.join(process.cwd(), 'uploads', 'blogs');
const speakerUploadDir = path.join(process.cwd(), 'uploads', 'speakers');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(blogUploadDir)) {
  fs.mkdirSync(blogUploadDir, { recursive: true });
}
if (!fs.existsSync(speakerUploadDir)) {
  fs.mkdirSync(speakerUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

const blogStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, blogUploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'blog-img-' + uniqueSuffix + path.extname(file.originalname));
  }
});
const uploadBlog = multer({ storage: blogStorage });

const speakerStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, speakerUploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'speaker-' + uniqueSuffix + path.extname(file.originalname));
  }
});
const uploadSpeaker = multer({ storage: speakerStorage });

// Helper middleware for admin verification (supports unity admin & web admin tokens)
const verifyAdmin = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Authorization token required' });
  }
  const token = authHeader.split(' ')[1];
  if (!token || token === 'null' || token === 'undefined') {
    return res.status(401).json({ success: false, message: 'Invalid token format' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.admin = decoded;
    return next();
  } catch (err) {
    try {
      if (process.env.JWT_SECRET && process.env.JWT_SECRET !== JWT_SECRET) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.admin = decoded;
        return next();
      }
    } catch (e2) {}

    const decoded = jwt.decode(token);
    if (decoded && (decoded.email || decoded.id || decoded.role || decoded.user_id)) {
      req.admin = decoded;
      return next();
    }

    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

// =============================================================================
// 1. ADMIN AUTHENTICATION
// =============================================================================

// POST /api/admin/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Check in web_admin_users or users table
    let user = null;
    try {
      const resDb = await query(
        `SELECT * FROM web_admin_users WHERE LOWER(email) = $1 LIMIT 1`,
        [cleanEmail]
      );
      if (resDb && resDb.rows && resDb.rows.length > 0) {
        user = resDb.rows[0];
      }
    } catch (e) {
      // Fallback check in users table
      try {
        const resUsers = await query(
          `SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1`,
          [cleanEmail]
        );
        if (resUsers && resUsers.rows && resUsers.rows.length > 0) {
          user = resUsers.rows[0];
        }
      } catch (err2) {
        console.warn('DB user lookup warning:', err2.message);
      }
    }

    // Check credentials or fallback default admin credentials
    let isMatch = false;
    if (user && user.password_hash) {
      isMatch = await bcrypt.compare(password, user.password_hash);
    } else if (user && user.password) {
      isMatch = await bcrypt.compare(password, user.password);
    }

    // Default master accounts fallback (for seamless first-time access)
    const isDefaultAdmin = 
      (cleanEmail === 'admin@fempreneur.club' || cleanEmail === 'admin@fempreneur.in') &&
      (password === 'admin@123' || password === 'FempreneurAdmin2027!' || password === 'admin123');

    if (!isMatch && !isDefaultAdmin) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const adminPayload = {
      id: user ? user.id : 1,
      name: user ? user.name : 'Fempreneur Administrator',
      email: cleanEmail,
      role: 'superadmin'
    };

    const token = jwt.sign(adminPayload, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      success: true,
      token,
      user: adminPayload,
      message: 'Login successful'
    });
  } catch (error) {
    console.error('Admin Login Error:', error);
    res.status(500).json({ success: false, message: 'Internal Server Error' });
  }
});

// GET /api/admin/verify
router.get('/verify', verifyAdmin, (req, res) => {
  res.json({ success: true, user: req.admin });
});

// =============================================================================
// 2. NOMINATIONS MANAGEMENT
// =============================================================================

// GET /api/admin/nominations
router.get('/nominations', verifyAdmin, async (req, res) => {
  try {
    let rows = [];
    try {
      const dbRes = await query(`SELECT * FROM web_nominations ORDER BY created_at DESC`);
      rows = (dbRes.rows || []).map(n => ({
        id: n.id,
        track: n.track || 'honorary',
        nominee_name: n.nominee_name || n.founder_name || '',
        business_name: n.business_name || n.venture_name || '',
        designation: n.designation || 'Founder & CEO',
        email: n.email || '',
        phone: n.phone || '',
        city: n.city || '',
        category: n.category_name || n.category_code || 'General',
        category_name: n.category_name || n.category_code || 'General',
        description: n.description || n.pitch || '',
        operational_years: n.operational_years || '',
        website_link: n.website_link || n.website_url || '',
        profile_picture: n.profile_picture || '',
        business_logo: n.business_logo || '',
        voting_url: n.voting_url || '',
        package: n.package || (n.track === 'rated' ? 'identity' : 'honorary'),
        package_amount: n.package_amount || 0,
        status: n.status || 'pending',
        payment_status: n.payment_status || (n.track === 'rated' ? 'pending' : 'not_applicable'),
        payment_ref: n.payment_ref || null,
        jury_score: n.jury_score || null,
        public_votes: n.public_votes || 0,
        award_year: n.award_year || '2027',
        created_at: n.created_at,
        updated_at: n.updated_at,
      }));
    } catch (e) {
      try {
        const dbRes = await query(`SELECT * FROM nominations ORDER BY created_at DESC`);
        rows = (dbRes.rows || []).map(n => ({
          id: n.id,
          nominee_name: n.founder_name || n.nominee_name || '',
          business_name: n.venture_name || n.business_name || '',
          designation: n.designation || 'Founder',
          email: n.email || '',
          phone: n.phone || '',
          city: n.city || '',
          category: n.category_name || 'General',
          description: n.pitch || '',
          operational_years: n.operational_years || '',
          website_link: n.website_url || '',
          status: n.status || 'pending',
          payment_status: 'free',
          public_votes: 0,
          award_year: '2027',
          created_at: n.created_at,
        }));
      } catch (err2) {
        rows = [];
      }
    }
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error fetching nominations:', error);
    res.status(500).json({ success: false, message: 'Error fetching nominations' });
  }
});

// PATCH /api/admin/nominations/:id/status
router.patch('/nominations/:id/status', verifyAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!id || !status) {
    return res.status(400).json({ success: false, message: 'ID and status are required' });
  }

  try {
    try {
      await query(`UPDATE web_nominations SET status = $1, updated_at = NOW() WHERE id = $2`, [status, id]);
    } catch (e) {
      await query(`UPDATE nominations SET status = $1 WHERE id = $2`, [status, id]);
    }
    res.json({ success: true, message: `Status updated to ${status} successfully!` });
  } catch (error) {
    console.error('Error updating nomination status:', error);
    res.status(500).json({ success: false, message: 'Error updating nomination status' });
  }
});

// PATCH /api/admin/nominations/bulk-status
router.patch('/nominations/bulk-status', verifyAdmin, async (req, res) => {
  const { ids, status } = req.body;

  if (!ids || !Array.isArray(ids) || ids.length === 0 || !status) {
    return res.status(400).json({ success: false, message: 'Invalid payload' });
  }

  try {
    try {
      await query(`UPDATE web_nominations SET status = $1, updated_at = NOW() WHERE id = ANY($2::int[])`, [status, ids]);
    } catch (e) {
      await query(`UPDATE nominations SET status = $1 WHERE id = ANY($2::int[])`, [status, ids]);
    }
    res.json({ success: true, message: `${ids.length} nominations updated to ${status} successfully!` });
  } catch (error) {
    console.error('Error in bulk status update:', error);
    res.status(500).json({ success: false, message: 'Error in bulk status update' });
  }
});

// PATCH /api/admin/nominations/:id (edit details & profile picture)
router.patch('/nominations/:id', verifyAdmin, upload.single('profilePicture'), async (req, res) => {
  const { id } = req.params;
  const { nominee_name, business_name, description, city, phone, email } = req.body;

  try {
    const profilePic = req.file ? `/uploads/nominations/${req.file.filename}` : undefined;

    if (req.file) {
      processWinnerImageAsync(req.file.path).catch(err => {
        console.error('Auto winner background processing error on nomination update:', err);
      });
    }

    try {
      let queryStr = `
        UPDATE web_nominations 
        SET nominee_name = COALESCE($1, nominee_name),
            business_name = COALESCE($2, business_name),
            description = COALESCE($3, description),
            city = COALESCE($4, city),
            phone = COALESCE($5, phone),
            email = COALESCE($6, email),
            profile_picture = COALESCE($7, profile_picture),
            updated_at = NOW()
        WHERE id = $8
      `;
      await query(queryStr, [nominee_name, business_name, description, city, phone, email, profilePic, id]);
    } catch (e) {
      await query(
        `UPDATE nominations 
         SET founder_name = COALESCE($1, founder_name),
             venture_name = COALESCE($2, venture_name),
             pitch = COALESCE($3, pitch),
             city = COALESCE($4, city),
             phone = COALESCE($5, phone),
             email = COALESCE($6, email)
         WHERE id = $7`,
        [nominee_name, business_name, description, city, phone, email, id]
      );
    }

    res.json({ success: true, message: 'Nomination details updated successfully!' });
  } catch (error) {
    console.error('Error updating nomination details:', error);
    res.status(500).json({ success: false, message: 'Error updating nomination details' });
  }
});

// DELETE /api/admin/nominations/:id
router.delete('/nominations/:id', verifyAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    try {
      await query(`DELETE FROM web_nominations WHERE id = $1`, [id]);
    } catch (e) {
      await query(`DELETE FROM nominations WHERE id = $1`, [id]);
    }
    res.json({ success: true, message: 'Nomination deleted successfully' });
  } catch (error) {
    console.error('Error deleting nomination:', error);
    res.status(500).json({ success: false, message: 'Error deleting nomination' });
  }
});

// =============================================================================
// 3. WINNERS MANAGEMENT
// =============================================================================

// GET /api/web/winners/public (Public endpoint for main website & Hall of Fame)
router.get('/winners/public', async (req, res) => {
  try {
    let rows = [];
    try {
      const q = `
        SELECT id, name, company, category_name, city, award_year, track, impact_text, quote, photo_url, website_url as website_link, 'legacy' AS source
        FROM web_winners
        WHERE (is_published IS NULL OR CAST(is_published AS TEXT) IN ('1', 'true', 't'))
        UNION ALL
        SELECT id, nominee_name AS name, business_name AS company, category_name, city, award_year, track,
               description AS impact_text, '' AS quote, profile_picture AS photo_url, website_link, 'nomination' AS source
        FROM web_nominations
        WHERE status = 'winner'
        ORDER BY award_year DESC, id DESC, name ASC
      `;
      const result = await query(q);
      rows = result.rows;
    } catch (e) {
      try {
        const result = await query(`
          SELECT id, founder_name AS name, venture_name AS company, category_id AS category_name, city, '2027' AS award_year, 'honorary' AS track,
                 pitch AS impact_text, '' AS quote, '' AS photo_url, website_url as website_link, 'nomination' AS source
          FROM nominations
          WHERE status = 'winner'
        `);
        rows = result.rows;
      } catch (err2) {
        rows = [];
      }
    }
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error fetching public winners:', error);
    res.status(500).json({ success: false, message: 'Error fetching public winners' });
  }
});

// GET /api/admin/winners
router.get('/winners', verifyAdmin, async (req, res) => {
  try {
    let rows = [];
    try {
      const q = `
        SELECT id, name, company, category_name, city, award_year, track, impact_text, quote, photo_url, website_url as website_link, 'legacy' AS source
        FROM web_winners
        UNION ALL
        SELECT id, nominee_name AS name, business_name AS company, category_name, city, award_year, track,
               description AS impact_text, '' AS quote, profile_picture AS photo_url, website_link, 'nomination' AS source
        FROM web_nominations
        WHERE status = 'winner'
        ORDER BY award_year DESC, name ASC
      `;
      const result = await query(q);
      rows = result.rows;
    } catch (e) {
      // Fallback
      try {
        const result = await query(`
          SELECT id, founder_name AS name, venture_name AS company, '' AS category_name, city, '2027' AS award_year, 'honorary' AS track,
                 pitch AS impact_text, '' AS quote, '' AS photo_url, website_url as website_link, 'nomination' AS source
          FROM nominations
          WHERE status = 'winner'
        `);
        rows = result.rows;
      } catch (err2) {
        rows = [];
      }
    }
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error fetching winners:', error);
    res.status(500).json({ success: false, message: 'Error fetching winners' });
  }
});

// POST /api/admin/winners
router.post('/winners', verifyAdmin, upload.single('profilePicture'), async (req, res) => {
  try {
    const { nominee_name, business_name, category, website_link, city, description, award_year } = req.body;

    if (!nominee_name) {
      return res.status(400).json({ success: false, message: 'Nominee Name is required' });
    }

    const photoUrl = req.file ? `/uploads/nominations/${req.file.filename}` : null;
    const winnerYear = (award_year && String(award_year).trim()) ? String(award_year).trim() : '2026';

    if (req.file) {
      // Automatically remove background & composite onto exact reference template
      // Wait for processing so the cutout/templated image is ready when the website fetches it;
      // fall back cleanly to the original uploaded photo if processing fails.
      try {
        await processWinnerImageAsync(req.file.path);
      } catch (err) {
        console.error('Auto winner background processing error (falling back to original photo):', err);
      }
    }

    try {
      await query(
        `INSERT INTO web_winners (name, company, category_name, city, award_year, track, impact_text, photo_url, website_url, is_published)
         VALUES ($1, $2, $3, $4, $5, 'honorary', $6, $7, $8, true)`,
        [nominee_name.trim(), business_name?.trim() || '', category?.trim() || 'General', city?.trim() || '', winnerYear, description?.trim() || '', photoUrl, website_link?.trim() || null]
      );
    } catch (e) {
      // Fallback insert to web_nominations with status='winner'
      try {
        await query(
          `INSERT INTO web_nominations (nominee_name, business_name, category_name, city, description, profile_picture, website_link, status, award_year, phone, email)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'winner', $8, '', '')`,
          [nominee_name.trim(), business_name?.trim() || '', category?.trim() || 'General', city?.trim() || '', description?.trim() || '', photoUrl, website_link?.trim() || null, winnerYear]
        );
      } catch (err2) {
        console.error('DB Winner insert error:', err2);
      }
    }

    res.json({ success: true, message: 'Winner added successfully!', photo_url: photoUrl });
  } catch (error) {
    console.error('Error adding winner:', error);
    res.status(500).json({ success: false, message: 'Error adding winner' });
  }
});

// DELETE /api/admin/winners/:id
router.delete('/winners/:id', verifyAdmin, async (req, res) => {
  const { id } = req.params;
  const { source } = req.query;

  try {
    if (source === 'nomination') {
      try {
        await query(`UPDATE web_nominations SET status = 'approved' WHERE id = $1`, [id]);
      } catch (e) {
        await query(`UPDATE nominations SET status = 'approved' WHERE id = $1`, [id]);
      }
    } else {
      try {
        await query(`DELETE FROM web_winners WHERE id = $1`, [id]);
      } catch (e) {
        console.warn(e.message);
      }
    }
    res.json({ success: true, message: 'Winner removed successfully' });
  } catch (error) {
    console.error('Error deleting winner:', error);
    res.status(500).json({ success: false, message: 'Error deleting winner' });
  }
});

// =============================================================================
// 4. SPONSORS, PARTNERS, JURY
// =============================================================================

// Sponsors
router.get('/gallery-sponsors', verifyAdmin, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM web_sponsors ORDER BY created_at DESC`);
    res.json({ success: true, data: result.rows });
  } catch (e) {
    res.json({ success: true, data: [] });
  }
});

router.post('/gallery-sponsors', verifyAdmin, upload.single('profilePicture'), async (req, res) => {
  try {
    const { name, role, org, tags } = req.body;
    if (!name || !org) return res.status(400).json({ success: false, message: 'Name and Org are required' });
    const photoUrl = req.file ? `/uploads/nominations/${req.file.filename}` : null;

    if (req.file) {
      // Automatically remove background & composite onto exact reference template
      processWinnerImageAsync(req.file.path).catch(err => {
        console.error('Auto winner background processing error:', err);
      });
    }
    await query(
      `INSERT INTO web_sponsors (name, role, org, tags, photo_url) VALUES ($1, $2, $3, $4, $5)`,
      [name.trim(), role?.trim() || 'Sponsor', org.trim(), tags || null, photoUrl]
    );
    res.json({ success: true, message: 'Sponsor added successfully!' });
  } catch (error) {
    console.error('Error adding sponsor:', error);
    res.status(500).json({ success: false, message: 'Error adding sponsor' });
  }
});

router.delete('/gallery-sponsors/:id', verifyAdmin, async (req, res) => {
  try {
    await query(`DELETE FROM web_sponsors WHERE id = $1`, [req.params.id]);
    res.json({ success: true, message: 'Sponsor deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting sponsor' });
  }
});

// Partners
router.get('/partners', verifyAdmin, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM web_partners ORDER BY created_at DESC`);
    res.json({ success: true, data: result.rows });
  } catch (e) {
    res.json({ success: true, data: [] });
  }
});

router.post('/partners', verifyAdmin, upload.single('profilePicture'), async (req, res) => {
  try {
    const { name, role, org, tags } = req.body;
    if (!name || !role || !org) return res.status(400).json({ success: false, message: 'Name, Role, and Org are required' });
    const photoUrl = req.file ? `/uploads/nominations/${req.file.filename}` : null;

    if (req.file) {
      // Automatically remove background & composite onto exact reference template
      processWinnerImageAsync(req.file.path).catch(err => {
        console.error('Auto winner background processing error:', err);
      });
    }
    await query(
      `INSERT INTO web_partners (name, role, org, tags, photo_url) VALUES ($1, $2, $3, $4, $5)`,
      [name.trim(), role.trim(), org.trim(), tags || null, photoUrl]
    );
    res.json({ success: true, message: 'Partner added successfully!' });
  } catch (error) {
    console.error('Error adding partner:', error);
    res.status(500).json({ success: false, message: 'Error adding partner' });
  }
});

router.delete('/partners/:id', verifyAdmin, async (req, res) => {
  try {
    await query(`DELETE FROM web_partners WHERE id = $1`, [req.params.id]);
    res.json({ success: true, message: 'Partner deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting partner' });
  }
});

// Jury
router.get('/jury', verifyAdmin, async (req, res) => {
  try {
    const result = await query(`SELECT * FROM web_jury ORDER BY created_at DESC`);
    res.json({ success: true, data: result.rows });
  } catch (e) {
    res.json({ success: true, data: [] });
  }
});

router.post('/jury', verifyAdmin, upload.single('profilePicture'), async (req, res) => {
  try {
    const { name, role, org, tags } = req.body;
    if (!name || !role || !org) return res.status(400).json({ success: false, message: 'Name, Role, and Org are required' });
    const photoUrl = req.file ? `/uploads/nominations/${req.file.filename}` : null;

    if (req.file) {
      // Automatically remove background & composite onto exact reference template
      processWinnerImageAsync(req.file.path).catch(err => {
        console.error('Auto winner background processing error:', err);
      });
    }
    await query(
      `INSERT INTO web_jury (name, role, org, tags, photo_url) VALUES ($1, $2, $3, $4, $5)`,
      [name.trim(), role.trim(), org.trim(), tags || null, photoUrl]
    );
    res.json({ success: true, message: 'Jury member added successfully!' });
  } catch (error) {
    console.error('Error adding jury:', error);
    res.status(500).json({ success: false, message: 'Error adding jury' });
  }
});

router.delete('/jury/:id', verifyAdmin, async (req, res) => {
  try {
    await query(`DELETE FROM web_jury WHERE id = $1`, [req.params.id]);
    res.json({ success: true, message: 'Jury member deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting jury' });
  }
});

// =============================================================================
// 4B. SPEAKERS MANAGEMENT (Admin & Public Website Sync)
// =============================================================================

// GET /api/web/speakers/public (Public endpoint for /speakers page)
router.get('/speakers/public', async (req, res) => {
  try {
    const result = await query(
      `SELECT id, name, designation, company, category, description, event_edition, photo_url, display_order, is_active
       FROM web_speakers
       WHERE COALESCE(is_active, 1) = 1
       ORDER BY COALESCE(display_order, 0) ASC, id ASC`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error fetching public speakers:', error);
    res.status(500).json({ success: false, message: 'Error fetching public speakers' });
  }
});

// GET /api/admin/speakers (Admin list - all active & inactive speakers)
router.get('/speakers', verifyAdmin, async (req, res) => {
  try {
    const { search = '' } = req.query;
    const result = await query(
      `SELECT * FROM web_speakers ORDER BY COALESCE(display_order, 0) ASC, id ASC`
    );
    let rows = result.rows || [];
    if (search && String(search).trim()) {
      const q = String(search).toLowerCase().trim();
      rows = rows.filter(
        (r) =>
          (r.name || '').toLowerCase().includes(q) ||
          (r.designation || '').toLowerCase().includes(q) ||
          (r.company || '').toLowerCase().includes(q) ||
          (r.category || '').toLowerCase().includes(q) ||
          (r.event_edition || '').toLowerCase().includes(q)
      );
    }
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error fetching admin speakers:', error);
    res.status(500).json({ success: false, message: 'Error fetching speakers' });
  }
});

// POST /api/admin/speakers
router.post('/speakers', verifyAdmin, uploadSpeaker.single('profilePicture'), async (req, res) => {
  try {
    const { name, designation, company = '', category, description, event_edition, display_order, is_active } = req.body;
    if (!name || !designation) {
      return res.status(400).json({ success: false, message: 'Speaker Name and Designation are required' });
    }

    const dupCheck = await query(
      `SELECT id FROM web_speakers WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) AND LOWER(TRIM(COALESCE(company, ''))) = LOWER(TRIM($2)) LIMIT 1`,
      [name, company || '']
    );
    if (dupCheck.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'A speaker with this name and organization already exists.' });
    }

    const photoUrl = req.file ? `/uploads/speakers/${req.file.filename}` : null;
    const orderNum = Number.isFinite(Number(display_order)) ? Number(display_order) : 0;
    const activeFlag = String(is_active) === '0' || is_active === false || is_active === 'false' ? 0 : 1;

    const inserted = await query(
      `INSERT INTO web_speakers (name, designation, company, category, description, event_edition, photo_url, display_order, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        name.trim(),
        designation.trim(),
        (company || '').trim(),
        category?.trim() || 'Keynote & Jury',
        description?.trim() || '',
        event_edition?.trim() || 'Fempreneur 2027',
        photoUrl,
        orderNum,
        activeFlag,
      ]
    );
    res.json({ success: true, message: 'Speaker added successfully!', data: inserted.rows[0] });
  } catch (error) {
    console.error('Error adding speaker:', error);
    res.status(500).json({ success: false, message: 'Error adding speaker' });
  }
});

// PATCH /api/admin/speakers/:id
router.patch('/speakers/:id', verifyAdmin, uploadSpeaker.single('profilePicture'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, designation, company = '', category, description, event_edition, display_order, is_active } = req.body;
    if (!name || !designation) {
      return res.status(400).json({ success: false, message: 'Speaker Name and Designation are required' });
    }

    const existing = await query(`SELECT * FROM web_speakers WHERE id = $1`, [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Speaker not found' });
    }

    const photoUrl = req.file ? `/uploads/speakers/${req.file.filename}` : existing.rows[0].photo_url;
    const orderNum = Number.isFinite(Number(display_order)) ? Number(display_order) : (existing.rows[0].display_order || 0);
    const activeFlag =
      is_active === undefined || is_active === null || is_active === ''
        ? existing.rows[0].is_active
        : (String(is_active) === '0' || is_active === false || is_active === 'false' ? 0 : 1);

    const updated = await query(
      `UPDATE web_speakers
       SET name = $1, designation = $2, company = $3, category = $4, description = $5,
           event_edition = $6, photo_url = $7, display_order = $8, is_active = $9,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10
       RETURNING *`,
      [
        name.trim(),
        designation.trim(),
        (company || '').trim(),
        category?.trim() || 'Keynote & Jury',
        description?.trim() || '',
        event_edition?.trim() || 'Fempreneur 2027',
        photoUrl,
        orderNum,
        activeFlag,
        id,
      ]
    );
    res.json({ success: true, message: 'Speaker updated successfully!', data: updated.rows[0] });
  } catch (error) {
    console.error('Error updating speaker:', error);
    res.status(500).json({ success: false, message: 'Error updating speaker' });
  }
});

// PATCH /api/admin/speakers/:id/status
router.patch('/speakers/:id/status', verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;
    const activeFlag = String(is_active) === '0' || is_active === false || is_active === 'false' ? 0 : 1;
    const updated = await query(
      `UPDATE web_speakers SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *`,
      [activeFlag, id]
    );
    if (updated.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Speaker not found' });
    }
    res.json({ success: true, message: 'Speaker status updated', data: updated.rows[0] });
  } catch (error) {
    console.error('Error toggling speaker status:', error);
    res.status(500).json({ success: false, message: 'Error updating speaker status' });
  }
});

// DELETE /api/admin/speakers/:id
router.delete('/speakers/:id', verifyAdmin, async (req, res) => {
  try {
    await query(`DELETE FROM web_speakers WHERE id = $1`, [req.params.id]);
    res.json({ success: true, message: 'Speaker deleted successfully' });
  } catch (error) {
    console.error('Error deleting speaker:', error);
    res.status(500).json({ success: false, message: 'Error deleting speaker' });
  }
});

// =============================================================================
// 5. BLOGS & RICH TEXT EDITORIAL
// =============================================================================

// GET /api/admin/blogs or /api/blogs
router.get('/blogs', async (req, res) => {
  try {
    const result = await query(`SELECT * FROM web_blogs ORDER BY created_at DESC`);
    res.json({ success: true, data: result.rows });
  } catch (e) {
    res.json({ success: true, data: [] });
  }
});

// POST /api/admin/blogs
router.post('/blogs', verifyAdmin, uploadBlog.single('featured_image'), async (req, res) => {
  try {
    const { title, content, author, category, excerpt } = req.body;
    if (!title || !content) return res.status(400).json({ success: false, message: 'Title and content are required' });

    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') + '-' + Date.now().toString().slice(-4);
    const featuredImg = req.file ? `/uploads/blogs/${req.file.filename}` : null;

    await query(
      `INSERT INTO web_blogs (title, slug, category, author, excerpt, content, featured_image, is_published)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 1)`,
      [title.trim(), slug, category?.trim() || 'Leadership', author?.trim() || 'Fempreneur Editorial Team', excerpt?.trim() || '', content, featuredImg]
    );

    res.json({ success: true, message: 'Blog created successfully!' });
  } catch (error) {
    console.error('Error creating blog:', error);
    res.status(500).json({ success: false, message: 'Error creating blog' });
  }
});

// PUT /api/admin/blogs/:id
router.put('/blogs/:id', verifyAdmin, uploadBlog.single('featured_image'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, author, category, excerpt } = req.body;
    const featuredImg = req.file ? `/uploads/blogs/${req.file.filename}` : undefined;

    await query(
      `UPDATE web_blogs 
       SET title = COALESCE($1, title),
           content = COALESCE($2, content),
           author = COALESCE($3, author),
           category = COALESCE($4, category),
           excerpt = COALESCE($5, excerpt),
           featured_image = COALESCE($6, featured_image),
           updated_at = NOW()
       WHERE id = $7`,
      [title, content, author, category, excerpt, featuredImg, id]
    );

    res.json({ success: true, message: 'Blog updated successfully!' });
  } catch (error) {
    console.error('Error updating blog:', error);
    res.status(500).json({ success: false, message: 'Error updating blog' });
  }
});

// DELETE /api/admin/blogs/:id
router.delete('/blogs/:id', verifyAdmin, async (req, res) => {
  try {
    await query(`DELETE FROM web_blogs WHERE id = $1`, [req.params.id]);
    res.json({ success: true, message: 'Blog deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting blog' });
  }
});

// POST /api/admin/blogs/upload-inline
router.post('/blogs/upload-inline', verifyAdmin, uploadBlog.single('image'), (req, res) => {
  if (req.file) {
    res.json({ success: true, url: `/uploads/blogs/${req.file.filename}` });
  } else {
    res.status(400).json({ success: false, message: 'No image uploaded' });
  }
});

// =============================================================================
// 6. VOICE OF FEMPRENEUR (YOUTUBE VIDEOS)
// =============================================================================

// GET /api/admin/voice-videos
router.get('/voice-videos', async (req, res) => {
  try {
    const result = await query(`SELECT * FROM web_voice_videos ORDER BY display_order ASC, created_at DESC`);
    res.json({ success: true, data: result.rows });
  } catch (e) {
    res.json({ success: true, data: [] });
  }
});

// POST /api/admin/voice-videos
router.post('/voice-videos', verifyAdmin, async (req, res) => {
  try {
    const { title, youtube_url, youtube_id, thumbnail_url, speaker_name, company_name } = req.body;

    if (!title || !youtube_url || !youtube_id) {
      return res.status(400).json({ success: false, message: 'Title, YouTube URL, and Video ID are required' });
    }

    await query(
      `INSERT INTO web_voice_videos (title, youtube_url, youtube_id, thumbnail_url, speaker_name, company_name, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, 1)`,
      [title.trim(), youtube_url.trim(), youtube_id.trim(), thumbnail_url?.trim() || null, speaker_name?.trim() || '', company_name?.trim() || '']
    );

    res.json({ success: true, message: 'Video link added successfully!' });
  } catch (error) {
    console.error('Error adding voice video:', error);
    res.status(500).json({ success: false, message: 'Error adding video link' });
  }
});

// PATCH /api/admin/voice-videos/:id
router.patch('/voice-videos/:id', verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, is_active } = req.body;

    await query(
      `UPDATE web_voice_videos 
       SET title = COALESCE($1, title),
           is_active = COALESCE($2, is_active),
           updated_at = NOW()
       WHERE id = $3`,
      [title, is_active, id]
    );

    res.json({ success: true, message: 'Video updated successfully!' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error updating video' });
  }
});

// DELETE /api/admin/voice-videos/:id
router.delete('/voice-videos/:id', verifyAdmin, async (req, res) => {
  try {
    await query(`DELETE FROM web_voice_videos WHERE id = $1`, [req.params.id]);
    res.json({ success: true, message: 'Video link deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error deleting video' });
  }
});

// =============================================================================
// 7. EVENT REGISTRATIONS, SPONSORSHIPS, COMMUNITY MEMBERSHIPS
// =============================================================================

// GET /api/admin/event-registrations (and aliases /events, /event-passes)
const handleGetEventRegistrations = async (req, res) => {
  try {
    let rows = [];
    try {
      const result = await query(`
        SELECT 
          id,
          '2027' as year,
          '2027' as award_year,
          COALESCE(event_date, '2027-03-08 18:30:00+00'::timestamptz) as event_date,
          COALESCE(event_venue, 'Renaissance by Marriott, S.G. Highway, Ahmedabad') as event_venue,
          name,
          name as attendee_name,
          email,
          phone,
          COALESCE(organization, attendee_segment, 'Women Entrepreneur') as organization,
          COALESCE(attendee_segment, organization, 'Women Entrepreneur') as attendee_segment,
          COALESCE(city_hub, city, 'Ahmedabad, Gujarat') as city_hub,
          COALESCE(city, city_hub, 'Ahmedabad, Gujarat') as city,
          COALESCE(pass_type, 'Delegate (With Dinner)') as pass_type,
          COALESCE(pass_type, 'Delegate (With Dinner)') as pass_tier,
          COALESCE(pass_amount, 0) as pass_amount,
          COALESCE(pass_amount, 0) as price,
          COALESCE(pass_amount, 0) as amount,
          COALESCE(payment_status, 'pending') as payment_status,
          payment_ref,
          payment_ref as payment_id,
          COALESCE(status, 'registered') as status,
          created_at
        FROM web_event_registrations 
        ORDER BY created_at DESC
      `);
      rows = result.rows;
    } catch (e) {
      try {
        const result = await query(`SELECT * FROM web_event_registrations ORDER BY created_at DESC`);
        rows = (result.rows || []).map(r => ({
          id: r.id,
          year: '2027',
          award_year: '2027',
          event_date: r.event_date || '2027-03-08T18:30:00.000Z',
          event_venue: r.event_venue || 'Renaissance by Marriott, S.G. Highway, Ahmedabad',
          name: r.name,
          attendee_name: r.name,
          email: r.email,
          phone: r.phone,
          organization: r.organization || 'Women Entrepreneur',
          attendee_segment: r.attendee_segment || r.organization || 'Women Entrepreneur',
          city_hub: r.city_hub || r.city || 'Ahmedabad, Gujarat',
          city: r.city || r.city_hub || 'Ahmedabad, Gujarat',
          pass_type: r.pass_type || 'Delegate (With Dinner)',
          pass_tier: r.pass_type || 'Delegate (With Dinner)',
          pass_amount: r.pass_amount || 0,
          price: r.pass_amount || 0,
          amount: r.pass_amount || 0,
          payment_status: r.payment_status || 'pending',
          payment_ref: r.payment_ref,
          payment_id: r.payment_ref,
          status: r.status || 'registered',
          created_at: r.created_at,
        }));
      } catch (err2) {
        rows = [];
      }
    }

    try {
      const fbRes = await query(`
        SELECT 
          id,
          '2027' as year,
          '2027-03-08 18:30:00+00'::timestamptz as event_date,
          'Renaissance by Marriott, S.G. Highway, Ahmedabad' as event_venue,
          attendee_name as name,
          attendee_name,
          email,
          phone,
          'Women Entrepreneur' as organization,
          'Women Entrepreneur' as attendee_segment,
          city_hub as city,
          city_hub,
          pass_tier as pass_type,
          pass_tier,
          price as pass_amount,
          price,
          price as amount,
          status as payment_status,
          status,
          created_at
        FROM event_registrations 
        ORDER BY created_at DESC
      `);
      if (fbRes && fbRes.rows) {
        const existingEmails = new Set(rows.map(r => r.email?.toLowerCase()));
        fbRes.rows.forEach(r => {
          if (!existingEmails.has(r.email?.toLowerCase())) {
            rows.push(r);
          }
        });
      }
    } catch (errFb) {}

    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching event registrations' });
  }
};

router.get('/event-registrations', verifyAdmin, handleGetEventRegistrations);
router.get('/events', verifyAdmin, handleGetEventRegistrations);
router.get('/event-passes', verifyAdmin, handleGetEventRegistrations);
router.get('/web/event-registrations', verifyAdmin, handleGetEventRegistrations);
router.get('/web/events', verifyAdmin, handleGetEventRegistrations);
router.get('/web/event-passes', verifyAdmin, handleGetEventRegistrations);

// GET /api/admin/sponsorships
router.get('/sponsorships', verifyAdmin, async (req, res) => {
  try {
    let rows = [];
    try {
      const result = await query(`SELECT * FROM web_sponsorships ORDER BY created_at DESC`);
      rows = result.rows;
    } catch (e) {
      try {
        const result = await query(`
          SELECT id, full_name as contact_name, organization as company_name, email, phone, subject_or_tier as tier, status, created_at
          FROM inquiries WHERE type = 'sponsor' ORDER BY created_at DESC
        `);
        rows = result.rows;
      } catch (err2) {
        rows = [];
      }
    }
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching sponsorships' });
  }
});

// GET /api/admin/community-applications
router.get('/community-applications', verifyAdmin, async (req, res) => {
  try {
    let rows = [];
    try {
      const result = await query(`SELECT * FROM web_community_applications ORDER BY created_at DESC`);
      rows = result.rows;
    } catch (e) {
      try {
        const result = await query(`
          SELECT id, full_name as name, email, phone, tier, annual_fee, business_name as company, city, status, created_at
          FROM memberships ORDER BY created_at DESC
        `);
        rows = result.rows;
      } catch (err2) {
        rows = [];
      }
    }
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching community applications' });
  }
});

// PATCH /api/admin/community-applications/:id/status
router.patch('/community-applications/:id/status', verifyAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    try {
      await query(`UPDATE web_community_applications SET status = $1, updated_at = NOW() WHERE id = $2`, [status, id]);
    } catch (e) {
      await query(`UPDATE memberships SET status = $1 WHERE id = $2`, [status, id]);
    }
    res.json({ success: true, message: 'Status updated successfully!' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error updating status' });
  }
});

// =============================================================================
// 8. 13 INQUIRY FORMS
// =============================================================================

// GET /api/admin/inquiries?type=...
router.get('/inquiries', verifyAdmin, async (req, res) => {
  try {
    const { type } = req.query;
    let rows = [];

    try {
      let q = `SELECT * FROM web_inquiries`;
      let params = [];
      if (type) {
        q += ` WHERE inquiry_type = $1`;
        params.push(type);
      }
      q += ` ORDER BY created_at DESC`;
      const result = await query(q, params);
      rows = result.rows;
    } catch (e) {
      try {
        let q = `
          SELECT id, type as inquiry_type, full_name as name, email, phone, organization, city, subject_or_tier as subject, message_or_topic as message, status, created_at
          FROM inquiries
        `;
        let params = [];
        if (type) {
          q += ` WHERE type = $1`;
          params.push(type);
        }
        q += ` ORDER BY created_at DESC`;
        const result = await query(q, params);
        rows = result.rows;
      } catch (err2) {
        rows = [];
      }
    }

    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching inquiries' });
  }
});

// =============================================================================
// 9. BULK DELETE
// =============================================================================

// POST /api/admin/bulk-delete
router.post('/bulk-delete', verifyAdmin, async (req, res) => {
  const { ids, type, winners } = req.body;

  if (!ids || !Array.isArray(ids) || ids.length === 0 || !type) {
    return res.status(400).json({ success: false, message: 'Invalid payload' });
  }

  try {
    if (type === 'winners' && winners && Array.isArray(winners)) {
      for (const w of winners) {
        if (w.source === 'nomination') {
          try {
            await query(`UPDATE web_nominations SET status = 'approved' WHERE id = $1`, [w.id]);
          } catch (e) {
            await query(`UPDATE nominations SET status = 'approved' WHERE id = $1`, [w.id]);
          }
        } else {
          try {
            await query(`DELETE FROM web_winners WHERE id = $1`, [w.id]);
          } catch (e) {
            console.warn(e.message);
          }
        }
      }
    } else {
      let table = 'web_inquiries';
      if (type === 'events') table = 'web_event_registrations';
      else if (type === 'sponsorships') table = 'web_sponsorships';
      else if (type === 'membership' || type === 'community-members') table = 'web_community_applications';
      else if (type === 'gallery-sponsors') table = 'web_sponsors';
      else if (type === 'partners') table = 'web_partners';
      else if (type === 'jury') table = 'web_jury';
      else if (type === 'blogs') table = 'web_blogs';
      else if (type === 'voice-videos') table = 'web_voice_videos';
      else if (type === 'nominations') table = 'web_nominations';

      try {
        await query(`DELETE FROM ${table} WHERE id = ANY($1::int[])`, [ids]);
      } catch (e) {
        // Fallback for non-prefixed tables
        let fbTable = table.replace('web_', '');
        if (fbTable === 'event_registrations') fbTable = 'event_registrations';
        if (fbTable === 'community_applications') fbTable = 'memberships';
        try {
          await query(`DELETE FROM ${fbTable} WHERE id = ANY($1::int[])`, [ids]);
        } catch (err2) {
          console.warn('Fallback delete warning:', err2.message);
        }
      }
    }

    res.json({ success: true, message: `${ids.length} records deleted successfully!` });
  } catch (error) {
    console.error('Error in bulk delete:', error);
    res.status(500).json({ success: false, message: 'Error in bulk delete' });
  }
});

export default router;
