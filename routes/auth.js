const express = require('express');
const {
    login,
    logout,
    getMe,
    forgotPassword,
    resetPassword,
    updateDetails,
    updatePassword,
    inviteUser,
    completeRegistration,
    verifyInvitation
} = require('../controllers/authController');

const router = express.Router();

const { protect, authorize } = require('../middleware/auth');

// Public routes
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.put('/reset-password/:resettoken', resetPassword);
router.post('/complete-registration/:token', completeRegistration);
router.get('/verify-invitation/:token', verifyInvitation);

// Protected routes
router.get('/logout', protect, logout);
router.get('/me', protect, getMe);
router.put('/update-details', protect, updateDetails);
router.put('/update-password', protect, updatePassword);

// Director only routes
router.post('/invite', protect, authorize('director'), inviteUser);

module.exports = router;