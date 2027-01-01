self.APP_BUILD = "release-2bb3f3f91084ad897cd6";
self.APP_VERSION = "1.0.36";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}

// paper identity preview 1.0.36
