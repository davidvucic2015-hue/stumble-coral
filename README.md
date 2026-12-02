# Stumble Coral

Official website for Stumble Coral, with a Content Creator application form.

- `index.html` — the website (images are embedded in the file)
- `apply.html` — the application form (`/apply`)
- `server.js` — tiny Node server: serves the pages and sends applications to a Discord channel
- `render.yaml` — Render setup

No dependencies, nothing to install.

## Host it on Render

1. Make a Discord webhook: in your Discord server open the channel's **Edit Channel → Integrations → Webhooks → New Webhook → Copy Webhook URL**.
2. On https://dashboard.render.com click **New + → Web Service**, pick this repository.
3. Settings:
   - **Runtime:** Node
   - **Build Command:** `echo ok`
   - **Start Command:** `node server.js`
   - **Instance type:** Free
4. Under **Environment Variables** add `DISCORD_WEBHOOK_URL` and paste the webhook link as the value.
5. Click **Create Web Service**. After a minute your site is live at the `.onrender.com` link at the top of the page.

Never put the webhook link in the code or on GitHub: anyone who sees it can post to your channel.

If `DISCORD_WEBHOOK_URL` is not set, applications are only written to the Render **Logs** tab.

Free Render services go to sleep when nobody visits, so the first visit after a while can take about 30 seconds.

## Editing

Change the file, commit it, and Render redeploys by itself (or use **Manual Deploy**).

- Discord / download links: search `discord.gg/4yF9xPw88`.
- Questions in the application form: edit `apply.html` and the `fields` list in `server.js`.

## Run it on your own computer

```
node server.js
```

Then open http://localhost:3000
