// ====================================
// ATTENDANT DASHBOARD
// ====================================
document.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const user  = JSON.parse(localStorage.getItem('user') || 'null');
    if (!token || !user) { window.location.href = '/html/login.html'; return; }
    if (user.role !== 'attendant' && user.role !== 'director') {
        alert('Access denied.'); RBAC.redirectToDashboard(user.role); return;
    }

    const statsGridEl  = document.getElementById('statsGrid');
    const stockEl      = document.getElementById('availableStock');
    const recentSalesEl= document.getElementById('recentSales');
    const userNameEl   = document.getElementById('userName');
    const userBranchEl = document.getElementById('userBranch');
    const welcomeEl    = document.getElementById('welcomeUserName');
    const notifCountEl = document.getElementById('notificationCount');

    if (userNameEl)   userNameEl.textContent   = `${user.firstName} ${user.lastName}`;
    if (userBranchEl) userBranchEl.textContent = user.branch?.name || 'Branch';
    if (welcomeEl)    welcomeEl.textContent    = user.firstName;

    const ugx = v => `UGX ${Number(v||0).toLocaleString()}`;

    const get = async (url) => {
        try {
            const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
            if (r.status === 401) { localStorage.clear(); window.location.href='/html/login.html'; return null; }
            return await r.json();
        } catch { return null; }
    };

    function computeStatus(item) {
        if (!item.availableQuantity || item.availableQuantity === 0) return 'out-of-stock';
        if (item.reorderLevel > 0) {
            if (item.availableQuantity <= item.reorderLevel * 0.5) return 'critical';
            if (item.availableQuantity <= item.reorderLevel)       return 'low-stock';
        }
        if (item.availableQuantity <= 50) return 'low-stock';
        return 'in-stock';
    }

    // ── main load ─────────────────────────────────────────────
    const loadDashboard = async () => {
        if (statsGridEl) statsGridEl.innerHTML = spinnerHTML();
        if (!document.querySelector('#spin-css')) {
            const s = document.createElement('style'); s.id='spin-css';
            s.textContent = '@keyframes spin{to{transform:rotate(360deg)}}';
            document.head.appendChild(s);
        }

        const [mySalesData, inventoryData] = await Promise.all([
            get('/api/sales/my-sales'),
            get('/api/inventory')
        ]);

        const mySales = mySalesData?.data || [];
        const inv     = inventoryData?.data || [];

        // Today's sales
        const today = new Date().toDateString();
        const todaySales = mySales.filter(s => new Date(s.saleDate).toDateString() === today);
        const todayRevenue = todaySales.reduce((sum,s) => sum + (s.totalAmount||0), 0);
        const avgSale = todaySales.length ? todayRevenue / todaySales.length : 0;

        // Low-stock count for notification
        const lowItems = inv.filter(i => ['low-stock','critical','out-of-stock'].includes(computeStatus(i)));

        // ── stat cards ────────────────────────────────────────
        const cards = [
            { label:"Today's Sales",    value: ugx(todayRevenue),                  sub: `${todaySales.length} transaction${todaySales.length!==1?'s':''}`, icon:'dollar', color:'card-green'  },
            { label:"All My Sales",     value: String(mySales.length),              sub: `total recorded`,                                                   icon:'cart',   color:'card-blue'   },
            { label:"Average Sale",     value: ugx(Math.round(avgSale)),            sub: `per transaction today`,                                            icon:'chart',  color:'card-purple' },
            { label:"Stock Alerts",     value: String(lowItems.length),             sub: lowItems.length > 0 ? 'Items need restocking' : 'All levels OK',    icon:'alert',  color: lowItems.length>0?'card-orange':'card-green' }
        ];
        renderStatCards(cards);
        renderAvailableStock(inv);
        renderRecentSales(mySales.slice(0,10));

        if (notifCountEl) {
            notifCountEl.textContent = lowItems.length;
            notifCountEl.style.display = lowItems.length > 0 ? 'flex' : 'none';
        }
    };

    // ── RENDER: stat cards ────────────────────────────────────
    const iconPaths = {
        dollar:`<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>`,
        cart:  `<circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>`,
        chart: `<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>`,
        alert: `<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>`
    };

    function renderStatCards(cards) {
        if (!statsGridEl) return;
        statsGridEl.innerHTML = cards.map(c => `
            <div class="stat-card ${c.color}">
                <div class="stat-icon">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${iconPaths[c.icon]}</svg>
                </div>
                <div class="stat-content">
                    <span class="stat-label">${c.label}</span>
                    <h3 class="stat-value">${c.value}</h3>
                    <div class="stat-trend"><span>${c.sub}</span></div>
                </div>
            </div>`).join('');
    }

    // ── RENDER: available stock with low-stock warnings ───────
    function renderAvailableStock(inv) {
        if (!stockEl) return;
        if (!inv.length) {
            stockEl.innerHTML = `<p style="text-align:center;color:#9ca3af;padding:1.5rem 0;">No stock available</p>`; return;
        }

        // Sort: low/critical/out-of-stock first so attendant sees problems immediately
        const sorted = [...inv].sort((a,b) => {
            const order = {'out-of-stock':0,'critical':1,'low-stock':2,'in-stock':3};
            return (order[computeStatus(a)]||3) - (order[computeStatus(b)]||3);
        });

        const statusColors = { 'in-stock':'#10b981', 'low-stock':'#f59e0b', 'critical':'#ef4444', 'out-of-stock':'#6b7280' };
        const statusLabels = { 'in-stock':'In Stock', 'low-stock':'Low Stock', 'critical':'Critical', 'out-of-stock':'Out of Stock' };

        stockEl.innerHTML = sorted.slice(0, 6).map(item => {
            const status = computeStatus(item);
            const color  = statusColors[status];
            const label  = statusLabels[status];
            return `
            <div style="display:flex;align-items:center;justify-content:space-between;
                padding:.75rem 1rem;border-radius:.5rem;margin-bottom:.4rem;
                background:${status==='in-stock'?'#f9fafb':'#fffbeb'};
                border-left:3px solid ${color};">
                <div>
                    <p style="margin:0;font-weight:600;font-size:.875rem;color:#1f2937;">${item.produceName}</p>
                    <p style="margin:.1rem 0 0;font-size:.75rem;color:#6b7280;">${item.availableQuantity} kg · <span style="color:${color};font-weight:600;">${label}</span></p>
                </div>
                <span style="font-weight:700;font-size:.85rem;color:#10b981;">${ugx(item.sellingPrice)}<span style="font-size:.7rem;font-weight:400;color:#9ca3af;">/kg</span></span>
            </div>`;
        }).join('');
    }

    // ── RENDER: recent sales ──────────────────────────────────
    function renderRecentSales(sales) {
        if (!recentSalesEl) return;
        if (!sales.length) {
            recentSalesEl.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:2rem;color:#9ca3af;">No sales yet</td></tr>`; return;
        }
        recentSalesEl.innerHTML = sales.map(s => `
            <tr>
                <td style="font-family:monospace;font-size:.78rem;color:#6b7280;">${s.saleId||'—'}</td>
                <td>${s.produceName}</td>
                <td style="font-weight:700;color:#10b981;">${ugx(s.totalAmount)}</td>
                <td>${new Date(s.saleDate).toLocaleDateString('en-GB',{day:'2-digit',month:'short'})}</td>
            </tr>`).join('');
    }

    function spinnerHTML() {
        return `<div style="grid-column:1/-1;text-align:center;padding:2.5rem;">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" style="animation:spin 1s linear infinite;">
                <circle cx="12" cy="12" r="10" opacity=".25"></circle><path d="M12 2a10 10 0 0 1 10 10" opacity=".75"></path>
            </svg>
            <p style="margin-top:1rem;color:#6b7280;">Loading dashboard…</p>
        </div>`;
    }

    document.querySelectorAll('.logout').forEach(l => l.addEventListener('click', e => {
        e.preventDefault();
        if (confirm('Log out?')) { localStorage.clear(); window.location.href='/html/login.html'; }
    }));

    loadDashboard();
    setInterval(loadDashboard, 300000);
});