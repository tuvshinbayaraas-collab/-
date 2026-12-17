# foliate-js (vendored)

Files from https://github.com/johnfactotum/foliate-js, commit 78914aef4466eb960965702401634c2cb348e9b1 (MIT, see
LICENSE), used by the site's «Ном» reader (src/pages/Books.tsx) for EPUB, MOBI/AZW3, FB2 and CBZ.

Changed here: `view.js` no longer loads foliate-js's PDF adapter (PDFs open in the site's own PDF.js reader), so its
`pdf.js` and `vendor/pdfjs` are not copied. Not copied either: the demo reader, OPDS, dictionary, tests.

`vendor/zip.js` is a build of zip.js (https://github.com/gildas-lormeau/zip.js, BSD-3-Clause, Copyright Gildas
Lormeau) and `vendor/fflate.js` of fflate (https://github.com/101arrowz/fflate, MIT, Copyright Arjun Barrett), as
foliate-js ships them.

A book's own scripts are never run: the reader takes them out of each page before it is shown (src/lib/books.ts).
