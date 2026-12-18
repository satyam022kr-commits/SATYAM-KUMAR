/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-7e5eb42b'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "ad02d932a1d10ca4dc12a4467758daa2"
  }, {
    "url": "pwa-512x512.png",
    "revision": "450643999fa76b41cba5447acc1f3eca"
  }, {
    "url": "pwa-192x192.png",
    "revision": "5b47c3025def96b7c9e4a583ab8db60c"
  }, {
    "url": "index.html",
    "revision": "af94a8a6f2877afdd5f3ee4585998b33"
  }, {
    "url": "icon.svg",
    "revision": "772df4a42b82e83224204b55b317013f"
  }, {
    "url": "favicon.ico",
    "revision": "5fac28cf2b437cee1849a4ec3c0a3de2"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "e9386d7fbb0cb5a89dc98abcb75e6828"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/purify.es-Dqk5qvad.js",
    "revision": null
  }, {
    "url": "assets/index.es-B4gEQ90_.js",
    "revision": null
  }, {
    "url": "assets/index-CeeUig25.js",
    "revision": null
  }, {
    "url": "assets/index-BERYKytk.css",
    "revision": null
  }, {
    "url": "assets/html2canvas-DMCyxdJf.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "e9386d7fbb0cb5a89dc98abcb75e6828"
  }, {
    "url": "favicon.ico",
    "revision": "5fac28cf2b437cee1849a4ec3c0a3de2"
  }, {
    "url": "icon.svg",
    "revision": "772df4a42b82e83224204b55b317013f"
  }, {
    "url": "pwa-192x192.png",
    "revision": "5b47c3025def96b7c9e4a583ab8db60c"
  }, {
    "url": "pwa-512x512.png",
    "revision": "450643999fa76b41cba5447acc1f3eca"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "ad02d932a1d10ca4dc12a4467758daa2"
  }, {
    "url": "manifest.webmanifest",
    "revision": "aabd326ec5530d4af513af0654e1e875"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));

}));
