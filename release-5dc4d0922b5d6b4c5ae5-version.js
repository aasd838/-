self.APP_BUILD = "release-5dc4d0922b5d6b4c5ae5";
self.APP_VERSION = "1.0.31";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
