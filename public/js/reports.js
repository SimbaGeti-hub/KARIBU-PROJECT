// ====================================
// REPORTS & ANALYTICS — Full Rewrite
// ====================================
document.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const user  = JSON.parse(localStorage.getItem('user') || 'null');
    if (!token || !user) { window.location.href = '/html/login.html'; return; }

    // ── State ──────────────────────────────────────────────────
    let activeType  = 'sales';   // sales | inventory | credit | performance
    let lastReport  = null;      // raw API data from last generate
    let lastParams  = {};

    // ── DOM refs ───────────────────────────────────────────────
    const output        = document.getElementById('reportOutput');
    const runBtn        = document.getElementById('runReport');
    const dlStrip       = document.getElementById('downloadStrip');
    const reportLabel   = document.getElementById('reportLabel');
    const dateRange     = document.getElementById('dateRange');
    const customFrom    = document.getElementById('customFrom');
    const customTo      = document.getElementById('customTo');
    const dateFrom      = document.getElementById('dateFrom');
    const dateTo        = document.getElementById('dateTo');
    const branchGroup   = document.getElementById('branchGroup');
    const branchFilter  = document.getElementById('branchFilter');
    const saleTypeGroup = document.getElementById('saleTypeGroup');
    const saleTypeFilter= document.getElementById('saleTypeFilter');

    // ── Notification ───────────────────────────────────────────
    const notify = (msg, type = 'success') => {
        const n = document.createElement('div');
        n.style.cssText = `position:fixed;top:20px;right:20px;padding:0.85rem 1.3rem;
            background:${type==='success'?'#10b981':'#ef4444'};color:white;border-radius:0.5rem;
            font-size:0.875rem;font-weight:500;box-shadow:0 4px 12px rgba(0,0,0,.15);z-index:9999;`;
        n.textContent = msg;
        document.body.appendChild(n);
        setTimeout(() => n.remove(), 3500);
    };

    // ── Date helpers ───────────────────────────────────────────
    const getDateRange = () => {
        const v = dateRange.value;
        const now = new Date();
        let from, to = now.toISOString().split('T')[0];
        if (v === 'today') {
            from = to;
        } else if (v === 'week') {
            const d = new Date(now); d.setDate(d.getDate() - d.getDay());
            from = d.toISOString().split('T')[0];
        } else if (v === 'month') {
            from = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`;
        } else if (v === 'quarter') {
            const q = Math.floor(now.getMonth()/3);
            from = `${now.getFullYear()}-${String(q*3+1).padStart(2,'0')}-01`;
        } else if (v === 'year') {
            from = `${now.getFullYear()}-01-01`;
        } else {
            from = dateFrom.value;
            to   = dateTo.value;
        }
        return { from, to };
    };

    const humanRange = () => {
        const v = dateRange.value;
        if (v === 'today')   return 'Today';
        if (v === 'week')    return 'This Week';
        if (v === 'month')   return 'This Month';
        if (v === 'quarter') return 'This Quarter';
        if (v === 'year')    return 'This Year';
        return `${dateFrom.value} to ${dateTo.value}`;
    };

    // ── Date range toggle ──────────────────────────────────────
    dateRange.addEventListener('change', () => {
        const c = dateRange.value === 'custom';
        customFrom.style.display = c ? '' : 'none';
        customTo.style.display   = c ? '' : 'none';
    });

    // ── Tab switching ──────────────────────────────────────────
    document.querySelectorAll('.report-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.report-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activeType = tab.dataset.type;
            dlStrip.classList.remove('visible');
            lastReport = null;
            output.innerHTML = `<div class="report-loading">Click <strong>Generate</strong> to load the ${activeType} report.</div>`;
            // Show/hide sale type filter
            saleTypeGroup.style.display = activeType === 'sales' ? '' : 'none';
        });
    });

    // ── Load branches (director) ───────────────────────────────
    if (user.role === 'director') {
        branchGroup.style.display = '';
        fetch('/api/branches', { headers: { Authorization: `Bearer ${token}` } })
            .then(r => r.json()).then(d => {
                (d.data || []).forEach(b => {
                    const o = document.createElement('option');
                    o.value = b._id; o.textContent = b.name;
                    branchFilter.appendChild(o);
                });
            }).catch(() => {});
    }

    // ── Generate ───────────────────────────────────────────────
    runBtn.addEventListener('click', generateReport);

    async function generateReport() {
        const { from, to } = getDateRange();
        const params = new URLSearchParams();
        if (from)                       params.append('dateFrom', from);
        if (to)                         params.append('dateTo',   to);
        if (branchFilter.value)         params.append('branch',   branchFilter.value);
        if (saleTypeFilter.value && activeType === 'sales') params.append('saleType', saleTypeFilter.value);
        lastParams = { from, to, branch: branchFilter.value, saleType: saleTypeFilter.value };

        output.innerHTML = `<div class="report-loading">⏳ Generating report…</div>`;
        runBtn.disabled = true;
        dlStrip.classList.remove('visible');

        try {
            const endpoints = {
                sales:       `/api/reports/sales?${params}`,
                inventory:   `/api/reports/inventory?${params}`,
                credit:      `/api/reports/credit?${params}`,
                performance: `/api/reports/performance?${params}`
            };

            const res  = await fetch(endpoints[activeType], { headers: { Authorization: `Bearer ${token}` } });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to generate report');

            lastReport = data.data;

            const typeLabels = { sales:'Sales', inventory:'Inventory', credit:'Credit', performance:'Performance' };
            reportLabel.textContent = `${typeLabels[activeType]} Report — ${humanRange()}`;
            dlStrip.classList.add('visible');

            if      (activeType === 'sales')       renderSales(data.data);
            else if (activeType === 'inventory')   renderInventory(data.data);
            else if (activeType === 'credit')      renderCredit(data.data);
            else if (activeType === 'performance') renderPerformance(data.data);

        } catch (err) {
            output.innerHTML = `<div class="report-error">❌ ${err.message}<br><button onclick="generateReport()" style="margin-top:0.75rem;padding:0.4rem 1rem;background:#10b981;color:white;border:none;border-radius:.375rem;cursor:pointer;">Retry</button></div>`;
            notify(err.message, 'error');
        } finally {
            runBtn.disabled = false;
        }
    }

    // ── Formatters ─────────────────────────────────────────────
    const ugx  = v => `UGX ${Number(v||0).toLocaleString()}`;
    const pct  = v => `${Number(v||0).toFixed(1)}%`;
    const num  = v => Number(v||0).toLocaleString();
    const date = v => v ? new Date(v).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}) : '—';

    // ── STATUS BADGE ───────────────────────────────────────────
    const badge = (status) => {
        const map = { completed:'green', cash:'green', paid:'green', pending:'amber', partial:'blue', overdue:'red', credit:'amber', cancelled:'red' };
        const cls = map[status] || 'blue';
        return `<span class="rbadge rbadge-${cls}">${status}</span>`;
    };

    // ── BAR ────────────────────────────────────────────────────
    const bar = (pctVal, color='') => {
        const c = pctVal > 80 ? '' : pctVal > 40 ? 'amber' : 'red';
        return `<div class="rbar"><div class="rbar-fill ${color||c}" style="width:${Math.min(pctVal,100)}%"></div></div>`;
    };

    // ── SALES REPORT ───────────────────────────────────────────
    function renderSales(d) {
        const o = d.overall || {};
        const byType    = d.salesByType    || d.bySaleType    || [];
        const byProduce = d.salesByProduce || d.byProduceType || [];
        const daily     = d.dailySales     || [];
        const top       = d.topProducts    || [];
        const agents    = d.topPerformers  || [];

        const cashRow  = byType.find(r => r._id === 'cash')   || {};
        const crRow    = byType.find(r => r._id === 'credit') || {};

        output.innerHTML = `
        <div id="printArea">
            <div class="r-stats">
                <div class="r-stat"><div class="label">Total Sales</div><div class="value">${num(o.totalSales)}</div><div class="sub">transactions</div></div>
                <div class="r-stat"><div class="label">Total Revenue</div><div class="value" style="color:#10b981;">${ugx(o.totalRevenue)}</div></div>
                <div class="r-stat"><div class="label">Total Profit</div><div class="value" style="color:#3b82f6;">${ugx(o.totalProfit)}</div></div>
                <div class="r-stat"><div class="label">Avg Sale Value</div><div class="value">${ugx(o.avgSaleValue)}</div></div>
                <div class="r-stat"><div class="label">Cash Sales</div><div class="value">${ugx(cashRow.revenue)}</div><div class="sub">${num(cashRow.count)} transactions</div></div>
                <div class="r-stat"><div class="label">Credit Sales</div><div class="value">${ugx(crRow.revenue)}</div><div class="sub">${num(crRow.count)} transactions</div></div>
            </div>

            <div class="r-section-head">Sales by Produce Type</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Produce Type</th><th>Transactions</th><th>Qty (kg)</th><th>Revenue</th><th>Profit</th></tr></thead>
                <tbody>${byProduce.map(r=>`<tr>
                    <td><strong>${r._id}</strong></td>
                    <td>${num(r.count)}</td>
                    <td>${num(r.quantity||r.totalQuantity)}</td>
                    <td>${ugx(r.revenue||r.totalRevenue)}</td>
                    <td>${ugx(r.profit||r.totalProfit)}</td>
                </tr>`).join('')||'<tr><td colspan="5" style="text-align:center;color:#9ca3af;">No data</td></tr>'}</tbody>
            </table></div>

            ${top.length ? `
            <div class="r-section-head">Top Products</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>#</th><th>Product</th><th>Sales</th><th>Qty (kg)</th><th>Revenue</th></tr></thead>
                <tbody>${top.map((r,i)=>`<tr>
                    <td style="color:#9ca3af;">${i+1}</td>
                    <td><strong>${r._id}</strong></td>
                    <td>${num(r.salesCount)}</td>
                    <td>${num(r.totalQuantity)}</td>
                    <td>${ugx(r.totalRevenue)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}

            ${agents.length ? `
            <div class="r-section-head">Top Sales Agents</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>#</th><th>Agent</th><th>ID</th><th>Sales</th><th>Revenue</th><th>Profit</th></tr></thead>
                <tbody>${agents.map((r,i)=>`<tr>
                    <td style="color:#9ca3af;">${i+1}</td>
                    <td><strong>${r.agentName||'—'}</strong></td>
                    <td style="font-family:monospace;font-size:.78rem;color:#6b7280;">${r.employeeId||'—'}</td>
                    <td>${num(r.totalSales)}</td>
                    <td>${ugx(r.totalRevenue)}</td>
                    <td>${ugx(r.totalProfit)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}

            ${daily.length ? `
            <div class="r-section-head">Daily Sales Trend</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Date</th><th>Sales</th><th>Revenue</th></tr></thead>
                <tbody>${daily.map(r=>`<tr>
                    <td>${r._id}</td><td>${num(r.sales)}</td><td>${ugx(r.revenue)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}
        </div>`;
    }

    // ── INVENTORY REPORT ───────────────────────────────────────
    function renderInventory(d) {
        const o       = d.overall       || {};
        const byType  = d.inventoryByType || [];
        const byStatus= d.inventoryByStatus || [];
        const low     = d.lowStockItems || [];
        const turn    = d.turnoverAnalysis || [];

        output.innerHTML = `
        <div id="printArea">
            <div class="r-stats">
                <div class="r-stat"><div class="label">Total Items</div><div class="value">${num(o.totalItems)}</div><div class="sub">in inventory</div></div>
                <div class="r-stat"><div class="label">Total Stock</div><div class="value">${num(o.totalQuantity)}</div><div class="sub">kg available</div></div>
                <div class="r-stat"><div class="label">Stock Value</div><div class="value" style="color:#10b981;">${ugx(o.totalValue)}</div></div>
                <div class="r-stat"><div class="label">Total Sold</div><div class="value">${num(o.totalSold)}</div><div class="sub">kg sold</div></div>
            </div>

            <div class="r-section-head">Stock by Produce Type</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Type</th><th>Items</th><th>Qty (kg)</th><th>Value (UGX)</th></tr></thead>
                <tbody>${byType.map(r=>`<tr>
                    <td><strong>${r._id}</strong></td>
                    <td>${num(r.count)}</td>
                    <td>${num(r.totalQuantity)}</td>
                    <td>${ugx(r.totalValue)}</td>
                </tr>`).join('')||'<tr><td colspan="4" style="text-align:center;color:#9ca3af;">No data</td></tr>'}</tbody>
            </table></div>

            <div class="r-section-head">Stock by Status</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Status</th><th>Items</th><th>Total Qty (kg)</th></tr></thead>
                <tbody>${byStatus.map(r=>`<tr>
                    <td>${badge(r._id)}</td>
                    <td>${num(r.count)}</td>
                    <td>${num(r.totalQuantity)}</td>
                </tr>`).join('')||'<tr><td colspan="3" style="text-align:center;color:#9ca3af;">No data</td></tr>'}</tbody>
            </table></div>

            ${low.length ? `
            <div class="r-section-head" style="color:#ef4444;">⚠ Low / Critical Stock Items</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Produce</th><th>Type</th><th>Branch</th><th>Available (kg)</th><th>Reorder Level</th><th>Status</th></tr></thead>
                <tbody>${low.map(r=>`<tr>
                    <td><strong>${r.produceName}</strong></td>
                    <td>${r.produceType}</td>
                    <td>${r.branch?.name||'—'}</td>
                    <td style="color:#ef4444;font-weight:700;">${num(r.availableQuantity)}</td>
                    <td>${num(r.reorderLevel)}</td>
                    <td>${badge(r.status)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}

            ${turn.length ? `
            <div class="r-section-head">Stock Turnover</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Produce</th><th>Type</th><th>Turnover</th><th>Rate</th></tr></thead>
                <tbody>${turn.map(r=>`<tr>
                    <td><strong>${r.produceName}</strong></td>
                    <td>${r.produceType}</td>
                    <td>${bar(r.turnoverRate)}</td>
                    <td>${pct(r.turnoverRate)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}
        </div>`;
    }

    // ── CREDIT REPORT ──────────────────────────────────────────
    function renderCredit(d) {
        const o         = d.overall     || {};
        const byStatus  = d.creditsByStatus || [];
        const overdue   = d.overdueCredits  || [];
        const debtors   = d.topDebtors      || [];
        const monthly   = d.monthlyCreditTrend || [];
        const rate      = d.collectionRate || 0;

        output.innerHTML = `
        <div id="printArea">
            <div class="r-stats">
                <div class="r-stat"><div class="label">Total Credits</div><div class="value">${num(o.totalCredits)}</div></div>
                <div class="r-stat"><div class="label">Amount Due</div><div class="value" style="color:#f59e0b;">${ugx(o.totalAmountDue)}</div></div>
                <div class="r-stat"><div class="label">Amount Collected</div><div class="value" style="color:#10b981;">${ugx(o.totalAmountPaid)}</div></div>
                <div class="r-stat"><div class="label">Outstanding Balance</div><div class="value" style="color:#ef4444;">${ugx(o.totalBalance)}</div></div>
                <div class="r-stat"><div class="label">Collection Rate</div>
                    <div class="value" style="color:${rate>=70?'#10b981':rate>=40?'#f59e0b':'#ef4444'};">${pct(rate)}</div>
                    <div style="margin-top:0.4rem;">${bar(rate)}</div>
                </div>
            </div>

            <div class="r-section-head">Credits by Status</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Status</th><th>Count</th><th>Total Due</th><th>Collected</th><th>Balance</th></tr></thead>
                <tbody>${byStatus.map(r=>`<tr>
                    <td>${badge(r._id)}</td>
                    <td>${num(r.count)}</td>
                    <td>${ugx(r.totalAmount)}</td>
                    <td>${ugx(r.totalPaid)}</td>
                    <td>${ugx(r.totalBalance)}</td>
                </tr>`).join('')||'<tr><td colspan="5" style="text-align:center;color:#9ca3af;">No data</td></tr>'}</tbody>
            </table></div>

            ${debtors.length ? `
            <div class="r-section-head">Top Outstanding Debtors</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>#</th><th>Buyer</th><th>Credits</th><th>Outstanding Balance</th></tr></thead>
                <tbody>${debtors.map((r,i)=>`<tr>
                    <td style="color:#9ca3af;">${i+1}</td>
                    <td><strong>${r.buyerName||'—'}</strong></td>
                    <td>${num(r.creditCount)}</td>
                    <td style="color:#ef4444;font-weight:700;">${ugx(r.totalDebt)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}

            ${overdue.length ? `
            <div class="r-section-head" style="color:#ef4444;">⚠ Overdue Credits</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Credit ID</th><th>Buyer</th><th>Due Date</th><th>Balance</th><th>Status</th></tr></thead>
                <tbody>${overdue.map(r=>`<tr>
                    <td style="font-family:monospace;font-size:.78rem;color:#6b7280;">${r.creditId||'—'}</td>
                    <td><strong>${r.buyer?.name||'—'}</strong></td>
                    <td style="color:#ef4444;">${date(r.dueDate)}</td>
                    <td style="color:#ef4444;font-weight:700;">${ugx(r.balance)}</td>
                    <td>${badge(r.status)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}

            ${monthly.length ? `
            <div class="r-section-head">Monthly Credit Trend</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Month</th><th>Credits</th><th>Amount Due</th><th>Collected</th></tr></thead>
                <tbody>${monthly.map(r=>`<tr>
                    <td>${r._id}</td><td>${num(r.count)}</td><td>${ugx(r.totalAmount)}</td><td>${ugx(r.totalCollected)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}
        </div>`;
    }

    // ── PERFORMANCE REPORT ─────────────────────────────────────
    function renderPerformance(d) {
        const agents  = d.agentPerformance   || [];
        const branches= d.branchComparison   || [];
        const products= d.productPerformance || [];

        output.innerHTML = `
        <div id="printArea">
            ${agents.length ? `
            <div class="r-section-head">Agent Performance</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>#</th><th>Agent</th><th>Employee ID</th><th>Role</th><th>Sales</th><th>Revenue</th><th>Profit</th><th>Avg Sale</th></tr></thead>
                <tbody>${agents.map((r,i)=>`<tr>
                    <td style="color:#9ca3af;">${i+1}</td>
                    <td><strong>${r.agentName||'—'}</strong></td>
                    <td style="font-family:monospace;font-size:.78rem;color:#6b7280;">${r.employeeId||'—'}</td>
                    <td>${badge(r.role)}</td>
                    <td>${num(r.totalSales)}</td>
                    <td>${ugx(r.totalRevenue)}</td>
                    <td>${ugx(r.totalProfit)}</td>
                    <td>${ugx(r.avgSaleValue)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : '<p style="color:#9ca3af;padding:1rem;text-align:center;">No agent data for this period.</p>'}

            ${branches.length ? `
            <div class="r-section-head">Branch Comparison</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>#</th><th>Branch</th><th>Code</th><th>Sales</th><th>Revenue</th><th>Profit</th></tr></thead>
                <tbody>${branches.map((r,i)=>`<tr>
                    <td style="color:#9ca3af;">${i+1}</td>
                    <td><strong>${r.branchName||'—'}</strong></td>
                    <td style="font-family:monospace;font-size:.78rem;color:#6b7280;">${r.branchCode||'—'}</td>
                    <td>${num(r.totalSales)}</td>
                    <td>${ugx(r.totalRevenue)}</td>
                    <td>${ugx(r.totalProfit)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}

            ${products.length ? `
            <div class="r-section-head">Product Performance</div>
            <div class="r-table-wrap"><table class="r-table">
                <thead><tr><th>Product Type</th><th>Sales</th><th>Qty (kg)</th><th>Revenue</th><th>Profit</th></tr></thead>
                <tbody>${products.map(r=>`<tr>
                    <td><strong>${r._id}</strong></td>
                    <td>${num(r.totalSales)}</td>
                    <td>${num(r.totalQuantity)}</td>
                    <td>${ugx(r.totalRevenue)}</td>
                    <td>${ugx(r.totalProfit)}</td>
                </tr>`).join('')}</tbody>
            </table></div>` : ''}
        </div>`;
    }

    // ── CSV Export ─────────────────────────────────────────────
    document.getElementById('dlCsv').addEventListener('click', () => {
        if (!lastReport) { notify('Generate a report first', 'error'); return; }
        const rows = [];
        const range = humanRange();

        if (activeType === 'sales') {
            const o = lastReport.overall || {};
            rows.push(['SALES REPORT', range]);
            rows.push([]);
            rows.push(['Metric', 'Value']);
            rows.push(['Total Sales', o.totalSales]);
            rows.push(['Total Revenue', o.totalRevenue]);
            rows.push(['Total Profit', o.totalProfit]);
            rows.push(['Avg Sale Value', o.avgSaleValue]);
            rows.push([]);
            rows.push(['Produce Type', 'Transactions', 'Qty (kg)', 'Revenue', 'Profit']);
            (lastReport.salesByProduce||lastReport.byProduceType||[]).forEach(r =>
                rows.push([r._id, r.count, r.quantity||r.totalQuantity, r.revenue||r.totalRevenue, r.profit||r.totalProfit]));
            rows.push([]);
            rows.push(['Date', 'Sales', 'Revenue']);
            (lastReport.dailySales||[]).forEach(r => rows.push([r._id, r.sales, r.revenue]));

        } else if (activeType === 'inventory') {
            const o = lastReport.overall || {};
            rows.push(['INVENTORY REPORT', range]);
            rows.push([]);
            rows.push(['Total Items', o.totalItems]);
            rows.push(['Total Stock (kg)', o.totalQuantity]);
            rows.push(['Stock Value', o.totalValue]);
            rows.push(['Total Sold (kg)', o.totalSold]);
            rows.push([]);
            rows.push(['Type', 'Items', 'Qty (kg)', 'Value']);
            (lastReport.inventoryByType||[]).forEach(r =>
                rows.push([r._id, r.count, r.totalQuantity, r.totalValue]));
            rows.push([]);
            rows.push(['Produce', 'Type', 'Available (kg)', 'Reorder Level', 'Status']);
            (lastReport.lowStockItems||[]).forEach(r =>
                rows.push([r.produceName, r.produceType, r.availableQuantity, r.reorderLevel, r.status]));

        } else if (activeType === 'credit') {
            const o = lastReport.overall || {};
            rows.push(['CREDIT REPORT', range]);
            rows.push([]);
            rows.push(['Total Credits', o.totalCredits]);
            rows.push(['Amount Due', o.totalAmountDue]);
            rows.push(['Amount Paid', o.totalAmountPaid]);
            rows.push(['Balance', o.totalBalance]);
            rows.push(['Collection Rate', (lastReport.collectionRate||0)+'%']);
            rows.push([]);
            rows.push(['Status', 'Count', 'Amount Due', 'Collected', 'Balance']);
            (lastReport.creditsByStatus||[]).forEach(r =>
                rows.push([r._id, r.count, r.totalAmount, r.totalPaid, r.totalBalance]));
            rows.push([]);
            rows.push(['Buyer', 'Credits', 'Outstanding Balance']);
            (lastReport.topDebtors||[]).forEach(r =>
                rows.push([r.buyerName, r.creditCount, r.totalDebt]));

        } else if (activeType === 'performance') {
            rows.push(['PERFORMANCE REPORT', range]);
            rows.push([]);
            rows.push(['Agent', 'Employee ID', 'Role', 'Sales', 'Revenue', 'Profit', 'Avg Sale']);
            (lastReport.agentPerformance||[]).forEach(r =>
                rows.push([r.agentName, r.employeeId, r.role, r.totalSales, r.totalRevenue, r.totalProfit, r.avgSaleValue]));
            if ((lastReport.branchComparison||[]).length) {
                rows.push([]);
                rows.push(['Branch', 'Code', 'Sales', 'Revenue', 'Profit']);
                (lastReport.branchComparison||[]).forEach(r =>
                    rows.push([r.branchName, r.branchCode, r.totalSales, r.totalRevenue, r.totalProfit]));
            }
        }

        const csv  = rows.map(r => r.map(v => `"${(v??'').toString().replace(/"/g,'""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = `karibu-${activeType}-report-${new Date().toISOString().split('T')[0]}.csv`;
        a.click(); URL.revokeObjectURL(url);
        notify('CSV downloaded');
    });

    // ── PDF Export (browser print-to-PDF) ─────────────────────
    document.getElementById('dlPdf').addEventListener('click', () => {
        if (!lastReport) { notify('Generate a report first', 'error'); return; }
        // Inject a styled print header, then trigger browser print-to-PDF
        const title = reportLabel.textContent;
        const styleTag = document.createElement('style');
        styleTag.id = 'printStyle';
        styleTag.textContent = `
            @media print {
                body * { visibility: hidden; }
                #printArea, #printArea * { visibility: visible; }
                #printArea { position: fixed; top: 0; left: 0; width: 100%; padding: 2cm; }
                .r-table thead th { background: #f9fafb !important; -webkit-print-color-adjust: exact; }
                h2.print-title { font-size: 1.4rem; margin-bottom: 0.5rem; color: #111827; }
                p.print-sub { font-size: 0.85rem; color: #6b7280; margin-bottom: 1.5rem; }
            }`;
        document.head.appendChild(styleTag);

        const pa = document.getElementById('printArea');
        if (pa) {
            pa.insertAdjacentHTML('afterbegin',
                `<h2 class="print-title">Karibu Groceries LTD — ${title}</h2>
                 <p class="print-sub">Generated: ${new Date().toLocaleString()}</p>`);
        }

        window.print();

        // Cleanup after print
        setTimeout(() => {
            styleTag.remove();
            pa?.querySelector('h2.print-title')?.remove();
            pa?.querySelector('p.print-sub')?.remove();
        }, 1500);
    });

    // ── Print ──────────────────────────────────────────────────
    document.getElementById('dlPrint').addEventListener('click', () => {
        if (!lastReport) { notify('Generate a report first', 'error'); return; }
        window.print();
    });

    // ── Logout ─────────────────────────────────────────────────
    document.querySelectorAll('.logout').forEach(link => {
        link.addEventListener('click', e => {
            e.preventDefault();
            if (confirm('Log out?')) {
                localStorage.removeItem('token'); localStorage.removeItem('user');
                window.location.href = '/html/login.html';
            }
        });
    });

    // Auto-generate on load with default (sales, this month)
    generateReport();
});