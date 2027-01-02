<<<<<<<< HEAD:release-ce3095056bd4822b2c67-version.js
self.APP_BUILD = "release-ce3095056bd4822b2c67";
========
self.APP_BUILD = "release-0c1beb28754165c11ba4";
>>>>>>>> origin/main:release-0c1beb28754165c11ba4-version.js
self.APP_VERSION = "1.0.36";
if (typeof document !== 'undefined') {
  const aboutBuild = document.getElementById('aboutBuild');
  if (aboutBuild) { aboutBuild.setAttribute('data-latin-digits', ''); aboutBuild.textContent = self.APP_VERSION; }
}

// paper identity preview 1.0.36
