import { Resend } from 'resend';

let connectionSettings: any;

async function getCredentials() {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=resend',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  if (!connectionSettings || (!connectionSettings.settings.api_key)) {
    throw new Error('Resend not connected');
  }
  
  console.log('Resend settings:', JSON.stringify(connectionSettings.settings, null, 2));
  
  return {apiKey: connectionSettings.settings.api_key, fromEmail: connectionSettings.settings.from_email};
}

async function getUncachableResendClient() {
  const credentials = await getCredentials();
  return {
    client: new Resend(credentials.apiKey),
    fromEmail: credentials.fromEmail
  };
}

export async function sendChildAccountInvitation(
  recipientEmail: string, 
  inviteCode: string,
  parentName: string
) {
  try {
    console.log('Starting invitation email send...');
    const { client, fromEmail } = await getUncachableResendClient();
    
    console.log('Using fromEmail:', fromEmail);
    
    // Generate the invite link
    const baseUrl = process.env.REPLIT_DOMAINS 
      ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}`
      : 'http://localhost:5000';
    
    const inviteLink = `${baseUrl}/invite-register?invite=${inviteCode}`;
    
    console.log('Sending email to:', recipientEmail, 'from:', fromEmail);
    
    const { data, error } = await client.emails.send({
      from: fromEmail,
      to: [recipientEmail],
      subject: `You've been invited to join ${parentName}'s family account on Storylife`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background-color: #f8f9fa; border-radius: 8px; padding: 30px; margin-bottom: 20px;">
              <h1 style="color: #2563eb; margin-top: 0;">You're Invited to Storylife!</h1>
              <p style="font-size: 16px; margin-bottom: 20px;">
                <strong>${parentName}</strong> has invited you to join their family account on Storylife, 
                where you can create and read interactive storybooks together.
              </p>
              
              <div style="background-color: white; border-radius: 6px; padding: 20px; margin: 20px 0;">
                <p style="margin-top: 0; font-size: 14px; color: #666;">Your invitation code:</p>
                <p style="font-size: 20px; font-weight: bold; color: #2563eb; margin: 10px 0; font-family: monospace;">
                  ${inviteCode}
                </p>
              </div>
              
              <a href="${inviteLink}" 
                 style="display: inline-block; background-color: #2563eb; color: white; text-decoration: none; 
                        padding: 12px 30px; border-radius: 6px; font-weight: bold; margin: 20px 0;">
                Accept Invitation
              </a>
              
              <p style="font-size: 14px; color: #666; margin-top: 20px;">
                Or copy and paste this link into your browser:<br>
                <a href="${inviteLink}" style="color: #2563eb; word-break: break-all;">${inviteLink}</a>
              </p>
              
              <p style="font-size: 14px; color: #666; margin-top: 30px;">
                This invitation will expire in 7 days.
              </p>
            </div>
            
            <div style="text-align: center; font-size: 12px; color: #999; margin-top: 20px;">
              <p>This is an automated email from Storylife. Please do not reply to this email.</p>
            </div>
          </body>
        </html>
      `,
    });

    if (error) {
      console.error('Resend error response:', JSON.stringify(error, null, 2));
      throw error;
    }

    console.log('Invitation email sent successfully:', JSON.stringify(data, null, 2));
    return data;
  } catch (error) {
    console.error('Failed to send invitation email:', JSON.stringify(error, null, 2));
    throw error;
  }
}
