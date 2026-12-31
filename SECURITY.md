# Security Policy

Image Pipeline Builder is a static browser application. It does not require a backend and is designed to keep selected image data in the browser.

## Security design

- Runtime network connections are blocked by Content Security Policy (`connect-src 'none'`).
- No runtime CDN, remote font, analytics, telemetry, or image-processing API is used.
- Browser-native File/Canvas/Blob APIs handle image data locally.
- File pickers and drops share a JPEG, PNG and WebP allowlist. When the browser supplies no MIME type, the app checks up to 12 bytes locally for a recognized signature. The decoder checks the image when it is previewed or processed.
- Pipeline and saved Recipe JSON exports contain graph settings and connections only. They exclude input and output images. User-edited JSON and ZIP names are sanitized before the local download. The ZIP writer validates entry paths separately.
- Asynchronous Pipeline reads cannot overwrite newer selections or graph/source revisions, including through late errors or cleanup.
- Persistent Core graph data is JSON-safe settings/connection data; selected files and decoded image objects are not serialized into it.
- Dependency versions and tarball hashes must be locked before a future dependency can enter a release build.

## Reporting a vulnerability

Please report security issues through the repository's private GitHub security reporting mechanism when available rather than publishing exploitable details in a public issue.
