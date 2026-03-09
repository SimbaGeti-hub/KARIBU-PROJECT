const User = require('../models/User');
const ErrorResponse = require('../utils/errorResponse');

// @desc    Get all users
// @route   GET /api/users
// @access  Private (Director only)
exports.getAllUsers = async (req, res, next) => {
    try {
        const users = await User.find()
            .populate('branch', 'name code')
            .populate('invitedBy', 'firstName lastName email')
            .select('-password')
            .sort('-createdAt');

        res.status(200).json({
            success: true,
            count: users.length,
            data: users
        });
    } catch (error) {
        console.error('Error in getAllUsers:', error);
        next(error);
    }
};

// @desc    Get single user
// @route   GET /api/users/:id
// @access  Private (Director only)
exports.getUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id)
            .populate('branch', 'name code location')
            .populate('invitedBy', 'firstName lastName email')
            .select('-password');

        if (!user) {
            return next(new ErrorResponse('User not found', 404));
        }

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        console.error('Error in getUser:', error);
        next(error);
    }
};

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private (Director only)
exports.updateUser = async (req, res, next) => {
    try {
        // Don't allow password updates through this route
        if (req.body.password) {
            return next(new ErrorResponse('Use change password route to update password', 400));
        }

        const fieldsToUpdate = {
            firstName: req.body.firstName,
            lastName: req.body.lastName,
            email: req.body.email,
            phone: req.body.phone,
            role: req.body.role,
            branch: req.body.branch,
            employeeId: req.body.employeeId
        };

        // Remove undefined fields
        Object.keys(fieldsToUpdate).forEach(key => 
            fieldsToUpdate[key] === undefined && delete fieldsToUpdate[key]
        );

        const user = await User.findByIdAndUpdate(
            req.params.id,
            fieldsToUpdate,
            {
                new: true,
                runValidators: true
            }
        ).populate('branch', 'name code');

        if (!user) {
            return next(new ErrorResponse('User not found', 404));
        }

        res.status(200).json({
            success: true,
            message: 'User updated successfully',
            data: user
        });
    } catch (error) {
        console.error('Error in updateUser:', error);
        next(error);
    }
};

// @desc    Activate/Deactivate user
// @route   PUT /api/users/:id/toggle-status
// @access  Private (Director only)
exports.toggleUserStatus = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return next(new ErrorResponse('User not found', 404));
        }

        // Prevent deactivating super admin
        if (user.isSuperAdmin) {
            return next(new ErrorResponse('Cannot deactivate super admin', 403));
        }

        // Prevent deactivating yourself
        if (user._id.toString() === req.user.id) {
            return next(new ErrorResponse('You cannot deactivate your own account', 400));
        }

        user.isActive = !user.isActive;
        await user.save({ validateBeforeSave: false });

        res.status(200).json({
            success: true,
            message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
            data: {
                _id: user._id,
                email: user.email,
                isActive: user.isActive
            }
        });
    } catch (error) {
        console.error('Error in toggleUserStatus:', error);
        next(error);
    }
};

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private (Director only)
exports.deleteUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return next(new ErrorResponse('User not found', 404));
        }

        // Prevent deleting super admin
        if (user.isSuperAdmin) {
            return next(new ErrorResponse('Cannot delete super admin', 403));
        }

        // Prevent deleting yourself
        if (user._id.toString() === req.user.id) {
            return next(new ErrorResponse('You cannot delete your own account', 400));
        }

        await user.deleteOne();

        res.status(200).json({
            success: true,
            message: 'User deleted successfully',
            data: {}
        });
    } catch (error) {
        console.error('Error in deleteUser:', error);
        next(error);
    }
};

// @desc    Get current user profile
// @route   GET /api/users/profile
// @access  Private
exports.getProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id)
            .populate('branch', 'name code location')
            .select('-password');

        if (!user) {
            return next(new ErrorResponse('User not found', 404));
        }

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        console.error('Error in getProfile:', error);
        next(error);
    }
};

// @desc    Update current user profile
// @route   PUT /api/users/profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
    try {
        const fieldsToUpdate = {
            firstName: req.body.firstName,
            lastName: req.body.lastName,
            email: req.body.email,
            phone: req.body.phone,
            address: req.body.address
        };

        // Remove undefined fields
        Object.keys(fieldsToUpdate).forEach(
            key => fieldsToUpdate[key] === undefined && delete fieldsToUpdate[key]
        );

        const user = await User.findByIdAndUpdate(
            req.user.id, 
            fieldsToUpdate, 
            {
                new: true,
                runValidators: true
            }
        )
        .populate('branch', 'name code location')
        .select('-password');

        if (!user) {
            return next(new ErrorResponse('User not found', 404));
        }

        res.status(200).json({
            success: true,
            message: 'Profile updated successfully',
            data: user
        });
    } catch (error) {
        console.error('Error in updateProfile:', error);
        next(error);
    }
};

// @desc    Change password
// @route   PUT /api/users/change-password
// @access  Private
exports.changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;

        // Validate input
        if (!currentPassword || !newPassword) {
            return next(new ErrorResponse('Please provide current password and new password', 400));
        }

        // Validate new password length
        if (newPassword.length < 6) {
            return next(new ErrorResponse('New password must be at least 6 characters', 400));
        }

        const user = await User.findById(req.user.id).select('+password');

        if (!user) {
            return next(new ErrorResponse('User not found', 404));
        }

        // Check current password
        const isMatch = await user.matchPassword(currentPassword);
        
        if (!isMatch) {
            return next(new ErrorResponse('Current password is incorrect', 401));
        }

        // Set new password
        user.password = newPassword;
        await user.save();

        res.status(200).json({
            success: true,
            message: 'Password changed successfully'
        });
    } catch (error) {
        console.error('Error in changePassword:', error);
        next(error);
    }
};