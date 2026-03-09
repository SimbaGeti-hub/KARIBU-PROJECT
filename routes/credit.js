const express = require('express');
const {
    recordCreditSale, getAllCredits, getCreditById,
    recordPayment, clearCredit, deleteCredit,
    getOverdueCredits, getCreditStats
} = require('../controllers/creditController');
const { protect, authorize } = require('../middleware/auth');
const { ensureBranchAccess } = require('../middleware/branchCheck');
const { validateCredit, validatePayment, handleValidationErrors } = require('../middleware/validation');

const router = express.Router();
router.use(protect);

router.get('/overdue', getOverdueCredits);
router.get('/stats',   getCreditStats);

router.route('/')
    .get(getAllCredits)
    .post(ensureBranchAccess, validateCredit, handleValidationErrors, recordCreditSale);

router.route('/:id').get(getCreditById);

router.post('/:id/payment', validatePayment, handleValidationErrors, recordPayment);
router.post('/:id/clear',   authorize('manager', 'director'), clearCredit);
router.delete('/:id/permanent', authorize('manager', 'director'), deleteCredit);

module.exports = router;