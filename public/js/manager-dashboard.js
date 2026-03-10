// ====================================
// MANAGER DASHBOARD
// ====================================
document.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const user  = JSON.parse(localStorage.getItem('user') || 'null');
    if (!token || !user) { window.location.href = '/html/login.html'; return; }
    if (user.role !== 'manager' && user.role !== 'director') {
        alert('Access denied.'); RBAC.redirectToDashboard(user.role); return;
    }

    const statsGridEl     = document.getElementById('statsGrid');
    const stockAlertsEl   = document.getElementById('stockAlerts');
    const recentTxEl      = document.getElementById('recentTransactions');
    const userNameEl      = document.getElementById('userName');
    const userBranchEl    = document.getElementById('userBranch');
    const welcomeEl       = document.getElementById('welcomeUserName');
    const notifCountEl    = document.getElementById('notificationCount');

    // user info
    if (userNameEl)  userNameEl.textContent  = `${user.firstName} ${user.lastName}`;
    if (userBranchEl) userBranchEl.textContent = user.branch?.name || 'Branch';
    if (welcomeEl)   welcomeEl.textContent   = user.firstName;

    const ugx = v => `UGX ${Number(v||0).toLocaleString()}`;
    const notify = (msg, type='success') => {
        const n = document.createElement('div');
        n.style.cssText = `position:fixed;top:20px;right:20px;padding:1rem 1.5rem;
            background:${type==='success'?'#10b981':'#ef4444'};color:white;border-radius:.5rem;
            font-size:.875rem;font-weight:500;box-shadow:0 10px 15px -3px rgba(0,0,0,.1);z-index:9999;`;
        n.textContent = msg; document.body.appendChild(n);
        setTimeout(() => n.remove(), 3500);
    };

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
        // Fallback: flag as low-stock if ≤ 50 kg without a reorder level set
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

        const [salesData, inventoryData, creditData, recentSalesData] = await Promise.all([
            get('/api/sales/stats'),
            get('/api/inventory'),
            get('/api/credit/stats'),
            get('/api/sales?limit=8')
        ]);

        const inv         = inventoryData?.data || [];
        const salesOverall = salesData?.data?.overall || {};
        const creditOverall= creditData?.data?.overall || {};

        // ── derive low-stock from inventory list ──────────────
        const alertItems = inv.filter(i => ['low-stock','critical','out-of-stock'].includes(computeStatus(i)));
        const lowCount   = alertItems.length;

        // ── total stock kg ────────────────────────────────────
        const totalKg   = inv.reduce((s,i) => s + (i.availableQuantity||0), 0);
        const totalItems = inv.length;

        // ── stat cards ────────────────────────────────────────
        const cards = [
            { label:'Branch Revenue',    value: ugx(salesOverall.totalRevenue),  sub: `${salesOverall.totalSales||0} transactions`,    icon:'dollar',  color:'card-green'  },
            { label:'Total Stock',       value: `${totalKg.toLocaleString()} kg`, sub: `${totalItems} product types`,                  icon:'box',     color:'card-blue'   },
            { label:'Low Stock Alerts',  value: String(lowCount),                sub: lowCount > 0 ? 'Require restocking' : 'All good',icon:'alert',   color: lowCount>0?'card-orange':'card-green' },
            { label:'Pending Credit',    value: ugx(creditOverall.totalBalance), sub: `${creditOverall.totalCredits||0} outstanding`,  icon:'credit',  color:'card-purple' }
        ];
        renderStatCards(cards);
        renderStockAlerts(alertItems);
        renderRecentTransactions(recentSalesData?.data || []);

        if (notifCountEl) {
            notifCountEl.textContent = lowCount;
            notifCountEl.style.display = lowCount > 0 ? 'flex' : 'none';
        }
    };

    // ── RENDER: stat cards ────────────────────────────────────
    const iconPaths = {
        dollar: `<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>`,
        box:    `<rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>`,
        alert:  `<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>`,
        credit: `<rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect><line x1="1" y1="10" x2="23" y2="10"></line>`
    };
    const colorMap = { dollar:'card-green', box:'card-blue', alert:'card-orange', credit:'card-purple' };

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

    // ── RENDER: stock alerts (derived from inventory data) ────
    function renderStockAlerts(items) {
        if (!stockAlertsEl) return;
        if (!items.length) {
            stockAlertsEl.innerHTML = `
                <div style="text-align:center;padding:1.5rem;">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="1.5" style="margin:0 auto .75rem;display:block;opacity:.5;">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>
                    </svg>
                    <p style="color:#9ca3af;font-size:.875rem;">All stock levels are healthy</p>
                </div>`;
            return;
        }

        const statusConfig = {
            'out-of-stock': { label:'Out of Stock',  bg:'#fee2e2', color:'#991b1b', border:'#fca5a5' },
            'critical':     { label:'Critical Stock', bg:'#fef3c7', color:'#92400e', border:'#fcd34d' },
            'low-stock':    { label:'Low Stock',      bg:'#fff7ed', color:'#9a3412', border:'#fdba74' }
        };

        stockAlertsEl.innerHTML = items.slice(0, 6).map(item => {
            const status = computeStatus(item);
            const cfg    = statusConfig[status] || statusConfig['low-stock'];
            const branchName = item.branch?.name || '';
            return `
            <div style="display:flex;align-items:center;gap:.75rem;padding:.85rem 1rem;
                background:${cfg.bg};border:1px solid ${cfg.border};border-radius:.5rem;margin-bottom:.5rem;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${cfg.color}" stroke-width="2" style="flex-shrink:0;">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                    <line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
                <div style="flex:1;min-width:0;">
                    <p style="margin:0;font-weight:700;font-size:.875rem;color:${cfg.color};">${item.produceName}</p>
                    <p style="margin:.1rem 0 0;font-size:.75rem;color:${cfg.color};opacity:.8;">
                        ${cfg.label} · <strong>${item.availableQuantity} kg</strong> remaining
                        ${branchName ? `· ${branchName}` : ''}
                    </p>
                </div>
                <a href="/html/inventory.html" style="font-size:.72rem;color:${cfg.color};font-weight:700;text-decoration:none;white-space:nowrap;">View →</a>
            </div>`;
        }).join('');

        if (items.length > 6) {
            stockAlertsEl.innerHTML += `<p style="text-align:center;font-size:.8rem;color:#6b7280;margin-top:.5rem;">
                +${items.length - 6} more · <a href="/html/inventory.html" style="color:#10b981;font-weight:600;">View all</a></p>`;
        }
    }

    // ── RENDER: recent transactions (real data) ───────────────
    function renderRecentTransactions(sales) {
        if (!recentTxEl) return;
        if (!sales.length) {
            recentTxEl.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:2rem;color:#9ca3af;">No recent transactions</td></tr>`;
            return;
        }
        const methodColors = { 'Cash':'#d1fae5|#065f46', 'Mobile Money':'#dbeafe|#1e40af', 'Bank Transfer':'#ede9fe|#5b21b6', 'Credit':'#fef3c7|#92400e' };
        recentTxEl.innerHTML = sales.map(s => {
            const method = s.paymentMethod || (s.saleType==='credit' ? 'Credit' : 'Cash');
            const [bg, fg] = (methodColors[method]||'#f3f4f6|#374151').split('|');
            return `<tr>
                <td style="font-family:monospace;font-size:.78rem;color:#6b7280;">${s.saleId||'—'}</td>
                <td><span style="background:${bg};color:${fg};padding:.15rem .55rem;border-radius:1rem;font-size:.72rem;font-weight:700;">${method}</span></td>
                <td style="font-weight:700;color:#10b981;">${ugx(s.totalAmount)}</td>
                <td>${new Date(s.saleDate).toLocaleDateString('en-GB',{day:'2-digit',month:'short'})}</td>
            </tr>`;
        }).join('');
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