const bcrypt = require('bcryptjs');
const db = require('../config/db');
const calculateDistance = require('../utils/haversine');


exports.getUserDashboard = async (req, res) => {
    const userId = req.session.user.id;
    const today = new Date().toISOString().split('T')[0];

    const [todayAbsen] = await db.query('SELECT * FROM attendances WHERE user_id = ? AND date = ?', [userId, today]);
    const [history] = await db.query('SELECT * FROM attendances WHERE user_id = ? ORDER BY date DESC LIMIT 14', [userId]);
    const [settings] = await db.query('SELECT * FROM office_settings WHERE id = 1');

    res.render('user/dashboard', {
        user: req.session.user,
        todayAbsen: todayAbsen[0] || null,
        history,
        settings: settings[0]
    });
};

function formatLocalDate(dateObj = new Date()) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatLocalTime(dateObj = new Date()) {
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    const seconds = String(dateObj.getSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

function normalizeTime(timeStr) {
    if (!timeStr) return '00:00:00';
    return timeStr.length === 5 ? `${timeStr}:00` : timeStr.slice(0, 8);
}

exports.submitAttendance = async (req, res) => {
    const { type, latitude, longitude } = req.body;
    const userId = req.session.user.id;
    const photoPath = req.file ? `/uploads/selfies/${req.file.filename}` : null;

    if (!['in', 'out'].includes(type)) {
        return res.status(400).json({ success: false, message: 'Tipe absensi tidak valid.' });
    }

    if (!latitude || !longitude) {
        return res.status(400).json({
            success: false,
            message: 'Koordinat GPS tidak terbaca. Aktifkan lokasi perangkat Anda.'
        });
    }

    if (!photoPath) {
        return res.status(400).json({
            success: false,
            message: 'Foto selfie tidak diterima server. Pastikan kamera aktif dan foto sudah diambil.'
        });
    }

    // Aktifkan blok ini jika foto selfie wajib diisi:
    // if (!photoPath) {
    //     return res.status(400).json({ success: false, message: 'Foto selfie wajib diambil sebelum absen.' });
    // }

    try {
        const [settingRows] = await db.query('SELECT * FROM office_settings WHERE id = 1');
        if (!settingRows.length) {
            return res.status(400).json({ success: false, message: 'Pengaturan kantor belum dikonfigurasi.' });
        }

        const office = settingRows[0];
        const parsedLat = parseFloat(latitude);
        const parsedLng = parseFloat(longitude);

        if (Number.isNaN(parsedLat) || Number.isNaN(parsedLng)) {
            return res.status(400).json({ success: false, message: 'Format koordinat GPS tidak valid.' });
        }

        const distance = calculateDistance(
            parsedLat,
            parsedLng,
            parseFloat(office.latitude),
            parseFloat(office.longitude)
        );

        if (distance > office.radius_meters) {
            return res.status(400).json({
                success: false,
                message: `Anda berada di luar jangkauan kantor (${distance} meter dari titik kantor. Maksimal ${office.radius_meters} meter).`
            });
        }

        const now = new Date();
        const today = formatLocalDate(now);
        const currentTime = formatLocalTime(now);
        const clockInLimit = normalizeTime(office.clock_in_time);
        const clockOutLimit = normalizeTime(office.clock_out_time);

        const [existing] = await db.query(
            'SELECT * FROM attendances WHERE user_id = ? AND date = ?',
            [userId, today]
        );

        if (type === 'in') {
            if (existing.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Anda sudah melakukan absen masuk hari ini.'
                });
            }

            const status = currentTime > clockInLimit ? 'Terlambat' : 'Tepat Waktu';

            await db.query(
                `INSERT INTO attendances (user_id, date, clock_in, lat_in, lng_in, photo_in, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [userId, today, currentTime, parsedLat, parsedLng, photoPath, status]
            );

            return res.json({
                success: true,
                message: `Absen Masuk berhasil pada ${currentTime} (${status}).`
            });
        }

        if (type === 'out') {
            if (existing.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Anda belum melakukan absen masuk hari ini.'
                });
            }

            if (existing[0].clock_out) {
                return res.status(400).json({
                    success: false,
                    message: 'Anda sudah melakukan absen pulang hari ini.'
                });
            }

            // Absen pulang hanya bisa dilakukan mulai jam pulang yang ditentukan admin
            if (currentTime < clockOutLimit) {
                return res.status(400).json({
                    success: false,
                    message: `Belum waktunya absen pulang. Absen pulang baru dibuka mulai pukul ${clockOutLimit.slice(0, 5)} WIB.`
                });
            }

            await db.query(
                `UPDATE attendances
                 SET clock_out = ?, lat_out = ?, lng_out = ?, photo_out = ?
                 WHERE id = ?`,
                [currentTime, parsedLat, parsedLng, photoPath, existing[0].id]
            );

            return res.json({
                success: true,
                message: `Absen Pulang berhasil pada ${currentTime}.`
            });
        }
    } catch (err) {
        console.error(err);
        return res.status(500).json({ success: false, message: 'Terjadi kesalahan sistem.' });
    }
};

exports.getProfile = async (req, res) => {
    const [rows] = await db.query(
        'SELECT id, nip, name, position, department, email FROM users WHERE id = ?',
        [req.session.user.id]
    );
    res.render('user/profile', {
        profile: rows[0],
        message: req.query.msg || null,
        error: req.query.err || null
    });
};

exports.updateProfile = async (req, res) => {
    const { name, email } = req.body;
    try {
        await db.query('UPDATE users SET name = ?, email = ? WHERE id = ?', [name, email, req.session.user.id]);
        req.session.user.name = name;
        req.session.user.email = email;
        res.redirect('/user/profile?msg=' + encodeURIComponent('Profil berhasil diperbarui.'));
    } catch (err) {
        res.redirect('/user/profile?err=' + encodeURIComponent('Gagal memperbarui profil (email mungkin sudah dipakai).'));
    }
};

exports.changePassword = async (req, res) => {
    const { current_password, new_password } = req.body;
    const [rows] = await db.query('SELECT password FROM users WHERE id = ?', [req.session.user.id]);
    const valid = await bcrypt.compare(current_password, rows[0].password);

    if (!valid) {
        return res.redirect('/user/profile?err=' + encodeURIComponent('Password saat ini salah.'));
    }
    if (!new_password || new_password.length < 6) {
        return res.redirect('/user/profile?err=' + encodeURIComponent('Password baru minimal 6 karakter.'));
    }

    const hashed = await bcrypt.hash(new_password, 10);
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, req.session.user.id]);
    res.redirect('/user/profile?msg=' + encodeURIComponent('Password berhasil diganti.'));
};