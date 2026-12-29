self.APP_BUILD = "release-4bc0dc1fce6c26aa5f90";
self.APP_VERSION = "1.0.25";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
