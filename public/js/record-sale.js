// ====================================
// RECORD SALE - CASH SALE
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('recordSaleForm');
    if (!form) return;

    // Form inputs
    const produceNameInput = document.getElementById('produceName');
    const tonnageInput = document.getElementById('tonnage');
    const pricePerKgInput = document.getElementById('pricePerKg');
    const totalAmountInput = document.getElementById('totalAmount');
    const buyerNameInput = document.getElementById('buyerName');
    const buyerContactInput = document.getElementById('buyerContact');
    const saleDateInput = document.getElementById('saleDate');
    const saleTimeInput = document.getElementById('saleTime');
    const salesAgentInput = document.getElementById('salesAgent');
    const paymentMethodInput = document.getElementById('paymentMethod');
    const notesInput = document.getElementById('notes');

    // Summary elements
    const summarySubtotal = document.getElementById('summarySubtotal');
    const summaryTotal = document.getElementById('summaryTotal');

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

    // Calculate total amount
    const calculateTotal = () => {
        const tonnage = parseFloat(tonnageInput.value) || 0;
        const pricePerKg = parseFloat(pricePerKgInput.value) || 0;
        
        if (tonnage > 0 && pricePerKg > 0) {
            const total = tonnage * pricePerKg;
            totalAmountInput.value = total.toFixed(2);
            summarySubtotal.textContent = `UGX ${total.toLocaleString()}`;
            summaryTotal.textContent = `UGX ${total.toLocaleString()}`;
        } else {
            totalAmountInput.value = '';
            summarySubtotal.textContent = 'UGX 0';
            summaryTotal.textContent = 'UGX 0';
        }
    };

    // Auto-calculate when inputs change
    tonnageInput?.addEventListener('input', calculateTotal);
    pricePerKgInput?.addEventListener('input', calculateTotal);

    // Load available produce (mock data - will be replaced with API call)
    const loadAvailableProduce = () => {
        // This will be replaced with actual API call
        const mockProduce = [
            { id: 1, name: 'Premium Beans Batch 001', type: 'Beans', price: 3500 },
            { id: 2, name: 'Grain Maize 2024', type: 'Grain Maize', price: 2800 },
            { id: 3, name: 'Quality Cow peas', type: 'Cow peas', price: 4200 }
        ];

        produceNameInput.innerHTML = '<option value="">Select produce</option>';
        mockProduce.forEach(produce => {
            const option = document.createElement('option');
            option.value = produce.id;
            option.textContent = `${produce.name} - ${produce.type}`;
            option.dataset.price = produce.price;
            produceNameInput.appendChild(option);
        });
    };

    // Update price when produce is selected
    produceNameInput?.addEventListener('change', function() {
        const selectedOption = this.options[this.selectedIndex];
        if (selectedOption && selectedOption.dataset.price) {
            pricePerKgInput.value = selectedOption.dataset.price;
            calculateTotal();
        } else {
            pricePerKgInput.value = '';
            calculateTotal();
        }
    });

    // Auto-fill current date, time, and sales agent
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentTime = now.toTimeString().split(' ')[0].substring(0, 5);
    
    if (saleDateInput) saleDateInput.value = today;
    if (saleTimeInput) saleTimeInput.value = currentTime;
    if (salesAgentInput) salesAgentInput.value = 'Current User'; // Will be replaced with actual user

    // Load produce on page load
    loadAvailableProduce();

    // Form validation and submission
    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        let isValid = true;

        // Clear previous errors
        form.querySelectorAll('.error-message').forEach(error => error.remove());
        form.querySelectorAll('input, select').forEach(input => {
            input.classList.remove('error');
        });

        // Validate produce selection
        if (!produceNameInput.value) {
            showError(produceNameInput, 'Please select a produce');
            isValid = false;
        }

        // Validate tonnage
        const tonnage = parseFloat(tonnageInput.value);
        if (isNaN(tonnage) || tonnage <= 0) {
            showError(tonnageInput, 'Please enter a valid quantity');
            isValid = false;
        }

        // Validate buyer name
        if (buyerNameInput.value.trim().length < 2) {
            showError(buyerNameInput, 'Buyer name must be at least 2 characters');
            isValid = false;
        }

        // Validate buyer contact (optional but if provided, must be valid)
        if (buyerContactInput.value.trim()) {
            const phoneRegex = /^(\+256|0)[0-9]{9}$/;
            if (!phoneRegex.test(buyerContactInput.value.replace(/\s/g, ''))) {
                showError(buyerContactInput, 'Please enter a valid phone number');
                isValid = false;
            }
        }

        // Validate date
        if (!saleDateInput.value) {
            showError(saleDateInput, 'Please select sale date');
            isValid = false;
        }

        // Validate time
        if (!saleTimeInput.value) {
            showError(saleTimeInput, 'Please select sale time');
            isValid = false;
        }

        // Validate payment method
        if (!paymentMethodInput.value) {
            showError(paymentMethodInput, 'Please select payment method');
            isValid = false;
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
                Recording sale...
            `;

            try {
                const formData = {
                    produceId: produceNameInput.value,
                    tonnage: parseFloat(tonnageInput.value),
                    pricePerKg: parseFloat(pricePerKgInput.value),
                    totalAmount: parseFloat(totalAmountInput.value),
                    buyerName: buyerNameInput.value.trim(),
                    buyerContact: buyerContactInput.value.trim(),
                    saleDate: saleDateInput.value,
                    saleTime: saleTimeInput.value,
                    salesAgent: salesAgentInput.value,
                    paymentMethod: paymentMethodInput.value,
                    notes: notesInput.value.trim(),
                    saleType: 'cash'
                };

                console.log('Sale Data:', formData);

                // API call will be added here
                await new Promise(resolve => setTimeout(resolve, 1500));

                showNotification('Sale recorded successfully!', 'success');
                
                setTimeout(() => {
                    window.location.href = 'sales-view.html';
                }, 1500);

            } catch (error) {
                showNotification('Failed to record sale. Please try again.', 'error');
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalText;
            }
        } else {
            showNotification('Please fill in all required fields correctly', 'error');
        }
    });

    // Real-time validation
    buyerNameInput?.addEventListener('input', function() {
        if (this.value.trim().length >= 2) {
            clearError(this);
        }
    });

    tonnageInput?.addEventListener('input', function() {
        if (parseFloat(this.value) > 0) {
            clearError(this);
        }
    });
});