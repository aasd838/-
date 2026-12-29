self.APP_BUILD = "release-601a1df9320f3123ef3c";
self.APP_VERSION = "1.0.32";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
