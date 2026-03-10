// ====================================
// INVENTORY MANAGEMENT
// ====================================
document.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const user  = JSON.parse(localStorage.getItem('user') || 'null');
    if (!token || !user) { window.location.href = '/html/login.html'; return; }

    const cardsEl     = document.getElementById('inventoryCardsGrid');
    const tableEl     = document.getElementById('inventoryTableBody');
    const branchFilter= document.getElementById('branchFilter');
    const searchInput = document.getElementById('searchInput');
    const refreshBtn  = document.getElementById('refreshBtn');
    const exportBtn   = document.getElementById('exportBtn');

    const totalStockEl  = document.getElementById('totalStock');
    const prodTypesEl   = document.getElementById('produceTypes');
    const invValueEl    = document.getElementById('inventoryValue');
    const lowStockEl    = document.getElementById('lowStock');
    const outOfStockEl  = document.getElementById('outOfStock');

    let allInventory = [], filtered = [];

    const ugx = v => `UGX ${Number(v||0).toLocaleString()}`;

    const notify = (msg, type='success') => {
        const n = document.createElement('div');
        n.style.cssText = `position:fixed;top:20px;right:20px;padding:1rem 1.5rem;
            background:${type==='success'?'#10b981':'#ef4444'};color:white;border-radius:.5rem;
            font-size:.875rem;font-weight:500;box-shadow:0 10px 15px -3px rgba(0,0,0,.1);z-index:9999;`;
        n.textContent = msg; document.body.appendChild(n);
        setTimeout(() => n.remove(), 3000);
    };

    const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

    // ── Stock status logic (single source of truth) ───────────
    const computeStatus = (item) => {
        if (!item.availableQuantity || item.availableQuantity === 0) return 'out-of-stock';
        if (item.reorderLevel > 0) {
            if (item.availableQuantity <= item.reorderLevel * 0.5) return 'critical';
            if (item.availableQuantity <= item.reorderLevel)       return 'low-stock';
        }
        // No reorderLevel set: flag low if ≤ 50 kg, critical if ≤ 20 kg
        if (item.availableQuantity <= 20) return 'critical';
        if (item.availableQuantity <= 50) return 'low-stock';
        return 'in-stock';
    };

    const statusConfig = {
        'in-stock':    { label:'In Stock',    color:'#10b981', bg:'#d1fae5', barColor:'#10b981', cardBg:'white',   borderColor:'#e5e7eb' },
        'low-stock':   { label:'Low Stock',   color:'#d97706', bg:'#fef3c7', barColor:'#f59e0b', cardBg:'#fffbeb', borderColor:'#f59e0b' },
        'critical':    { label:'Critical',    color:'#dc2626', bg:'#fee2e2', barColor:'#ef4444', cardBg:'#fff5f5', borderColor:'#ef4444' },
        'out-of-stock':{ label:'Out of Stock',color:'#b91c1c', bg:'#fecaca', barColor:'#ef4444', cardBg:'#fff1f2', borderColor:'#ef4444' }
    };

    const getBranchName = (item) =>
        (item.branch && typeof item.branch === 'object' && item.branch.name) ? item.branch.name : '—';

    const COLORS = ['#10b981','#3b82f6','#f59e0b','#8b5cf6','#ef4444','#06b6d4'];

    // ── Load inventory ────────────────────────────────────────
    const loadInventory = async () => {
        if (cardsEl) cardsEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:3rem;color:#6b7280;">Loading inventory…</div>`;
        if (!document.querySelector('#spin-css')) {
            const s = document.createElement('style'); s.id='spin-css';
            s.textContent='@keyframes spin{to{transform:rotate(360deg)}}'; document.head.appendChild(s);
        }

        const branchParam = user.role === 'director' && branchFilter?.value ? `?branch=${branchFilter.value}` : '';
        try {
            const r    = await fetch(`/api/inventory${branchParam}`, { headers: { Authorization:`Bearer ${token}` } });
            const data = await r.json();
            if (!r.ok) throw new Error(data.error || 'Failed to load');

            allInventory = data.data || [];
            filtered     = [...allInventory];
            updateStats();
            renderInventory();
        } catch (err) {
            notify(err.message, 'error');
            if (cardsEl) cardsEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:3rem;">
                <p style="color:#9ca3af;">${err.message}</p>
                <button onclick="location.reload()" style="margin-top:1rem;padding:.5rem 1rem;background:#10b981;color:white;border:none;border-radius:.5rem;cursor:pointer;">Retry</button>
            </div>`;
        }
    };

    // ── Update top stats from the live list ───────────────────
    const updateStats = () => {
        const totalKg    = allInventory.reduce((s,i) => s + (i.availableQuantity||0), 0);
        const totalVal   = allInventory.reduce((s,i) => s + ((i.sellingPrice||0)*(i.availableQuantity||0)), 0);
        const lowItems   = allInventory.filter(i => ['low-stock','critical'].includes(computeStatus(i)));
        const outItems   = allInventory.filter(i => computeStatus(i) === 'out-of-stock');

        if (totalStockEl)  totalStockEl.textContent  = `${totalKg.toLocaleString()} kg`;
        if (prodTypesEl)   prodTypesEl.textContent   = allInventory.length;
        if (invValueEl)    invValueEl.textContent     = ugx(totalVal);
        if (lowStockEl)    lowStockEl.textContent     = lowItems.length;
        if (outOfStockEl)  outOfStockEl.textContent   = outItems.length;

        // Visually highlight stat card if there are low-stock items
        const lowCard = lowStockEl?.closest('.stat-card');
        if (lowCard) {
            if (lowItems.length > 0) {
                lowCard.style.borderLeft = '4px solid #ef4444';
                lowCard.style.background = 'linear-gradient(135deg,#fff5f5,#fff)';
            } else {
                lowCard.style.borderLeft = '';
                lowCard.style.background = '';
            }
        }
    };

    const renderInventory = () => {
        if (!filtered.length) { renderEmpty(); return; }
        renderCards();
        renderTable();
    };

    const renderEmpty = () => {
        const html = `<div style="grid-column:1/-1;text-align:center;padding:3rem;">
            <p style="color:#9ca3af;margin-bottom:1rem;">No inventory items found.</p>
            <a href="/html/add-produce.html" style="padding:.6rem 1.25rem;background:#10b981;color:white;text-decoration:none;border-radius:.5rem;font-weight:600;">Add Produce</a>
        </div>`;
        if (cardsEl) cardsEl.innerHTML = html;
        if (tableEl) tableEl.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:2rem;color:#9ca3af;">No items to display</td></tr>`;
    };

    // ── Cards ─────────────────────────────────────────────────
    const renderCards = () => {
        if (!cardsEl) return;
        cardsEl.innerHTML = filtered.map((item, i) => {
            const status = computeStatus(item);
            const cfg    = statusConfig[status];
            const color  = COLORS[i % COLORS.length];
            // Out-of-stock: show full red bar. Others: % of reorder level
            let barWidth, barDisplay;
            if (status === 'out-of-stock') {
                barWidth   = 100;
                barDisplay = 'Empty';
            } else {
                barWidth   = item.reorderLevel > 0
                    ? Math.min((item.availableQuantity / item.reorderLevel) * 100, 150)
                    : (item.availableQuantity > 0 ? 100 : 0);
                barDisplay = Math.min(barWidth, 100).toFixed(0) + '%';
                barWidth   = Math.min(barWidth, 100);
            }
            const barColor   = cfg.barColor;
            const branchName = getBranchName(item);

            // Alert banner for low/critical/out-of-stock
            const alertIcon = status === 'out-of-stock'
                ? '<circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line>'
                : '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>';
            const alertText = status === 'out-of-stock'
                ? 'No stock — restock required'
                : `${cfg.label}${item.reorderLevel ? ` — reorder at ${item.reorderLevel} kg` : ''}`;
            const alertBanner = status !== 'in-stock' ? `
                <div style="display:flex;align-items:center;gap:.35rem;background:${cfg.bg};
                    border:1px solid ${cfg.borderColor}80;border-radius:.375rem;padding:.35rem .65rem;margin-bottom:.85rem;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="${cfg.color}" stroke-width="2.5">${alertIcon}</svg>
                    <span style="font-size:.72rem;font-weight:700;color:${cfg.color};">${alertText}</span>
                </div>` : '';

            return `
            <div style="background:${cfg.cardBg};border-radius:.625rem;padding:1.25rem;
                box-shadow:0 2px 6px rgba(0,0,0,.08);
                border-top:3px solid ${cfg.borderColor};">
                <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:1rem;">
                    <div style="width:44px;height:44px;background:${color};border-radius:.5rem;display:flex;align-items:center;justify-content:center;">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
                            <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                        </svg>
                    </div>
                    <span style="padding:.2rem .65rem;background:${cfg.color}20;color:${cfg.color};border-radius:1rem;font-size:.72rem;font-weight:700;">
                        ${cfg.label}
                    </span>
                </div>

                <h3 style="font-size:1rem;font-weight:700;color:#1f2937;margin-bottom:.2rem;">${item.produceName}</h3>
                <p style="color:#6b7280;font-size:.8rem;margin-bottom:.6rem;">${item.produceType}</p>

                <div style="display:inline-flex;align-items:center;gap:.25rem;background:#eff6ff;color:#2563eb;
                    padding:.18rem .55rem;border-radius:1rem;font-size:.72rem;font-weight:600;margin-bottom:.85rem;">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle>
                    </svg>
                    ${branchName}
                </div>

                ${alertBanner}

                <div style="margin-bottom:1rem;">
                    <div style="display:flex;justify-content:space-between;margin-bottom:.25rem;">
                        <span style="font-size:.72rem;color:#6b7280;">
                            ${status === 'out-of-stock' ? 'Stock Level' : 'Stock vs Reorder Level'}
                        </span>
                        <span style="font-size:.72rem;font-weight:700;color:${cfg.color};">${barDisplay}</span>
                    </div>
                    <div style="width:100%;height:7px;background:#e5e7eb;border-radius:1rem;overflow:hidden;">
                        <div style="width:${barWidth}%;height:100%;background:${barColor};border-radius:1rem;transition:width .3s;
                            ${status === 'out-of-stock' ? 'background:repeating-linear-gradient(45deg,#ef4444,#ef4444 4px,#fca5a5 4px,#fca5a5 8px);' : ''}">
                        </div>
                    </div>
                </div>

                <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;padding-top:.75rem;border-top:1px solid #e5e7eb;">
                    <div>
                        <p style="font-size:.72rem;color:#6b7280;margin-bottom:.15rem;">Available</p>
                        <p style="font-size:.95rem;font-weight:700;color:${cfg.color};">${item.availableQuantity.toLocaleString()} kg</p>
                    </div>
                    <div>
                        <p style="font-size:.72rem;color:#6b7280;margin-bottom:.15rem;">Price/kg</p>
                        <p style="font-size:.95rem;font-weight:700;color:#10b981;">${ugx(item.sellingPrice)}</p>
                    </div>
                </div>
            </div>`;
        }).join('');
    };

    // ── Table ─────────────────────────────────────────────────
    const renderTable = () => {
        if (!tableEl) return;
        const canDelete = user.role === 'manager' || user.role === 'director';
        tableEl.innerHTML = filtered.map(item => {
            const status = computeStatus(item);
            const cfg    = statusConfig[status];
            const branch = getBranchName(item);
            return `
            <tr>
                <td><strong>${item.produceName}</strong></td>
                <td>${item.produceType}</td>
                <td>
                    <span style="display:inline-flex;align-items:center;gap:.25rem;background:#eff6ff;color:#2563eb;
                        padding:.18rem .55rem;border-radius:1rem;font-size:.72rem;font-weight:600;">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle>
                        </svg>
                        ${branch}
                    </span>
                </td>
                <td style="font-weight:700;color:${cfg.color};">${item.availableQuantity.toLocaleString()} kg</td>
                <td>${item.initialQuantity?.toLocaleString() || '—'} kg</td>
                <td>${item.soldQuantity?.toLocaleString() || '0'} kg</td>
                <td>${ugx(item.costPrice)}</td>
                <td>${ugx(item.sellingPrice)}</td>
                <td>
                    <span style="padding:.2rem .65rem;background:${cfg.color}20;color:${cfg.color};
                        border-radius:1rem;font-size:.72rem;font-weight:700;white-space:nowrap;">
                        ${cfg.label}
                    </span>
                </td>
                <td>${canDelete ? `
                    <button onclick="deleteInventoryItem('${item._id}','${item.produceName.replace(/'/g,"\\\'")}')"
                        style="padding:.2rem .55rem;background:#fee2e2;color:#ef4444;border:1px solid #fca5a5;
                        border-radius:.375rem;font-size:.72rem;cursor:pointer;font-weight:700;">Delete</button>` : ''}
                </td>
            </tr>`;
        }).join('');
    };

    // ── Search filter ─────────────────────────────────────────
    const applyFilter = () => {
        const q = searchInput?.value.toLowerCase() || '';
        filtered = allInventory.filter(i =>
            !q ||
            i.produceName.toLowerCase().includes(q) ||
            i.produceType.toLowerCase().includes(q) ||
            getBranchName(i).toLowerCase().includes(q)
        );
        renderInventory();
    };

    searchInput?.addEventListener('input', debounce(applyFilter, 400));
    branchFilter?.addEventListener('change', loadInventory);
    refreshBtn?.addEventListener('click', () => { notify('Refreshing…'); loadInventory(); });
    exportBtn?.addEventListener('click', () => notify('Export coming soon'));

    document.querySelectorAll('.logout').forEach(l => l.addEventListener('click', e => {
        e.preventDefault();
        if (confirm('Log out?')) { localStorage.clear(); window.location.href='/html/login.html'; }
    }));

    loadInventory();
});

window.deleteInventoryItem = async (id, name) => {
    if (!confirm(`Permanently delete "${name}" from inventory?\nThis cannot be undone.`)) return;
    const token = localStorage.getItem('token');
    try {
        const r    = await fetch(`/api/inventory/${id}`, { method:'DELETE', headers:{ Authorization:`Bearer ${token}` } });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Failed to delete');
        location.reload();
    } catch (err) { alert('Error: ' + err.message); }
};