const asyncHandler = require('../utils/asyncHandler');
const ErrorResponse = require('../utils/errorResponse');
const Branch = require('../models/Branch');
const { formatPhone } = require('../utils/validators');

// @desc    Create new branch
// @route   POST /api/branches
// @access  Private (Director only)
const createBranch = asyncHandler(async (req, res, next) => {
    const { contact } = req.body;

    // Format phone number
    if (contact && contact.phone) {
        req.body.contact.phone = formatPhone(contact.phone);
    }

    const branch = await Branch.create(req.body);

    res.status(201).json({
        success: true,
        message: 'Branch created successfully',
        data: branch
    });
});

// @desc    Get all branches
// @route   GET /api/branches
// @access  Private
const getAllBranches = asyncHandler(async (req, res, next) => {
    let query = {};

    // Filter by status
    if (req.query.status) {
        query.status = req.query.status;
    }

    const branches = await Branch.find(query)
        .populate('manager', 'firstName lastName email phone')
        .sort('name');

    res.status(200).json({
        success: true,
        count: branches.length,
        data: branches
    });
});

// @desc    Get single branch
// @route   GET /api/branches/:id
// @access  Private
const getBranchById = asyncHandler(async (req, res, next) => {
    const branch = await Branch.findById(req.params.id)
        .populate('manager', 'firstName lastName email phone employeeId');

    if (!branch) {
        return next(new ErrorResponse(`Branch not found with id of ${req.params.id}`, 404));
    }

    res.status(200).json({
        success: true,
        data: branch
    });
});

// @desc    Update branch
// @route   PUT /api/branches/:id
// @access  Private (Director only)
const updateBranch = asyncHandler(async (req, res, next) => {
    // Format phone if provided
    if (req.body.contact && req.body.contact.phone) {
        req.body.contact.phone = formatPhone(req.body.contact.phone);
    }

    const branch = await Branch.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true
    });

    if (!branch) {
        return next(new ErrorResponse(`Branch not found with id of ${req.params.id}`, 404));
    }

    res.status(200).json({
        success: true,
        message: 'Branch updated successfully',
        data: branch
    });
});

// @desc    Delete branch
// @route   DELETE /api/branches/:id
// @access  Private (Director only)
const deleteBranch = asyncHandler(async (req, res, next) => {
    const branch = await Branch.findById(req.params.id);

    if (!branch) {
        return next(new ErrorResponse(`Branch not found with id of ${req.params.id}`, 404));
    }

    await branch.deleteOne();

    res.status(200).json({
        success: true,
        message: 'Branch deleted successfully',
        data: {}
    });
});

// Export all functions
module.exports = {
    createBranch,
    getAllBranches,
    getBranchById,
    updateBranch,
    deleteBranch
};