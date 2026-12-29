self.APP_BUILD = "release-ab540bc2be89bbbddd6e";
self.APP_VERSION = "1.0.31";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}
