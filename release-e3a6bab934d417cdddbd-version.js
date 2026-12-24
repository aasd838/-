self.APP_BUILD = "release-e3a6bab934d417cdddbd";
self.APP_VERSION = "1.0.24";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
