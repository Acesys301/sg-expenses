# One-time setup: Google Client ID (about 5 minutes)

The app signs in with your Google account and saves straight to your Google Sheets and Drive. Google needs a free "Client ID" that says the app at `https://acesys301.github.io` is allowed to ask you for sign-in. You do this once. It costs nothing and needs no card.

## 1. Create a Google Cloud project

1. Go to <https://console.cloud.google.com/> and sign in with **soksambuon@gmail.com** (the account that owns the Drive files).
2. At the top, click the project picker, then **New project**. Name it `Expense Tracker`, then click **Create**. Make sure the new project is selected.

## 2. Turn on the Sheets and Drive APIs

1. Open <https://console.cloud.google.com/apis/library/sheets.googleapis.com> and click **Enable**.
2. Open <https://console.cloud.google.com/apis/library/drive.googleapis.com> and click **Enable**.

## 3. Set up the sign-in screen

1. Open <https://console.cloud.google.com/auth/overview> and click **Get started**.
2. App name: `Expense Tracker`. Support email: your Gmail. Click **Next**.
3. Audience: choose **External**. Click **Next**.
4. Contact email: your Gmail. Click **Next**, tick the agreement, then **Create**.
5. Go to **Audience** (left menu). Under **Test users**, click **Add users** and add every Gmail that will use the app (your own, and Mai's if she uses it). Click **Save**.
   The app stays in "Testing" mode. That's fine for your own team.

## 4. Create the Client ID

1. Go to **Clients** (left menu), then **Create client**.
2. Application type: **Web application**. Name: `Expense Tracker web`.
3. Under **Authorized JavaScript origins**, click **Add URI** and type exactly:
   `https://acesys301.github.io`
4. Click **Create**. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`). You don't need the client secret.

## 5. Put it in the app

1. Open the app: <https://acesys301.github.io/mai-expense-tracker/>
2. Go to **Settings**, open **Google Client ID (one-time setup)**, paste it, and tap **Save Client ID**.
3. Tap **Sign in with Google** and choose your account.
4. Google shows "Google hasn't verified this app". Tap **Continue** (it's your own app). Tick the boxes to allow Sheets and Drive, then **Continue**.

Done. The top of the screen shows "Synced" with the time.

On each other phone or computer, open the app, paste the same Client ID once, and sign in.

## Install it on your phone

- **iPhone:** open the link in **Safari**, tap **Share**, then **Add to Home Screen**.
- **Android:** open it in **Chrome**, tap **⋮**, then **Install app**.
- **Computer:** in Chrome or Edge, click the install icon at the right of the address bar.

## Good to know

- Google sign-in lasts about an hour. After that the top of the screen says "Tap here to sync". Tap it and your account is picked again.
- With no internet, keep adding expenses. They wait on the device (marked "waiting to sync") and upload when you're back online and signed in.
- Receipt reading is optional. Get a free key at <https://aistudio.google.com/apikey> and paste it in Settings → Receipt reading.
