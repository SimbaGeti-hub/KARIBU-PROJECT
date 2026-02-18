// ====================================
// ADD PRODUCE - MULTI-STEP FORM
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('addProduceForm');
    if (!form) return;

    let currentSection = 1;
    const totalSections = 3;

    // Form sections
    const section1 = document.getElementById('section1');
    const section2 = document.getElementById('section2');
    const section3 = document.getElementById('section3');

    // Navigation buttons
    const nextToSection2Btn = document.getElementById('nextToSection2');
    const nextToSection3Btn = document.getElementById('nextToSection3');
    const backToSection1Btn = document.getElementById('backToSection1');
    const backToSection2Btn = document.getElementById('backToSection2');

    // Form inputs
    const produceNameInput = document.getElementById('produceName');
    const produceTypeInput = document.getElementById('produceType');
    const tonnageInput = document.getElementById('tonnage');
    const costInput = document.getElementById('cost');
    const procurementDateInput = document.getElementById('procurementDate');
    const procurementTimeInput = document.getElementById('procurementTime');
    const branchInput = document.getElementById('branch');

    const dealerTypeInput = document.getElementById('dealerType');
    const dealerNameInput = document.getElementById('dealerName');
    const dealerContactInput = document.getElementById('dealerContact');
    const dealerLocationInput = document.getElementById('dealerLocation');
    const notesInput = document.getElementById('notes');

    const costPerKgInput = document.getElementById('costPerKg');
    const sellingPriceInput = document.getElementById('sellingPrice');
    const profitMarginInput = document.getElementById('profitMargin');
    const expectedRevenueInput = document.getElementById('expectedRevenue');

    // Summary elements
    const summaryType = document.getElementById('summaryType');
    const summaryTonnage = document.getElementById('summaryTonnage');
    const summaryCost = document.getElementById('summaryCost');
    const summaryDealer = document.getElementById('summaryDealer');
    const summaryBranch = document.getElementById('summaryBranch');
    const summaryProfit = document.getElementById('summaryProfit');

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

    const updateStepIndicator = (step) => {
        document.querySelectorAll('.step').forEach((stepEl, index) => {
            if (index < step) {
                stepEl.classList.add('active');
            } else {
                stepEl.classList.remove('active');
            }
        });
    };

    const showSection = (sectionNumber) => {
        section1.classList.remove('active');
        section2.classList.remove('active');
        section3.classList.remove('active');

        if (sectionNumber === 1) section1.classList.add('active');
        if (sectionNumber === 2) section2.classList.add('active');
        if (sectionNumber === 3) section3.classList.add('active');

        currentSection = sectionNumber;
        updateStepIndicator(sectionNumber);

        // Scroll to top of form
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Section 1 Validation
    const validateSection1 = () => {
        let isValid = true;

        // Clear previous errors
        [produceNameInput, produceTypeInput, tonnageInput, costInput, 
         procurementDateInput, procurementTimeInput, branchInput].forEach(input => {
            clearError(input);
        });

        // Validate produce name
        if (produceNameInput.value.trim().length < 2) {
            showError(produceNameInput, 'Produce name must be at least 2 characters');
            isValid = false;
        }

        // Validate produce type
        if (!produceTypeInput.value) {
            showError(produceTypeInput, 'Please select a produce type');
            isValid = false;
        }

        // Validate tonnage
        const tonnage = parseFloat(tonnageInput.value);
        if (isNaN(tonnage) || tonnage < 1000) {
            showError(tonnageInput, 'Tonnage must be at least 1000 kg (1 tonne)');
            isValid = false;
        }

        // Validate cost
        const cost = parseFloat(costInput.value);
        if (isNaN(cost) || cost < 10000) {
            showError(costInput, 'Cost must be at least UGX 10,000');
            isValid = false;
        }

        // Validate procurement date
        if (!procurementDateInput.value) {
            showError(procurementDateInput, 'Please select procurement date');
            isValid = false;
        }

        // Validate procurement time
        if (!procurementTimeInput.value) {
            showError(procurementTimeInput, 'Please select procurement time');
            isValid = false;
        }

        // Validate branch
        if (!branchInput.value) {
            showError(branchInput, 'Please select a branch');
            isValid = false;
        }

        return isValid;
    };

    // Section 2 Validation
    const validateSection2 = () => {
        let isValid = true;

        // Clear previous errors
        [dealerTypeInput, dealerNameInput, dealerContactInput].forEach(input => {
            clearError(input);
        });

        // Validate dealer type
        if (!dealerTypeInput.value) {
            showError(dealerTypeInput, 'Please select dealer type');
            isValid = false;
        }

        // Validate dealer name
        if (dealerNameInput.value.trim().length < 2) {
            showError(dealerNameInput, 'Dealer name must be at least 2 characters');
            isValid = false;
        }

        // Validate dealer contact
        const phoneRegex = /^(\+256|0)[0-9]{9}$/;
        if (!phoneRegex.test(dealerContactInput.value.replace(/\s/g, ''))) {
            showError(dealerContactInput, 'Please enter a valid phone number');
            isValid = false;
        }

        return isValid;
    };

    // Calculate cost per kg and update section 3
    const calculatePricing = () => {
        const tonnage = parseFloat(tonnageInput.value) || 0;
        const cost = parseFloat(costInput.value) || 0;
        const sellingPrice = parseFloat(sellingPriceInput.value) || 0;

        if (tonnage > 0 && cost > 0) {
            const costPerKg = cost / tonnage;
            costPerKgInput.value = costPerKg.toFixed(2);

            if (sellingPrice > 0) {
                const profitPerKg = sellingPrice - costPerKg;
                const profitMargin = ((profitPerKg / costPerKg) * 100).toFixed(2);
                const expectedRevenue = (sellingPrice * tonnage).toFixed(2);

                profitMarginInput.value = profitMargin;
                expectedRevenueInput.value = expectedRevenue;
            }
        }
    };

    // Update summary in section 3
    const updateSummary = () => {
        summaryType.textContent = produceTypeInput.options[produceTypeInput.selectedIndex]?.text || '-';
        summaryTonnage.textContent = tonnageInput.value ? `${tonnageInput.value} kg` : '-';
        summaryCost.textContent = costInput.value ? `UGX ${parseFloat(costInput.value).toLocaleString()}` : '-';
        summaryDealer.textContent = dealerNameInput.value || '-';
        summaryBranch.textContent = branchInput.options[branchInput.selectedIndex]?.text || '-';
        
        const expectedRevenue = parseFloat(expectedRevenueInput.value) || 0;
        const cost = parseFloat(costInput.value) || 0;
        const profit = expectedRevenue - cost;
        summaryProfit.textContent = profit > 0 ? `UGX ${profit.toLocaleString()}` : '-';
    };

    // Auto-calculate when inputs change
    tonnageInput.addEventListener('input', calculatePricing);
    costInput.addEventListener('input', calculatePricing);
    sellingPriceInput.addEventListener('input', calculatePricing);

    // Navigation buttons
    nextToSection2Btn?.addEventListener('click', () => {
        if (validateSection1()) {
            showSection(2);
        } else {
            showNotification('Please fill in all required fields correctly', 'error');
        }
    });

    nextToSection3Btn?.addEventListener('click', () => {
        if (validateSection2()) {
            calculatePricing();
            updateSummary();
            showSection(3);
        } else {
            showNotification('Please fill in all required fields correctly', 'error');
        }
    });

    backToSection1Btn?.addEventListener('click', () => {
        showSection(1);
    });

    backToSection2Btn?.addEventListener('click', () => {
        showSection(2);
    });

    // Auto-fill current date and time
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentTime = now.toTimeString().split(' ')[0].substring(0, 5);
    
    if (procurementDateInput) procurementDateInput.value = today;
    if (procurementTimeInput) procurementTimeInput.value = currentTime;

    // Form submission
    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        // Validate selling price
        const sellingPrice = parseFloat(sellingPriceInput.value);
        if (isNaN(sellingPrice) || sellingPrice <= 0) {
            showError(sellingPriceInput, 'Please enter a valid selling price');
            showNotification('Please enter a valid selling price', 'error');
            return;
        }

        const costPerKg = parseFloat(costPerKgInput.value);
        if (sellingPrice <= costPerKg) {
            showError(sellingPriceInput, 'Selling price must be higher than cost per kg');
            showNotification('Selling price must be higher than cost per kg', 'error');
            return;
        }

        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn.innerHTML;
        
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
            <svg class="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
            </svg>
            Adding to inventory...
        `;

        try {
            const formData = {
                produceName: produceNameInput.value.trim(),
                produceType: produceTypeInput.value,
                tonnage: parseFloat(tonnageInput.value),
                cost: parseFloat(costInput.value),
                procurementDate: procurementDateInput.value,
                procurementTime: procurementTimeInput.value,
                branch: branchInput.value,
                dealerType: dealerTypeInput.value,
                dealerName: dealerNameInput.value.trim(),
                dealerContact: dealerContactInput.value.trim(),
                dealerLocation: dealerLocationInput.value.trim(),
                notes: notesInput.value.trim(),
                costPerKg: parseFloat(costPerKgInput.value),
                sellingPrice: parseFloat(sellingPriceInput.value),
                profitMargin: parseFloat(profitMarginInput.value),
                expectedRevenue: parseFloat(expectedRevenueInput.value)
            };

            console.log('Form Data:', formData);

            // API call will be added here
            await new Promise(resolve => setTimeout(resolve, 1500));

            showNotification('Produce added to inventory successfully!', 'success');
            
            setTimeout(() => {
                window.location.href = 'inventory.html';
            }, 1500);

        } catch (error) {
            showNotification('Failed to add produce. Please try again.', 'error');
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
        }
    });

    // Real-time validation hints
    produceNameInput?.addEventListener('input', function() {
        if (this.value.trim().length >= 2) {
            clearError(this);
        }
    });

    tonnageInput?.addEventListener('input', function() {
        const value = parseFloat(this.value);
        if (value >= 1000) {
            clearError(this);
        }
    });

    costInput?.addEventListener('input', function() {
        const value = parseFloat(this.value);
        if (value >= 10000) {
            clearError(this);
        }
    });
});