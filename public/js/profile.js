// ====================================
// USER PROFILE
// ====================================

document.addEventListener('DOMContentLoaded', function() {
    const editPersonalInfoBtn = document.getElementById('editPersonalInfo');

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

    // Load user profile data
    const loadProfileData = async () => {
        try {
            // This will be replaced with actual API call
            await new Promise(resolve => setTimeout(resolve, 500));

            // Mock user data
            const userData = {
                fullName: 'John Doe',
                email: 'john.doe@karibugroceries.com',
                phone: '+256 700 123456',
                dateOfBirth: 'January 15, 1990',
                address: 'Kampala, Uganda',
                employeeId: 'EMP-2024-001',
                position: 'Manager',
                branch: 'Branch 1 - Kampala',
                dateJoined: 'January 1, 2024',
                manager: 'Jane Smith',
                totalSales: 156,
                revenue: 45000000,
                tenure: 45
            };

            updateProfileDisplay(userData);

        } catch (error) {
            console.error('Error loading profile:', error);
            showNotification('Failed to load profile data', 'error');
        }
    };

    // Update profile display
    const updateProfileDisplay = (data) => {
        // Update header
        document.getElementById('profileFullName').textContent = data.fullName;
        document.getElementById('profileRole').textContent = `${data.position} • ${data.branch}`;
        document.getElementById('profileTotalSales').textContent = data.totalSales;
        document.getElementById('profileRevenue').textContent = `UGX ${data.revenue.toLocaleString()}`;
        document.getElementById('profileTenure').textContent = `${data.tenure} Days`;

        // Update welcome message
        document.getElementById('welcomeUserName').textContent = data.fullName.split(' ')[0];

        // Update personal information
        document.getElementById('infoFullName').textContent = data.fullName;
        document.getElementById('infoEmail').textContent = data.email;
        document.getElementById('infoPhone').textContent = data.phone;
        document.getElementById('infoDOB').textContent = data.dateOfBirth;
        document.getElementById('infoAddress').textContent = data.address;

        // Update employment information
        document.getElementById('infoEmployeeID').textContent = data.employeeId;
        document.getElementById('infoPosition').textContent = data.position;
        document.getElementById('infoBranch').textContent = data.branch;
        document.getElementById('infoDateJoined').textContent = data.dateJoined;
        document.getElementById('infoManager').textContent = data.manager;
    };

    // Edit personal information
    editPersonalInfoBtn?.addEventListener('click', () => {
        showNotification('Edit profile functionality will be implemented', 'success');
        // This will open a modal or navigate to edit page
    });

    // Avatar edit button
    const avatarEditBtn = document.querySelector('.avatar-edit-btn');
    avatarEditBtn?.addEventListener('click', () => {
        showNotification('Avatar upload functionality will be implemented', 'success');
        // This will open file picker
    });

    // Settings toggle switches
    document.querySelectorAll('.toggle-switch input').forEach(toggle => {
        toggle.addEventListener('change', function() {
            const setting = this.closest('.setting-item').querySelector('h4').textContent;
            const status = this.checked ? 'enabled' : 'disabled';
            showNotification(`${setting} ${status}`, 'success');
        });
    });

    // Settings buttons
    document.querySelectorAll('.setting-item button').forEach(button => {
        button.addEventListener('click', function() {
            const setting = this.closest('.setting-item').querySelector('h4').textContent;
            showNotification(`${setting} clicked`, 'success');
        });
    });

    // Initial load
    loadProfileData();
});