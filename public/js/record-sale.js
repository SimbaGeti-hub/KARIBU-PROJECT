// ====================================
// RECORD SALE - with Director Branch Support
// ====================================

document.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const user  = JSON.parse(localStorage.getItem('user') || 'null');
    if (!token || !user) { window.location.href = '/html/login.html'; return; }

    const isDirector = user.role === 'director';

    // ── DOM refs ──────────────────────────────────────────────
    const form               = document.getElementById('recordSaleForm');
    const branchWrap         = document.getElementById('branchSelectorWrap');
    const branchSelect       = document.getElementById('branchSelect');
    const produceSelect      = document.getElementById('produceName');
    const stockInfo          = document.getElementById('stockInfo');
    const priceChip          = document.getElementById('priceChip');
    const tonnageInput       = document.getElementById('tonnage');
    const pricePerKgInput    = document.getElementById('pricePerKg');
    const totalAmountInput   = document.getElementById('totalAmount');
    const buyerNameInput     = document.getElementById('buyerName');
    const buyerContactInput  = document.getElementById('buyerContact');
    const saleDateInput      = document.getElementById('saleDate');
    const saleTimeInput      = document.getElementById('saleTime');
    const salesAgentInput    = document.getElementById('salesAgent');
    const paymentMethodInput = document.getElementById('paymentMethod');
    const notesInput         = document.getElementById('notes');
    const submitBtn          = document.getElementById('submitBtn');

    // Summary
    const summaryProduce  = document.getElementById('summaryProduce');
    const summaryBranch   = document.getElementById('summaryBranch');
    const summaryQty      = document.getElementById('summaryQty');
    const summaryPrice    = document.getElementById('summaryPrice');
    const summarySubtotal = document.getElementById('summarySubtotal');
    const summaryTotal    = document.getElementById('summaryTotal');

    let allInventory   = [];   // full list (used by director after filtering)
    let selectedProduce = null; // { produceId, inventoryId, price, available, name, branchName }

    // ── Helpers ───────────────────────────────────────────────
    const ugx = v => `UGX ${Number(v||0).toLocaleString()}`;

    const notify = (msg, type = 'success') => {
        const n = document.createElement('div');
        n.style.cssText = `position:fixed;top:20px;right:20px;padding:1rem 1.5rem;
            background:${type==='success'?'#10b981':'#ef4444'};color:white;border-radius:0.5rem;
            font-size:0.875rem;font-weight:500;box-shadow:0 10px 15px -3px rgba(0,0,0,.1);z-index:9999;`;
        n.textContent = msg;
        document.body.appendChild(n);
        setTimeout(() => n.remove(), 3500);
    };

    const showError = (input, msg) => {
        clearError(input);
        input.classList.add('error');
        const d = document.createElement('div');
        d.className = 'error-message';
        d.style.cssText = 'color:#ef4444;font-size:0.75rem;margin-top:0.25rem;';
        d.textContent = msg;
        input.closest('.form-group').appendChild(d);
    };

    const clearError = (input) => {
        input.classList.remove('error');
        input.closest('.form-group')?.querySelector('.error-message')?.remove();
    };

    // ── Auto-fill date / time / agent ─────────────────────────
    const now = new Date();
    if (saleDateInput) saleDateInput.value = now.toISOString().split('T')[0];
    if (saleTimeInput) saleTimeInput.value = now.toTimeString().slice(0, 5);
    if (salesAgentInput) salesAgentInput.value = `${user.firstName} ${user.lastName}`;

    // ── Director: load branches then show selector ─────────────
    if (isDirector) {
        branchWrap.classList.add('visible');
        fetch('/api/branches', { headers: { Authorization: `Bearer ${token}` } })
            .then(r => r.json())
            .then(d => {
                branchSelect.innerHTML = '<option value="">— All Branches —</option>';
                (d.data || []).forEach(b => {
                    const o = document.createElement('option');
                    o.value = b._id;
                    o.textContent = `${b.name} (${b.code})`;
                    branchSelect.appendChild(o);
                });
            })
            .catch(() => { branchSelect.innerHTML = '<option value="">Failed to load</option>'; });

        branchSelect.addEventListener('change', () => populateProduceDropdown());
    }

    // ── Load all inventory ────────────────────────────────────
    const loadInventory = async () => {
        produceSelect.innerHTML = '<option value="">Loading…</option>';
        try {
            const res  = await fetch('/api/inventory', { headers: { Authorization: `Bearer ${token}` } });
            const data = await res.json();
            if (data.success && data.data) {
                allInventory = data.data.filter(i => i.availableQuantity > 0);
            } else {
                allInventory = [];
            }
        } catch {
            allInventory = [];
            notify('Failed to load inventory', 'error');
        }
        populateProduceDropdown();
    };

    // ── Populate produce dropdown (respecting branch filter for director) ──
    const populateProduceDropdown = () => {
        selectedProduce = null;
        clearProduceUI();

        let items = allInventory;
        if (isDirector && branchSelect.value) {
            items = allInventory.filter(i => {
                const bid = (i.branch?._id || i.branch || '').toString();
                return bid === branchSelect.value;
            });
        }

        produceSelect.innerHTML = '<option value="">— select produce —</option>';

        if (items.length === 0) {
            const o = document.createElement('option');
            o.disabled = true;
            o.textContent = isDirector && branchSelect.value
                ? 'No stock in this branch'
                : 'No stock available';
            produceSelect.appendChild(o);
            return;
        }

        // Group by branch for director showing all branches
        if (isDirector && !branchSelect.value) {
            const grouped = {};
            items.forEach(item => {
                const bName = item.branch?.name || item.branchName || 'Unknown Branch';
                if (!grouped[bName]) grouped[bName] = [];
                grouped[bName].push(item);
            });
            Object.entries(grouped).forEach(([bName, list]) => {
                const og = document.createElement('optgroup');
                og.label = `📦 ${bName}`;
                list.forEach(item => og.appendChild(buildOption(item)));
                produceSelect.appendChild(og);
            });
        } else {
            items.forEach(item => produceSelect.appendChild(buildOption(item)));
        }
    };

    const buildOption = (item) => {
        const o = document.createElement('option');
        o.value = item._id; // inventory ID
        o.textContent = `${item.produceName} — ${item.produceType} · ${item.availableQuantity} kg`;
        o.dataset.produceId  = item.produce?._id || item.produce || '';
        o.dataset.price      = item.sellingPrice;
        o.dataset.available  = item.availableQuantity;
        o.dataset.name       = item.produceName;
        o.dataset.branchName = item.branch?.name || item.branchName || '';
        o.dataset.branchId   = (item.branch?._id || item.branch || '').toString();
        return o;
    };

    // ── Produce selection ──────────────────────────────────────
    produceSelect.addEventListener('change', function () {
        const opt = this.options[this.selectedIndex];
        if (!opt || !opt.dataset.price) {
            selectedProduce = null;
            clearProduceUI();
            return;
        }

        selectedProduce = {
            inventoryId: opt.value,
            produceId:   opt.dataset.produceId,
            price:       parseFloat(opt.dataset.price),
            available:   parseFloat(opt.dataset.available),
            name:        opt.dataset.name,
            branchName:  opt.dataset.branchName,
            branchId:    opt.dataset.branchId
        };

        pricePerKgInput.value = selectedProduce.price;
        tonnageInput.value    = '';
        clearError(tonnageInput);
        updateStockChip();
        updateSummary();
    });

    const clearProduceUI = () => {
        pricePerKgInput.value = '';
        totalAmountInput.value = '';
        stockInfo.className = 'stock-info';
        stockInfo.textContent = '';
        priceChip.className = 'price-chip';
        priceChip.innerHTML = '';
        summaryProduce.textContent = '—';
        summaryBranch.className = 'summary-branch';
        summaryBranch.textContent = '';
        summaryQty.textContent = '0 kg';
        summaryPrice.textContent = 'UGX 0';
        summarySubtotal.textContent = 'UGX 0';
        summaryTotal.textContent = 'UGX 0';
    };

    const updateStockChip = () => {
        if (!selectedProduce) return;
        const avail = selectedProduce.available;
        let cls = '';
        if (avail <= 10)      cls = 'critical';
        else if (avail <= 50) cls = 'low';

        stockInfo.className = `stock-info visible ${cls}`;
        stockInfo.textContent = `${avail} kg available`;

        priceChip.className = 'price-chip visible';
        priceChip.innerHTML = `Selling price: <strong>${ugx(selectedProduce.price)} / kg</strong>`;
    };

    // ── Quantity input ─────────────────────────────────────────
    tonnageInput.addEventListener('input', function () {
        const qty = parseFloat(this.value);
        if (selectedProduce && qty > selectedProduce.available) {
            showError(this, `Only ${selectedProduce.available} kg available`);
        } else {
            clearError(this);
        }
        updateSummary();
    });

    // ── Live summary update ────────────────────────────────────
    const updateSummary = () => {
        const qty   = parseFloat(tonnageInput.value) || 0;
        const price = parseFloat(pricePerKgInput.value) || 0;
        const total = qty * price;

        totalAmountInput.value = total > 0 ? total.toFixed(2) : '';

        summaryProduce.textContent  = selectedProduce?.name || '—';
        summaryQty.textContent      = qty > 0 ? `${qty.toLocaleString()} kg` : '0 kg';
        summaryPrice.textContent    = price > 0 ? ugx(price) : 'UGX 0';
        summarySubtotal.textContent = ugx(total);
        summaryTotal.textContent    = ugx(total);

        // Show branch tag in summary if director
        if (isDirector && selectedProduce?.branchName) {
            summaryBranch.className   = 'summary-branch visible';
            summaryBranch.textContent = `📦 Branch: ${selectedProduce.branchName}`;
        } else {
            summaryBranch.className = 'summary-branch';
        }
    };

    // ── Initial load ──────────────────────────────────────────
    loadInventory();

    // ── Form submit ───────────────────────────────────────────
    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        let valid = true;

        // Clear all errors
        form.querySelectorAll('.error-message').forEach(el => el.remove());
        form.querySelectorAll('input,select').forEach(el => el.classList.remove('error'));

        // Director must pick a branch when selling
        if (isDirector && !selectedProduce?.branchId) {
            // Still valid if produce is selected (branchId comes from inventory item)
        }

        if (!produceSelect.value || !selectedProduce) {
            showError(produceSelect, 'Please select a produce'); valid = false;
        }

        const qty = parseFloat(tonnageInput.value);
        if (!qty || qty <= 0) {
            showError(tonnageInput, 'Please enter a valid quantity'); valid = false;
        } else if (selectedProduce && qty > selectedProduce.available) {
            showError(tonnageInput, `Only ${selectedProduce.available} kg available`); valid = false;
        }

        if (buyerNameInput.value.trim().length < 2) {
            showError(buyerNameInput, 'Buyer name must be at least 2 characters'); valid = false;
        }

        if (buyerContactInput.value.trim()) {
            const phoneRegex = /^(\+256|0)[0-9]{9}$/;
            if (!phoneRegex.test(buyerContactInput.value.replace(/\s/g, ''))) {
                showError(buyerContactInput, 'Enter a valid phone number (+256 or 07xx)'); valid = false;
            }
        }

        if (!paymentMethodInput.value) {
            showError(paymentMethodInput, 'Please select a payment method'); valid = false;
        }

        if (!valid) { notify('Please fix the errors above', 'error'); return; }

        // Submit
        const origHTML = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation:spin 1s linear infinite;display:inline;margin-right:6px;"><circle cx="12" cy="12" r="10" opacity=".25"></circle><path d="M12 2a10 10 0 0 1 10 10" opacity=".75"></path></svg>Recording…`;

        try {
            const payload = {
                produce:       selectedProduce.produceId,
                quantity:      qty,
                buyer:         { name: buyerNameInput.value.trim(), contact: buyerContactInput.value.trim() },
                saleType:      'cash',
                paymentMethod: paymentMethodInput.value,
                saleDate:      saleDateInput.value,
                saleTime:      saleTimeInput.value,
                notes:         notesInput.value.trim()
            };

            // Director: send the branchId explicitly so the backend knows which branch
            if (isDirector && selectedProduce.branchId) {
                payload.branch = selectedProduce.branchId;
            }

            const res  = await fetch('/api/sales', {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to record sale');

            notify('Sale recorded successfully!');
            setTimeout(() => { window.location.href = '/html/sales-view.html'; }, 1400);

        } catch (err) {
            notify(err.message || 'Failed to record sale', 'error');
            submitBtn.disabled = false;
            submitBtn.innerHTML = origHTML;
        }
    });

    // ── Logout ────────────────────────────────────────────────
    document.querySelectorAll('.logout').forEach(l => {
        l.addEventListener('click', e => {
            e.preventDefault();
            if (confirm('Log out?')) {
                localStorage.removeItem('token'); localStorage.removeItem('user');
                window.location.href = '/html/login.html';
            }
        });
    });
});