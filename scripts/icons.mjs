const paths = {
  down: '<path d="M12 4v16m-7-7 7 7 7-7"/>',
  out: '<path d="M5 19 19 5M6 5h13v13"/>',
  chevron: '<path d="m5 9 7 7 7-7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9q0 2 2 2"/>',
  done: '<path d="m4 13 5 5L20 6"/>',
  zoom: '<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  server:
    '<rect x="3" y="3" width="18" height="7" rx="1"/><rect x="3" y="14" width="18" height="7" rx="1"/><path d="M6 6.5h1M6 17.5h1"/>',
  sync: '<path d="M3 10a9 9 0 0 1 15-5l2 2m0-5v6h-6M21 14a9 9 0 0 1-15 5l-2-2m0 5v-6h6"/>',
  terminal: '<path d="m4 5 7 7-7 7m9 0h7"/>',
  apps: '<path fill="currentColor" stroke="none" d="M2 2h8v8H2zm12 0h8v8h-8zM2 14h8v8H2zm12 0h8v8h-8z"/>',
  folder:
    '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M1 4h9v2h2v1h10v2h1v10h-1v2H2v-2H1zm2 6v8h18v-8z"/>',
  github:
    '<path fill="currentColor" stroke="none" d="M12 .8a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56l-.01-2.15c-3.21.7-3.89-1.36-3.89-1.36-.52-1.34-1.28-1.7-1.28-1.7-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.04 1.77 2.73 1.26 3.39.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.97 10.97 0 0 1 5.77 0c2.2-1.49 3.16-1.18 3.16-1.18.64 1.59.24 2.76.12 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.7 5.4-5.27 5.69.41.36.78 1.06.78 2.14l-.01 3.18c0 .31.21.67.79.56A11.5 11.5 0 0 0 12 .8Z"/>',
  linkedin:
    '<path fill="currentColor" stroke="none" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>',
};
export const icon = (key) =>
  `<svg aria-hidden="true" class="icon ${key}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths[key]}</svg>`;

// Hand-lettered lowercase wordmark on an 11-unit baseline.
export const wordmark = `<svg viewBox="0 0 78 14" fill="currentColor" role="img" aria-label="nateships">
  <path d="M0 3h6v1h1v7H5V5H2v6H0z"/>
  <path fill-rule="evenodd" d="M9 3h5v1h1v7H9v-1H8V7h1V6h4V5H9zm1 5v1h3V8z"/>
  <path d="M18 1h2v2h3v2h-3v4h3v2h-4v-1h-1V5h-2V3h2z"/>
  <path fill-rule="evenodd" d="M25 3h5v1h1v4h-5v1h4v2h-5v-1h-1V4h1zm1 2v1.3h3V5z"/>
  <path id="letter-s" d="M33 3h6v2h-5v1h4v1h1v3h-1v1h-6V9h5V8h-4V7h-1V4h1z"/>
  <path d="M40 0h2v3h4v1h1v7h-2V5h-3v6h-2zM49 0h2v2h-2zm0 3h2v8h-2z"/>
  <path fill-rule="evenodd" d="M53 3h6v1h1v6h-1v1h-4v3h-2zm2 2v4h3V5z"/>
  <use href="#letter-s" x="29"/>
  <path class="cursor" fill="#ff8546" d="M70 9h8v2h-8z"/>
</svg>`;
