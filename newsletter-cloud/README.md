# GRVUA newsletter — free Google Apps Script adapter

The newsletter covers all GRVUA projects and useful discoveries. The approved welcome email uses the GRVUA sender name and double opt-in. A public form can request a confirmation email; only a deliberate confirmation form submission activates a subscriber. The success page says “Thanks for subscribing.” Email scanners cannot activate subscriptions by requesting a link.

## Owner setup

1. Create a private Google spreadsheet using the intended sender's Google account. Open Extensions → Apps Script, paste `Code.gs` and save. The `@OnlyCurrentDoc` annotation requests current-document access; MailApp requires authorization to send email. It does not read Gmail.
2. Deploy as a Web app, execute as the owner, and allow Anyone to access the public signup route. The owner reviews and personally authorizes the requested scopes. Do not share spreadsheet editing access publicly.
3. Verify the resulting `/exec` deployment with an owner test subscription, confirm and unsubscribe. Add only the verified public URL to `firebase/newsletter-endpoint.json` as `{"url":"https://script.google.com/macros/s/.../exec"}`. Allow form submissions to the Google Apps Script origin in Firebase Hosting's Content-Security-Policy, then build and deploy.
4. Reload the private spreadsheet. Use **GRVUA Newsletter → Set up / refresh dashboard**. The Subscribers tab reports signup and confirmation counts by IST date. The Broadcast tab has Subject and Message cells.
5. Enter a message, choose **Preview broadcast**, then **Send broadcast**. A separate owner confirmation is required for every campaign. Messages go individually only to confirmed subscribers; all contain an unsubscribe link. Rerun the same draft to retry unsent addresses without resending recorded deliveries.

The source runs within Google Apps Script's free quotas. It intentionally caps public confirmation emails at 15/day and records at 350, and caps broadcast batches at 60, subject to remaining daily MailApp quota. Subscriber records and tokens are stored in private Script Properties; do not commit them, Gmail credentials or the private spreadsheet ID. The hosted website stays disabled until the public endpoint is configured and verified.

## Test without sending real email

```sh
node newsletter-cloud/test_newsletter_cloud.cjs
```
