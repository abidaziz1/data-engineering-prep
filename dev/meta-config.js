/* What dev/build-meta.js needs to know about this site. Change `site` when the public address changes, then run: node dev/build-meta.js --pictures
   404.html starts every link with the path of this address, so change it there too (dev/meta-test.js says where). */
'use strict';
module.exports = {
  site: 'https://abidaziz1.github.io/data-engineering-prep/',
  name: 'Data Engineering Prep',
  line: 'Free. No account. Find the fault, fix it and explain the fix.',
  colors: { back: '#0B1220', card: '#EAF0F8', ink: '#0B1220', mark: '#1D4ED8' },
  /* pages that are not for search engines: the error page and the guide for the site owner */
  skip: ['404.html', 'analytics/index.html'],
  /* the site lives under a folder of github.io, where crawlers do not read a robots.txt */
  robots: false
};
