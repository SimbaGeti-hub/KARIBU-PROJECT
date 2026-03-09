const User = require('../models/User');
const ErrorResponse = require('../utils/errorResponse');
const sendEmail = require('../utils/sendEmail');
const crypto = require('crypto');

// @desc    Send invitation to new user
// @route   POST /api/auth/invite
// @access  Private (Director only)
exports.inviteUser = async (req, res, next) => {
    try {
        const { email, role, branch, firstName, lastName } = req.body;

        console.log('🔄 Invitation request:', { email, role, branch });

        // Check if user is director
        if (req.user.role !== 'director') {
            return next(new ErrorResponse('Only directors can invite users', 403));
        }

        // Validate required fields
        if (!email || !role || !firstName || !lastName) {
            return next(new ErrorResponse('Please provide email, role, first name and last name', 400));
        }

        // Validate role
        const validRoles = ['manager', 'attendant'];
        if (!validRoles.includes(role)) {
            return next(new ErrorResponse('Can only invite managers and attendants', 400));
        }

        // Validate branch for manager and attendant
        if (!branch) {
            return next(new ErrorResponse('Branch is required', 400));
        }

        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return next(new ErrorResponse('User with this email already exists', 400));
        }

        // Create inactive user with invitation token
        const user = new User({
            firstName,
            lastName,
            email,
            password: crypto.randomBytes(16).toString('hex'), // Temporary password
            phone: 'pending', // Will be updated during registration
            role,
            branch,
            isActive: false,
            invitedBy: req.user.id,
            invitedAt: new Date()
        });

        // Generate invitation token
        const invitationToken = user.getInvitationToken();

        await user.save({ validateBeforeSave: false });

        // Create invitation URL
        const invitationUrl = `${req.protocol}://${req.get('host')}/html/complete-registration.html?token=${invitationToken}`;

        const message = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                    <h1 style="color: white; margin: 0;">Karibu Groceries</h1>
                </div>
                <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-radius: 0 0 10px 10px;">
                    <h2 style="color: #1f2937; margin-top: 0;">Welcome to Karibu Groceries!</h2>
                    <p style="color: #6b7280; font-size: 16px; line-height: 1.6;">Hello <strong>${firstName}</strong>,</p>
                    <p style="color: #6b7280; font-size: 16px; line-height: 1.6;">
                        You have been invited by <strong>${req.user.firstName} ${req.user.lastName}</strong> to join Karibu Groceries as a <strong style="color: #10b981;">${role}</strong>.
                    </p>
                    <p style="color: #6b7280; font-size: 16px; line-height: 1.6;">
                        Please click the button below to complete your registration:
                    </p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${invitationUrl}" style="background: #10b981; color: white; padding: 14px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: 600; font-size: 16px;">Complete Registration</a>
                    </div>
                    <p style="color: #9ca3af; font-size: 14px; line-height: 1.6;">
                        Or copy and paste this link in your browser:
                    </p>
                    <p style="background: #f3f4f6; padding: 12px; border-radius: 6px; word-break: break-all; font-size: 13px; color: #6b7280;">
                        ${invitationUrl}
                    </p>
                    <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin-top: 20px; border-radius: 4px;">
                        <p style="color: #92400e; margin: 0; font-size: 14px;">
                            <strong>Note:</strong> This invitation link will expire in 24 hours.
                        </p>
                    </div>
                    <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
                        Best regards,<br>
                        <strong>Karibu Groceries Team</strong>
                    </p>
                </div>
                <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
                    <p>© ${new Date().getFullYear()} Karibu Groceries. All rights reserved.</p>
                </div>
            </div>
        `;

        try {
            await sendEmail({
                email: user.email,
                subject: 'Invitation to Join Karibu Groceries',
                message
            });

            console.log('✅ Invitation sent to:', email);

            res.status(200).json({
                success: true,
                message: 'Invitation sent successfully',
                data: {
                    email: user.email,
                    role: user.role,
                    invitedAt: user.invitedAt
                }
            });
        } catch (error) {
            console.error('❌ Email send error:', error);
            
            // Delete user if email fails
            await User.findByIdAndDelete(user._id);

            return next(new ErrorResponse('Email could not be sent. Please check your email configuration.', 500));
        }

    } catch (error) {
        console.error('❌ Invite user error:', error);
        next(error);
    }
};

// @desc    Complete registration via invitation
// @route   POST /api/auth/complete-registration/:token
// @access  Public
exports.completeRegistration = async (req, res, next) => {
    try {
        const { password, phone } = req.body;

        console.log('🔄 Complete registration attempt');

        // Get hashed token
        const invitationToken = crypto
            .createHash('sha256')
            .update(req.params.token)
            .digest('hex');

        const user = await User.findOne({
            invitationToken,
            invitationExpires: { $gt: Date.now() }
        }).populate('branch', 'name code');

        if (!user) {
            return next(new ErrorResponse('Invalid or expired invitation token', 400));
        }

        // Validate password
        if (!password || password.length < 8) {
            return next(new ErrorResponse('Password must be at least 8 characters', 400));
        }

        // Validate phone
        const phoneRegex = /^(\+256|0)[0-9]{9}$/;
        if (!phone || !phoneRegex.test(phone.replace(/\s/g, ''))) {
            return next(new ErrorResponse('Please provide a valid phone number', 400));
        }

        // Update user
        user.password = password;
        user.phone = phone;
        user.isActive = true;
        user.activatedAt = new Date();
        user.invitationToken = undefined;
        user.invitationExpires = undefined;

        // Skip validators since email was already validated at invite time
        await user.save({ validateBeforeSave: false });

        console.log('✅ Registration completed:', user.email);

        // Generate token
        const token = user.getSignedJwtToken();

        // Prepare response data
        const userResponse = {
            _id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            branch: user.branch,
            isActive: user.isActive
        };

        res.status(200).json({
            success: true,
            token,
            user: userResponse
        });

    } catch (error) {
        console.error('❌ Complete registration error:', error);
        next(error);
    }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        console.log('🔄 Login attempt:', { email });

        if (!email || !password) {
            return next(new ErrorResponse('Please provide email and password', 400));
        }

        const user = await User.findOne({ email })
            .select('+password')
            .populate('branch', 'name code location');

        if (!user) {
            console.log('❌ User not found:', email);
            return next(new ErrorResponse('Invalid credentials', 401));
        }

        // Check if user is active
        if (!user.isActive) {
            return next(new ErrorResponse('Your account is inactive. Please contact administrator.', 401));
        }

        const isMatch = await user.matchPassword(password);

        if (!isMatch) {
            console.log('❌ Password mismatch for:', email);
            return next(new ErrorResponse('Invalid credentials', 401));
        }

        // Update last login
        user.lastLogin = new Date();
        await user.save({ validateBeforeSave: false });

        console.log('✅ Login successful:', { id: user._id, email: user.email, role: user.role });

        const token = user.getSignedJwtToken();

        const userResponse = {
            _id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            branch: user.branch,
            employeeId: user.employeeId,
            isActive: user.isActive,
            isSuperAdmin: user.isSuperAdmin
        };

        res.status(200).json({
            success: true,
            token,
            user: userResponse
        });

    } catch (error) {
        console.error('❌ Login error:', error);
        next(error);
    }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id).populate('branch', 'name code location');

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Logout user
// @route   GET /api/auth/logout
// @access  Private
exports.logout = async (req, res, next) => {
    res.status(200).json({
        success: true,
        data: {}
    });
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res, next) => {
    try {
        const user = await User.findOne({ email: req.body.email });

        if (!user) {
            return next(new ErrorResponse('User not found with this email', 404));
        }

        // Get reset token
        const resetToken = user.getResetPasswordToken();

        await user.save({ validateBeforeSave: false });

        // Create reset URL
        const resetUrl = `${req.protocol}://${req.get('host')}/html/reset-password.html?token=${resetToken}`;

        const message = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                    <h1 style="color: white; margin: 0;">Karibu Groceries</h1>
                </div>
                <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-radius: 0 0 10px 10px;">
                    <h2 style="color: #1f2937; margin-top: 0;">Password Reset Request</h2>
                    <p style="color: #6b7280; font-size: 16px; line-height: 1.6;">
                        You are receiving this email because you (or someone else) has requested to reset your password.
                    </p>
                    <p style="color: #6b7280; font-size: 16px; line-height: 1.6;">
                        Please click the button below to reset your password:
                    </p>
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${resetUrl}" style="background: #10b981; color: white; padding: 14px 30px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: 600; font-size: 16px;">Reset Password</a>
                    </div>
                    <p style="color: #9ca3af; font-size: 14px; line-height: 1.6;">
                        Or copy and paste this link in your browser:
                    </p>
                    <p style="background: #f3f4f6; padding: 12px; border-radius: 6px; word-break: break-all; font-size: 13px; color: #6b7280;">
                        ${resetUrl}
                    </p>
                    <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin-top: 20px; border-radius: 4px;">
                        <p style="color: #92400e; margin: 0; font-size: 14px;">
                            <strong>Note:</strong> This link will expire in 10 minutes.
                        </p>
                    </div>
                    <p style="color: #6b7280; font-size: 14px; margin-top: 20px;">
                        If you did not request this, please ignore this email.
                    </p>
                </div>
            </div>
        `;

        try {
            await sendEmail({
                email: user.email,
                subject: 'Password Reset Request - Karibu Groceries',
                message
            });

            res.status(200).json({
                success: true,
                data: 'Email sent'
            });
        } catch (error) {
            console.error(error);
            user.resetPasswordToken = undefined;
            user.resetPasswordExpire = undefined;

            await user.save({ validateBeforeSave: false });

            return next(new ErrorResponse('Email could not be sent', 500));
        }
    } catch (error) {
        next(error);
    }
};

// @desc    Reset password
// @route   PUT /api/auth/reset-password/:resettoken
// @access  Public
exports.resetPassword = async (req, res, next) => {
    try {
        // Get hashed token
        const resetPasswordToken = crypto
            .createHash('sha256')
            .update(req.params.resettoken)
            .digest('hex');

        const user = await User.findOne({
            resetPasswordToken,
            resetPasswordExpire: { $gt: Date.now() }
        });

        if (!user) {
            return next(new ErrorResponse('Invalid or expired token', 400));
        }

        // Set new password
        user.password = req.body.password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save();

        // Generate token
        const token = user.getSignedJwtToken();

        res.status(200).json({
            success: true,
            token
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update user details
// @route   PUT /api/auth/update-details
// @access  Private
exports.updateDetails = async (req, res, next) => {
    try {
        const fieldsToUpdate = {
            firstName: req.body.firstName,
            lastName: req.body.lastName,
            email: req.body.email,
            phone: req.body.phone
        };

        const user = await User.findByIdAndUpdate(req.user.id, fieldsToUpdate, {
            new: true,
            runValidators: true
        });

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update password
// @route   PUT /api/auth/update-password
// @access  Private
exports.updatePassword = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id).select('+password');

        // Check current password
        if (!(await user.matchPassword(req.body.currentPassword))) {
            return next(new ErrorResponse('Password is incorrect', 401));
        }

        user.password = req.body.newPassword;
        await user.save();

        const token = user.getSignedJwtToken();

        res.status(200).json({
            success: true,
            token
        });
    } catch (error) {
        next(error);
    }
};



// @desc    Verify invitation token (to pre-fill the form)
// @route   GET /api/auth/verify-invitation/:token
// @access  Public
exports.verifyInvitation = async (req, res, next) => {
    try {
        const invitationToken = crypto
            .createHash('sha256')
            .update(req.params.token)
            .digest('hex');

        const user = await User.findOne({
            invitationToken,
            invitationExpires: { $gt: Date.now() }
        }).populate('branch', 'name code');

        if (!user) {
            return next(new ErrorResponse('Invalid or expired invitation token', 400));
        }

        res.status(200).json({
            success: true,
            data: {
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                role: user.role,
                branch: user.branch
            }
        });
    } catch (error) {
        next(error);
    }
};