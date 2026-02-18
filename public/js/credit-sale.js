// ====================================
// CREDIT SALE MANAGEMENT
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('creditSaleForm');
    if (!form) return;

    // Form inputs
    const buyerNameInput = document.getElementById('buyerName');
    const nationalIdInput = document.getElementById('nationalId');
    const locationInput = document.getElementById('location');
    const contactInput = document.getElementById('contact');
    const produceTypeInput = document.getElementById('produceType');
    const produceNameInput = document.getElementById('produceName');
    const tonnageInput = document.getElementById('tonnage');
    const amountDueInput = document.getElementById('amountDue');
    const dispatchDateInput = document.getElementById('dispatchDate');
    const dueDateInput = document.getElementById('dueDate');
    const salesAgentInput = document.getElementById('salesAgent');
    const notesInput = document.getElementById('notes');

    // Filter inputs
    const statusFilter = document.getElementById('statusFilter');
    const searchCredit = document.getElementById('searchCredit');
    const timeFilter = document.getElementById('timeFilter');

    // Utility functions
    const showError = (input, message) => {
        const formGroup = input.closest('.form-group');
        const existingError = formGroup.querySelector('.error-message');
        
        if (existingError) existingError.remove();
        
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
        if (errorMessage) errorMessage.remove();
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
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    };

    // Validate NIN format
    const validateNIN = (nin) => {
        // NIN format: CM followed by 14 digits
        const ninRegex = /^[A-Z]{2}[0-9]{14}$/;
        return ninRegex.test(nin.replace(/\s/g, '').toUpperCase());
    };

    // Validate phone number
    const validatePhone = (phone) => {
        const phoneRegex = /^(\+256|0)[0-9]{9}$/;
        return phoneRegex.test(phone.replace(/\s/g, ''));
    };

    // Format NIN input
    nationalIdInput?.addEventListener('input', function(e) {
        let value = e.target.value.replace(/\s/g, '').toUpperCase();
        
        // Limit to 16 characters (2 letters + 14 digits)
        if (value.length > 16) {
            value = value.substring(0, 16);
        }
        
        e.target.value = value;
        
        if (value.length > 0) {
            if (validateNIN(value)) {
                clearError(this);
                this.classList.add('success');
            } else if (value.length === 16) {
                showError(this, 'Invalid NIN format. Should be 2 letters followed by 14 digits (e.g., CM12345678901234)');
            }
        }
    });

    // Real-time phone validation
    contactInput?.addEventListener('blur', function() {
        if (this.value && !validatePhone(this.value)) {
            showError(this, 'Please enter a valid phone number (+256 or 0 followed by 9 digits)');
        } else if (this.value) {
            clearError(this);
            this.classList.add('success');
        }
    });

    // Auto-fill current date and sales agent
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    if (dispatchDateInput) dispatchDateInput.value = today;
    if (salesAgentInput) salesAgentInput.value = 'Current User'; // Will be replaced with actual user

    // Set minimum due date (at least 1 day after dispatch)
    dispatchDateInput?.addEventListener('change', function() {
        const dispatchDate = new Date(this.value);
        const minDueDate = new Date(dispatchDate);
        minDueDate.setDate(minDueDate.getDate() + 1);
        
        dueDateInput.min = minDueDate.toISOString().split('T')[0];
        
        // If due date is already set and is before new minimum, clear it
        if (dueDateInput.value && new Date(dueDateInput.value) <= dispatchDate) {
            dueDateInput.value = '';
        }
    });

    // Form validation and submission
    form?.addEventListener('submit', async function(e) {
        e.preventDefault();

        let isValid = true;

        // Clear previous errors
        form.querySelectorAll('.error-message').forEach(error => error.remove());
        form.querySelectorAll('input, select').forEach(input => {
            input.classList.remove('error', 'success');
        });

        // Validate buyer name
        if (buyerNameInput.value.trim().length < 2) {
            showError(buyerNameInput, 'Buyer name must be at least 2 characters');
            isValid = false;
        } else {
            buyerNameInput.classList.add('success');
        }

        // Validate NIN
        if (!validateNIN(nationalIdInput.value)) {
            showError(nationalIdInput, 'Invalid NIN format (e.g., CM12345678901234)');
            isValid = false;
        } else {
            nationalIdInput.classList.add('success');
        }

        // Validate location
        if (locationInput.value.trim().length < 2) {
            showError(locationInput, 'Location must be at least 2 characters');
            isValid = false;
        } else {
            locationInput.classList.add('success');
        }

        // Validate contact
        if (!validatePhone(contactInput.value)) {
            showError(contactInput, 'Please enter a valid phone number');
            isValid = false;
        } else {
            contactInput.classList.add('success');
        }

        // Validate produce type
        if (!produceTypeInput.value) {
            showError(produceTypeInput, 'Please select a produce type');
            isValid = false;
        } else {
            produceTypeInput.classList.add('success');
        }

        // Validate produce name
        if (produceNameInput.value.trim().length < 2) {
            showError(produceNameInput, 'Produce name must be at least 2 characters');
            isValid = false;
        } else {
            produceNameInput.classList.add('success');
        }

        // Validate tonnage
        const tonnage = parseFloat(tonnageInput.value);
        if (isNaN(tonnage) || tonnage <= 0) {
            showError(tonnageInput, 'Please enter a valid quantity');
            isValid = false;
        } else {
            tonnageInput.classList.add('success');
        }

        // Validate amount due
        const amountDue = parseFloat(amountDueInput.value);
        if (isNaN(amountDue) || amountDue < 10000) {
            showError(amountDueInput, 'Amount due must be at least UGX 10,000');
            isValid = false;
        } else {
            amountDueInput.classList.add('success');
        }

        // Validate dispatch date
        if (!dispatchDateInput.value) {
            showError(dispatchDateInput, 'Please select dispatch date');
            isValid = false;
        } else {
            dispatchDateInput.classList.add('success');
        }

        // Validate due date
        if (!dueDateInput.value) {
            showError(dueDateInput, 'Please select payment due date');
            isValid = false;
        } else {
            const dispatchDate = new Date(dispatchDateInput.value);
            const dueDate = new Date(dueDateInput.value);
            
            if (dueDate <= dispatchDate) {
                showError(dueDateInput, 'Due date must be after dispatch date');
                isValid = false;
            } else {
                dueDateInput.classList.add('success');
            }
        }

        if (isValid) {
            const submitBtn = form.querySelector('button[type="submit"]');
            const originalText = submitBtn.innerHTML;
            
            submitBtn.disabled = true;
            submitBtn.innerHTML = `
                <svg class="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                    <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                </svg>
                Recording credit sale...
            `;

            try {
                const formData = {
                    buyerName: buyerNameInput.value.trim(),
                    nationalId: nationalIdInput.value.trim().toUpperCase(),
                    location: locationInput.value.trim(),
                    contact: contactInput.value.trim(),
                    produceType: produceTypeInput.value,
                    produceName: produceNameInput.value.trim(),
                    tonnage: parseFloat(tonnageInput.value),
                    amountDue: parseFloat(amountDueInput.value),
                    dispatchDate: dispatchDateInput.value,
                    dueDate: dueDateInput.value,
                    salesAgent: salesAgentInput.value,
                    notes: notesInput.value.trim(),
                    status: 'pending',
                    amountPaid: 0
                };

                console.log('Credit Sale Data:', formData);

                // API call will be added here
                await new Promise(resolve => setTimeout(resolve, 1500));

                showNotification('Credit sale recorded successfully!', 'success');
                
                // Reset form
                form.reset();
                form.querySelectorAll('.success').forEach(input => {
                    input.classList.remove('success');
                });
                
                if (dispatchDateInput) dispatchDateInput.value = today;
                if (salesAgentInput) salesAgentInput.value = 'Current User';
                
                // Refresh credit list
                loadCreditSales();

            } catch (error) {
                showNotification('Failed to record credit sale. Please try again.', 'error');
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalText;
            }
        } else {
            showNotification('Please fill in all required fields correctly', 'error');
        }
    });

    // Load and display credit sales
    const loadCreditSales = async () => {
        const creditList = document.getElementById('creditList');
        const creditTableBody = document.getElementById('creditTableBody');
        
        if (!creditList && !creditTableBody) return;

        try {
            // This will be replaced with actual API call
            // For now, show empty state
            if (creditList) {
                creditList.innerHTML = `
                    <div class="empty-state">
                        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="margin: 0 auto 1rem; opacity: 0.3;">
                            <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                            <line x1="1" y1="10" x2="23" y2="10"></line>
                        </svg>
                        <p style="text-align: center; color: #9ca3af;">No pending credit sales</p>
                    </div>
                `;
            }
        } catch (error) {
            console.error('Error loading credit sales:', error);
        }
    };

    // Initial load
    loadCreditSales();

    // Filter functionality
    statusFilter?.addEventListener('change', loadCreditSales);
    timeFilter?.addEventListener('change', loadCreditSales);
    searchCredit?.addEventListener('input', debounce(loadCreditSales, 500));

    // Debounce function for search
    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // Update credit stats
    const updateCreditStats = async () => {
        // This will be replaced with actual API call
        document.getElementById('totalCreditDue').textContent = 'UGX 0';
        document.getElementById('pendingTransactions').textContent = '0 pending transactions';
        document.getElementById('overdueAmount').textContent = 'UGX 0';
        document.getElementById('overdueCount').textContent = '0 overdue accounts';
        document.getElementById('collectedAmount').textContent = 'UGX 0';
        document.getElementById('collectedCount').textContent = '0 payments received';
    };

    updateCreditStats();
});