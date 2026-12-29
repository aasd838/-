self.APP_BUILD = "release-4742cb06d6f3f1fdea05";
self.APP_VERSION = "1.0.27";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
