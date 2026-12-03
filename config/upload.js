const multer = require('multer');
const path = require('path');
const fs = require('fs');

function createUploader(subFolder) {
    const dir = path.join(__dirname, '..', 'public', 'uploads', subFolder);
    fs.mkdirSync(dir, { recursive: true });

    const storage = multer.diskStorage({
        destination: (req, file, cb) => cb(null, dir),
        filename: (req, file, cb) => {
            const extMap = {
                'image/jpeg': '.jpg',
                'image/jpg': '.jpg',
                'image/png': '.png',
                'image/webp': '.webp',
                'application/pdf': '.pdf'
            };
            const ext = path.extname(file.originalname).toLowerCase() || extMap[file.mimetype] || '.jpg';
            const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
            cb(null, uniqueName);
        }
    });

    return multer({
        storage,
        limits: { fileSize: 5 * 1024 * 1024 },
        fileFilter: (req, file, cb) => {
            const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
            if (allowedMimes.includes(file.mimetype)) {
                return cb(null, true);
            }
            cb(new Error('Format file tidak didukung: ' + file.mimetype));
        }
    });
}

module.exports = {
    uploadSelfie: createUploader('selfies'),
    uploadLeave: createUploader('leaves')
};