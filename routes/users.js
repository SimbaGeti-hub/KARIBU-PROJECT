const express = require('express');
const {
    getAllUsers,
    getUser,
    updateUser,
    toggleUserStatus,
    deleteUser,
    getProfile,
    updateProfile,
    changePassword
} = require('../controllers/userController');

const router = express.Router();

const { protect, authorize } = require('../middleware/auth');

// Protect all routes
router.use(protect);

// Profile routes (accessible to all authenticated users)
router.route('/profile')
    .get(getProfile)
    .put(updateProfile);

router.put('/change-password', changePassword);

// User management routes (Director only)
router.use(authorize('director'));

router.route('/')
    .get(getAllUsers);

router.route('/:id')
    .get(getUser)
    .put(updateUser)
    .delete(deleteUser);

router.route('/:id/toggle-status')
    .put(toggleUserStatus);

module.exports = router;