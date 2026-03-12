# 🛒 Karibu Groceries Management System

A comprehensive enterprise-grade wholesale produce management system built with Node.js, Express, MongoDB, and vanilla JavaScript for multi-branch inventory, sales tracking, credit management, and advanced reporting with robust role-based access control.

## 🔑 Super Admin Credentials
```
📧 Email: janetjorom02@gmail.com
🔑 Password: Janet@password123
👤 Role: Director (Super Admin)
```

⚠️ **CRITICAL:** Change this password immediately after first login via Profile → Change Password. Use minimum 8 characters with letters, numbers, and symbols. Never share these credentials.

## 🎯 Overview

Karibu Groceries is a professional wholesale produce management platform for businesses with multiple branches providing inventory management, sales tracking, credit management, and reporting. Key features include multi-branch support, three-tier role-based access (Director/Manager/Attendant), invitation-only registration via email, real-time inventory tracking with automatic stock updates, credit sales with NIN validation, comprehensive analytics, and automated email notifications. The system uses JWT authentication with bcrypt password hashing, provides role-specific dashboards, automatic inventory calculations (cost per kg, profit margins, expected revenue), low stock alerts, and branch-level data isolation for managers while giving directors full system visibility.

## 💻 Technology Stack

**Backend:** Node.js, Express.js, MongoDB with Mongoose ODM, JWT authentication, bcrypt password hashing, Nodemailer for emails, express-validator, dotenv for environment management. **Frontend:** Vanilla JavaScript ES6+, Custom CSS3, Fetch API for HTTP requests, localStorage for state, custom-built UI components. **Development:** Nodemon for auto-reload, npm for packages, Git for version control.

## 🚀 Quick Start Installation

**Prerequisites:** Node.js v14+, MongoDB v4.4+, npm, Git.
```bash
# Clone repository
git clone https://github.com/your-username/karibu-groceries.git
cd karibu-groceries

# Install dependencies
npm install

# Create .env file with:
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://localhost:27017/karibu-groceries
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars
JWT_EXPIRE=30d
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_EMAIL=your-email@gmail.com
SMTP_PASSWORD=your-gmail-app-password
FROM_EMAIL=noreply@karibugroceries.com
FROM_NAME=Karibu Groceries

# Start MongoDB
net start MongoDB  # Windows (as Admin)
sudo systemctl start mongod  # Linux/Mac

# Create super admin
node scripts/createSuperAdmin.js

# Test email (optional)
npm run test-email

# Start server
npm run dev  # Development with auto-reload
npm start    # Production
```

Server runs at `http://localhost:5000`. Login at `/html/login.html` with super admin credentials, change password immediately, then create branches before inviting users.

## ⚙️ Gmail Email Setup

Enable 2-Factor Authentication in Google Account → Security → 2-Step Verification → App passwords → Select Mail and Other → Copy 16-character password → Update `.env` with `SMTP_EMAIL` and `SMTP_PASSWORD`. Test with `npm run test-email`.

## 🏗️ System Architecture & Workflow

**Frontend → RBAC Layer → API Client (Fetch + JWT) → Express Server → Auth Middleware (JWT + bcrypt) → Routes → Controllers (Business Logic) → Models (Mongoose) → MongoDB**

**User Onboarding:** Director logs in → User Management → Invite User (name, email, role, branch) → System creates inactive user with 24hr token → Email sent with registration link → User clicks link → Pre-filled form shown (only phone & password needed) → Account auto-activated → User logs in → Redirected to role-appropriate dashboard.

**Inventory & Sales Flow:** Manager adds produce → System auto-calculates (cost/kg, profit margin, revenue) → Inventory auto-created → Attendant records sale → System validates stock availability → If sufficient: inventory updated, sale recorded → If insufficient: error shown, sale rejected → Real-time stock tracking with low stock alerts (< 20% of original).

**Credit Sales:** Manager records credit sale → Enters buyer info with NIN (CM + 14 digits format) → Sets due date → Transaction recorded → System tracks payment status (pending/partial/completed/overdue) → Automatic overdue flagging → Payment history maintained.

**RBAC Protection:** Every page checks user token + role → Unauthorized access auto-redirects to appropriate dashboard → Directors see all branches, Managers see own branch only, Attendants see own sales only → Navigation items auto-hide based on permissions → API endpoints protected with JWT + role middleware.

## 👥 User Roles & Permissions

**Director (Super Admin):** Full system access including user management (invite/activate/deactivate/delete), branch management (create/edit/delete), all branches visibility, system-wide analytics and reports, pricing updates across all branches, cannot be deactivated or deleted, sees all data from all branches.

**Manager:** Branch-level access only, can add produce to inventory, record cash and credit sales, manage credit sales and payments, view branch-specific reports, update pricing for branch, view branch inventory and sales, cannot manage users or other branches, limited to assigned branch data.

**Sales Attendant:** Record cash sales only, view own sales history, view inventory (read-only), cannot add produce, cannot manage credits, cannot access reports, cannot change pricing, limited to own sales data within assigned branch.

**Access Matrix:** User Management (Director only) | Add Branch (Director only) | Add Produce (Director + Manager) | Record Sale (All roles) | Credit Sales (Director + Manager) | View All Sales (Director: all, Manager: branch, Attendant: own) | Pricing (Director + Manager) | Reports (Director + Manager) | Delete Users (Director only).

## 📡 API Endpoints Reference

**Auth:** `POST /api/auth/login` (email, password) → returns JWT token | `POST /api/auth/invite` [Director, requires Bearer token] (firstName, lastName, email, role, branch) → sends invitation email | `POST /api/auth/complete-registration/:token` (phone, password) → activates account | `POST /api/auth/forgot-password` (email) → sends reset link | `GET /api/auth/me` [Protected] → returns current user | `PUT /api/auth/update-password` [Protected] (currentPassword, newPassword).

**Users:** `GET /api/users` [Director] → all users | `GET /api/users/:id` [Director] → single user | `PUT /api/users/:id` [Director] → update user | `DELETE /api/users/:id` [Director] → delete user | `PUT /api/users/:id/toggle-status` [Director] → activate/deactivate | `GET /api/users/profile` [Protected] → own profile | `PUT /api/users/profile` [Protected] → update own profile | `PUT /api/users/change-password` [Protected] (currentPassword, newPassword).

**Branches:** `POST /api/branches` [Director] (name, code, location: {address, city, region, country}, contact: {phone, email}) → create branch | `GET /api/branches` [Protected] → all branches | `GET /api/branches/:id` [Protected] → single branch | `PUT /api/branches/:id` [Director] → update branch | `DELETE /api/branches/:id` [Director] → delete branch.

**Produce:** `POST /api/produce` [Director/Manager] (name, type, quantity, cost, sellingPrice, branch, dealer, procurementDate) → add produce (auto-creates inventory) | `GET /api/produce` [Protected] → all produce | `GET /api/produce/:id` [Protected] → single produce.

**Inventory:** `GET /api/inventory` [Protected] → all inventory (filtered by role) | `GET /api/inventory/:id` [Protected] → single inventory item | Auto-updated on sales, provides low stock alerts.

**Sales:** `POST /api/sales` [Protected] (produce, quantity, pricePerKg, totalAmount, saleType, buyer, paymentMethod) → record sale (validates stock, updates inventory) | `GET /api/sales` [Protected] → all sales (role-filtered: Director: all, Manager: branch, Attendant: own) | `GET /api/sales/stats` [Director/Manager] → sales statistics | `GET /api/sales/my-sales` [Attendant] → own sales only.

**Credit:** `POST /api/credit` [Director/Manager] (buyer: {name, nationalId, contact, location}, produce, amountDue, dispatchDate, dueDate) → record credit sale | `GET /api/credit` [Director/Manager] → all credits (branch-filtered for managers) | `GET /api/credit/stats` [Director/Manager] → credit statistics | `PUT /api/credit/:id` [Director/Manager] → update payment status.

**Reports:** `GET /api/reports/sales` [Director/Manager] → sales reports | `GET /api/reports/inventory` [Director/Manager] → inventory reports | `GET /api/reports/credit` [Director/Manager] → credit reports | `GET /api/reports/performance` [Director] → performance analytics.

All protected endpoints require `Authorization: Bearer {jwt-token}` header. Returns `{success: true/false, data/error, message}` format.

## 🗄️ Database Collections

**users:** _id, firstName, lastName, email (unique), password (hashed), phone, role (director/manager/attendant), branch (ref), employeeId, isActive (default: false), isSuperAdmin (default: false), invitationToken, invitationExpires, invitedBy (ref User), invitedAt, activatedAt, lastLogin, createdAt, updatedAt.

**branches:** _id, name, code (unique), location {address, city, region, country}, contact {phone, email}, description, isActive, createdAt, updatedAt.

**produce:** _id, name, type, quantity, cost, costPerKg (auto-calculated), sellingPrice, profitMargin (auto-calculated), expectedRevenue (auto-calculated), branch (ref), dealer {type, name, contact, location}, procurementDate, notes, createdBy (ref User), createdAt, updatedAt.

**inventory:** _id, produce (ref), branch (ref), initialQuantity, currentQuantity, quantitySold, status (in-stock/low-stock/out-of-stock), lastUpdated, createdAt, updatedAt. Auto-created when produce added, auto-updated on sales.

**sales:** _id, produce (ref), quantity, pricePerKg, totalAmount, saleType (cash/credit), branch (ref), salesAgent (ref User), buyer {name, contact}, paymentMethod, notes, saleDate, createdAt, updatedAt.

**credits:** _id, buyer {name, nationalId (CM+14 digits), contact, location}, produce {type, name, quantity}, amountDue, amountPaid, status (pending/partial/completed/overdue), dispatchDate, dueDate, branch (ref), salesAgent (ref User), notes, createdAt, updatedAt.

## 📁 Project Structure
```
karibu-groceries/
├── config/db.js                    # MongoDB connection
├── controllers/                    # Business logic
│   ├── authController.js          # Auth & invitations (login, invite, complete-registration)
│   ├── userController.js          # User CRUD & profile management
│   ├── branchController.js        # Branch operations
│   ├── produceController.js       # Produce management
│   ├── inventoryController.js     # Inventory tracking
│   ├── salesController.js         # Sales recording & stats
│   ├── creditController.js        # Credit management
│   └── reportController.js        # Analytics & reports
├── middleware/                     # Request processing
│   ├── auth.js                    # JWT verification (protect, authorize)
│   ├── error.js                   # Global error handler
│   └── validation.js              # Input validation
├── models/                         # Mongoose schemas
│   ├── User.js                    # User model with invitation methods
│   ├── Branch.js, Produce.js, Inventory.js, Sale.js, Credit.js
├── routes/                         # API endpoints
│   ├── auth.js, users.js, branches.js, produce.js, inventory.js, sales.js, credit.js, reports.js
├── scripts/
│   ├── createSuperAdmin.js        # Creates director with preset credentials
│   └── testEmail.js               # Email configuration tester
├── utils/
│   ├── errorResponse.js           # Custom error class
│   └── sendEmail.js               # Nodemailer service
├── html/                           # Frontend pages
│   ├── login.html, complete-registration.html (invitation completion)
│   ├── director-dashboard.html, manager-dashboard.html, attendant-dashboard.html
│   ├── users-management.html (invite/manage users)
│   ├── add-branch.html, add-produce.html, record-sale.html, credit-sale.html
│   ├── sales-view.html, inventory.html, pricing.html, reports.html, profile.html
├── public/
│   ├── css/
│   │   ├── dashboard.css          # Main dashboard styles
│   │   └── components.css         # Reusable components
│   └── js/
│       ├── rbac.js                # Role-based access control (page protection)
│       ├── api.js                 # API helper functions (fetch with JWT)
│       ├── auth.js                # Login/logout logic
│       ├── users-management.js    # User invite/manage logic
│       ├── [role]-dashboard.js    # Dashboard-specific logic (3 files)
│       ├── add-produce.js, record-sale.js, credit-sale.js, sales-view.js
│       ├── inventory.js, pricing.js, reports.js, profile.js
├── .env                            # Environment variables (not in git)
├── .gitignore                      # Git exclusions
├── package.json                    # Dependencies & scripts
├── server.js                       # Express app entry point
└── README.md                       # This file
```

## 📖 Usage Workflows

**First-Time Setup:** Install → Configure .env → Start MongoDB → `node scripts/createSuperAdmin.js` → `npm run dev` → Login at `localhost:5000/html/login.html` → Change password → Create first branch → Ready to invite users.

**Director Workflow:** Login → User Management → Invite User (name, email, role, branch) → User receives email → User completes registration → Director can activate/deactivate/delete users → View system-wide analytics → Monitor all branches → Manage all operations.

**Manager Workflow:** Login with invitation credentials → View branch dashboard → Add Produce (system auto-creates inventory, calculates costs/margins) → Record Sales (cash/credit) → Manage credit payments → Update pricing → Generate branch reports → Monitor branch performance.

**Attendant Workflow:** Login → View available inventory → Record Sale (select produce, enter quantity, buyer info) → System validates stock → Sale recorded, inventory updated → View own sales history → Check daily totals.

**Inviting Users:** Director → User Management → Invite User button → Fill form (firstName, lastName, email, role: manager/attendant, branch) → Send Invitation → System creates inactive user with 24hr token → Email sent with "Complete Registration" link → User clicks link → Sees pre-filled info (name, email, role, branch) → Enters phone + password → Account auto-activated → User can login immediately.

**Adding Produce:** Manager/Director → Add Produce → Fill form (name, type, quantity ≥1000kg, cost ≥10,000 UGX, sellingPrice > cost, dealer info, procurement date) → Submit → System auto-calculates costPerKg, profitMargin, expectedRevenue → Inventory record auto-created with currentQuantity = quantity → Stock available for sales.

**Recording Sale:** Attendant/Manager → Record Sale → Select Produce (dropdown shows only available stock) → Enter quantity → System validates: quantity ≤ currentQuantity → If valid: calculate totalAmount → Enter buyer info → Select payment method → Submit → Inventory currentQuantity reduced by sale quantity → Sale recorded with salesAgent = current user → If insufficient stock: error shown "Insufficient stock available".

**Credit Sale:** Manager/Director → Credit Sales → Enter buyer (name, NIN: CM+14digits, contact, location) → Select produce → Enter quantity & amount due (min 10,000 UGX) → Set dispatch date & due date (dueDate > dispatchDate) → Submit → Credit recorded with status: pending → System tracks payments → Auto-flags overdue when dueDate passed → Manager can update payment status to partial/completed.

## 🔧 Common Issues & Solutions

**Cannot login:** Verify email/password correct → Check account is active (contact director) → For super admin use: janetjorom02@gmail.com / Janet@password123 → Clear browser cache → Try different browser. **Email not sending:** Check SMTP credentials in .env → For Gmail: use App Password not account password (Google Account → Security → 2FA → App passwords) → Verify port 587 not blocked by firewall → Run `npm run test-email` → Check server console for errors. **Invitation expired:** Director → User Management → Delete expired user → Send new invitation → User must complete within 24 hours. **MongoDB connection failed:** Windows: `net start MongoDB` as Admin → Linux/Mac: `sudo systemctl start mongod` → Verify with `mongosh` command → Check MONGO_URI in .env correct. **Page access denied:** Verify role has permission for page (see access matrix) → Check localStorage has valid token → Re-login to refresh permissions → Verify rbac.js loaded in page. **Stock validation error:** Check inventory has available stock → Refresh inventory page → Contact manager to add more produce → Verify produce not out-of-stock. **Server won't start:** Check all dependencies installed: `npm install` → Verify .env file exists with all variables → Check MongoDB running → Look for missing files in console error → Verify port 5000 not in use.

**Installation errors (Windows PowerShell):** If "scripts disabled" error: Open PowerShell as Admin → `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` → Type Y → Close and reopen PowerShell → Run `npm install`. **Missing modules:** `npm install morgan colors cors dotenv express mongoose bcryptjs jsonwebtoken express-validator nodemailer` → Verify all installed with `npm list --depth=0`. **Super admin already exists:** Connect to MongoDB: `mongosh` → `use karibu-groceries` → `db.users.deleteOne({isSuperAdmin: true})` → Exit mongosh → Run `node scripts/createSuperAdmin.js` again.

## 🚀 Production Deployment Checklist

**Security:** Change super admin password → Update JWT_SECRET to random 32+ character string → Set NODE_ENV=production → Enable MongoDB authentication → Configure production SMTP (not Gmail) → Set up HTTPS/SSL certificates → Configure CORS for production domain only → Add rate limiting middleware → Implement request logging → Set up error tracking (Sentry/Rollbar).

**Infrastructure:** Use PM2 for process management → Set up reverse proxy (nginx/Apache) → Configure load balancing if needed → Enable MongoDB replication → Set up automated backups (daily database dumps) → Configure monitoring (uptime, performance) → Set up log rotation → Configure firewall rules → Use environment-specific .env files.

**Environment Variables (Production):** NODE_ENV=production | PORT=5000 | MONGO_URI=mongodb://user:pass@host:port/db?authSource=admin | JWT_SECRET=use-very-long-random-string-minimum-32-characters | SMTP_HOST=your-production-smtp | SMTP_PORT=587 | SMTP_EMAIL=noreply@yourdomain.com | SMTP_PASSWORD=production-password.

**Pre-Launch:** Test all user workflows → Verify email delivery → Test role permissions → Check inventory calculations → Validate stock updates → Test credit tracking → Verify reports accuracy → Load test with sample data → Test backup/restore procedure → Document admin procedures → Train users on each role.

## 📞 Support & Resources

**Built with:** Express.js (web framework) → MongoDB (database) → Mongoose (ODM) → JWT (authentication) → bcrypt (password hashing) → Nodemailer (email) → Vanilla JavaScript (frontend) → Custom CSS (styling).

**Scripts:** `npm start` (production mode) | `npm run dev` (development with nodemon) | `node scripts/createSuperAdmin.js` (create director) | `npm run test-email` (test email config).

**License:** ISC | **Version:** 1.0.0 | **Author:** Karibu Groceries Team

For issues: Check server console logs → Check browser console (F12) → Review this README → Check MongoDB logs → Verify .env configuration → Test with fresh browser session.

---

**🛒 Karibu Groceries Management System** - Professional wholesale produce management with enterprise-grade security, multi-branch support, and comprehensive analytics. Built for efficiency, designed for growth.