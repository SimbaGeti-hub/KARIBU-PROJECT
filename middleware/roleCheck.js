const ErrorResponse = require('../utils/errorResponse');

// Check if user is a Director
exports.restrictToDirector = (req, res, next) => {
    if (req.user.role !== 'director') {
        return next(
            new ErrorResponse('This action is restricted to Directors only', 403)
        );
    }
    next();
};

// Check if user is a Manager or Director
exports.restrictToManagerOrDirector = (req, res, next) => {
    if (req.user.role !== 'director' && req.user.role !== 'manager') {
        return next(
            new ErrorResponse('This action is restricted to Managers and Directors only', 403)
        );
    }
    next();
};

// Check if user can access specific branch data
exports.checkBranchAccess = (req, res, next) => {
    // Directors can access all branches
    if (req.user.role === 'director') {
        return next();
    }

    // Get branch from request (params, body, or query)
    const requestedBranch = req.params.branchId || req.body.branch || req.query.branch;

    // If no branch specified in request, allow (will use user's branch)
    if (!requestedBranch) {
        return next();
    }

    // Check if user's branch matches requested branch
    if (req.user.branch.toString() !== requestedBranch.toString()) {
        return next(
            new ErrorResponse('You do not have access to this branch data', 403)
        );
    }

    next();
};

// Check if user can modify resource (must be creator or manager/director)
exports.checkResourceOwnership = (resourceUserId) => {
    return (req, res, next) => {
        // Directors and Managers can modify any resource
        if (req.user.role === 'director' || req.user.role === 'manager') {
            return next();
        }

        // Check if user is the creator
        if (resourceUserId.toString() !== req.user._id.toString()) {
            return next(
                new ErrorResponse('You do not have permission to modify this resource', 403)
            );
        }

        next();
    };
};