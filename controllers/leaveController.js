const db = require('../config/db');

// Karyawan: lihat riwayat & ajukan izin/cuti/sakit
exports.getUserLeaves = async (req, res) => {
    const [leaves] = await db.query(
        'SELECT * FROM leave_requests WHERE user_id = ? ORDER BY created_at DESC',
        [req.session.user.id]
    );
    res.render('user/leaves', { user: req.session.user, leaves });
};

exports.createLeave = async (req, res) => {
    const { type, start_date, end_date, reason } = req.body;
    const attachment = req.file ? `/uploads/leaves/${req.file.filename}` : null;

    await db.query(
        `INSERT INTO leave_requests (user_id, type, start_date, end_date, reason, attachment)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [req.session.user.id, type, start_date, end_date, reason, attachment]
    );
    res.redirect('/user/leaves');
};

// Admin: kelola & approve/reject pengajuan
exports.getAdminLeaves = async (req, res) => {
    const [leaves] = await db.query(`
        SELECT l.*, u.nip, u.name, u.position, u.department
        FROM leave_requests l
        JOIN users u ON l.user_id = u.id
        ORDER BY l.created_at DESC
    `);
    res.render('admin/leaves', { user: req.session.user, leaves });
};

exports.updateLeaveStatus = async (req, res) => {
    const { status, admin_note } = req.body;
    await db.query(
        'UPDATE leave_requests SET status = ?, admin_note = ? WHERE id = ?',
        [status, admin_note || null, req.params.id]
    );
    res.redirect('/admin/leaves');
};