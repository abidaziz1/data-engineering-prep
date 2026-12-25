/* The first screen, for people who open the case from its own card. */
(function () {
  LAB.addChapter({
    id: 'm0', n: 0, noIntro: true, title: 'Start here', short: 'Start', blurb: 'Choose how far you want to go', minutes: 1,
    scenes: [LAB.b.welcome({ id: 'welcome' })]
  });
})();
