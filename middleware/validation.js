const { body, validationResult } = require('express-validator');
const ErrorResponse = require('../utils/errorResponse');
const { validateNIN, validatePhone, validateEmail } = require('../utils/validators');

// Handle validation errors
exports.handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
        const errorMessages = errors.array().map(error => error.msg);
        return next(new ErrorResponse(errorMessages.join(', '), 400));
    }
    
    next();
};

// Validate user registration
exports.validateRegister = [
    body('firstName')
        .trim()
        .notEmpty().withMessage('First name is required')
        .isLength({ min: 2 }).withMessage('First name must be at least 2 characters'),
    
    body('lastName')
        .trim()
        .notEmpty().withMessage('Last name is required')
        .isLength({ min: 2 }).withMessage('Last name must be at least 2 characters'),
    
    body('email')
        .trim()
        .notEmpty().withMessage('Email is required')
        .isEmail().withMessage('Please provide a valid email')
        .normalizeEmail(),
    
    body('phone')
        .trim()
        .notEmpty().withMessage('Phone number is required')
        .custom(value => {
            if (!validatePhone(value)) {
                throw new Error('Please provide a valid Uganda phone number');
            }
            return true;
        }),
    
    body('username')
        .trim()
        .notEmpty().withMessage('Username is required')
        .isLength({ min: 3 }).withMessage('Username must be at least 3 characters')
        .matches(/^[a-zA-Z0-9_]+$/).withMessage('Username can only contain letters, numbers, and underscores'),
    
    body('password')
        .notEmpty().withMessage('Password is required')
        .isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    
    body('role')
        .notEmpty().withMessage('Role is required')
        .isIn(['director', 'manager', 'attendant']).withMessage('Invalid role')
];

// Validate user login
exports.validateLogin = [
    body('username')
        .trim()
        .notEmpty().withMessage('Username is required'),
    
    body('password')
        .notEmpty().withMessage('Password is required'),
    
    body('role')
        .notEmpty().withMessage('Role is required')
        .isIn(['director', 'manager', 'attendant']).withMessage('Invalid role'),
    
    body('branch')
        .custom((value, { req }) => {
            if (req.body.role !== 'director' && !value) {
                throw new Error('Branch is required for managers and attendants');
            }
            return true;
        })
];

// Validate produce/stock entry
exports.validateProduce = [
    body('produceName')
        .trim()
        .notEmpty().withMessage('Produce name is required'),
    
    body('produceType')
        .notEmpty().withMessage('Produce type is required')
        .isIn(['Beans', 'Grain Maize', 'Cow peas', 'G-nuts', 'Soybeans'])
        .withMessage('Invalid produce type'),
    
    body('quantity')
        .notEmpty().withMessage('Quantity is required')
        .isNumeric().withMessage('Quantity must be a number')
        .custom(value => {
            if (value < 1000) {
                throw new Error('Minimum quantity is 1000 kg (1 tonne)');
            }
            return true;
        }),
    
    body('cost')
        .notEmpty().withMessage('Cost is required')
        .isNumeric().withMessage('Cost must be a number')
        .custom(value => {
            if (value < 10000) {
                throw new Error('Minimum cost is UGX 10,000');
            }
            return true;
        }),
    
    body('sellingPrice')
        .notEmpty().withMessage('Selling price is required')
        .isNumeric().withMessage('Selling price must be a number')
        .custom(value => {
            if (value <= 0) {
                throw new Error('Selling price must be greater than 0');
            }
            return true;
        }),
    
    body('dealer.name')
        .trim()
        .notEmpty().withMessage('Dealer name is required'),
    
    body('dealer.contact')
        .trim()
        .notEmpty().withMessage('Dealer contact is required')
        .custom(value => {
            if (!validatePhone(value)) {
                throw new Error('Please provide a valid phone number for dealer');
            }
            return true;
        })
];

// Validate sale
exports.validateSale = [
    body('produce')
        .notEmpty().withMessage('Produce is required')
        .isMongoId().withMessage('Invalid produce ID'),
    
    body('quantity')
        .notEmpty().withMessage('Quantity is required')
        .isNumeric().withMessage('Quantity must be a number')
        .custom(value => {
            if (value <= 0) {
                throw new Error('Quantity must be greater than 0');
            }
            return true;
        }),
    
    body('buyer.name')
        .trim()
        .notEmpty().withMessage('Buyer name is required'),
    
    body('saleType')
        .notEmpty().withMessage('Sale type is required')
        .isIn(['cash', 'credit']).withMessage('Sale type must be cash or credit'),
    
    body('paymentMethod')
        .if(body('saleType').equals('cash'))
        .notEmpty().withMessage('Payment method is required for cash sales')
        .isIn(['Cash', 'Mobile Money', 'Bank Transfer'])
        .withMessage('Invalid payment method')
];

// Validate credit sale
exports.validateCredit = [
    body('buyer.name')
        .trim()
        .notEmpty().withMessage('Buyer name is required'),
    
    body('buyer.nationalId')
        .trim()
        .notEmpty().withMessage('National ID is required')
        .custom(value => {
            if (!validateNIN(value)) {
                throw new Error('Invalid National ID format (should be CM followed by 14 digits)');
            }
            return true;
        }),
    
    body('buyer.contact')
        .trim()
        .notEmpty().withMessage('Contact is required')
        .custom(value => {
            if (!validatePhone(value)) {
                throw new Error('Please provide a valid phone number');
            }
            return true;
        }),
    
    body('buyer.location')
        .trim()
        .notEmpty().withMessage('Buyer location is required'),
    
    body('amountDue')
        .notEmpty().withMessage('Amount due is required')
        .isNumeric().withMessage('Amount must be a number')
        .custom(value => {
            if (value < 10000) {
                throw new Error('Amount must be at least UGX 10,000');
            }
            return true;
        }),
    
    body('dueDate')
        .notEmpty().withMessage('Due date is required')
        .isISO8601().withMessage('Invalid date format')
        .custom((value, { req }) => {
            if (new Date(value) <= new Date(req.body.dispatchDate)) {
                throw new Error('Due date must be after dispatch date');
            }
            return true;
        })
];

// Validate payment
exports.validatePayment = [
    body('amount')
        .notEmpty().withMessage('Payment amount is required')
        .isNumeric().withMessage('Amount must be a number')
        .custom(value => {
            if (value <= 0) {
                throw new Error('Payment amount must be greater than 0');
            }
            return true;
        }),
    
    body('paymentMethod')
        .notEmpty().withMessage('Payment method is required')
        .isIn(['Cash', 'Mobile Money', 'Bank Transfer', 'Cheque'])
        .withMessage('Invalid payment method')
];