const express = require('express');
const session = require('express-session');
require('dotenv').config();

const authController = require('./controllers/authController');
const adminController = require('./controllers/adminController');
const attendanceController = require('./controllers/attendanceController');
const leaveController = require('./controllers/leaveController');
const { uploadSelfie, uploadLeave } = require('./config/upload');
const { isAuthenticated, isAdmin } = require('./middleware/authMiddleware');

const app = express();
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false
}));

// Auth
app.get('/', (req, res) => res.redirect('/login'));
app.get('/login', authController.getLogin);
app.post('/login', authController.postLogin);
app.get('/logout', authController.logout);

// Admin
app.get('/admin/dashboard', isAuthenticated, isAdmin, adminController.getDashboard);
app.get('/admin/users', isAuthenticated, isAdmin, adminController.getUsers);
app.post('/admin/users', isAuthenticated, isAdmin, adminController.createUser);
app.post('/admin/users/delete/:id', isAuthenticated, isAdmin, adminController.deleteUser);
app.get('/admin/settings', isAuthenticated, isAdmin, adminController.getSettings);
app.post('/admin/settings', isAuthenticated, isAdmin, adminController.updateSettings);
app.get('/admin/export/excel', isAuthenticated, isAdmin, adminController.exportExcel);
app.get('/admin/export/pdf', isAuthenticated, isAdmin, adminController.exportPdf);
app.get('/admin/leaves', isAuthenticated, isAdmin, leaveController.getAdminLeaves);
app.post('/admin/leaves/:id/status', isAuthenticated, isAdmin, leaveController.updateLeaveStatus);

// User
app.get('/user/dashboard', isAuthenticated, attendanceController.getUserDashboard);
app.post('/user/absen', isAuthenticated, uploadSelfie.single('photo'), attendanceController.submitAttendance);
app.get('/user/leaves', isAuthenticated, leaveController.getUserLeaves);
app.post('/user/leaves', isAuthenticated, uploadLeave.single('attachment'), leaveController.createLeave);
app.get('/user/profile', isAuthenticated, attendanceController.getProfile);
app.post('/user/profile', isAuthenticated, attendanceController.updateProfile);
app.post('/user/change-password', isAuthenticated, attendanceController.changePassword);

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const https = require('https');
const fs = require('fs');

app.listen(PORT, () => console.log(`Server berjalan di http://localhost:${PORT}`));