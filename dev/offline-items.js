/* The practice pages that the offline list offers, beside the courses. */
'use strict';
module.exports = ({ inDir }) => ({
  tools: [
    { id: 'front', title: 'Front page and search', pages: ['index.html'], extra: ['shared/data/search.js'] },
    { id: 'desk', title: 'SQL desk', pages: ['desk/index.html'], own: ['desk/'] },
    { id: 'terminal', title: 'Brewline terminal', pages: ['terminal/index.html'], own: ['terminal/'] },
    { id: 'drill', title: 'Interview drill', pages: ['drill/index.html'], extra: inDir('drill/data', '.js'), own: ['drill/'] },
    { id: 'plans', title: 'Learning paths, projects and privacy', pages: ['paths/index.html', 'projects/index.html', 'shared/analytics.html'], own: ['paths/', 'projects/'] }
  ]
});
