self.APP_BUILD = "release-17e7fa9497a489b04ade";
self.APP_VERSION = "1.0.25";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
