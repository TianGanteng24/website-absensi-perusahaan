const bcrypt = require('bcryptjs');
const db = require('../config/db');

exports.getLogin = (req, res) => {
    res.render('login', { error: null });
};

exports.postLogin = async (req, res) => {
    const { email, password } = req.body;
    try {
        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) return res.render('login', { error: 'Email tidak terdaftar.' });

        const user = rows[0];
        const match = await bcrypt.compare(password, user.password);
        if (!match) return res.render('login', { error: 'Password salah.' });

        req.session.user = {
            id: user.id,
            nip: user.nip,
            name: user.name,
            position: user.position,
            department: user.department,
            role: user.role
        };

        return user.role === 'admin' ? res.redirect('/admin/dashboard') : res.redirect('/user/dashboard');
    } catch (err) {
        console.error(err);
        res.render('login', { error: 'Terjadi kesalahan server.' });
    }
};

exports.logout = (req, res) => {
    req.session.destroy(() => res.redirect('/login'));
};