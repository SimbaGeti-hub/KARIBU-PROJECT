const express = require('express');
const {
    addProduce,
    getAllProduce,
    getProduceById,
    updateProduce,
    deleteProduce,
    getProduceStats
} = require('../controllers/produceController');
const { protect, authorize } = require('../middleware/auth');
const { checkBranchAccess } = require('../middleware/roleCheck');
const { verifyBranch, ensureBranchAccess } = require('../middleware/branchCheck');
const { validateProduce, handleValidationErrors } = require('../middleware/validation');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Stats route (must be before /:id route)
router.get('/stats', getProduceStats);

// Main routes
router
    .route('/')
    .get(getAllProduce)
    .post(
        authorize('manager', 'director'),
        ensureBranchAccess,
        verifyBranch,
        validateProduce,
        handleValidationErrors,
        addProduce
    );

router
    .route('/:id')
    .get(getProduceById)
    .put(authorize('manager', 'director'), checkBranchAccess, updateProduce)
    .delete(authorize('director'), deleteProduce);

module.exports = router;