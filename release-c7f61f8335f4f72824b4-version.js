self.APP_BUILD = "release-c7f61f8335f4f72824b4";
self.APP_VERSION = "1.0.25";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
