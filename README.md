# Samanth Abbur

A climb through the seven chakras, one project at each. Preview: https://samanth-abbur.pages.dev

This guide puts the site on your Raspberry Pi at **samanthabbur.cogniwire.tech**.

You need:
- a laptop with Git and Node.js 22.12 or newer
- a Raspberry Pi running Raspberry Pi OS, connected to the internet
- a login to the **Cognisynctech** Cloudflare account, which manages cogniwire.tech

How it works: the Pi serves the site, and a Cloudflare Tunnel connects the Pi to the address. You don't open any port on your router, and Cloudflare handles https.

## 1. Build the site (laptop)

```
git clone https://github.com/abbursamanth/Portfolio.git
cd Portfolio
npm ci
npm run build
```

The finished site is now in the `dist` folder. To look at it first, run `npm run preview` and open the address it prints.

## 2. Put it on the Pi

> If this Pi already serves another website, stop: this step replaces the page in `/var/www/html`.

On the laptop, still in `Portfolio`. Replace `pi` and `192.168.1.50` with your Pi's username and IP address:

```
scp -r dist pi@192.168.1.50:~/
ssh pi@192.168.1.50
```

You are now on the Pi:

```
sudo apt update
sudo apt install -y nginx
sudo cp -r ~/dist/. /var/www/html/
sudo chmod -R a+rX /var/www/html
```

**Check:** on a phone on the same wifi, open `http://192.168.1.50` (your Pi's IP). You should see the site.

## 3. Connect the address

On the Pi, find out which system it has. It prints `arm64` or `armhf`:

```
dpkg --print-architecture
```

Then in the [Cloudflare dashboard](https://dash.cloudflare.com):

1. Choose the **Cognisynctech** account.
2. Go to **Networking > Tunnels** and select **Create a tunnel**. Name it `samanth-pi`.
3. Choose **Debian**, then the system the Pi printed.
4. Copy the commands it shows and run them on the Pi. They contain a secret token, so don't share them or commit them.
5. When the tunnel shows as connected, add a **published application** to it:

   | Field | Value |
   |---|---|
   | Subdomain | `samanthabbur` |
   | Domain | `cogniwire.tech` |
   | Service | `http://localhost:80` |

Only add this one entry. The other cogniwire.tech records run the company site and email.

**Check:** open https://samanthabbur.cogniwire.tech. Then restart the Pi with `sudo reboot`, wait two minutes and open it again. It should come back by itself.

## 4. Turn on the backup

Cloudflare keeps its own copy of the site. A small Worker (`worker/index.js`) tries the Pi first, and serves the copy at the same address when the Pi is off, broken or takes over 4 seconds. Do step 3 first: the Worker needs the address to exist.

On the laptop, in `Portfolio`:

```
npx wrangler login
npx wrangler deploy
```

If it asks, choose the **Cognisynctech** account.

**Check:** on the Pi run `sudo systemctl stop nginx`, then open the address. The site should still load, and `curl -I https://samanthabbur.cogniwire.tech` should show `x-served-by: cloudflare-backup`. Then run `sudo systemctl start nginx`: that line should disappear.

Cloudflare's own guide, if the screens look different: https://developers.cloudflare.com/tunnel/get-started/

## Changing the site

The text and projects are in `src/content.ts`, and the project pictures are in `public/work/`. Run `npm run dev` to see changes as you make them.

To publish, on the laptop:

```
npm run build
npx wrangler deploy
scp -r dist pi@192.168.1.50:~/
```

and on the Pi:

```
sudo cp -r ~/dist/. /var/www/html/
sudo chmod -R a+rX /var/www/html
```

## If something is wrong

| What you see | What to do |
|---|---|
| The Pi's IP works, the real address doesn't | On the Pi: `sudo systemctl restart cloudflared` |
| The Pi's IP doesn't work either | On the Pi: `sudo systemctl restart nginx` |
| Plain text on a white page | On the Pi: `sudo chmod -R a+rX /var/www/html` |
| "Welcome to nginx" | Run the `sudo cp` command again |
| The old version | Reload with Ctrl+Shift+R |

If the Pi loses power or internet, the Cloudflare copy takes over until it is back.
