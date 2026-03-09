const sendEmail = require('../utils/sendEmail');
require('dotenv').config();

const testEmail = async () => {
    try {
        console.log('🔄 Testing email configuration...');
        console.log('SMTP Host:', process.env.SMTP_HOST);
        console.log('SMTP Email:', process.env.SMTP_EMAIL);
        
        await sendEmail({
            email: process.env.SMTP_EMAIL, // Send to yourself
            subject: 'Karibu Groceries - Email Test',
            message: `
                <h2>Email Configuration Successful!</h2>
                <p>Your email service is configured correctly.</p>
                <p>You can now send invitation emails to users.</p>
                <hr>
                <p style="color: #6b7280; font-size: 0.875rem;">
                    This is a test email from Karibu Groceries system.
                </p>
            `
        });
        
        console.log('✅ Email sent successfully!');
        console.log('📧 Check your inbox:', process.env.SMTP_EMAIL);
        process.exit(0);
    } catch (error) {
        console.error('❌ Email test failed:', error.message);
        console.error('\nPlease check:');
        console.error('1. SMTP credentials in .env file');
        console.error('2. Internet connection');
        console.error('3. Email service is enabled');
        console.error('4. For Gmail: App Password is generated');
        process.exit(1);
    }
};

testEmail();