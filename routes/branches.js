const express = require('express');
const {
    createBranch,
    getAllBranches,
    getBranchById,
    updateBranch,
    deleteBranch
} = require('../controllers/branchController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router
    .route('/')
    .get(protect, getAllBranches)
    .post(protect, authorize('director'), createBranch);

router
    .route('/:id')
    .get(protect, getBranchById)
    .put(protect, authorize('director'), updateBranch)
    .delete(protect, authorize('director'), deleteBranch);

module.exports = router;