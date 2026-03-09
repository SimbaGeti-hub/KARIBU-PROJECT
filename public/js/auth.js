// ====================================
// AUTHENTICATION PAGES - LOGIN & SIGNUP
// ====================================

// Utility Functions
const showError = (input, message) => {
    const formGroup = input.closest('.form-group');
    const existingError = formGroup.querySelector('.error-message');
    
    if (existingError) {
        existingError.remove();
    }
    
    input.classList.add('error');
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.style.color = '#ef4444';
    errorDiv.style.fontSize = '0.75rem';
    errorDiv.style.marginTop = '0.25rem';
    errorDiv.textContent = message;
    formGroup.appendChild(errorDiv);
};

const clearError = (input) => {
    const formGroup = input.closest('.form-group');
    const errorMessage = formGroup.querySelector('.error-message');
    
    if (errorMessage) {
        errorMessage.remove();
    }
    input.classList.remove('error');
};

const showNotification = (message, type = 'success') => {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        background: ${type === 'success' ? '#10b981' : '#ef4444'};
        color: white;
        border-radius: 0.5rem;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
        z-index: 9999;
        animation: slideIn 0.3s ease;
        max-width: 400px;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
};

// Add animation styles
if (!document.querySelector('#notification-styles')) {
    const style = document.createElement('style');
    style.id = 'notification-styles';
    style.textContent = `
        @keyframes slideIn {
            from {
                transform: translateX(400px);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        @keyframes slideOut {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(400px);
                opacity: 0;
            }
        }
        .form-input.error {
            border-color: #ef4444 !important;
        }
        .form-input.success {
            border-color: #10b981 !important;
        }
    `;
    document.head.appendChild(style);
}

// Validation Functions
const validateEmail = (email) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
};

const validatePhone = (phone) => {
    const re = /^(\+256|0)[0-9]{9}$/;
    return re.test(phone.replace(/\s/g, ''));
};

const validatePassword = (password) => {
    return password.length >= 8;
};

// Password Toggle Functionality
document.querySelectorAll('.password-toggle').forEach(toggle => {
    toggle.addEventListener('click', function() {
        const input = this.previousElementSibling;
        const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
        input.setAttribute('type', type);
        
        const icon = this.querySelector('svg');
        if (type === 'text') {
            icon.innerHTML = `
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                <line x1="1" y1="1" x2="23" y2="23"></line>
            `;
        } else {
            icon.innerHTML = `
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
            `;
        }
    });
});

// ====================================
// LOGIN FORM
// ====================================
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    const roleSelect = loginForm.querySelector('#role');
    const branchSelect = loginForm.querySelector('#branch');
    const usernameInput = loginForm.querySelector('#username');
    const passwordInput = loginForm.querySelector('#password');

    // Load branches on page load
    const loadBranches = async () => {
        try {
            const response = await fetch('/api/branches');
            const data = await response.json();
            
            if (data.success && data.data) {
                branchSelect.innerHTML = '<option value="">Select branch</option>';
                data.data.forEach(branch => {
                    const option = document.createElement('option');
                    option.value = branch._id;
                    option.textContent = `${branch.name} (${branch.code})`;
                    branchSelect.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Error loading branches:', error);
            showNotification('Failed to load branches', 'error');
        }
    };

    // Load branches for non-director roles
    roleSelect?.addEventListener('change', function() {
        if (this.value === 'director') {
            branchSelect.disabled = true;
            branchSelect.required = false;
        } else {
            branchSelect.disabled = false;
            branchSelect.required = true;
            loadBranches();
        }
    });

    // Real-time validation
    usernameInput?.addEventListener('blur', function() {
        if (this.value.trim().length < 2) {
            showError(this, 'Username must be at least 2 characters');
        } else {
            clearError(this);
            this.classList.add('success');
        }
    });

    passwordInput?.addEventListener('blur', function() {
        if (this.value.length < 8) {
            showError(this, 'Password must be at least 8 characters');
        } else {
            clearError(this);
            this.classList.add('success');
        }
    });

    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        let isValid = true;
        
        // Clear previous errors
        loginForm.querySelectorAll('.error-message').forEach(error => error.remove());
        loginForm.querySelectorAll('input, select').forEach(input => {
            input.classList.remove('error', 'success');
        });

        // Validate role
        if (!roleSelect.value) {
            showError(roleSelect, 'Please select your role');
            isValid = false;
        } else {
            roleSelect.classList.add('success');
        }

        // Validate branch (for non-directors)
        if (roleSelect.value !== 'director' && !branchSelect.value) {
            showError(branchSelect, 'Please select a branch');
            isValid = false;
        } else if (roleSelect.value !== 'director') {
            branchSelect.classList.add('success');
        }

        // Validate username
        if (usernameInput.value.trim().length < 2) {
            showError(usernameInput, 'Username must be at least 2 characters');
            isValid = false;
        } else {
            usernameInput.classList.add('success');
        }

        // Validate password
        if (passwordInput.value.length < 8) {
            showError(passwordInput, 'Password must be at least 8 characters');
            isValid = false;
        } else {
            passwordInput.classList.add('success');
        }

        if (isValid) {
            const submitBtn = loginForm.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            
            submitBtn.disabled = true;
            submitBtn.innerHTML = `
                <svg class="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                    <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                </svg>
                Signing in...
            `;

            const spinnerStyle = document.createElement('style');
            spinnerStyle.textContent = `
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
                .spinner {
                    animation: spin 1s linear infinite;
                }
            `;
            document.head.appendChild(spinnerStyle);

            try {
                const formData = {
                    username: usernameInput.value.trim(),
                    password: passwordInput.value,
                    role: roleSelect.value,
                    branch: branchSelect.value || undefined
                };

                console.log('🔄 Attempting login:', { ...formData, password: '***' });

                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(formData)
                });

                const data = await response.json();
                console.log('📥 Login response:', data);

                if (!response.ok) {
                    throw new Error(data.error || 'Login failed');
                }

                // Store token and user data
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));

                showNotification('Login successful! Redirecting...', 'success');
                
                // Redirect based on role
                setTimeout(() => {
                    switch(data.user.role) {
                        case 'director':
                            window.location.href = '/html/director-dashboard.html';
                            break;
                        case 'manager':
                            window.location.href = '/html/manager-dashboard.html';
                            break;
                        case 'attendant':
                            window.location.href = '/html/attendant-dashboard.html';
                            break;
                        default:
                            window.location.href = '/html/manager-dashboard.html';
                    }
                }, 1000);

            } catch (error) {
                console.error('❌ Login error:', error);
                showNotification(error.message || 'Invalid credentials. Please try again.', 'error');
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalText;
            }
        } else {
            showNotification('Please fill in all required fields correctly', 'error');
        }
    });
}

// ====================================
// SIGNUP FORM
// ====================================
const signupForm = document.getElementById('signupForm');
if (signupForm) {
    const firstNameInput = signupForm.querySelector('#firstName');
    const lastNameInput = signupForm.querySelector('#lastName');
    const businessNameInput = signupForm.querySelector('#businessName');
    const emailInput = signupForm.querySelector('#email');
    const phoneInput = signupForm.querySelector('#phone');
    const usernameInput = signupForm.querySelector('#username');
    const passwordInput = signupForm.querySelector('#password');
    const confirmPasswordInput = signupForm.querySelector('#confirmPassword');
    const termsCheckbox = signupForm.querySelector('input[name="terms"]');

    // Real-time validation
    emailInput?.addEventListener('blur', function() {
        if (!validateEmail(this.value)) {
            showError(this, 'Please enter a valid email address');
        } else {
            clearError(this);
            this.classList.add('success');
        }
    });

    phoneInput?.addEventListener('blur', function() {
        if (!validatePhone(this.value)) {
            showError(this, 'Please enter a valid phone number (+256 or 0 followed by 9 digits)');
        } else {
            clearError(this);
            this.classList.add('success');
        }
    });

    passwordInput?.addEventListener('input', function() {
        if (this.value.length > 0 && this.value.length < 8) {
            showError(this, 'Password must be at least 8 characters');
        } else if (this.value.length >= 8) {
            clearError(this);
            this.classList.add('success');
        }
    });

    confirmPasswordInput?.addEventListener('input', function() {
        if (this.value !== passwordInput.value) {
            showError(this, 'Passwords do not match');
        } else if (this.value.length >= 8) {
            clearError(this);
            this.classList.add('success');
        }
    });

    signupForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        let isValid = true;
        
        // Clear previous errors
        signupForm.querySelectorAll('.error-message').forEach(error => error.remove());
        signupForm.querySelectorAll('input').forEach(input => {
            input.classList.remove('error', 'success');
        });

        // Validate first name
        if (firstNameInput.value.trim().length < 2) {
            showError(firstNameInput, 'First name must be at least 2 characters');
            isValid = false;
        } else {
            firstNameInput.classList.add('success');
        }

        // Validate last name
        if (lastNameInput.value.trim().length < 2) {
            showError(lastNameInput, 'Last name must be at least 2 characters');
            isValid = false;
        } else {
            lastNameInput.classList.add('success');
        }

        // Validate business name
        if (businessNameInput.value.trim().length < 2) {
            showError(businessNameInput, 'Business name must be at least 2 characters');
            isValid = false;
        } else {
            businessNameInput.classList.add('success');
        }

        // Validate email
        if (!validateEmail(emailInput.value)) {
            showError(emailInput, 'Please enter a valid email address');
            isValid = false;
        } else {
            emailInput.classList.add('success');
        }

        // Validate phone
        if (!validatePhone(phoneInput.value)) {
            showError(phoneInput, 'Please enter a valid phone number');
            isValid = false;
        } else {
            phoneInput.classList.add('success');
        }

        // Validate username
        if (usernameInput.value.trim().length < 3) {
            showError(usernameInput, 'Username must be at least 3 characters');
            isValid = false;
        } else {
            usernameInput.classList.add('success');
        }

        // Validate password
        if (!validatePassword(passwordInput.value)) {
            showError(passwordInput, 'Password must be at least 8 characters');
            isValid = false;
        } else {
            passwordInput.classList.add('success');
        }

        // Validate confirm password
        if (confirmPasswordInput.value !== passwordInput.value) {
            showError(confirmPasswordInput, 'Passwords do not match');
            isValid = false;
        } else if (confirmPasswordInput.value.length >= 8) {
            confirmPasswordInput.classList.add('success');
        }

        // Validate terms
        if (!termsCheckbox.checked) {
            showError(termsCheckbox, 'You must agree to the terms and conditions');
            isValid = false;
        }

        if (isValid) {
            const submitBtn = signupForm.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            
            submitBtn.disabled = true;
            submitBtn.innerHTML = `
                <svg class="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                    <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                </svg>
                Creating account...
            `;

            try {
                const formData = {
                    firstName: firstNameInput.value.trim(),
                    lastName: lastNameInput.value.trim(),
                    businessName: businessNameInput.value.trim(),
                    email: emailInput.value.trim(),
                    phone: phoneInput.value.trim(),
                    username: usernameInput.value.trim(),
                    password: passwordInput.value,
                    role: 'director' // Default role for self-registration
                };

                console.log('🔄 Attempting registration:', { ...formData, password: '***' });

                const response = await fetch('/api/auth/register', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(formData)
                });

                const data = await response.json();
                console.log('📥 Registration response:', data);

                if (!response.ok) {
                    throw new Error(data.error || 'Registration failed');
                }

                showNotification('Account created successfully! Redirecting to login...', 'success');
                
                setTimeout(() => {
                    window.location.href = '/html/login.html';
                }, 1500);

            } catch (error) {
                console.error('❌ Registration error:', error);
                showNotification(error.message || 'Registration failed. Please try again.', 'error');
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalText;
            }
        } else {
            showNotification('Please fill in all required fields correctly', 'error');
        }
    });
}

// ====================================
// FORGOT PASSWORD FORM
// ====================================
const forgotPasswordForm = document.getElementById('forgotPasswordForm');
if (forgotPasswordForm) {
    const emailInput = forgotPasswordForm.querySelector('#email');

    emailInput?.addEventListener('blur', function() {
        if (!validateEmail(this.value)) {
            showError(this, 'Please enter a valid email address');
        } else {
            clearError(this);
            this.classList.add('success');
        }
    });

    forgotPasswordForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        let isValid = true;
        
        forgotPasswordForm.querySelectorAll('.error-message').forEach(error => error.remove());
        emailInput.classList.remove('error', 'success');

        if (!validateEmail(emailInput.value)) {
            showError(emailInput, 'Please enter a valid email address');
            isValid = false;
        } else {
            emailInput.classList.add('success');
        }

        if (isValid) {
            const submitBtn = forgotPasswordForm.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            
            submitBtn.disabled = true;
            submitBtn.innerHTML = `
                <svg class="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                    <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                </svg>
                Sending...
            `;

            try {
                const response = await fetch('/api/auth/forgot-password', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ email: emailInput.value })
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error || 'Failed to send reset link');
                }

                showNotification('Password reset link sent to your email!', 'success');
                emailInput.value = '';
                emailInput.classList.remove('success');
                
                setTimeout(() => {
                    window.location.href = '/html/login.html';
                }, 2000);

            } catch (error) {
                console.error('❌ Forgot password error:', error);
                showNotification(error.message || 'Failed to send reset link. Please try again.', 'error');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalText;
            }
        }
    });
}