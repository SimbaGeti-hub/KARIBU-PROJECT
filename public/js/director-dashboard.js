// ====================================
// DIRECTOR DASHBOARD
// ====================================
document.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const user  = JSON.parse(localStorage.getItem('user') || 'null');
    if (!token || !user) { window.location.href = '/html/login.html'; return; }
    if (user.role !== 'director') {
        alert('Access denied. Director access required.');
        RBAC.redirectToDashboard(user.role); return;
    }

    const overallStatsEl   = document.getElementById('overallStats');
    const branchCompEl     = document.getElementById('branchComparison');
    const revenueEl        = document.getElementById('revenueBreakdown');
    const topPerfEl        = document.getElementById('topPerformers');
    const recentTxEl       = document.getElementById('recentTransactions');
    const dateRangeSelect  = document.getElementById('dateRangeSelect');
    const notifCount       = document.getElementById('notificationCount');

    // ── helpers ──────────────────────────────────────────────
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

    // ── date range → query params ─────────────────────────────
    const getDateParams = (range) => {
        const now = new Date();
        let from, to = now.toISOString().split('T')[0];
        if (range === 'today') {
            from = to;
        } else if (range === 'week') {
            const d = new Date(now); d.setDate(d.getDate() - d.getDay());
            from = d.toISOString().split('T')[0];
        } else if (range === 'month') {
            from = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`;
        } else { // year
            from = `${now.getFullYear()}-01-01`;
        }
        return `dateFrom=${from}&dateTo=${to}`;
    };

    // ── main load ─────────────────────────────────────────────
    const loadDashboard = async (range = 'month') => {
        if (overallStatsEl) overallStatsEl.innerHTML = spinnerHTML();

        if (!document.querySelector('#spin-css')) {
            const s = document.createElement('style'); s.id = 'spin-css';
            s.textContent = '@keyframes spin{to{transform:rotate(360deg)}}';
            document.head.appendChild(s);
        }

        const dateParams = getDateParams(range);

        const [salesReport, perfReport, branchesData, usersData, recentSalesData, inventoryData] = await Promise.all([
            get(`/api/reports/sales?${dateParams}`),
            get(`/api/reports/performance?${dateParams}`),
            get('/api/branches'),
            get('/api/users'),
            get('/api/sales?limit=10'),
            get('/api/inventory')
        ]);

        const sales   = salesReport?.data   || {};
        const perf    = perfReport?.data    || {};
        const overall = sales.overall       || {};

        // ── stat cards ─────────────────────────────────────
        const statCards = [
            { label:'Total Revenue',   value: ugx(overall.totalRevenue),  sub: `${overall.totalSales||0} transactions`,         icon:'dollar',   color:'card-green'  },
            { label:'Net Profit',      value: ugx(overall.totalProfit),   sub: profitMargin(overall),                           icon:'trending', color:'card-blue'   },
            { label:'System Users',    value: usersData?.count || usersData?.data?.length || '—',
                                                                           sub: `${branchesData?.count || branchesData?.data?.length || 0} branches`,
                                                                                                                                 icon:'users',    color:'card-orange' },
            { label:'Avg Sale Value',  value: ugx(overall.avgSaleValue),  sub: `per transaction`,                               icon:'chart',    color:'card-purple' }
        ];
        renderStatCards(overallStatsEl, statCards);

        // ── branch comparison ──────────────────────────────
        renderBranchComparison(branchesData?.data || [], perf.branchComparison || []);

        // ── revenue breakdown (by payment method from raw sales) ──
        renderRevenueBreakdown(recentSalesData?.data || [], sales.salesByType || []);

        // ── top performers ──────────────────────────────────
        renderTopPerformers(perf.agentPerformance || []);

        // ── recent transactions ────────────────────────────
        renderRecentTransactions(recentSalesData?.data || []);

        // ── low-stock notification badge ───────────────────
        const inv = inventoryData?.data || [];
        const lowCount = inv.filter(i => ['low-stock','critical','out-of-stock'].includes(computeStatus(i))).length;
        if (notifCount) {
            notifCount.textContent = lowCount;
            notifCount.style.display = lowCount > 0 ? 'flex' : 'none';
        }
    };

    function profitMargin(o) {
        if (!o.totalRevenue || o.totalRevenue === 0) return '0% margin';
        return `${((o.totalProfit/o.totalRevenue)*100).toFixed(1)}% margin`;
    }

    function computeStatus(item) {
        if (!item.availableQuantity || item.availableQuantity === 0) return 'out-of-stock';
        if (item.reorderLevel && item.availableQuantity <= item.reorderLevel * 0.5) return 'critical';
        if (item.reorderLevel && item.availableQuantity <= item.reorderLevel) return 'low-stock';
        return 'in-stock';
    }

    // ── RENDER: stat cards ───────────────────────────────────
    const iconPaths = {
        dollar:  `<line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>`,
        trending:`<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline>`,
        users:   `<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>`,
        chart:   `<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>`
    };

    function renderStatCards(container, cards) {
        if (!container) return;
        container.innerHTML = cards.map(c => `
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

    // ── RENDER: branch comparison (with sales data merged) ───
    function renderBranchComparison(branches, branchSales) {
        if (!branchCompEl) return;
        if (!branches.length) {
            branchCompEl.innerHTML = emptyState('No branch data available'); return;
        }
        // merge branch info with sales data
        branchCompEl.innerHTML = branches.map(b => {
            const bs = branchSales.find(s => s.branchName === b.name) || {};
            return `
            <div style="padding:1rem;background:#f9fafb;border-radius:.5rem;margin-bottom:.75rem;border-left:4px solid #10b981;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.35rem;">
                    <div>
                        <h4 style="margin:0;font-size:.95rem;color:#1f2937;">${b.name}</h4>
                        <p style="margin:.1rem 0 0;font-size:.78rem;color:#6b7280;">${b.code}${b.location?.city ? ' · ' + b.location.city : ''}</p>
                    </div>
                    <span style="background:#d1fae5;color:#065f46;padding:.2rem .65rem;border-radius:1rem;font-size:.72rem;font-weight:700;">Active</span>
                </div>
                ${bs.totalRevenue ? `
                <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:.5rem;margin-top:.6rem;padding-top:.6rem;border-top:1px solid #e5e7eb;">
                    <div><p style="font-size:.7rem;color:#9ca3af;margin:0;">Revenue</p><p style="font-size:.85rem;font-weight:700;color:#10b981;margin:.1rem 0 0;">${ugx(bs.totalRevenue)}</p></div>
                    <div><p style="font-size:.7rem;color:#9ca3af;margin:0;">Sales</p><p style="font-size:.85rem;font-weight:700;color:#1f2937;margin:.1rem 0 0;">${bs.totalSales||0}</p></div>
                    <div><p style="font-size:.7rem;color:#9ca3af;margin:0;">Profit</p><p style="font-size:.85rem;font-weight:700;color:#3b82f6;margin:.1rem 0 0;">${ugx(bs.totalProfit)}</p></div>
                </div>` : '<p style="font-size:.78rem;color:#9ca3af;margin:.4rem 0 0;">No sales in selected period</p>'}
            </div>`;
        }).join('');
    }

    // ── RENDER: revenue breakdown by PAYMENT METHOD ──────────
    function renderRevenueBreakdown(salesList, salesByType) {
        if (!revenueEl) return;

        // Build payment method breakdown from actual sales records
        const byMethod = {};
        salesList.forEach(s => {
            const method = s.paymentMethod || (s.saleType === 'credit' ? 'Credit' : 'Cash');
            if (!byMethod[method]) byMethod[method] = { revenue: 0, count: 0 };
            byMethod[method].revenue += s.totalAmount || 0;
            byMethod[method].count++;
        });

        // Also add sale type totals from the report (covers all time, not just recent 10)
        const bySaleType = {};
        salesByType.forEach(t => {
            bySaleType[t._id] = t;
        });

        const totalRevenue = Object.values(byMethod).reduce((s, v) => s + v.revenue, 0);

        if (!Object.keys(byMethod).length && !salesByType.length) {
            revenueEl.innerHTML = emptyState('No revenue data for this period'); return;
        }

        const methodColors = {
            'Cash':           '#10b981',
            'Mobile Money':   '#3b82f6',
            'Bank Transfer':  '#8b5cf6',
            'Credit':         '#f59e0b'
        };

        // Show payment method breakdown from recent transactions
        let html = '';
        if (Object.keys(byMethod).length) {
            html += `<p style="font-size:.72rem;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:.05em;margin-bottom:.6rem;">By Payment Method (last 10)</p>`;
            html += Object.entries(byMethod).map(([method, d]) => {
                const pct = totalRevenue > 0 ? ((d.revenue / totalRevenue) * 100).toFixed(0) : 0;
                const color = methodColors[method] || '#6b7280';
                return `
                <div style="margin-bottom:.85rem;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.3rem;">
                        <span style="font-weight:600;font-size:.875rem;color:#1f2937;">${method}</span>
                        <span style="font-weight:700;color:${color};font-size:.875rem;">${ugx(d.revenue)}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:.5rem;">
                        <div style="flex:1;height:7px;background:#e5e7eb;border-radius:1rem;overflow:hidden;">
                            <div style="width:${pct}%;height:100%;background:${color};border-radius:1rem;"></div>
                        </div>
                        <span style="font-size:.72rem;color:#6b7280;min-width:32px;text-align:right;">${pct}%</span>
                    </div>
                    <p style="font-size:.72rem;color:#9ca3af;margin:.15rem 0 0;">${d.count} transaction${d.count!==1?'s':''}</p>
                </div>`;
            }).join('');
        }

        // Show cash vs credit totals from full report
        if (salesByType.length) {
            const grandTotal = salesByType.reduce((s, t) => s + (t.revenue||0), 0);
            html += `<p style="font-size:.72rem;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:.05em;margin:.75rem 0 .6rem;padding-top:.75rem;border-top:1px solid #e5e7eb;">By Sale Type (full period)</p>`;
            html += salesByType.map(t => {
                const pct = grandTotal > 0 ? ((t.revenue / grandTotal)*100).toFixed(0) : 0;
                const color = t._id === 'cash' ? '#10b981' : '#f59e0b';
                return `
                <div style="margin-bottom:.85rem;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.3rem;">
                        <span style="font-weight:600;font-size:.875rem;color:#1f2937;text-transform:capitalize;">${t._id}</span>
                        <span style="font-weight:700;color:${color};font-size:.875rem;">${ugx(t.revenue)}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:.5rem;">
                        <div style="flex:1;height:7px;background:#e5e7eb;border-radius:1rem;overflow:hidden;">
                            <div style="width:${pct}%;height:100%;background:${color};border-radius:1rem;"></div>
                        </div>
                        <span style="font-size:.72rem;color:#6b7280;min-width:32px;text-align:right;">${pct}%</span>
                    </div>
                    <p style="font-size:.72rem;color:#9ca3af;margin:.15rem 0 0;">${t.count} transaction${t.count!==1?'s':''}</p>
                </div>`;
            }).join('');
        }

        revenueEl.innerHTML = html;
    }

    // ── RENDER: top performers ───────────────────────────────
    function renderTopPerformers(performers) {
        if (!topPerfEl) return;
        if (!performers.length) { topPerfEl.innerHTML = emptyState('No performance data for this period'); return; }
        const medals = ['🥇','🥈','🥉'];
        topPerfEl.innerHTML = performers.slice(0,5).map((p,i) => `
            <div style="display:flex;align-items:center;gap:.75rem;padding:.85rem 1rem;background:#f9fafb;border-radius:.5rem;margin-bottom:.5rem;">
                <span style="font-size:1.2rem;min-width:1.5rem;">${medals[i]||`#${i+1}`}</span>
                <div style="flex:1;">
                    <p style="margin:0;font-weight:700;font-size:.9rem;color:#1f2937;">${p.agentName||'—'}</p>
                    <p style="margin:.1rem 0 0;font-size:.75rem;color:#6b7280;">${p.employeeId||''} · ${p.totalSales||0} sales</p>
                </div>
                <span style="font-weight:700;color:#10b981;font-size:.9rem;">${ugx(p.totalRevenue)}</span>
            </div>`).join('');
    }

    // ── RENDER: recent transactions (REAL data) ──────────────
    function renderRecentTransactions(sales) {
        if (!recentTxEl) return;
        if (!sales.length) {
            recentTxEl.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:2.5rem;color:#9ca3af;">No recent transactions</td></tr>`;
            return;
        }
        const methodBadgeColor = { 'Cash':'#d1fae5|#065f46', 'Mobile Money':'#dbeafe|#1e40af', 'Bank Transfer':'#ede9fe|#5b21b6', 'Credit':'#fef3c7|#92400e' };
        recentTxEl.innerHTML = sales.map(s => {
            const method  = s.paymentMethod || (s.saleType==='credit' ? 'Credit' : 'Cash');
            const [bg, fg] = (methodBadgeColor[method]||'#f3f4f6|#374151').split('|');
            const branchName = s.branch?.name || s.branch || '—';
            const agentName  = s.salesAgent?.firstName
                ? `${s.salesAgent.firstName} ${s.salesAgent.lastName}`
                : (s.salesAgent || '—');
            return `<tr>
                <td>${new Date(s.saleDate).toLocaleDateString('en-GB',{day:'2-digit',month:'short'})}</td>
                <td style="font-family:monospace;font-size:.78rem;color:#6b7280;">${s.saleId||'—'}</td>
                <td><span style="font-size:.75rem;font-weight:600;color:#2563eb;">${branchName}</span></td>
                <td><span style="background:${bg};color:${fg};padding:.15rem .55rem;border-radius:1rem;font-size:.72rem;font-weight:700;">${method}</span></td>
                <td style="font-weight:700;color:#10b981;">${ugx(s.totalAmount)}</td>
                <td style="font-size:.8rem;color:#374151;">${agentName}</td>
            </tr>`;
        }).join('');
    }

    // ── utilities ─────────────────────────────────────────────
    function spinnerHTML() {
        return `<div style="grid-column:1/-1;text-align:center;padding:2.5rem;">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" style="animation:spin 1s linear infinite;">
                <circle cx="12" cy="12" r="10" opacity=".25"></circle><path d="M12 2a10 10 0 0 1 10 10" opacity=".75"></path>
            </svg>
            <p style="margin-top:1rem;color:#6b7280;">Loading dashboard…</p>
        </div>`;
    }
    function emptyState(msg) {
        return `<p style="text-align:center;color:#9ca3af;padding:1.5rem 0;">${msg}</p>`;
    }

    // ── date range change ─────────────────────────────────────
    dateRangeSelect?.addEventListener('change', () => loadDashboard(dateRangeSelect.value));

    // ── logout ────────────────────────────────────────────────
    document.querySelectorAll('.logout').forEach(l => l.addEventListener('click', e => {
        e.preventDefault();
        if (confirm('Log out?')) { localStorage.clear(); window.location.href='/html/login.html'; }
    }));

    loadDashboard();
    setInterval(() => loadDashboard(dateRangeSelect?.value||'month'), 300000);
});