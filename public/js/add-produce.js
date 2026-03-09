// ====================================
// ADD PRODUCE - MULTI-STEP FORM
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Check authentication
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (!token || !user) {
        window.location.href = '/html/login.html';
        return;
    }

    // STRICT ROLE CHECK - Only allow manager and director
    if (!RBAC.canPerformAction('add-produce')) {
        alert('Access denied. Only Managers and Directors can add produce.');
        RBAC.redirectToDashboard(user.role);
        return;
    }

    const form = document.getElementById('addProduceForm');
    const sections = document.querySelectorAll('.form-section');
    const stepIndicators = document.querySelectorAll('.step');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const submitBtn = document.getElementById('submitBtn');

    let currentSection = 0;

    // Form inputs - Section 1
    const produceNameInput = document.getElementById('produceName');
    const produceTypeInput = document.getElementById('produceType');
    const tonnageInput = document.getElementById('tonnage');
    const totalCostInput = document.getElementById('totalCost');
    const costPerKgInput = document.getElementById('costPerKg');
    const sellingPriceInput = document.getElementById('sellingPrice');
    const profitMarginInput = document.getElementById('profitMargin');
    const expectedRevenueInput = document.getElementById('expectedRevenue');
    const procurementDateInput = document.getElementById('procurementDate');
    const procurementTimeInput = document.getElementById('procurementTime');
    const branchSelect = document.getElementById('branch');

    // Form inputs - Section 2
    const dealerTypeInput = document.getElementById('dealerType');
    const dealerNameInput = document.getElementById('dealerName');
    const dealerContactInput = document.getElementById('dealerContact');
    const dealerLocationInput = document.getElementById('dealerLocation');

    // Form inputs - Section 3 (Summary)
    const summaryProduceName = document.getElementById('summaryProduceName');
    const summaryProduceType = document.getElementById('summaryProduceType');
    const summaryQuantity = document.getElementById('summaryQuantity');
    const summaryTotalCost = document.getElementById('summaryTotalCost');
    const summaryCostPerKg = document.getElementById('summaryCostPerKg');
    const summarySellingPrice = document.getElementById('summarySellingPrice');
    const summaryProfitMargin = document.getElementById('summaryProfitMargin');
    const summaryExpectedRevenue = document.getElementById('summaryExpectedRevenue');
    const summaryDealerName = document.getElementById('summaryDealerName');
    const summaryDealerType = document.getElementById('summaryDealerType');
    const summaryProcurementDate = document.getElementById('summaryProcurementDate');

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
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => notification.remove(), 3000);
    };

    // Auto-calculate fields
    const calculateFields = () => {
        const tonnage = parseFloat(tonnageInput.value) || 0;
        const totalCost = parseFloat(totalCostInput.value) || 0;
        const sellingPrice = parseFloat(sellingPriceInput.value) || 0;

        if (tonnage > 0 && totalCost > 0) {
            // Calculate cost per kg
            const costPerKg = totalCost / tonnage;
            costPerKgInput.value = costPerKg.toFixed(2);

            if (sellingPrice > 0) {
                // Calculate profit margin
                const profit = sellingPrice - costPerKg;
                const profitMargin = ((profit / costPerKg) * 100).toFixed(2);
                profitMarginInput.value = profitMargin;

                // Calculate expected revenue
                const expectedRevenue = sellingPrice * tonnage;
                expectedRevenueInput.value = expectedRevenue.toFixed(2);

                // Validate selling price
                if (sellingPrice <= costPerKg) {
                    showError(sellingPriceInput, 'Selling price should be greater than cost per kg');
                } else {
                    clearError(sellingPriceInput);
                }
            }
        }
    };

    tonnageInput?.addEventListener('input', calculateFields);
    totalCostInput?.addEventListener('input', calculateFields);
    sellingPriceInput?.addEventListener('input', calculateFields);

    // Auto-fill current date and time
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentTime = now.toTimeString().split(' ')[0].substring(0, 5);
    
    if (procurementDateInput) procurementDateInput.value = today;
    if (procurementTimeInput) procurementTimeInput.value = currentTime;

    // Load branches
    const loadBranches = async () => {
        try {
            const response = await fetch('/api/branches', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (data.success && data.data) {
                branchSelect.innerHTML = '<option value="">Select branch</option>';
                data.data.forEach(branch => {
                    const option = document.createElement('option');
                    option.value = branch._id;
                    option.textContent = `${branch.name} (${branch.code})`;
                    
                    // Pre-select user's branch if not director
                    if (user.role !== 'director' && user.branch && user.branch._id === branch._id) {
                        option.selected = true;
                    }
                    
                    branchSelect.appendChild(option);
                });

                // For non-directors, disable branch selection
                if (user.role !== 'director') {
                    branchSelect.disabled = true;
                }
            }
        } catch (error) {
            console.error('Error loading branches:', error);
            showNotification('Failed to load branches', 'error');
        }
    };

    // Show section
    const showSection = (index) => {
        sections.forEach((section, i) => {
            section.classList.toggle('active', i === index);
        });

        stepIndicators.forEach((step, i) => {
            step.classList.toggle('active', i === index);
            step.classList.toggle('completed', i < index);
        });

        // Update buttons
        prevBtn.style.display = index === 0 ? 'none' : 'block';
        nextBtn.style.display = index === sections.length - 1 ? 'none' : 'block';
        submitBtn.style.display = index === sections.length - 1 ? 'block' : 'none';

        // Update summary on last section
        if (index === sections.length - 1) {
            updateSummary();
        }
    };

    // Validate section
    const validateSection = (sectionIndex) => {
        let isValid = true;

        if (sectionIndex === 0) {
            // Validate Section 1: Produce Information
            if (produceNameInput.value.trim().length < 2) {
                showError(produceNameInput, 'Produce name must be at least 2 characters');
                isValid = false;
            } else {
                clearError(produceNameInput);
            }

            if (!produceTypeInput.value) {
                showError(produceTypeInput, 'Please select produce type');
                isValid = false;
            } else {
                clearError(produceTypeInput);
            }

            const tonnage = parseFloat(tonnageInput.value);
            if (isNaN(tonnage) || tonnage < 1000) {
                showError(tonnageInput, 'Minimum quantity is 1000 kg (1 tonne)');
                isValid = false;
            } else {
                clearError(tonnageInput);
            }

            const totalCost = parseFloat(totalCostInput.value);
            if (isNaN(totalCost) || totalCost < 10000) {
                showError(totalCostInput, 'Minimum cost is UGX 10,000');
                isValid = false;
            } else {
                clearError(totalCostInput);
            }

            const sellingPrice = parseFloat(sellingPriceInput.value);
            const costPerKg = parseFloat(costPerKgInput.value);
            if (isNaN(sellingPrice) || sellingPrice <= 0) {
                showError(sellingPriceInput, 'Please enter a valid selling price');
                isValid = false;
            } else if (sellingPrice <= costPerKg) {
                showError(sellingPriceInput, 'Selling price must be greater than cost per kg');
                isValid = false;
            } else {
                clearError(sellingPriceInput);
            }

            if (!procurementDateInput.value) {
                showError(procurementDateInput, 'Please select procurement date');
                isValid = false;
            } else {
                clearError(procurementDateInput);
            }

            if (!procurementTimeInput.value) {
                showError(procurementTimeInput, 'Please select procurement time');
                isValid = false;
            } else {
                clearError(procurementTimeInput);
            }

            if (!branchSelect.value) {
                showError(branchSelect, 'Please select a branch');
                isValid = false;
            } else {
                clearError(branchSelect);
            }

        } else if (sectionIndex === 1) {
            // Validate Section 2: Dealer Information
            if (!dealerTypeInput.value) {
                showError(dealerTypeInput, 'Please select dealer type');
                isValid = false;
            } else {
                clearError(dealerTypeInput);
            }

            if (dealerNameInput.value.trim().length < 2) {
                showError(dealerNameInput, 'Dealer name must be at least 2 characters');
                isValid = false;
            } else {
                clearError(dealerNameInput);
            }

            const phoneRegex = /^(\+256|0)[0-9]{9}$/;
            if (!phoneRegex.test(dealerContactInput.value.replace(/\s/g, ''))) {
                showError(dealerContactInput, 'Please enter a valid phone number');
                isValid = false;
            } else {
                clearError(dealerContactInput);
            }
        }

        return isValid;
    };

    // Update summary
    const updateSummary = () => {
        summaryProduceName.textContent = produceNameInput.value;
        summaryProduceType.textContent = produceTypeInput.value;
        summaryQuantity.textContent = `${parseFloat(tonnageInput.value).toLocaleString()} kg`;
        summaryTotalCost.textContent = `UGX ${parseFloat(totalCostInput.value).toLocaleString()}`;
        summaryCostPerKg.textContent = `UGX ${parseFloat(costPerKgInput.value).toLocaleString()}`;
        summarySellingPrice.textContent = `UGX ${parseFloat(sellingPriceInput.value).toLocaleString()}`;
        summaryProfitMargin.textContent = `${parseFloat(profitMarginInput.value).toFixed(2)}%`;
        summaryExpectedRevenue.textContent = `UGX ${parseFloat(expectedRevenueInput.value).toLocaleString()}`;
        summaryDealerName.textContent = dealerNameInput.value;
        summaryDealerType.textContent = dealerTypeInput.value;
        
        const procurementDate = new Date(procurementDateInput.value);
        summaryProcurementDate.textContent = `${procurementDate.toLocaleDateString()} at ${procurementTimeInput.value}`;
    };

    // Next button
    nextBtn?.addEventListener('click', () => {
        if (validateSection(currentSection)) {
            currentSection++;
            showSection(currentSection);
        } else {
            showNotification('Please fill in all required fields correctly', 'error');
        }
    });

    // Previous button
    prevBtn?.addEventListener('click', () => {
        currentSection--;
        showSection(currentSection);
    });

    // Form submission
    submitBtn?.addEventListener('click', async (e) => {
        e.preventDefault();

        if (!validateSection(0) || !validateSection(1)) {
            showNotification('Please check all sections for errors', 'error');
            return;
        }

        const originalText = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
            <svg class="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 1s linear infinite;">
                <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
            </svg>
            Adding produce...
        `;

        // Add spinner animation
        if (!document.querySelector('#spinner-style')) {
            const style = document.createElement('style');
            style.id = 'spinner-style';
            style.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
            document.head.appendChild(style);
        }

        try {
            const formData = {
                produceName: produceNameInput.value.trim(),
                produceType: produceTypeInput.value,
                quantity: parseFloat(tonnageInput.value),
                cost: parseFloat(totalCostInput.value),
                sellingPrice: parseFloat(sellingPriceInput.value),
                procurementDate: procurementDateInput.value,
                procurementTime: procurementTimeInput.value,
                dealer: {
                    type: dealerTypeInput.value,
                    name: dealerNameInput.value.trim(),
                    contact: dealerContactInput.value.trim(),
                    location: dealerLocationInput.value.trim()
                },
                branch: branchSelect.value,
                notes: document.getElementById('notes')?.value.trim() || ''
            };

            console.log('🔄 Submitting produce:', formData);

            const response = await fetch('/api/produce', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();
            console.log('📥 Produce response:', data);

            if (!response.ok) {
                throw new Error(data.error || 'Failed to add produce');
            }

            showNotification('Produce added successfully!', 'success');
            
            setTimeout(() => {
                window.location.href = '/html/inventory.html';
            }, 1500);

        } catch (error) {
            console.error('❌ Add produce error:', error);
            showNotification(error.message || 'Failed to add produce. Please try again.', 'error');
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
        }
    });

    // Logout functionality
    const logoutLinks = document.querySelectorAll('.logout, a[href*="login.html"]');
    logoutLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            if (link.classList.contains('logout') || confirm('Are you sure you want to logout?')) {
                e.preventDefault();
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/html/login.html';
            }
        });
    });

    // Initialize
    loadBranches();
    showSection(currentSection);
});