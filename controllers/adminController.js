const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const db = require('../config/db');
const bcrypt = require('bcryptjs');

async function getMonthlyAttendance(month) {
    const targetMonth = month || new Date().toISOString().slice(0, 7);
    const [rows] = await db.query(`
        SELECT a.date, u.nip, u.name, u.position, u.department, a.clock_in, a.clock_out, a.status
        FROM attendances a
        JOIN users u ON a.user_id = u.id
        WHERE DATE_FORMAT(a.date, '%Y-%m') = ?
        ORDER BY a.date DESC, a.clock_in ASC
    `, [targetMonth]);
    return { targetMonth, rows };
}

const getDashboard = async (_req, res) => {
    try {
        const [[{ totalUsers }]] = await db.query(
            "SELECT COUNT(*) AS totalUsers FROM users WHERE role = 'user'"
        );
        const [[{ today }]] = await db.query(
            "SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today"
        );
        const [attendances] = await db.query(`
            SELECT u.nip, u.name, u.position, u.department, a.clock_in, a.clock_out, a.status
            FROM attendances a
            JOIN users u ON a.user_id = u.id
            WHERE a.date = CURDATE()
            ORDER BY a.clock_in ASC
        `);
        const [settingsRows] = await db.query(
            'SELECT office_name, latitude, longitude, radius_meters, clock_in_time, clock_out_time FROM office_settings ORDER BY id ASC LIMIT 1'
        );

        if (settingsRows.length === 0) {
            return res.status(503).send('Pengaturan kantor belum dikonfigurasi.');
        }

        return res.render('admin/dashboard', {
            totalUsers,
            today,
            attendances,
            settings: settingsRows[0]
        });
    } catch (err) {
        console.error('Error in adminController.getDashboard:', err);
        return res.status(500).send('Gagal memuat dashboard admin.');
    }
};

const getUsers = async (req, res) => {
    try {
        const [users] = await db.query(`
            SELECT id, nip, name, position, department, role
            FROM users
            ORDER BY SUBSTRING_INDEX(nip, '-', 1) ASC, CAST(SUBSTRING_INDEX(nip, '-', -1) AS UNSIGNED) ASC, id ASC
        `);
        return res.render('admin/users', {
            users,
            message: req.query.message || null,
            error: req.query.error || null
        });
    } catch (err) {
        console.error('Error in adminController.getUsers:', err);
        return res.status(500).send('Gagal memuat data pengguna.');
    }
};

const createUser = async (req, res) => {
    const { nip, name, position, department, email, password, role } = req.body;
    try {
        const cleanNip = (nip || '').trim();
        const cleanName = (name || '').trim();
        const cleanPosition = (position || '').trim();
        const cleanDepartment = (department || '').trim();
        const cleanEmail = (email || '').trim() || `${cleanNip.toLowerCase()}@kalinda.local`;
        const rawPassword = password || '123456';
        const normalizedRole = String(role || '').toLowerCase() === 'admin' ? 'admin' : 'user';

        if (!cleanNip || !cleanName) {
            return res.redirect('/admin/users?error=' + encodeURIComponent('NIP dan Nama wajib diisi.'));
        }

        const hashedPassword = await bcrypt.hash(rawPassword, 10);
        await db.query(
            'INSERT INTO users (nip, name, position, department, email, password, role) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [cleanNip, cleanName, cleanPosition, cleanDepartment, cleanEmail, hashedPassword, normalizedRole]
        );
        return res.redirect('/admin/users?message=' + encodeURIComponent('Pengguna berhasil ditambahkan.'));
    } catch (err) {
        console.error('Error in adminController.createUser:', err);
        return res.redirect('/admin/users?error=' + encodeURIComponent('Gagal menambahkan pengguna (NIP atau email mungkin sudah terdaftar).'));
    }
};

const deleteUser = async (req, res) => {
    try {
        await db.query("DELETE FROM users WHERE id = ? AND role != 'admin'", [req.params.id]);
        return res.redirect('/admin/users?message=' + encodeURIComponent('Pengguna berhasil dihapus.'));
    } catch (err) {
        console.error('Error in adminController.deleteUser:', err);
        return res.redirect('/admin/users?error=' + encodeURIComponent('Gagal menghapus pengguna.'));
    }
};

const getSettings = async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT id, office_name, latitude, longitude, radius_meters, clock_in_time, clock_out_time FROM office_settings ORDER BY id ASC LIMIT 1'
        );
        return res.render('admin/settings', {
            settings: rows[0] || null,
            success: req.query.success === '1' || Boolean(req.query.success),
            error: req.query.error || null,
            message: req.query.message || null
        });
    } catch (err) {
        console.error('Error in adminController.getSettings:', err);
        return res.status(500).send('Gagal memuat pengaturan kantor.');
    }
};

const updateSettings = async (req, res) => {
    const { office_name, latitude, longitude, radius_meters, clock_in_time, clock_out_time } = req.body;
    try {
        const [existing] = await db.query(
            'SELECT id FROM office_settings ORDER BY id ASC LIMIT 1'
        );
        if (existing.length > 0) {
            await db.query(
                `UPDATE office_settings
                 SET office_name = ?, latitude = ?, longitude = ?, radius_meters = ?, clock_in_time = ?, clock_out_time = ?
                 WHERE id = ?`,
                [office_name, latitude, longitude, radius_meters, clock_in_time, clock_out_time, existing[0].id]
            );
        } else {
            await db.query(
                `INSERT INTO office_settings (office_name, latitude, longitude, radius_meters, clock_in_time, clock_out_time)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [office_name, latitude, longitude, radius_meters, clock_in_time, clock_out_time]
            );
        }
        return res.redirect('/admin/settings?success=1');
    } catch (err) {
        console.error('Error in adminController.updateSettings:', err);
        return res.redirect('/admin/settings?error=' + encodeURIComponent('Gagal menyimpan pengaturan kantor.'));
    }
};

// PERBAIKAN: Gunakan const, bukan exports.
const exportExcel = async (req, res) => {
    try {
        const { targetMonth, rows } = await getMonthlyAttendance(req.query.month);
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet(`Absensi ${targetMonth}`);

        sheet.columns = [
            { header: 'Tanggal', key: 'date', width: 14 },
            { header: 'NIP', key: 'nip', width: 12 },
            { header: 'Nama Karyawan', key: 'name', width: 26 },
            { header: 'Jabatan', key: 'position', width: 26 },
            { header: 'Departemen', key: 'department', width: 18 },
            { header: 'Jam Masuk', key: 'clock_in', width: 14 },
            { header: 'Jam Pulang', key: 'clock_out', width: 14 },
            { header: 'Status', key: 'status', width: 15 }
        ];

        rows.forEach((r) => {
            sheet.addRow({
                ...r,
                date: new Date(r.date).toISOString().split('T')[0]
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="laporan-absensi-${targetMonth}.xlsx"`);

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        console.error('Error in adminController.exportExcel:', err);
        return res.status(500).send('Gagal mengekspor laporan Excel.');
    }
};

// PERBAIKAN: Gunakan const, bukan exports.
const exportPdf = async (req, res) => {
    try {
        const { targetMonth, rows } = await getMonthlyAttendance(req.query.month);
        const doc = new PDFDocument({ margin: 36, size: 'A4' });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="laporan-absensi-${targetMonth}.pdf"`);

        doc.pipe(res);
        doc.fontSize(15).text('LAPORAN KEHADIRAN KARYAWAN', { align: 'center' });
        doc.fontSize(11).text(`PT Kalinda Sukses Abadi — Periode ${targetMonth}`, { align: 'center' });
        doc.moveDown(1.5);
        doc.fontSize(9);

        rows.forEach((r, idx) => {
            const tgl = new Date(r.date).toISOString().split('T')[0];
            doc.text(
                `${idx + 1}. [${tgl}] ${r.nip} - ${r.name} (${r.department}) | Masuk: ${r.clock_in || '-'} | Pulang: ${r.clock_out || '-'} | ${r.status}`
            );
            doc.moveDown(0.3);
        });

        doc.end();
    } catch (err) {
        console.error('Error in adminController.exportPdf:', err);
        return res.status(500).send('Gagal mengekspor laporan PDF.');
    }
};

module.exports = {
    getDashboard,
    getUsers,
    createUser,
    deleteUser,
    getSettings,
    updateSettings,
    exportExcel,
    exportPdf
};
