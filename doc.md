# Web SDK - Custom Code Setup - OneSignal
If you’re using a JavaScript framework, follow these specialized guides:

*   [Angular setup](https://documentation.onesignal.com/docs/en/angular-setup)
*   [React JS setup](https://documentation.onesignal.com/docs/en/react-js-setup)
*   [Vue JS setup](https://documentation.onesignal.com/docs/en/vue-js-setup)

Requirements
------------

*   HTTPS website: Web push does not work on HTTP or in incognito/private modes.
*   Server access: You’ll need to upload a service worker file to your site.
*   Single origin: Web push follows the [Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy). If you have multiple origins (domains/subdomains), you will need multiple OneSignal apps (one per origin). To comply with this browser limitation, you can either:
    *   Redirect traffic to a single origin for subscriptions.
    *   Create multiple OneSignal apps—one per origin.

* * *

Configure your OneSignal app and platform
-----------------------------------------

In the OneSignal dashboard:

*   Go to **Settings > Push & In-App > Web**.
*   Select the **Custom Code** integration type.

### Site setup

Add the site details:

*   **Site Name**: The name of your site and default notification title.
*   **Site URL**: The exact [origin](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy) of your site, e.g., `https://yourdomain.com`. Avoid using `www.` if your site isn’t configured that way. See [Requirements](#requirements) if you have multiple origins.
*   **Auto Resubscribe**: Enable this to automatically resubscribe users who clear their browser data when they return to your site (no new permission prompt required).
*   **Default Icon URL**: Upload a square `256x256px` PNG or JPG image that appears in notifications and prompts. If not set, a bell icon is used as the default.

#### Local testing

To test on localhost, use a separate OneSignal app from your production app and add `allowLocalhostAsSecureOrigin: true` to your `init` options. If you’re testing localhost on HTTPS with a self-signed certificate, you may need to tell Chrome to ignore invalid certificates with `--allow-insecure-localhost`. Firefox and Safari provide built-in mechanisms to add exceptions for security certificates.

```
  <script src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js" defer></script>
  <script>
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    OneSignalDeferred.push(function(OneSignal) {
      OneSignal.init({
        appId: "YOUR_OS_APP_ID",
        allowLocalhostAsSecureOrigin: true,
      });
    });
  </script>

```


### Safari web push certificate (optional)

OneSignal provides Safari certificates automatically at no cost. Only enable this if you have existing Safari Web Push certificates you need to use.

If enabled, upload your `Safari Web .p12 Push Certificate` and enter the password. Click **Save** to continue.

### Upload service worker files

On the next page of web push configuration, you will be provided the `OneSignalSDKWorker.js` service worker file. The web SDK looks for this file in the root of your site by default, e.g., `https://yourdomain.com/OneSignalSDKWorker.js`. You can change the file location, name, and scope in code.

### Add code to site

Add this code to your website’s `<head>` section. Replace:

*   `YOUR_ONESIGNAL_APP_ID` with your actual App ID from the OneSignal dashboard
*   `YOUR_SAFARI_WEB_ID` with your actual Safari Web ID from the OneSignal dashboard

```
<script src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js" defer></script>
<script>
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  OneSignalDeferred.push(async function(OneSignal) {
    await OneSignal.init({
      appId: "YOUR_ONESIGNAL_APP_ID",
      safari_web_id: "YOUR_SAFARI_WEB_ID",
      // Optional: Only needed if using custom Safari certificates
      // Find in Settings > Push & In-App > Web > Safari Certificate
      notifyButton: {
        enable: true,
      },
    });
  });
</script>

```


### iOS web push support

Apple started supporting web push notifications on iPhones and iPads running iOS 16.4+. Unlike Android devices where web push just “works” as long as visited on a supported browser, Apple added a few more requirements such as a `manifest.json` file and a user action to add your site to their home screen.

* * *

Testing the OneSignal SDK integration
-------------------------------------

This guide helps you verify that your OneSignal SDK integration is working correctly by testing push notifications and subscription registration.

### Check web push subscriptions

### Set up test users

test users are helpful for testing a push notification before sending a message.

### Send test push via API

If notifications are not arriving, contact `support@onesignal.com` with the following:

*   The API request and response (copy-paste into a `.txt` file)
*   Your Subscription ID
*   Your website URL with the OneSignal code

* * *

User identification
-------------------

The previous section covered creating web push [Subscriptions](https://documentation.onesignal.com/docs/en/subscriptions). This section expands to identifying [Users](https://documentation.onesignal.com/docs/en/users) across all their subscriptions (including push, email, and SMS) using the OneSignal SDK. It covers External IDs, tags, multi-channel subscriptions, privacy, and event tracking to help you unify and engage users across platforms.

### Assign External ID

Use an External ID to identify users consistently across devices, email addresses, and phone numbers using your backend’s user identifier. This ensures your messaging stays unified across channels and 3rd party systems (especially important for [Integrations](https://documentation.onesignal.com/docs/en/integrations)). Set the External ID with the SDK’s [`login` method](about:/docs/en/web-sdk-reference#login-external-id) each time a user is identified by your app.

### Add Tags

[Tags](https://documentation.onesignal.com/docs/en/add-user-data-tags) are key-value pairs of string data you can use to store user properties (like `username`, `role`, or preferences) and events (like `purchase_date`, `game_level`, or user interactions). Tags power advanced [Message Personalization](https://documentation.onesignal.com/docs/en/message-personalization) and [Segmentation](https://documentation.onesignal.com/docs/en/segmentation) allowing for more advanced use cases. Set tags with the SDK’s [`addTag` and `addTags` methods](about:/docs/en/web-sdk-reference#addtag-%2C-addtags) as events occur in your app. In this example, the user reached level 6 identifiable by the tag called `current_level` set to a value of `6`.

You can create a segment of users with a level between 5 and 10, then use that segment to send targeted and personalized messages:

### Add email and/or SMS subscriptions

The OneSignal SDK creates web push subscriptions automatically when users opt in. You can also reach users through email and SMS channels by creating the corresponding subscriptions.

*   Use the [`addEmail` method](about:/docs/en/web-sdk-reference#addemail-%2C-removeemail) to create email subscriptions.
*   Use the [`addSms` method](about:/docs/en/web-sdk-reference#addsms-%2C-removesms) to create SMS subscriptions.

If the email address or phone number already exists in the OneSignal app, the SDK adds it to the existing user. It does not create duplicates. You can view unified users via **Audience > Users** in the dashboard or with the [View user API](https://documentation.onesignal.com/reference/view-user).

* * *

### Privacy & user consent

To control when OneSignal collects user data, use the SDK’s consent gating methods:

*   [`setConsentRequired(true)`](about:/docs/en/web-sdk-reference#setconsentrequired): Prevents data collection until consent is given.
*   [`setConsentGiven(true)`](about:/docs/en/web-sdk-reference#setconsentgiven): Enables data collection once consent is granted.

For more on privacy and security:

* * *

Listen to push, user, and in-app events
---------------------------------------

Use SDK listeners to react to user actions and state changes. The SDK provides several event listeners you can hook into. See the [SDK reference guide](https://documentation.onesignal.com/docs/en/web-sdk-reference) for more details.

### Push notification events

*   [Click event listener](about:/docs/en/web-sdk-reference#click): Detect when a notification is tapped.
*   [Foreground lifecycle listener](about:/docs/en/web-sdk-reference#foregroundwilldisplay): Control how notifications behave in foreground.

### User state changes

*   [User state change event listener](about:/docs/en/web-sdk-reference#addeventlistener-user-state): Detect when the External ID is set.
*   [Permission observer](about:/docs/en/web-sdk-reference#permissionchange): Track the user’s specific interaction with the native push permission prompt.
*   [Push subscription change observer](about:/docs/en/web-sdk-reference#addeventlistener-push-subscription-changes): Track when the push subscription status changes.

* * *

Advanced setup & capabilities
-----------------------------

Explore more capabilities to enhance your integration:

### Web SDK setup & reference

* * *

* * *

FAQ
---

### Do I need HTTPS for web push notifications?

Yes. All modern browsers require HTTPS for push notification support. If your site uses HTTP, you must migrate to HTTPS before setting up web push.

### Can I use this setup with a single-page application (SPA)?

Yes. The Custom Code setup is the recommended approach for SPAs built with frameworks like React, Angular, or Vue. See the framework-specific guides at the [top of this page](#) for [Angular](https://documentation.onesignal.com/docs/en/angular-setup), [React](https://documentation.onesignal.com/docs/en/react-js-setup), and [Vue](https://documentation.onesignal.com/docs/en/vue-js-setup).

### What happens if a user clears their browser data?

The user’s push subscription is removed. If **Auto Resubscribe** is enabled, they are automatically resubscribed the next time they visit your site.

* * *