# Moving to a personal domain

Nothing here has been done. The site's address is `https://souhail-elfahi.github.io`. No other domain is registered or configured.

`example.com` stands for the domain you buy. Based on GitHub's documentation as read on 26 December 2026. Links are at the end. Read it again on the day.

## Decide first

- **Which address is the main one.** GitHub recommends always setting up `www`, even with a bare domain. Whichever you enter in the settings is the main one, and GitHub redirects the other to it once both have DNS records. This guide uses `www.example.com`.
- **When.** DNS changes and the HTTPS option can each take up to 24 hours. Don't do this just before an application or an interview.

## What will move with it

This repository is the account's main site. By default its domain also applies to every project site of the account. These two will move without being touched:

| Now | After |
|---|---|
| `souhail-elfahi.github.io/fremtpl2-insurance/` | `www.example.com/fremtpl2-insurance/` |
| `souhail-elfahi.github.io/pay-gap-signal-or-noise/` | `www.example.com/pay-gap-signal-or-noise/` |

Risks:

- `fremtpl2-insurance` has its old address typed into `og:url` and `og:image`. Previews will depend on a redirect until its own repository is changed.
- Never publish a page here at `/fremtpl2-insurance/` or `/pay-gap-signal-or-noise/`. The two would compete for the same address.
- Links to the old address also exist outside: READMEs, the Power BI report, LinkedIn, the CV and past applications. They should redirect, but GitHub's pages quoted here don't promise it, so test them (step 7).

## Steps

1. **Buy the domain.** Turn on the registrar's lock, automatic renewal and two-factor login.
2. **Prove you own it.** On GitHub: profile picture, Settings, Pages, Add a domain. Create the `TXT` record it shows, named `_github-pages-challenge-souhail-elfahi`, then press Verify. Keep that record forever: it stops other accounts from using the domain.
3. **Tell GitHub, before the DNS.** In this repository: Settings, Pages, Custom domain, `www.example.com`, Save. In the other order, someone else could claim the address in between.

   This site is published by a GitHub Actions workflow. GitHub creates no `CNAME` file in that case and ignores one if it exists. Don't add one. `.github/workflows/` needs no change.
4. **Create the DNS records.** Remove any default records the registrar added for the same names.

   | Type | Name | Value |
   |---|---|---|
   | `CNAME` | `www` | `souhail-elfahi.github.io` |
   | `A` | `@` | `185.199.108.153` |
   | `A` | `@` | `185.199.109.153` |
   | `A` | `@` | `185.199.110.153` |
   | `A` | `@` | `185.199.111.153` |
   | `AAAA` | `@` | `2606:50c0:8000::153` |
   | `AAAA` | `@` | `2606:50c0:8001::153` |
   | `AAAA` | `@` | `2606:50c0:8002::153` |
   | `AAAA` | `@` | `2606:50c0:8003::153` |

   Never create a wildcard record (`*.example.com`). GitHub warns that it exposes the domain to takeover, even when verified.

   Check from PowerShell:

   ```powershell
   Resolve-DnsName www.example.com -Type CNAME
   ```
   ```powershell
   Resolve-DnsName example.com -Type A
   ```
5. **Turn on HTTPS.** Wait for the check mark beside the domain, then tick Enforce HTTPS. If the certificate is stuck, remove the domain, type it again and save.
6. **Change the address in the code.** In `src/site.ts`, set `origin: "https://www.example.com"`, with no slash at the end. Canonical links, previews, the sitemap, `robots.txt` and the structured data all follow. Set `companions` to the same address. Update the addresses written in `tests/site.test.mjs`, run the tests and push.

   Do this only once step 5 works. Otherwise the site points search engines to an address that doesn't answer.
7. **Check everything** in the next section.

## Checks afterwards

- [ ] `https://www.example.com/` opens, with a valid certificate.
- [ ] `http://www.example.com/`, `https://example.com/` and `https://souhail-elfahi.github.io/` all end up there.
- [ ] An old deep link keeps its path: `https://souhail-elfahi.github.io/projects/lasso-ridge/`.
- [ ] Both companion sites open at their new and old addresses, with their images.
- [ ] `/lab/?strength=3` opens on the pushed prediction.
- [ ] An unknown address shows the 404 page.
- [ ] `/sitemap.xml` and `/robots.txt` name the new domain.
- [ ] The source of a project page has the new domain in `canonical`, `og:url` and `og:image`.
- [ ] LinkedIn's Post Inspector shows the right image. It keeps the old one until you ask it to look again.
- [ ] The browser console shows no blocked or missing file.
- [ ] Google Search Console has the new domain and its sitemap.
- [ ] GitHub profile, LinkedIn, CV and READMEs use the new address.
- [ ] `og:url` and `og:image` are fixed in the `fremtpl2-insurance` repository.

## Going back

1. In `src/site.ts`, put `https://souhail-elfahi.github.io` back in `origin` and `companions`, and push.
2. Settings, Pages, Custom domain, Remove. The site answers at its old address again.
3. **Delete the `CNAME`, `A` and `AAAA` records the same day.** A domain that still points to GitHub without a site attached can be taken over. Keep the `TXT` record.
4. Keep the domain registered for a while, or links that used it will break.

If you ever delete this repository or turn Pages off, do step 3 first.

## Sources

- [Managing a custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
- [Verifying a custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages)
- [About custom domains, including project sites](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages)
- [HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)
