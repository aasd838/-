self.APP_BUILD = "release-fa3eaedfe53aef21cd1f";
self.APP_VERSION = "1.0.28";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
