const express = require('express');
const {
    recordSale, getAllSales, getSaleById, getMySales,
    getSalesStats, editSale, cancelSale, deleteSale
} = require('../controllers/salesController');
const { protect, authorize } = require('../middleware/auth');
const { ensureBranchAccess } = require('../middleware/branchCheck');
const { validateSale, handleValidationErrors } = require('../middleware/validation');

const router = express.Router();
router.use(protect);

router.get('/stats',    getSalesStats);
router.get('/my-sales', getMySales);

router.route('/')
    .get(getAllSales)
    .post(ensureBranchAccess, validateSale, handleValidationErrors, recordSale);

router.route('/:id')
    .get(getSaleById)
    .put(authorize('manager', 'director'), editSale)
    .delete(authorize('manager', 'director'), cancelSale);

// Hard delete (permanent)
router.delete('/:id/permanent', authorize('manager', 'director'), deleteSale);

module.exports = router;