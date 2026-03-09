// ====================================
// SALES VIEW
// ====================================
document.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const user  = JSON.parse(localStorage.getItem('user') || 'null');
    if (!token || !user) { window.location.href = '/html/login.html'; return; }

    const canManage = user.role === 'manager' || user.role === 'director';

    // Show actions column header for managers/directors
    if (canManage) {
        const ah = document.getElementById('actionsHeader');
        if (ah) ah.style.display = '';
    }

    // DOM refs
    const salesTableBody    = document.getElementById('salesTableBody');
    const produceTypeFilter = document.getElementById('produceTypeFilter');
    const branchFilter      = document.getElementById('branchFilter');
    const dateFromInput     = document.getElementById('dateFrom');
    const dateToInput       = document.getElementById('dateTo');
    const searchInput       = document.getElementById('searchInput');
    const applyFiltersBtn   = document.getElementById('applyFilters');
    const clearFiltersBtn   = document.getElementById('clearFilters');
    const exportBtn         = document.getElementById('exportBtn');
    const prevPageBtn       = document.getElementById('prevPage');
    const nextPageBtn       = document.getElementById('nextPage');
    const pageInfo          = document.getElementById('pageInfo');

    const totalRevenueStat = document.getElementById('totalRevenue');
    const cashSalesStat    = document.getElementById('cashSales');
    const creditSalesStat  = document.getElementById('creditSales');
    const avgSaleStat      = document.getElementById('avgSale');

    let currentPage  = 1;
    const PER_PAGE   = 15;
    let allSales     = [];
    let filteredSales= [];
    let activeTab    = 'all';

    // ── Notification ─────────────────────────────────────────
    const notify = (msg, type = 'success') => {
        const n = document.createElement('div');
        n.style.cssText = `position:fixed;top:20px;right:20px;padding:0.9rem 1.4rem;
            background:${type === 'success' ? '#10b981' : '#ef4444'};
            color:white;border-radius:0.5rem;font-size:0.875rem;font-weight:500;
            box-shadow:0 4px 12px rgba(0,0,0,0.15);z-index:9999;`;
        n.textContent = msg;
        document.body.appendChild(n);
        setTimeout(() => n.remove(), 3500);
    };

    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

    // ── Badge helpers ────────────────────────────────────────
    const typeBadge = (sale) => {
        if (sale.saleType === 'cash') {
            return `<span class="badge" style="background:#10b98118;color:#059669;">Cash</span>`;
        }
        // Credit — show payment status
        const cs = sale.creditStatus || 'pending';
        const map = { completed:'#10b981', partial:'#3b82f6', pending:'#f59e0b', overdue:'#ef4444' };
        const c   = map[cs] || '#6b7280';
        const bal = sale.creditBalance != null ? ` · UGX ${Number(sale.creditBalance).toLocaleString()} left` : '';
        return `<span class="badge" style="background:${c}18;color:${c};">Credit</span>
                <span style="font-size:0.7rem;color:${c};font-weight:600;display:block;margin-top:2px;text-transform:capitalize;">${cs}${bal}</span>`;
    };

    const agentName = (sale) => {
        if (!sale.salesAgent) return '—';
        const a = sale.salesAgent;
        return `${a.firstName || ''} ${a.lastName || ''}`.trim() || a.employeeId || '—';
    };

    // ── Load sales ───────────────────────────────────────────
    const loadSales = async () => {
        salesTableBody.innerHTML = `<tr><td colspan="11" style="text-align:center;padding:2.5rem;color:#9ca3af;">Loading sales…</td></tr>`;

        const params = new URLSearchParams();
        if (activeTab !== 'all')          params.append('saleType', activeTab);
        if (produceTypeFilter?.value)     params.append('produceType', produceTypeFilter.value);
        if (branchFilter?.value && user.role === 'director') params.append('branch', branchFilter.value);
        if (dateFromInput?.value)         params.append('dateFrom', dateFromInput.value);
        if (dateToInput?.value)           params.append('dateTo', dateToInput.value);
        if (searchInput?.value)           params.append('search', searchInput.value);
        params.append('limit', '200');   // fetch all, paginate client-side

        try {
            const res  = await fetch(`/api/sales?${params}`, { headers: { Authorization: `Bearer ${token}` } });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to load sales');

            allSales      = data.data || [];
            filteredSales = [...allSales];
            currentPage   = 1;

            loadStats();
            render();
        } catch (err) {
            notify(err.message, 'error');
            salesTableBody.innerHTML = `<tr><td colspan="11" style="text-align:center;padding:2rem;color:#ef4444;">${err.message}
                <br><button onclick="location.reload()" style="margin-top:0.5rem;padding:0.4rem 1rem;background:#10b981;color:white;border:none;border-radius:0.375rem;cursor:pointer;">Retry</button></td></tr>`;
        }
    };

    // ── Stats ────────────────────────────────────────────────
    const loadStats = async () => {
        try {
            const res  = await fetch('/api/sales/stats', { headers: { Authorization: `Bearer ${token}` } });
            const data = await res.json();
            if (!data.success) return;
            const o  = data.data.overall || {};
            const by = data.data.bySaleType || [];
            const cash   = by.find(s => s._id === 'cash');
            const credit = by.find(s => s._id === 'credit');
            if (totalRevenueStat) totalRevenueStat.textContent = `UGX ${(o.totalRevenue   || 0).toLocaleString()}`;
            if (cashSalesStat)    cashSalesStat.textContent    = `UGX ${(cash?.revenue    || 0).toLocaleString()}`;
            if (creditSalesStat)  creditSalesStat.textContent  = `UGX ${(credit?.revenue  || 0).toLocaleString()}`;
            if (avgSaleStat)      avgSaleStat.textContent      = `UGX ${Math.round(o.avgSaleValue || 0).toLocaleString()}`;
        } catch {}
    };

    // ── Render ───────────────────────────────────────────────
    const render = () => {
        if (filteredSales.length === 0) {
            salesTableBody.innerHTML = `
                <tr><td colspan="11" style="text-align:center;padding:3rem;">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" stroke-width="1.5" style="margin:0 auto 1rem;display:block;">
                        <circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle>
                        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                    </svg>
                    <p style="color:#6b7280;font-weight:500;">No sales found</p>
                    <a href="/html/record-sale.html" style="display:inline-block;margin-top:1rem;padding:0.5rem 1.25rem;background:#10b981;color:white;text-decoration:none;border-radius:0.375rem;font-size:0.875rem;font-weight:600;">Record a Sale</a>
                </td></tr>`;
            if (pageInfo) pageInfo.textContent = 'No sales';
            if (prevPageBtn) prevPageBtn.disabled = true;
            if (nextPageBtn) nextPageBtn.disabled = true;
            return;
        }

        const start    = (currentPage - 1) * PER_PAGE;
        const pageSales= filteredSales.slice(start, start + PER_PAGE);
        const total    = filteredSales.length;
        const pages    = Math.ceil(total / PER_PAGE);

        salesTableBody.innerHTML = pageSales.map(sale => {
            const date    = new Date(sale.saleDate).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
            const buyer   = sale.buyer?.name || '—';
            const actions = canManage ? `
                <td>
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                        <button class="action-btn btn-edit" onclick="editSalePrompt('${sale._id}',${sale.quantity},'${(sale.buyer?.name||'').replace(/'/g,"\\'")}')">Edit</button>
                        <button class="action-btn btn-delete" onclick="confirmDeleteSale('${sale._id}','${sale.saleId}')">Delete</button>
                    </div>
                </td>` : '';

            return `
                <tr>
                    <td style="font-family:monospace;font-size:0.78rem;color:#6b7280;">${sale.saleId}</td>
                    <td><strong style="color:#111827;">${sale.produceName}</strong><br><span style="font-size:0.75rem;color:#9ca3af;">${sale.produceType}</span></td>
                    <td>${sale.quantity.toLocaleString()}</td>
                    <td>UGX ${sale.pricePerKg.toLocaleString()}</td>
                    <td><strong>UGX ${sale.totalAmount.toLocaleString()}</strong></td>
                    <td style="font-size:0.85rem;">${buyer}</td>
                    <td>${typeBadge(sale)}</td>
                    <td style="font-size:0.8rem;">${sale.paymentMethod || '—'}</td>
                    <td style="font-size:0.8rem;color:#374151;">${agentName(sale)}</td>
                    <td style="font-size:0.8rem;white-space:nowrap;">${date}</td>
                    ${actions}
                </tr>`;
        }).join('');

        if (pageInfo) pageInfo.textContent = `Showing ${start + 1}–${Math.min(start + PER_PAGE, total)} of ${total} sales`;
        if (prevPageBtn) prevPageBtn.disabled = currentPage === 1;
        if (nextPageBtn) nextPageBtn.disabled = currentPage >= pages;
    };

    // ── Tabs ─────────────────────────────────────────────────
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activeTab   = tab.dataset.tab;
            currentPage = 1;
            loadSales();
        });
    });

    // ── Filters ──────────────────────────────────────────────
    searchInput?.addEventListener('input', debounce(() => {
        const term = searchInput.value.toLowerCase();
        filteredSales = allSales.filter(s =>
            s.saleId?.toLowerCase().includes(term) ||
            s.produceName?.toLowerCase().includes(term) ||
            s.buyer?.name?.toLowerCase().includes(term)
        );
        currentPage = 1;
        render();
    }, 300));

    applyFiltersBtn?.addEventListener('click', () => { currentPage = 1; loadSales(); });
    clearFiltersBtn?.addEventListener('click', () => {
        if (produceTypeFilter) produceTypeFilter.value = '';
        if (branchFilter)      branchFilter.value      = '';
        if (dateFromInput)     dateFromInput.value      = '';
        if (dateToInput)       dateToInput.value        = '';
        if (searchInput)       searchInput.value        = '';
        activeTab = 'all';
        document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'all'));
        currentPage = 1;
        loadSales();
    });

    prevPageBtn?.addEventListener('click', () => { if (currentPage > 1) { currentPage--; render(); window.scrollTo(0,0); } });
    nextPageBtn?.addEventListener('click', () => { if (currentPage < Math.ceil(filteredSales.length / PER_PAGE)) { currentPage++; render(); window.scrollTo(0,0); } });

    // ── Export CSV ───────────────────────────────────────────
    exportBtn?.addEventListener('click', () => {
        if (!filteredSales.length) { notify('No sales to export', 'error'); return; }
        const headers = ['Sale ID','Product','Type','Qty(kg)','Price/kg','Total','Buyer','Sale Type','Credit Status','Agent','Date'];
        const rows = filteredSales.map(s => [
            s.saleId, s.produceName, s.produceType, s.quantity, s.pricePerKg, s.totalAmount,
            s.buyer?.name || '', s.saleType, s.creditStatus || '', agentName(s),
            new Date(s.saleDate).toLocaleDateString()
        ]);
        const csv  = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a'); a.href = url; a.download = `sales-${Date.now()}.csv`; a.click();
        URL.revokeObjectURL(url);
        notify('Sales exported successfully');
    });

    // ── Logout ────────────────────────────────────────────────
    document.querySelectorAll('.logout').forEach(link => {
        link.addEventListener('click', e => {
            e.preventDefault();
            if (confirm('Log out?')) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/html/login.html';
            }
        });
    });

    loadSales();

    // ── Global actions ────────────────────────────────────────
    window.editSalePrompt = async (id, currentQty, buyerName) => {
        const newQty = prompt(`Edit sale quantity\nBuyer: ${buyerName}\nCurrent: ${currentQty} kg\n\nNew quantity (kg):`, currentQty);
        if (newQty === null) return;
        const qty = parseFloat(newQty);
        if (isNaN(qty) || qty <= 0) { notify('Enter a valid quantity', 'error'); return; }
        try {
            const res  = await fetch(`/api/sales/${id}`, { method:'PUT', headers:{ Authorization:`Bearer ${token}`, 'Content-Type':'application/json' }, body: JSON.stringify({ quantity: qty }) });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Update failed');
            notify('Sale updated');
            loadSales();
        } catch (e) { notify(e.message, 'error'); }
    };

    window.confirmDeleteSale = async (id, saleId) => {
        if (!confirm(`Permanently delete sale ${saleId}?\n\nStock will be restored. This cannot be undone.`)) return;
        try {
            const res  = await fetch(`/api/sales/${id}/permanent`, { method:'DELETE', headers:{ Authorization:`Bearer ${token}` } });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Delete failed');
            notify('Sale deleted and stock restored');
            loadSales();
        } catch (e) { notify(e.message, 'error'); }
    };
});