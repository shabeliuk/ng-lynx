# LynxAnimaXBridge

Lynx's `<animax-view>` bridge for iOS, the `animax/` sources of Lynx's XElement pod as of
the [4.1.0 tag](https://github.com/lynx-family/lynx/tree/4.1.0) (commit b7eb5a8). XElement
ships it only from 4.2, and this app runs the 4.0.3 pods; the podspec says why it builds.

Copyright The Lynx Authors, under the Apache License 2.0: see [LICENSE](LICENSE) and
[NOTICE](NOTICE), copied from the Lynx repository.

Changed from the original: each `#import <XElement/…>` is now a quoted `#import "…"`,
so the files build as a pod of their own. Nothing else.
