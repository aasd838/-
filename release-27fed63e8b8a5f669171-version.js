self.APP_BUILD = "release-27fed63e8b8a5f669171";
self.APP_VERSION = "1.0.24";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
