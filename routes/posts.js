const express = require('express');
const router = express.Router();
const multer = require('multer');
const db = require('../db');
const path = require('path');

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage: storage });

const isLoggedIn = (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ error: 'Please log in' });
    next();
};

router.post('/', isLoggedIn, upload.single('image'), async (req, res) => {
    try {
        const { text, category } = req.body;
        const image = req.file ? `/uploads/${req.file.filename}` : null;
        const result = await db.query(
            'INSERT INTO posts (user_id, text, image, category) VALUES ($1, $2, $3, $4) RETURNING *',
            [req.session.userId, text, image, category]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/', async (req, res) => {
    try {
        const { sort, category } = req.query;
        let queryStr = `
            SELECT p.*, u.username, 
            COUNT(l.id) AS likes_count,
            EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = $1) AS is_liked
            FROM posts p
            JOIN users u ON p.user_id = u.id
            LEFT JOIN likes l ON p.id = l.post_id
        `;
        let params = [req.session.userId || -1]; // Use -1 as dummy user ID if guests viewing
        let paramIdx = 2;
        
        let whereClauses = [];
        if (category) {
            whereClauses.push(`p.category = $${paramIdx}`);
            params.push(category);
            paramIdx++;
        }
        
        if (whereClauses.length > 0) {
            queryStr += ` WHERE ` + whereClauses.join(' AND ');
        }
        
        queryStr += ` GROUP BY p.id, u.username`;
        
        if (sort === 'mostLiked') {
            queryStr += ` ORDER BY likes_count DESC, p.created_at DESC`;
        } else {
            queryStr += ` ORDER BY p.created_at DESC`;
        }

        const result = await db.query(queryStr, params);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/profile', isLoggedIn, async (req, res) => {
    try {
        const result = await db.query(`
            SELECT p.*, u.username, 
            COUNT(l.id) AS likes_count,
            EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = $1) AS is_liked
            FROM posts p
            JOIN users u ON p.user_id = u.id
            LEFT JOIN likes l ON p.id = l.post_id
            WHERE p.user_id = $1
            GROUP BY p.id, u.username
            ORDER BY p.created_at DESC
        `, [req.session.userId]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.put('/:id', isLoggedIn, async (req, res) => {
    try {
        const { text, category } = req.body;
        const check = await db.query('SELECT user_id FROM posts WHERE id = $1', [req.params.id]);
        if (check.rows.length === 0) return res.status(404).json({ error: 'Post not found' });
        if (check.rows[0].user_id !== req.session.userId) return res.status(403).json({ error: 'Unauthorized' });

        const result = await db.query(
            'UPDATE posts SET text = COALESCE($1, text), category = COALESCE($2, category) WHERE id = $3 RETURNING *',
            [text, category, req.params.id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.delete('/:id', isLoggedIn, async (req, res) => {
    try {
        const check = await db.query('SELECT user_id FROM posts WHERE id = $1', [req.params.id]);
        if (check.rows.length === 0) return res.status(404).json({ error: 'Post not found' });
        if (check.rows[0].user_id !== req.session.userId) return res.status(403).json({ error: 'Unauthorized' });

        await db.query('DELETE FROM posts WHERE id = $1', [req.params.id]);
        res.json({ message: 'Post deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post('/:id/like', isLoggedIn, async (req, res) => {
    try {
        const postId = req.params.id;
        const userId = req.session.userId;
        
        const checkPost = await db.query('SELECT id FROM posts WHERE id = $1', [postId]);
        if (checkPost.rows.length === 0) return res.status(404).json({ error: 'Post not found' });

        const checkLike = await db.query('SELECT id FROM likes WHERE user_id = $1 AND post_id = $2', [userId, postId]);
        
        let isLiked;
        if (checkLike.rows.length === 0) {
            await db.query('INSERT INTO likes (user_id, post_id) VALUES ($1, $2)', [userId, postId]);
            isLiked = true;
        } else {
            await db.query('DELETE FROM likes WHERE user_id = $1 AND post_id = $2', [userId, postId]);
            isLiked = false;
        }
        
        const countRes = await db.query('SELECT COUNT(*) FROM likes WHERE post_id = $1', [postId]);
        res.json({ likes: parseInt(countRes.rows[0].count), isLiked });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
