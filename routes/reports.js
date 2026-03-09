const express = require('express');
const {
    getSalesReport,
    getInventoryReport,
    getCreditReport,
    getPerformanceReport,
    exportReport
} = require('../controllers/reportsController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(protect);

router.get('/sales', getSalesReport);
router.get('/inventory', getInventoryReport);
router.get('/credit', getCreditReport);
router.get('/performance', authorize('manager', 'director'), getPerformanceReport);
router.post('/export', exportReport);

module.exports = router;