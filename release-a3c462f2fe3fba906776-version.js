self.APP_BUILD = "release-a3c462f2fe3fba906776";
self.APP_VERSION = "1.0.27";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
