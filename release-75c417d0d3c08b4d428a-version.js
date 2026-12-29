self.APP_BUILD = "release-75c417d0d3c08b4d428a";
self.APP_VERSION = "1.0.31";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
