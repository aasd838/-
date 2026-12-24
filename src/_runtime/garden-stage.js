// Garden growth stages: the thresholds, the stage names and the index lookup.
// Art-only and read-only: nothing here is persisted, and the arrays are only
// ever read. Kept out of app.js so the stage rule has one editable home; the
// build inlines this module at its marker, so the release stays one app.js.
const GardenStage = {
  thresholds:[0,1,7,21,45,90],
  labels:['بذرة','نبتة','شتلة','شجرة يافعة','شجرة مكتملة','شجرة ظل'],
  index(n) {return this.thresholds.findLastIndex(min=>min<=n);},
};
