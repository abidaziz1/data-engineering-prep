/* The first screen, for people who open the case from its own card. "Try a five-minute lesson" on the front page goes straight to mission 1. */
(function () {
  LAB.addChapter({
    id: 'm0', n: 0, noIntro: true, title: 'Start here', short: 'Start', blurb: 'Choose how far you want to go', minutes: 1,
    scenes: [LAB.b.welcome({ id: 'welcome' })]
  });
})();
