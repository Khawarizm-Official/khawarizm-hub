# styles

`index.css` imports everything in cascade order: tokens → base → layout → components/ → pages/ → motion →
responsive. Do not reorder. Reusable pieces go in `components/`, page-only layout in `pages/`.
`admin.css` is loaded only by the admin layout.
