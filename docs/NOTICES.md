# TrustProbe dependency notices

The [project license](../LICENSE) covers TrustProbe. The recorded build uses React and React DOM 19.3.1, including Scheduler, for rendering and Tailwind CSS 4.3.5 for generated styles. The local package includes their MIT notices and the project license in `NOTICES.txt`. Keep this file with the package. The package also carries the Vite core notice for possible module-preload code.

The packager checks installed rendering and style package versions against the lockfile, verifies MIT metadata and checks for permission text. The preview loads the built JavaScript and CSS locally. Node, Chromium and development dependencies are separate installations.

The build uses Vite 8.4.6, its React plugin 6.4.0, the Tailwind Vite plugin 4.3.5, TypeScript 5.9.3 and Node and React type declarations (see the exact @types versions below). Playwright 1.65.2 drives the downloaded Chromium headless shell. Node 24.22.3 runs the demo server. Linux audits also use Python 3, system browser libraries and libseccomp2. Install these separately. The package excludes the runtimes, browser binaries and development tools.

See [package.json](../package.json) for direct versions and [package-lock.json](../package-lock.json) for resolved packages, integrity and license metadata. Review the installed packages’ license files before redistributing development tooling. The preview uses system fonts and synthetic examples.

Locked declaration packages include @types/node 24.10.1, @types/react 19.2.7, @types/react-dom 19.2.3.
