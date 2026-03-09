// Custom validation functions

// Validate Uganda National ID (NIN)
const validateNIN = (nin) => {
    const ninRegex = /^[A-Z]{2}[0-9]{14}$/;
    return ninRegex.test(nin.replace(/\s/g, '').toUpperCase());
};

// Validate Uganda phone number
const validatePhone = (phone) => {
    const phoneRegex = /^(\+256|0)[0-9]{9}$/;
    return phoneRegex.test(phone.replace(/\s/g, ''));
};

// Validate email
const validateEmail = (email) => {
    const emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;
    return emailRegex.test(email);
};

// Format phone number to standard format
const formatPhone = (phone) => {
    const cleaned = phone.replace(/\s/g, '');
    if (cleaned.startsWith('0')) {
        return '+256' + cleaned.substring(1);
    }
    return cleaned;
};

// Format NIN to standard format
const formatNIN = (nin) => {
    return nin.replace(/\s/g, '').toUpperCase();
};

// Sanitize user input
const sanitizeInput = (input) => {
    if (typeof input !== 'string') return input;
    return input.trim().replace(/[<>]/g, '');
};

// Validate date range
const validateDateRange = (startDate, endDate) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    return start <= end;
};

// Calculate age from date of birth
const calculateAge = (dateOfBirth) => {
    const dob = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--;
    }
    
    return age;
};

// Check if date is in the future
const isFutureDate = (date) => {
    return new Date(date) > new Date();
};

// Check if date is in the past
const isPastDate = (date) => {
    return new Date(date) < new Date();
};

module.exports = {
    validateNIN,
    validatePhone,
    validateEmail,
    formatPhone,
    formatNIN,
    sanitizeInput,
    validateDateRange,
    calculateAge,
    isFutureDate,
    isPastDate
};