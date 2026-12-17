<?php
namespace App\Services;

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception as PHPMailerException;

class EmailService {
    private $smtpHost;
    private $smtpPort;
    private $smtpUser;
    private $smtpPass;
    private $smtpEncryption;
    private $fromEmail;
    private $fromName;
    private $resendApiKey;
    private $appUrl;

    public function __construct() {
        $this->smtpHost = trim(getenv('SMTP_HOST') ?: ($_ENV['SMTP_HOST'] ?? ''));
        $this->smtpPort = (int)(getenv('SMTP_PORT') ?: ($_ENV['SMTP_PORT'] ?? 587));
        $this->smtpUser = trim(getenv('SMTP_USER') ?: ($_ENV['SMTP_USER'] ?? ''));
        $this->smtpPass = trim(getenv('SMTP_PASS') ?: ($_ENV['SMTP_PASS'] ?? ''));
        $this->smtpEncryption = strtolower(trim(getenv('SMTP_ENCRYPTION') ?: ($_ENV['SMTP_ENCRYPTION'] ?? 'tls')));
        $this->fromEmail = trim(getenv('SMTP_FROM_EMAIL') ?: ($_ENV['SMTP_FROM_EMAIL'] ?? $this->smtpUser ?: 'noreply@learnspace.edu.in'));
        $this->fromName = trim(getenv('SMTP_FROM_NAME') ?: ($_ENV['SMTP_FROM_NAME'] ?? 'Team LearnSpace'));
        $this->resendApiKey = trim(getenv('RESEND_API_KEY') ?: ($_ENV['RESEND_API_KEY'] ?? ''));
        $this->appUrl = rtrim(trim(getenv('APP_URL') ?: ($_ENV['APP_URL'] ?? 'https://digital-learning-platform-pearl.vercel.app')), '/');
    }

    public function getAppUrl() {
        if (!empty($_SERVER['HTTP_ORIGIN']) && strpos($_SERVER['HTTP_ORIGIN'], 'http') === 0) {
            return rtrim($_SERVER['HTTP_ORIGIN'], '/');
        }
        return $this->appUrl;
    }

    /**
     * Send rich HTML login notification email after successful student authentication.
     */
    public function sendLoginNotification($student) {
        $toEmail = $student['email'] ?? '';
        if (empty($toEmail) || !filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
            return ['sent' => false, 'reason' => 'invalid_email'];
        }

        $name = htmlspecialchars($student['name'] ?? 'Student', ENT_QUOTES, 'UTF-8');
        $emailEsc = htmlspecialchars($toEmail, ENT_QUOTES, 'UTF-8');
        $className = htmlspecialchars($student['className'] ?? 'Your Class', ENT_QUOTES, 'UTF-8');
        $rollNumber = htmlspecialchars($student['rollNumber'] ?? 'Assigned', ENT_QUOTES, 'UTF-8');
        $usn = htmlspecialchars($student['usn'] ?? 'LS-STUDENT', ENT_QUOTES, 'UTF-8');
        $loginTime = gmdate('d M Y, h:i A') . ' UTC';
        $portalUrl = htmlspecialchars($this->getAppUrl() . '/dashboard', ENT_QUOTES, 'UTF-8');

        $subject = 'Welcome Back to LearnSpace – Your Learning Journey Continues!';

        $htmlBody = <<<HTML
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{$subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0d14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e5e7eb;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0b0d14;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#131724;border:1px solid #252b3d;border-radius:20px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#182032 0%,#102a2e 100%);padding:28px 28px 22px;border-bottom:1px solid #252b3d;">
              <div style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:rgba(200,245,53,0.14);border:1px solid rgba(200,245,53,0.35);color:#c8f535;font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">
                LearnSpace Rural Digital Learning
              </div>
              <h1 style="margin:14px 0 6px;font-size:22px;line-height:1.3;font-weight:700;color:#ffffff;">
                Welcome Back to LearnSpace, {$name}!
              </h1>
              <p style="margin:0;font-size:13.5px;color:#9ca3af;">
                Learn Today. Grow Tomorrow.
              </p>
            </td>
          </tr>

          <!-- Login Confirmation Banner -->
          <tr>
            <td style="padding:24px 28px 8px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.3);border-radius:14px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:13px;font-weight:700;color:#34d399;margin-bottom:4px;">
                      &#10003; Login Confirmed Successfully
                    </div>
                    <div style="font-size:12.5px;color:#d1d5db;line-height:1.6;">
                      <strong>Account:</strong> {$emailEsc}<br>
                      <strong>Class:</strong> {$className} &nbsp;|&nbsp; <strong>Roll No:</strong> {$rollNumber} &nbsp;|&nbsp; <strong>USN:</strong> {$usn}<br>
                      <strong>Time:</strong> {$loginTime}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Warm Intro -->
          <tr>
            <td style="padding:16px 28px 8px;">
              <p style="margin:0 0 12px;font-size:14.5px;line-height:1.65;color:#e5e7eb;">
                We are delighted to see you back! <strong>LearnSpace</strong> is a dedicated digital learning platform built to empower rural education for students in Classes 1 to 7 with clear, accessible lessons anytime, anywhere.
              </p>
            </td>
          </tr>

          <!-- Platform Highlights -->
          <tr>
            <td style="padding:6px 28px 14px;">
              <div style="font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#38bdf8;margin-bottom:10px;">
                Explore What Awaits You Today
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#191f30;border:1px solid #273047;border-radius:14px;">
                <tr>
                  <td style="padding:14px 16px;font-size:13px;line-height:1.75;color:#d1d5db;">
                    &#127909; <strong>Educational Videos &amp; Lessons:</strong> Structured units across 8 core subjects.<br>
                    &#127760; <strong>Multilingual Learning:</strong> Study smoothly in English, &#2361;&#2367;&#2344;&#2381;&#2342;&#2368; (Hindi), and &#3221;&#3240;&#3277;&#3240;&#3233; (Kannada).<br>
                    &#9989; <strong>Interactive Quizzes:</strong> Test your understanding and earn mastery badges.<br>
                    &#128221; <strong>Homework Tracking:</strong> View class assignments and teacher feedback.<br>
                    &#129302; <strong>AI Tutor:</strong> Get step-by-step math help, hints, and friendly guidance.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Motivational Message & CTA -->
          <tr>
            <td style="padding:8px 28px 22px;">
              <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#cbd5e1;background-color:rgba(200,245,53,0.06);border-left:3px solid #c8f535;padding:12px 14px;border-radius:0 10px 10px 0;">
                Every lesson you finish and every question you ask brings you one step closer to your dreams. Keep curious, stay consistent, and enjoy learning today!
              </p>
              <a href="{$portalUrl}" style="display:inline-block;padding:12px 24px;background-color:#c8f535;color:#0b0d14;text-decoration:none;font-weight:700;font-size:13.5px;border-radius:999px;">
                Continue Learning in LearnSpace
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px;background-color:#0f131f;border-top:1px solid #252b3d;font-size:12.5px;line-height:1.6;color:#9ca3af;">
              Warm regards,<br>
              <strong style="color:#ffffff;">Team LearnSpace</strong><br>
              <span style="color:#c8f535;font-weight:600;">Learn Today. Grow Tomorrow.</span><br>
              <span style="font-size:11px;color:#6b7280;">If you did not sign in just now, please reset your password immediately from Student Settings.</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
HTML;

        $textBody = "Welcome Back to LearnSpace, {$student['name']}!\n\n"
            . "Your login was confirmed successfully.\n"
            . "Account: {$toEmail} | Class: {$student['className']} | Roll No: {$student['rollNumber']} | USN: {$student['usn']}\n\n"
            . "LearnSpace is a digital learning platform for rural education featuring educational videos, lessons, multilingual learning, quizzes, homework tracking, and AI Tutor.\n\n"
            . "Keep curious, stay consistent, and continue learning today!\n\n"
            . "Warm regards,\nTeam LearnSpace\nLearn Today. Grow Tomorrow.\n";

        return $this->send($toEmail, $student['name'] ?? '', $subject, $htmlBody, $textBody);
    }

    /**
     * Send secure password reset link email.
     */
    public function sendPasswordResetEmail($student, $resetUrl) {
        $toEmail = $student['email'] ?? '';
        if (empty($toEmail) || !filter_var($toEmail, FILTER_VALIDATE_EMAIL)) {
            return ['sent' => false, 'reason' => 'invalid_email'];
        }

        $name = htmlspecialchars($student['name'] ?? 'Student', ENT_QUOTES, 'UTF-8');
        $safeUrl = htmlspecialchars($resetUrl, ENT_QUOTES, 'UTF-8');
        $subject = 'LearnSpace – Secure Password Reset Link';

        $htmlBody = <<<HTML
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{$subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0d14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e5e7eb;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0b0d14;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#131724;border:1px solid #252b3d;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="padding:26px 28px;border-bottom:1px solid #252b3d;">
              <div style="color:#c8f535;font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">LearnSpace Account Security</div>
              <h2 style="margin:10px 0 4px;color:#ffffff;font-size:20px;">Password Reset Request</h2>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;font-size:14px;line-height:1.65;color:#d1d5db;">
              <p style="margin:0 0 14px;">Hello <strong>{$name}</strong>,</p>
              <p style="margin:0 0 20px;">We received a request to reset your LearnSpace student password. Click the secure button below to choose a new password. This link expires in <strong>30 minutes</strong>.</p>
              <a href="{$safeUrl}" style="display:inline-block;padding:12px 24px;background-color:#c8f535;color:#0b0d14;text-decoration:none;font-weight:700;font-size:13.5px;border-radius:999px;">
                Reset My Password
              </a>
              <p style="margin:20px 0 6px;font-size:12px;color:#9ca3af;">Or copy and open this link:</p>
              <p style="margin:0;font-size:11.5px;word-break:break-all;color:#38bdf8;">{$safeUrl}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background-color:#0f131f;border-top:1px solid #252b3d;font-size:12px;color:#9ca3af;">
              Team LearnSpace &bull; Learn Today. Grow Tomorrow.<br>
              If you did not request a password reset, you can safely ignore this email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
HTML;

        $textBody = "Hello {$student['name']},\n\n"
            . "Use this secure link (valid for 30 minutes) to reset your LearnSpace password:\n{$resetUrl}\n\n"
            . "If you did not request this, ignore this email.\n\nTeam LearnSpace\nLearn Today. Grow Tomorrow.\n";

        return $this->send($toEmail, $student['name'] ?? '', $subject, $htmlBody, $textBody);
    }

    private function send($toEmail, $toName, $subject, $htmlBody, $textBody) {
        // 1. Resend HTTPS API (works seamlessly over port 443 on cloud hosts)
        if (!empty($this->resendApiKey) && strpos($this->resendApiKey, 'your_') !== 0) {
            $ch = curl_init('https://api.resend.com/emails');
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
                'from' => "{$this->fromName} <{$this->fromEmail}>",
                'to' => [$toEmail],
                'subject' => $subject,
                'html' => $htmlBody,
                'text' => $textBody
            ]));
            curl_setopt($ch, CURLOPT_HTTPHEADER, [
                'Content-Type: application/json',
                'Authorization: Bearer ' . $this->resendApiKey
            ]);
            curl_setopt($ch, CURLOPT_TIMEOUT, 10);
            $res = curl_exec($ch);
            $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($code >= 200 && $code < 300) {
                return ['sent' => true, 'provider' => 'resend'];
            }
            error_log("Resend API error ({$code}): " . $res);
        }

        // 2. PHPMailer SMTP Transport (Gmail App Password, Brevo SMTP, Outlook, Mailtrap, etc.)
        if (!empty($this->smtpHost) && !empty($this->smtpUser) && !empty($this->smtpPass) && class_exists(PHPMailer::class)) {
            try {
                $mail = new PHPMailer(true);
                $mail->isSMTP();
                $mail->Host = $this->smtpHost;
                $mail->SMTPAuth = true;
                $mail->Username = $this->smtpUser;
                $mail->Password = $this->smtpPass;
                $mail->Port = $this->smtpPort ?: 587;
                if ($this->smtpEncryption === 'ssl' || $mail->Port === 465) {
                    $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
                } elseif ($this->smtpEncryption === 'none' || $this->smtpEncryption === 'off') {
                    $mail->SMTPSecure = '';
                    $mail->SMTPAutoTLS = false;
                } else {
                    $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
                }
                $mail->CharSet = 'UTF-8';
                $mail->Timeout = 10;

                $mail->setFrom($this->fromEmail, $this->fromName);
                $mail->addAddress($toEmail, $toName);
                $mail->isHTML(true);
                $mail->Subject = $subject;
                $mail->Body = $htmlBody;
                $mail->AltBody = $textBody;

                $mail->send();
                return ['sent' => true, 'provider' => 'smtp'];
            } catch (PHPMailerException $e) {
                error_log('PHPMailer SMTP error: ' . $e->getMessage());
            } catch (\Throwable $e) {
                error_log('Email send error: ' . $e->getMessage());
            }
        }

        // 3. Log cleanly when SMTP/API credentials are not configured yet (without exposing any secret)
        $logDir = dirname(__DIR__) . '/logs';
        if (!is_dir($logDir)) {
            @mkdir($logDir, 0775, true);
        }
        $logLine = sprintf(
            "[%s] TO: %s | SUBJECT: %s | STATUS: smtp_not_configured\n",
            date('c'),
            $toEmail,
            $subject
        );
        @file_put_contents($logDir . '/mail.log', $logLine, FILE_APPEND);

        return ['sent' => false, 'reason' => 'smtp_not_configured'];
    }
}
