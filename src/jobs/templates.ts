function wrapEmail(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#f8fafc; color:#0f172a; padding:24px;">
    <div style="max-width:600px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; padding:28px;">
      <p style="font-size:12px; text-transform:uppercase; letter-spacing:0.08em; color:#64748b; margin:0 0 8px;">GoodsNeverDeliver Seller CRM</p>
      <h1 style="font-size:20px; margin:0 0 16px; color:#0f172a;">${title}</h1>
      <div style="font-size:14px; line-height:1.6; color:#334155;">${bodyHtml}</div>
      <hr style="border:none; border-top:1px solid #e2e8f0; margin:24px 0 14px;" />
      <p style="font-size:12px; color:#64748b; margin:0;">Automated GoodsNeverDeliver Notification</p>
    </div>
  </body>
</html>`;
}

export function renderPasswordResetEmail(params: { name: string; url: string }) {
  return {
    subject: "Reset your GoodsNeverDeliver Seller CRM password",
    html: wrapEmail(
      "Password Reset Request",
      `<p>Hi ${params.name},</p>
       <p>We received a request to reset your password. Click below to choose a new password:</p>
       <p><a href="${params.url}" style="display:inline-block; background:#0f172a; color:#fff; padding:10px 18px; border-radius:6px; text-decoration:none;">Reset Password</a></p>
       <p>If you did not request this, you can safely ignore this email.</p>`
    ),
    text: `Hi ${params.name}, reset your password using: ${params.url}`,
  };
}

export function renderVerificationEmail(params: { name: string; url: string }) {
  return {
    subject: "Verify your GoodsNeverDeliver account email",
    html: wrapEmail(
      "Verify Your Email",
      `<p>Hi ${params.name},</p>
       <p>Please verify your email address to complete account setup:</p>
       <p><a href="${params.url}" style="display:inline-block; background:#0f172a; color:#fff; padding:10px 18px; border-radius:6px; text-decoration:none;">Verify Email</a></p>`
    ),
    text: `Hi ${params.name}, verify your email: ${params.url}`,
  };
}

export function renderApplicationConfirmationEmail(params: {
  fullName: string;
  businessName: string;
  applicationNumber: string;
  statusUrl: string;
}) {
  return {
    subject: `Seller Application Received (${params.applicationNumber})`,
    html: wrapEmail(
      "Application Received",
      `<p>Hi ${params.fullName},</p>
       <p>Thank you for applying to sell on our marketplace with <strong>${params.businessName}</strong>.</p>
       <p>Your reference number is <strong>${params.applicationNumber}</strong>. Status: <strong>PENDING</strong>.</p>
       <p>Our review team manually verifies every application. You can check your application status anytime:</p>
       <p><a href="${params.statusUrl}" style="display:inline-block; background:#0f172a; color:#fff; padding:10px 18px; border-radius:6px; text-decoration:none;">Check Application Status</a></p>`
    ),
    text: `Hi ${params.fullName}, your seller application ${params.applicationNumber} for ${params.businessName} is PENDING review. Track status at: ${params.statusUrl}`,
  };
}

export function renderAdminNewApplicationEmail(params: {
  applicationNumber: string;
  businessName: string;
  storeName: string;
  applicantEmail: string;
  reviewUrl: string;
}) {
  return {
    subject: `New Seller Application: ${params.storeName} (${params.applicationNumber})`,
    html: wrapEmail(
      "New Seller Application Submitted",
      `<p>A new seller application requires review:</p>
       <ul>
         <li><strong>Reference:</strong> ${params.applicationNumber}</li>
         <li><strong>Business:</strong> ${params.businessName}</li>
         <li><strong>Store Name:</strong> ${params.storeName}</li>
         <li><strong>Applicant Email:</strong> ${params.applicantEmail}</li>
       </ul>
       <p><a href="${params.reviewUrl}" style="display:inline-block; background:#0f172a; color:#fff; padding:10px 18px; border-radius:6px; text-decoration:none;">Review Application</a></p>`
    ),
    text: `New seller application ${params.applicationNumber} (${params.storeName} / ${params.applicantEmail}). Review at: ${params.reviewUrl}`,
  };
}

export function renderApplicationApprovedEmail(params: {
  fullName: string;
  storeName: string;
  sellerCode: string;
  dashboardUrl: string;
}) {
  return {
    subject: `Congratulations! Your Seller Account (${params.storeName}) is Approved`,
    html: wrapEmail(
      "Seller Application Approved",
      `<p>Hi ${params.fullName},</p>
       <p>Your seller application for <strong>${params.storeName}</strong> (Seller ID: <strong>${params.sellerCode}</strong>) has been approved.</p>
       <p>You now have access to the Seller CRM dashboard to list products, manage inventory, and fulfill orders.</p>
       <p><a href="${params.dashboardUrl}" style="display:inline-block; background:#0f172a; color:#fff; padding:10px 18px; border-radius:6px; text-decoration:none;">Open Seller Dashboard</a></p>`
    ),
    text: `Hi ${params.fullName}, your seller account ${params.storeName} (${params.sellerCode}) is approved! Access dashboard: ${params.dashboardUrl}`,
  };
}

export function renderApplicationRejectedEmail(params: {
  fullName: string;
  businessName: string;
  applicationNumber: string;
  reason: string;
}) {
  return {
    subject: `Update on Seller Application (${params.applicationNumber})`,
    html: wrapEmail(
      "Seller Application Decision",
      `<p>Hi ${params.fullName},</p>
       <p>After reviewing your application (${params.applicationNumber}) for <strong>${params.businessName}</strong>, we are unable to approve it at this time.</p>
       <p><strong>Reason:</strong> ${params.reason}</p>`
    ),
    text: `Hi ${params.fullName}, your seller application (${params.applicationNumber}) for ${params.businessName} was rejected. Reason: ${params.reason}`,
  };
}

export function renderSellerLifecycleEmail(params: {
  title: string;
  subject: string;
  recipientName: string;
  message: string;
  reason?: string;
}) {
  return {
    subject: params.subject,
    html: wrapEmail(
      params.title,
      `<p>Hi ${params.recipientName},</p>
       <p>${params.message}</p>
       ${params.reason ? `<p><strong>Details:</strong> ${params.reason}</p>` : ""}`
    ),
    text: `Hi ${params.recipientName}, ${params.message}${params.reason ? ` Details: ${params.reason}` : ""}`,
  };
}
