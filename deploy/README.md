# Hosting

Static site at https://bundeswatch.d3bu7.com

- Server: hz-librebase-prod (Hetzner), nginx, web root `/var/www/bundeswatch`
- Vhost: `deploy/nginx/bundeswatch.d3bu7.com.conf` (installed as `/etc/nginx/conf.d/bundeswatch.d3bu7.com.conf`)
- TLS: certbot webroot (`/var/www/letsencrypt`), renewal reloads nginx
- DNS: IONOS DNS zone `d3bu7.com`, `bundeswatch` A and AAAA
- Deploy: `.github/workflows/deploy.yml` (push to main, after the daily data refresh, manual).
  It rsyncs `dist/` as user `bwdeploy`. The SSH key is limited on the server to `rrsync /var/www/bundeswatch`.
- Secrets: GitHub Actions `BUNDESWATCH_DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`. Key copy in Vault `secret/cursor/bundeswatch-deploy-ssh` and mirrored to Vaultwarden (org sail.black Ops).
