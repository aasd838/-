self.APP_BUILD = "release-cc03f4ca504f9e45a75f";
self.APP_VERSION = "1.0.31";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
