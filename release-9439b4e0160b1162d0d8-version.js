self.APP_BUILD = "release-9439b4e0160b1162d0d8";
self.APP_VERSION = "1.0.26";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
