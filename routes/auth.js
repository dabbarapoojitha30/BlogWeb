const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../db');

router.post('/signup', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await db.query(
            'INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING id, username',
            [username, email, hashedPassword]
        );
        const user = result.rows[0];
        req.session.userId = user.id;
        req.session.username = user.username;
        res.redirect('/feed');
    } catch (err) {
        res.status(400).send('Error signing up: ' + err.message);
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);
        const user = result.rows[0];
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).send('Invalid email or password');
        }
        req.session.userId = user.id;
        req.session.username = user.username;
        res.redirect('/feed');
    } catch (err) {
        res.status(400).send('Error logging in: ' + err.message);
    }
});

router.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) return res.status(500).send('Error logging out');
        res.redirect('/login');
    });
});

module.exports = router;
