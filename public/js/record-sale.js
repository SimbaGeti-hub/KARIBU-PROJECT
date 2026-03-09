// ====================================
// RECORD SALE - CASH SALE
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    // Check authentication
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (!token || !user) {
        window.location.href = '/html/login.html';
        return;
    }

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

    let availableInventory = [];
    let selectedProduce = null;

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

    tonnageInput?.addEventListener('input', calculateTotal);
    pricePerKgInput?.addEventListener('input', calculateTotal);

    // Load available produce from inventory
    const loadAvailableProduce = async () => {
        try {
            const response = await fetch('/api/inventory', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (data.success && data.data) {
                availableInventory = data.data.filter(item => item.availableQuantity > 0);

                produceNameInput.innerHTML = '<option value="">Select produce</option>';
                
                if (availableInventory.length === 0) {
                    const option = document.createElement('option');
                    option.value = '';
                    option.textContent = 'No stock available';
                    option.disabled = true;
                    produceNameInput.appendChild(option);
                    showNotification('No stock available. Please add produce first.', 'error');
                    return;
                }

                availableInventory.forEach(item => {
                    const option = document.createElement('option');
                    option.value = item.produce._id;
                    option.textContent = `${item.produceName} - ${item.produceType} (${item.availableQuantity} kg available)`;
                    option.dataset.price = item.sellingPrice;
                    option.dataset.available = item.availableQuantity;
                    option.dataset.produceId = item.produce._id;
                    produceNameInput.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Error loading produce:', error);
            showNotification('Failed to load available produce', 'error');
        }
    };

    // Update price and validate quantity when produce is selected
    produceNameInput?.addEventListener('change', function() {
        const selectedOption = this.options[this.selectedIndex];
        if (selectedOption && selectedOption.dataset.price) {
            selectedProduce = {
                id: selectedOption.value,
                price: parseFloat(selectedOption.dataset.price),
                available: parseFloat(selectedOption.dataset.available),
                name: selectedOption.textContent
            };

            pricePerKgInput.value = selectedOption.dataset.price;
            pricePerKgInput.readOnly = true;
            calculateTotal();

            // Clear previous quantity
            tonnageInput.value = '';
            clearError(tonnageInput);
        } else {
            selectedProduce = null;
            pricePerKgInput.value = '';
            pricePerKgInput.readOnly = false;
            calculateTotal();
        }
    });

    // Validate quantity against available stock
    tonnageInput?.addEventListener('input', function() {
        const quantity = parseFloat(this.value);
        
        if (selectedProduce && quantity > selectedProduce.available) {
            showError(this, `Only ${selectedProduce.available} kg available in stock`);
        } else if (quantity > 0) {
            clearError(this);
        }
    });

    // Auto-fill current date, time, and sales agent
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentTime = now.toTimeString().split(' ')[0].substring(0, 5);
    
    if (saleDateInput) saleDateInput.value = today;
    if (saleTimeInput) saleTimeInput.value = currentTime;
    if (salesAgentInput) salesAgentInput.value = `${user.firstName} ${user.lastName}`;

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
        } else if (selectedProduce && tonnage > selectedProduce.available) {
            showError(tonnageInput, `Insufficient stock. Only ${selectedProduce.available} kg available`);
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
                <svg class="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation: spin 1s linear infinite;">
                    <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
                    <path d="M12 2a10 10 0 0 1 10 10" opacity="0.75"></path>
                </svg>
                Recording sale...
            `;

            try {
                const formData = {
                    produce: produceNameInput.value,
                    quantity: parseFloat(tonnageInput.value),
                    buyer: {
                        name: buyerNameInput.value.trim(),
                        contact: buyerContactInput.value.trim()
                    },
                    saleType: 'cash',
                    paymentMethod: paymentMethodInput.value,
                    saleDate: saleDateInput.value,
                    saleTime: saleTimeInput.value,
                    notes: notesInput.value.trim()
                };

                console.log('🔄 Recording sale:', formData);

                const response = await fetch('/api/sales', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(formData)
                });

                const data = await response.json();
                console.log('📥 Sale response:', data);

                if (!response.ok) {
                    throw new Error(data.error || 'Failed to record sale');
                }

                showNotification('Sale recorded successfully!', 'success');
                
                setTimeout(() => {
                    window.location.href = '/html/sales-view.html';
                }, 1500);

            } catch (error) {
                console.error('❌ Sale error:', error);
                showNotification(error.message || 'Failed to record sale. Please try again.', 'error');
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalText;
            }
        } else {
            showNotification('Please fill in all required fields correctly', 'error');
        }
    });
});