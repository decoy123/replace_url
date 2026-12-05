# Replace URL

## Overview

Chrome extension.
Replace URL replace the specified words with new words in the address bar.

## How to use

1. Please specify old words(or regular expressions) and new words on option page.
2. Click this extension's icon. And automatically move to the new URL.

New rules match plain text by default. Select **Use regex** to match a regular
expression and use capture groups in the replacement. Existing rules without
a saved mode keep using regular expressions.

## Install

Please try it below.

https://chrome.google.com/webstore/detail/replace-url/oeiokhhfnleodojlgieagmmcfglamnaa

## Build from source

Use Node.js 22.18+ (22.x), 24.11+ (24.x), or 26 or newer, with npm.

```sh
npm ci
npm run build
```

The build uses the project's installed Vite+ package; no global CLI is required.
Load the repository root as an unpacked extension in Chrome after building.

Run `npm run check` to check formatting and lint with Vite+ defaults.
Run `npm run test:unit` to run the Vite+ unit tests once.

## License

The original Replace URL source code in this revision is licensed under the [MIT License](LICENSE). Images and other non-code assets are not covered by this grant. Third-party components included in earlier releases remain under their respective licenses.
