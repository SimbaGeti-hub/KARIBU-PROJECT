const ErrorResponse = require('../utils/errorResponse');
const Branch = require('../models/Branch');

// Verify branch exists and is active
exports.verifyBranch = async (req, res, next) => {
    try {
        const branchId = req.params.branchId || req.body.branch || req.query.branch;

        if (!branchId) {
            return next();
        }

        const branch = await Branch.findById(branchId);

        if (!branch) {
            return next(new ErrorResponse('Branch not found', 404));
        }

        if (branch.status !== 'active') {
            return next(new ErrorResponse('This branch is not active', 400));
        }

        req.branch = branch;
        next();
    } catch (error) {
        return next(new ErrorResponse('Invalid branch ID', 400));
    }
};

// Ensure user's branch or allow all for directors
exports.ensureBranchAccess = (req, res, next) => {
    // Directors can access all branches
    if (req.user.role === 'director') {
        return next();
    }

    // Set branch to user's branch if not specified
    if (!req.body.branch && !req.params.branchId && !req.query.branch) {
        req.body.branch = req.user.branch;
        req.query.branch = req.user.branch;
    }

    next();
};