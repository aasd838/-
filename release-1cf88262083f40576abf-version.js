self.APP_BUILD = "release-1cf88262083f40576abf";
self.APP_VERSION = "1.0.36";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) aboutBuild.textContent = self.APP_VERSION;
}

// paper identity preview 1.0.36
