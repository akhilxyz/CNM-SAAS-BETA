import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY || 're_placeholder_123');

export async function sendInvitationEmail(email: string, teamName: string, inviteId: number) {
  const inviteLink = `${process.env.BASE_URL}/sign-up?inviteId=${inviteId}`;

  try {
    await resend.emails.send({
      from: `CNM <onboarding@resend.dev>`,
      to: email,
      subject: `Invitation to join ${teamName} on CNM`,
      html: `
        <div style="font-family: sans-serif; font-size: 16px; line-height: 1.6;">
          <h2>You've been invited!</h2>
          <p>You have been invited to join the team <strong>${teamName}</strong> on CNM.</p>
          <p>Click the link below to accept the invitation and set up your account:</p>
          <p>
            <a href="${inviteLink}" style="display: inline-block; padding: 10px 20px; background-color: #44A64D; color: white; text-decoration: none; border-radius: 5px;">
              Accept Invitation
            </a>
          </p>
          <p style="font-size: 14px; color: #666;">
            Or copy this link: <br />
            <a href="${inviteLink}">${inviteLink}</a>
          </p>
        </div>
      `
    });
  } catch (error) {
    console.error('Failed to send email:', error);
    throw new Error('Failed to send invitation email');
  }
}

export async function sendAdminCredentialsEmail(email: string, adminEmail: string, tempPass: string, loginUrl: string) {
  try {
    await resend.emails.send({
      from: `CNM <notifications@resend.dev>`,
      to: email,
      subject: `Your Admin Credentials for CNM`,
      html: `
        <div style="font-family: sans-serif; font-size: 16px; line-height: 1.6;">
          <h2>Plan Upgrade Successful!</h2>
          <p>Your workspace has been upgraded. As part of this upgrade, we have created a dedicated Admin account for you.</p>
          
          <div style="background-color: #f4f4f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0; font-weight: bold;">Admin Login Details:</p>
            <p style="margin: 5px 0;">Email: <code style="background: #e4e4e7; padding: 2px 5px; rounded: 4px;">${adminEmail}</code></p>
            <p style="margin: 5px 0;">Temporary Password: <code style="background: #e4e4e7; padding: 2px 5px; rounded: 4px;">${tempPass}</code></p>
            <p style="margin-top: 10px; font-size: 14px; color: #dc2626;">Important: Please change this password immediately upon first login.</p>
          </div>

          <p>
            <a href="${loginUrl}" style="display: inline-block; padding: 10px 20px; background-color: #000; color: white; text-decoration: none; border-radius: 5px;">
              Go to Admin Dashboard
            </a>
          </p>
        </div>
      `
    });
  } catch (error) {
    console.error('Failed to send admin credentials email:', error);
    // Don't throw, just log, so we don't break the webhook flow
  }
}

export async function sendNewPasswordEmail(email: string, newPassword: string) {
  try {
    await resend.emails.send({
      from: `CNM <notifications@resend.dev>`,
      to: email,
      subject: `Your New Password for CNM`,
      html: `
        <div style="font-family: sans-serif; font-size: 16px; line-height: 1.6;">
          <h2>Password Reset Request</h2>
          <p>We received a request to reset your password. Here is your new password:</p>
          
          <div style="background-color: #f4f4f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0; font-weight: bold;">New Password:</p>
            <p style="margin: 5px 0; font-size: 18px; letter-spacing: 1px;"><code style="background: #e4e4e7; padding: 4px 8px; rounded: 4px;">${newPassword}</code></p>
            <p style="margin-top: 10px; font-size: 14px; color: #dc2626;">Important: Please change this password immediately after logging in.</p>
          </div>

          <p>
            <a href="${process.env.BASE_URL}/sign-in" style="display: inline-block; padding: 10px 20px; background-color: #44A64D; color: white; text-decoration: none; border-radius: 5px;">
              Login Now
            </a>
          </p>
        </div>
      `
    });
  } catch (error) {
    console.error('Failed to send new password email:', error);
    throw new Error('Failed to send new password email');
  }
}