self.APP_BUILD = "release-6bc16160eb834126cf3a";
self.APP_VERSION = "1.0.25";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
