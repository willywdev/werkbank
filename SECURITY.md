# Security policy

## Supported versions

werkbank is a static site. Only the current state of the `main` branch, as
deployed to GitHub Pages, is supported. Fixes are not backported.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub:
**Security → Report a vulnerability** in this repository
(private vulnerability reporting). Do not open a public issue for security
problems.

Helpful details:

- the affected tool and URL,
- steps to reproduce, including input data if needed,
- browser and version,
- the impact you expect (for example script execution, data leaving the
  browser, denial of service).

You can expect a first response within a week. Once a fix is deployed, the
report can be disclosed together with a short summary of the cause.

## Scope

In scope:

- cross-site scripting or other script injection, including through tool
  input, uploaded files or URLs,
- any request that sends user input or files to a third party,
- weaknesses in the Content Security Policy or the build and deployment
  workflows,
- denial of service in a tool that is not stopped by the existing limits
  (for example the regular expression time limit or file size limits).

Out of scope:

- the availability or content of OpenStreetMap tiles,
- findings that require a compromised browser or device,
- missing HTTP security headers that GitHub Pages does not allow to set; the
  policies are delivered as `<meta>` elements instead (see the README).

## Design principles

All processing happens in the browser. The site has no backend, no tracking
and no external requests except map tiles from `tile.openstreetmap.org` on
the two map pages. The README describes the security decisions in detail.
