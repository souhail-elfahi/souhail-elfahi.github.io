// Puts the two project sites, which live in their own public repositories, under this site's domain.
// Runs after the build. A change in one of those repositories appears at the next build of this one.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const sites = { "fremtpl2-insurance": "site", "pay-gap-signal-or-noise": "docs" };
rmSync(".companions", { recursive: true, force: true });
for (const [repo, folder] of Object.entries(sites)) {
  execFileSync("git", ["clone", "-q", "--depth", "1", `https://github.com/souhail-elfahi/${repo}.git`, `.companions/${repo}`], { stdio: "inherit" });
  const out = `dist/${repo}`;
  if (existsSync(out)) throw new Error(`${out} is already a page of this site`);
  cpSync(`.companions/${repo}/${folder}`, out, { recursive: true });
  // Their link previews still name the old address.
  const page = `${out}/index.html`;
  writeFileSync(page, readFileSync(page, "utf8").replaceAll("https://souhail-elfahi.github.io", "https://souhailelfahi.com"));
  console.log(`added /${repo}/`);
}
